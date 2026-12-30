-- توصيل دخون المراد: إدارة المستخدمين والفروع
-- يُنفَّذ مرة واحدة في Supabase SQL Editor (لم يُنفَّذ تلقائياً).
-- يضيف RPC إدارية delivery_admin تتحقق أن المنفذ مدير مفعّل في delivery.profiles،
-- وتدعم: list_users / save_user / delete_user / save_branch / delete_branch.
-- ملاحظة: إضافة مستخدم تتطلب أن يكون قد أنشأ حسابه أولاً من صفحة الدخول
-- (إنشاء حساب جديد) بنفس الإيميل؛ هنا يُفعَّل ملفه وتُضبط صلاحيته.
-- الدخول الحالي في delivery_backend للمدير فقط؛ بقية الأدوار تُحفظ الآن
-- وتحتاج سياسات دخول منفصلة قبل أن يستطيع أصحابها تسجيل الدخول.

alter table delivery.profiles add column if not exists name text;
alter table delivery.profiles add column if not exists email text;

create or replace function public.delivery_admin(actor uuid, op text, payload jsonb)
returns jsonb
language plpgsql
security definer
set search_path = delivery, public, auth
as $$
declare
  target_id uuid;
  result jsonb;
begin
  if actor is null or actor <> auth.uid() then
    raise exception 'غير مصرح' using errcode = '42501';
  end if;
  if not exists (
    select 1 from delivery.profiles
    where user_id = actor and role = 'admin' and enabled = true
  ) then
    raise exception 'غير مصرح' using errcode = '42501';
  end if;

  if op = 'list_users' then
    select coalesce(jsonb_agg(jsonb_build_object(
      'id', p.user_id,
      'name', coalesce(p.name, ''),
      'email', coalesce(u.email, p.email, ''),
      'role', p.role,
      'enabled', p.enabled
    ) order by p.name), '[]'::jsonb)
    into result
    from delivery.profiles p
    left join auth.users u on u.id = p.user_id;
    return jsonb_build_object('users', result);

  elsif op = 'save_user' then
    select id into target_id from auth.users
    where lower(email) = lower(payload->>'email') limit 1;
    if target_id is null then
      raise exception 'هذا الإيميل لم ينشئ حساباً بعد؛ اطلب منه إنشاء حساب جديد من صفحة الدخول أولاً';
    end if;
    insert into delivery.profiles (user_id, name, email, role, enabled)
    values (target_id, payload->>'name', payload->>'email', payload->>'role',
            coalesce((payload->>'enabled')::boolean, true))
    on conflict (user_id) do update
      set name = excluded.name, email = excluded.email,
          role = excluded.role, enabled = excluded.enabled;
    return jsonb_build_object('ok', true, 'id', target_id);

  elsif op = 'delete_user' then
    if (payload->>'id')::uuid = actor then
      raise exception 'لا يمكنك حذف حسابك أنت';
    end if;
    delete from delivery.profiles where user_id = (payload->>'id')::uuid;
    return jsonb_build_object('ok', true);

  elsif op = 'save_branch' then
    if coalesce(payload->>'id', '') = '' then
      insert into delivery.branches (name, city)
      values (payload->>'name', payload->>'city')
      returning to_jsonb(delivery.branches.*) into result;
    else
      update delivery.branches
      set name = payload->>'name', city = payload->>'city'
      where id::text = payload->>'id'
      returning to_jsonb(delivery.branches.*) into result;
      if result is null then
        raise exception 'الفرع غير موجود';
      end if;
    end if;
    return jsonb_build_object('ok', true, 'branch', result);

  elsif op = 'delete_branch' then
    delete from delivery.branches where id::text = payload->>'id';
    if not found then
      raise exception 'الفرع غير موجود';
    end if;
    return jsonb_build_object('ok', true);
  end if;

  raise exception 'عملية غير متاحة';
end;
$$;

revoke all on function public.delivery_admin(uuid, text, jsonb) from public, anon;
grant execute on function public.delivery_admin(uuid, text, jsonb) to authenticated;

-- دخول أي مستخدم مفعّل حسب صلاحيته (لا المدير فقط):
create or replace function public.delivery_access(actor uuid)
returns jsonb language plpgsql security definer set search_path = delivery, public, auth as $$
declare result jsonb;
begin
  if actor is null or actor <> auth.uid() then raise exception 'غير مصرح' using errcode='42501'; end if;
  select jsonb_build_object('id',p.user_id,'name',coalesce(p.name,''),'email',coalesce(u.email,p.email,''),'role',p.role,'enabled',p.enabled)
  into result from delivery.profiles p left join auth.users u on u.id=p.user_id
  where p.user_id=actor and p.enabled=true;
  if result is null then raise exception 'الحساب غير مفعّل بعد؛ اطلب من المدير تفعيله' using errcode='42501'; end if;
  return result;
end; $$;
revoke all on function public.delivery_access(uuid) from public, anon;
grant execute on function public.delivery_access(uuid) to authenticated;

-- توسيع فحص delivery_backend من admin فقط إلى أي دور مفعّل، مع نسخة احتياطية
-- من تعريف الدالة الأصلي. حدود الصلاحيات (من يعدّل الإعدادات/الشركات/المستخدمين)
-- يفرضها خادم التطبيق api/delivery.js حسب الدور.
create table if not exists delivery.function_backup(name text, definition text, saved_at timestamptz default now());
do $$
declare def text; new_def text;
begin
  select pg_get_functiondef(p.oid) into def from pg_proc p
  join pg_namespace n on n.oid=p.pronamespace
  where n.nspname='public' and p.proname='delivery_backend' limit 1;
  if def is null then raise notice 'delivery_backend غير موجودة؛ لم يُغيَّر شيء'; return; end if;
  insert into delivery.function_backup(name,definition) values ('delivery_backend',def);
  new_def := regexp_replace(def, 'role\s*=\s*''admin''', 'role in (''admin'',''branch_manager'',''shipping_staff'',''warehouse'',''courier'')', 'g');
  new_def := regexp_replace(new_def, 'role\s*<>\s*''admin''', 'role not in (''admin'',''branch_manager'',''shipping_staff'',''warehouse'',''courier'')', 'g');
  if new_def = def then
    raise notice 'لم يُعثر على فحص role=admin في delivery_backend؛ راجع تعريفها يدوياً ولم يُغيَّر شيء';
  else
    execute new_def;
    raise notice 'تم توسيع دخول delivery_backend للأدوار المفعّلة';
  end if;
end $$;
