-- توصيل دخون المراد: ربط OTO (إصدار بوليصة من التطبيق)
-- يُنفَّذ مرة واحدة في Supabase SQL Editor (بعد ملف iMile إن وُجد؛ يعمل بدونه أيضاً).
-- يحفظ إعدادات OTO الإضافية (كود موقع الاستلام، خيار التوصيل...)، وحجز إصدار
-- لكل طلب لمنع التكرار، ورقم التتبع ورابطه وبوليصة PDF الرسمية كما تصل من OTO.
-- Refresh Token يبقى في جدول شركات الشحن ولا يصل للمتصفح؛ الخادم فقط يقرأه
-- عبر delivery_oto_setup بعد التحقق من صلاحية المستخدم.

create table if not exists delivery.carrier_extra_config(
  code text primary key,
  config jsonb not null default '{}'::jsonb,
  updated_by uuid,
  updated_at timestamptz not null default now()
);
alter table delivery.carrier_extra_config enable row level security;

create table if not exists delivery.carrier_shipments(
  order_id text not null,
  carrier_code text not null default 'imile',
  state text not null default 'reserved', -- reserved | created | rejected | unknown
  order_data jsonb,
  tracking_number text,
  tracking_url text,
  label_pdf_base64 text,
  error text,
  created_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key(order_id, carrier_code)
);
alter table delivery.carrier_shipments enable row level security;
-- رابط بوليصة OTO الرسمي (printAWBURL) بجانب نسخة PDF المحفوظة إن وصلت.
alter table delivery.carrier_shipments add column if not exists label_url text;

create or replace function public.delivery_oto_actor_ok(actor uuid, p_roles text[])
returns boolean language sql security definer set search_path = delivery, public as $$
  select actor is not null and actor = auth.uid() and exists (
    select 1 from delivery.profiles
    where user_id = actor and enabled = true and role = any(p_roles));
$$;
revoke all on function public.delivery_oto_actor_ok(uuid,text[]) from public, anon, authenticated;

-- إعدادات OTO للخادم فقط: صف شركة الشحن (بما فيه Refresh Token) + الإعدادات الإضافية.
create or replace function public.delivery_oto_setup(actor uuid)
returns jsonb language plpgsql security definer set search_path = delivery, public as $$
declare carrier_row jsonb; extra jsonb; tbl text; has_code boolean;
begin
  if not public.delivery_oto_actor_ok(actor, array['admin','branch_manager','shipping_staff']) then
    raise exception 'غير مصرح' using errcode='42501';
  end if;
  -- جدول شركات الشحن أنشئ خارج هذا الملف؛ نبحث عنه ديناميكياً.
  select table_name into tbl from information_schema.tables
  where table_schema='delivery' and table_name in ('carriers','carrier','shipping_carriers')
  limit 1;
  if tbl is not null then
    select exists(select 1 from information_schema.columns
      where table_schema='delivery' and table_name=tbl and column_name='code') into has_code;
    if has_code then
      execute format('select to_jsonb(t) from delivery.%I t where lower(t.code)=''oto'' limit 1', tbl) into carrier_row;
    else
      execute format('select to_jsonb(t) from delivery.%I t where t.name ilike ''%%oto%%'' limit 1', tbl) into carrier_row;
    end if;
  end if;
  select config into extra from delivery.carrier_extra_config where code='oto';
  return jsonb_build_object('carrier', coalesce(carrier_row,'{}'::jsonb),
                            'config', coalesce(extra,'{}'::jsonb));
end; $$;
revoke all on function public.delivery_oto_setup(uuid) from public, anon;
grant execute on function public.delivery_oto_setup(uuid) to authenticated;

create or replace function public.delivery_oto_config_save(actor uuid, p_config jsonb)
returns jsonb language plpgsql security definer set search_path = delivery, public as $$
begin
  if not public.delivery_oto_actor_ok(actor, array['admin']) then
    raise exception 'غير مصرح' using errcode='42501';
  end if;
  insert into delivery.carrier_extra_config(code,config,updated_by,updated_at)
  values ('oto', coalesce(p_config,'{}'::jsonb), actor, now())
  on conflict (code) do update set config=excluded.config, updated_by=actor, updated_at=now();
  return jsonb_build_object('ok',true,'config',p_config);
end; $$;
revoke all on function public.delivery_oto_config_save(uuid,jsonb) from public, anon;
grant execute on function public.delivery_oto_config_save(uuid,jsonb) to authenticated;

-- الإعدادات الإضافية غير السرية لعرضها في نموذج الإعدادات.
create or replace function public.delivery_oto_config(actor uuid)
returns jsonb language plpgsql security definer set search_path = delivery, public as $$
declare extra jsonb;
begin
  if not public.delivery_oto_actor_ok(actor, array['admin','branch_manager','shipping_staff','warehouse','courier']) then
    raise exception 'غير مصرح' using errcode='42501';
  end if;
  select config into extra from delivery.carrier_extra_config where code='oto';
  return jsonb_build_object('config', coalesce(extra,'{}'::jsonb));
end; $$;
revoke all on function public.delivery_oto_config(uuid) from public, anon;
grant execute on function public.delivery_oto_config(uuid) to authenticated;

