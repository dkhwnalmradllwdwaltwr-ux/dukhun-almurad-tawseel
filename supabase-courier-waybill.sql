-- توصيل دخون المراد: رابط بوليصة المندوب وحالات الطلب
-- يُنفَّذ مرة واحدة في Supabase SQL Editor بعد supabase-admin-users-branches.sql.
-- المدير ينشئ رابطاً خاصاً لكل طلب (رمز عشوائي يُحفظ تجزئته فقط)،
-- والمندوب يفتح الرابط دون تسجيل دخول فيرى البوليصة كاملة وعنوان العميل
-- وبيانات الطلب، ويؤشّر: تم استلامه ثم تم تسليمه أو تم رفضه،
-- وتنعكس الحالة عند المدير في قائمة الطلبات.

create extension if not exists pgcrypto with schema extensions;

create table if not exists delivery.courier_links(
  token_hash text primary key,
  order_id text not null,
  order_data jsonb not null,
  status text not null default 'جديد',
  created_by uuid,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '30 days',
  status_at timestamptz
);
create index if not exists courier_links_order_idx on delivery.courier_links(order_id, created_at desc);
alter table delivery.courier_links enable row level security;

create or replace function public.delivery_courier_link_create(actor uuid, p_order_id text, p_order_data jsonb)
returns jsonb language plpgsql security definer set search_path = delivery, public, extensions as $$
declare token text;
begin
  if actor is null or actor <> auth.uid() then raise exception 'غير مصرح' using errcode='42501'; end if;
  if not exists (select 1 from delivery.profiles where user_id=actor and enabled=true
                 and role in ('admin','branch_manager','shipping_staff')) then
    raise exception 'غير مصرح' using errcode='42501';
  end if;
  if coalesce(p_order_id,'')='' or p_order_data is null then raise exception 'بيانات الطلب ناقصة'; end if;
  token := encode(extensions.gen_random_bytes(32),'hex');
  insert into delivery.courier_links(token_hash,order_id,order_data,status,created_by)
  values (encode(extensions.digest(token,'sha256'),'hex'), p_order_id, p_order_data,
          coalesce(p_order_data->>'status','جديد'), actor);
  return jsonb_build_object('token',token);
end; $$;
revoke all on function public.delivery_courier_link_create(uuid,text,jsonb) from public, anon;
grant execute on function public.delivery_courier_link_create(uuid,text,jsonb) to authenticated;

create or replace function public.delivery_courier_waybill(p_token text)
returns jsonb language plpgsql security definer set search_path = delivery, public, extensions as $$
declare row_data delivery.courier_links%rowtype;
begin
  select * into row_data from delivery.courier_links
  where token_hash=encode(extensions.digest(coalesce(p_token,''),'sha256'),'hex')
    and expires_at>now();
  if not found then raise exception 'رابط البوليصة غير صالح أو منتهٍ' using errcode='42501'; end if;
  return jsonb_build_object('order', row_data.order_data || jsonb_build_object('status',row_data.status),
                            'status', row_data.status, 'status_at', row_data.status_at);
end; $$;
revoke all on function public.delivery_courier_waybill(text) from public;
grant execute on function public.delivery_courier_waybill(text) to anon, authenticated;

create or replace function public.delivery_courier_set_status(p_token text, p_status text)
returns jsonb language plpgsql security definer set search_path = delivery, public, extensions as $$
declare row_data delivery.courier_links%rowtype;
begin
  if p_status not in ('تم استلامه','تم تسليمه','تم رفضه') then raise exception 'حالة غير صالحة'; end if;
  select * into row_data from delivery.courier_links
  where token_hash=encode(extensions.digest(coalesce(p_token,''),'sha256'),'hex')
    and expires_at>now() for update;
  if not found then raise exception 'رابط البوليصة غير صالح أو منتهٍ' using errcode='42501'; end if;
  if row_data.status = p_status then
    return jsonb_build_object('ok',true,'status',row_data.status,'status_at',row_data.status_at);
  end if;
  if p_status='تم استلامه' and row_data.status not in ('جديد','قيد التوصيل') then
    raise exception 'لا يمكن تأشير الاستلام بعد إغلاق الطلب';
  end if;
  if p_status in ('تم تسليمه','تم رفضه') and row_data.status <> 'تم استلامه' then
    raise exception 'أشّر «تم استلامه» أولاً';
  end if;
  update delivery.courier_links
  set status=p_status, status_at=now(),
      order_data=order_data || jsonb_build_object('status',p_status)
  where token_hash=row_data.token_hash
  returning * into row_data;
  return jsonb_build_object('ok',true,'status',row_data.status,'status_at',row_data.status_at);
end; $$;
revoke all on function public.delivery_courier_set_status(text,text) from public;
grant execute on function public.delivery_courier_set_status(text,text) to anon, authenticated;

create or replace function public.delivery_courier_statuses(actor uuid)
returns jsonb language plpgsql security definer set search_path = delivery, public, extensions as $$
declare result jsonb;
begin
  if actor is null or actor <> auth.uid() then raise exception 'غير مصرح' using errcode='42501'; end if;
  if not exists (select 1 from delivery.profiles where user_id=actor and enabled=true) then
    raise exception 'غير مصرح' using errcode='42501';
  end if;
  select coalesce(jsonb_agg(jsonb_build_object('id',order_id,'status',status,'status_at',status_at)),'[]'::jsonb)
  into result
  from (select distinct on (order_id) order_id,status,status_at
        from delivery.courier_links order by order_id, created_at desc) latest;
  return jsonb_build_object('statuses',result);
end; $$;
revoke all on function public.delivery_courier_statuses(uuid) from public, anon;
grant execute on function public.delivery_courier_statuses(uuid) to authenticated;