-- حجز الإصدار: يمنع إصدار بوليصتين لنفس الطلب حتى مع الضغط المكرر.
create or replace function public.delivery_oto_reserve(actor uuid, p_order_id text, p_order_data jsonb)
returns jsonb language plpgsql security definer set search_path = delivery, public as $$
declare row_data delivery.carrier_shipments%rowtype;
begin
  if not public.delivery_oto_actor_ok(actor, array['admin','branch_manager','shipping_staff']) then
    raise exception 'غير مصرح' using errcode='42501';
  end if;
  insert into delivery.carrier_shipments(order_id,carrier_code,state,order_data,created_by)
  values (p_order_id,'oto','reserved',p_order_data,actor)
  on conflict (order_id,carrier_code) do nothing
  returning * into row_data;
  if found then
    return jsonb_build_object('state','reserved','fresh',true);
  end if;
  select * into row_data from delivery.carrier_shipments
  where order_id=p_order_id and carrier_code='oto' for update;
  if row_data.state='rejected' then
    update delivery.carrier_shipments
    set state='reserved', error=null, order_data=p_order_data, updated_at=now()
    where order_id=p_order_id and carrier_code='oto';
    return jsonb_build_object('state','reserved','fresh',true);
  end if;
  return jsonb_build_object('state',row_data.state,'fresh',false,
    'tracking_number',row_data.tracking_number,'tracking_url',row_data.tracking_url,
    'label_url',row_data.label_url,
    'has_label', row_data.label_pdf_base64 is not null);
end; $$;
revoke all on function public.delivery_oto_reserve(uuid,text,jsonb) from public, anon;
grant execute on function public.delivery_oto_reserve(uuid,text,jsonb) to authenticated;

create or replace function public.delivery_oto_complete(actor uuid, p_order_id text, p_tracking text, p_url text, p_pdf text, p_label_url text)
returns jsonb language plpgsql security definer set search_path = delivery, public as $$
begin
  if not public.delivery_oto_actor_ok(actor, array['admin','branch_manager','shipping_staff']) then
    raise exception 'غير مصرح' using errcode='42501';
  end if;
  update delivery.carrier_shipments
  set state='created', tracking_number=p_tracking, tracking_url=p_url,
      label_pdf_base64=p_pdf, label_url=p_label_url, error=null, updated_at=now()
  where order_id=p_order_id and carrier_code='oto';
  if not found then raise exception 'حجز الإصدار غير موجود'; end if;
  return jsonb_build_object('ok',true,'tracking_number',p_tracking,'tracking_url',p_url,'label_url',p_label_url);
end; $$;
revoke all on function public.delivery_oto_complete(uuid,text,text,text,text,text) from public, anon;
grant execute on function public.delivery_oto_complete(uuid,text,text,text,text,text) to authenticated;

-- rejected = رفض واضح من OTO (يجوز إعادة المحاولة بعد الإصلاح)
-- unknown  = نتيجة غير مؤكدة (لا إعادة إصدار قبل التحقق من بوابة OTO)
create or replace function public.delivery_oto_mark(actor uuid, p_order_id text, p_state text, p_error text)
returns jsonb language plpgsql security definer set search_path = delivery, public as $$
begin
  if not public.delivery_oto_actor_ok(actor, array['admin','branch_manager','shipping_staff']) then
    raise exception 'غير مصرح' using errcode='42501';
  end if;
  if p_state not in ('rejected','unknown') then raise exception 'حالة غير صالحة'; end if;
  update delivery.carrier_shipments
  set state=p_state, error=left(coalesce(p_error,''),500), updated_at=now()
  where order_id=p_order_id and carrier_code='oto' and state='reserved';
  return jsonb_build_object('ok',true,'state',p_state);
end; $$;
revoke all on function public.delivery_oto_mark(uuid,text,text,text) from public, anon;
grant execute on function public.delivery_oto_mark(uuid,text,text,text) to authenticated;

-- نفس دالة الشحنات العامة مع رابط البوليصة (تستبدل نسخة ملف iMile إن وُجدت).
create or replace function public.delivery_carrier_shipments(actor uuid)
returns jsonb language plpgsql security definer set search_path = delivery, public as $$
declare result jsonb;
begin
  if not public.delivery_oto_actor_ok(actor, array['admin','branch_manager','shipping_staff','warehouse','courier']) then
    raise exception 'غير مصرح' using errcode='42501';
  end if;
  select coalesce(jsonb_agg(jsonb_build_object(
    'order_id',order_id,'carrier_code',carrier_code,'state',state,
    'tracking_number',tracking_number,'tracking_url',tracking_url,
    'label_url',label_url,
    'has_label',label_pdf_base64 is not null,'updated_at',updated_at)
    order by updated_at desc),'[]'::jsonb)
  into result from delivery.carrier_shipments;
  return jsonb_build_object('shipments',result);
end; $$;
revoke all on function public.delivery_carrier_shipments(uuid) from public, anon;
grant execute on function public.delivery_carrier_shipments(uuid) to authenticated;

create or replace function public.delivery_oto_label(actor uuid, p_order_id text)
returns jsonb language plpgsql security definer set search_path = delivery, public as $$
declare row_data delivery.carrier_shipments%rowtype;
begin
  if not public.delivery_oto_actor_ok(actor, array['admin','branch_manager','shipping_staff']) then
    raise exception 'غير مصرح' using errcode='42501';
  end if;
  select * into row_data from delivery.carrier_shipments
  where order_id=p_order_id and carrier_code='oto' and state='created';
  if not found or (row_data.label_pdf_base64 is null and row_data.label_url is null) then
    raise exception 'لا توجد بوليصة OTO محفوظة لهذا الطلب';
  end if;
  return jsonb_build_object('tracking_number',row_data.tracking_number,
    'tracking_url',row_data.tracking_url,'label_url',row_data.label_url,
    'pdf_base64',row_data.label_pdf_base64);
end; $$;
revoke all on function public.delivery_oto_label(uuid,text) from public, anon;
grant execute on function public.delivery_oto_label(uuid,text) to authenticated;
