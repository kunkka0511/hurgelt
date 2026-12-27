-- Од хүргэлт: бүх migration нэг дор (SQL Editor-т бүтнээр нь буулгаад Run)

-- ===== 20261126000000_init.sql =====
-- =====================================================================
-- Хүргэлт хянах систем — Supabase схем
-- Хэрэглэгчийн төрөл: admin (дэлгүүр), courier (курьер), anon (хэрэглэгч — токеноор)
-- =====================================================================

-- ---------- Төрлүүд ----------
do $$ begin
  create type public.order_status as enum
    ('created', 'left_warehouse', 'in_transit', 'approaching', 'delivered', 'cancelled');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.user_role as enum ('admin', 'courier');
exception when duplicate_object then null; end $$;

-- ---------- Туслах функцууд ----------
-- Захиалгын код: ZM-XXXXXXX (андуурагдах 0/O/1/I үсэггүй, 31^7 ≈ 27 тэрбум хувилбар)
create or replace function public.gen_order_code()
returns text language plpgsql volatile as $$
declare
  alphabet constant text := '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
  b bytea := uuid_send(gen_random_uuid());
  out text := 'ZM-';
begin
  for i in 0..6 loop
    out := out || substr(alphabet, (get_byte(b, i) % 31) + 1, 1);
  end loop;
  return out;
end $$;

-- Нэвтрэхгүйгээр нээгддэг линкийн токен (122 бит санамсаргүй)
create or replace function public.gen_tracking_token()
returns text language sql volatile as $$
  select replace(gen_random_uuid()::text, '-', '') || substr(replace(gen_random_uuid()::text, '-', ''), 1, 8)
$$;

-- Хоёр цэгийн хоорондох зай (км)
create or replace function public.haversine_km(lat1 double precision, lng1 double precision,
                                               lat2 double precision, lng2 double precision)
returns double precision language sql immutable as $$
  select 2 * 6371 * asin(sqrt(
    power(sin(radians(lat2 - lat1) / 2), 2) +
    cos(radians(lat1)) * cos(radians(lat2)) * power(sin(radians(lng2 - lng1) / 2), 2)
  ))
$$;

create or replace function public.status_rank(s public.order_status)
returns int language sql immutable as $$
  select case s
    when 'created' then 0 when 'left_warehouse' then 1 when 'in_transit' then 2
    when 'approaching' then 3 when 'delivered' then 4 else 9 end
$$;

create or replace function public.ub_today()
returns date language sql stable as $$
  select (now() at time zone 'Asia/Ulaanbaatar')::date
$$;

-- ---------- Хүснэгтүүд ----------
create table if not exists public.profiles (
  id            uuid primary key references auth.users (id) on delete cascade,
  role          public.user_role,                -- null = эрхгүй
  full_name     text not null default '',
  phone         text,
  vehicle       text,                            -- жишээ: "Toyota Prius, цагаан"
  plate         text,                            -- улсын дугаар: "1234 УБА"
  is_active     boolean not null default true,
  last_lat      double precision,
  last_lng      double precision,
  last_heading  real,
  last_speed    real,                            -- м/с
  last_accuracy real,
  last_seen_at  timestamptz,
  created_at    timestamptz not null default now()
);

create table if not exists public.orders (
  id                      uuid primary key default gen_random_uuid(),
  code                    text not null unique default public.gen_order_code(),
  tracking_token          text not null unique default public.gen_tracking_token(),
  customer_name           text not null,
  customer_phone          text not null check (customer_phone ~ '^[0-9]{8}$'),
  district                text,
  khoroo                  int check (khoroo between 1 and 60),
  address_detail          text,
  w3w                     text,
  dest_lat                double precision not null check (dest_lat between 41 and 52.5),
  dest_lng                double precision not null check (dest_lng between 87 and 120),
  items                   text,
  note                    text,
  total_amount            numeric(12, 0) not null default 0,
  cash_due                numeric(12, 0) not null default 0,
  status                  public.order_status not null default 'created',
  courier_id              uuid references public.profiles (id) on delete set null,
  route_seq               int,
  delivery_date           date not null default public.ub_today(),
  recipient_name          text,
  proof_photo_path        text,
  signature_path          text,
  cash_collected          boolean not null default false,
  cash_amount             numeric(12, 0),
  cash_note               text,
  sms_sent_at             timestamptz,
  approaching_notified_at timestamptz,
  left_warehouse_at       timestamptz,
  delivered_at            timestamptz,
  created_by              uuid default auth.uid(),
  created_at              timestamptz not null default now(),
  updated_at              timestamptz not null default now()
);
create index if not exists orders_courier_date_idx on public.orders (courier_id, delivery_date);
create index if not exists orders_date_idx on public.orders (delivery_date);
create index if not exists orders_phone_idx on public.orders (customer_phone);

create table if not exists public.order_events (
  id         bigint generated always as identity primary key,
  order_id   uuid not null references public.orders (id) on delete cascade,
  status     public.order_status not null,
  note       text,
  actor      uuid,
  lat        double precision,
  lng        double precision,
  created_at timestamptz not null default now()
);
create index if not exists order_events_order_idx on public.order_events (order_id, created_at);

create table if not exists public.courier_locations (
  id          bigint generated always as identity primary key,
  courier_id  uuid not null references public.profiles (id) on delete cascade,
  lat         double precision not null,
  lng         double precision not null,
  heading     real,
  speed       real,
  accuracy    real,
  recorded_at timestamptz not null default now()
);
create index if not exists courier_locations_idx on public.courier_locations (courier_id, recorded_at desc);

-- Web push захиалагч (зөвхөн service role хандана)
create table if not exists public.push_subscriptions (
  id         uuid primary key default gen_random_uuid(),
  order_id   uuid not null references public.orders (id) on delete cascade,
  endpoint   text not null,
  p256dh     text not null,
  auth       text not null,
  created_at timestamptz not null default now(),
  unique (order_id, endpoint)
);

-- ---------- Эрхийн туслах ----------
create or replace function public.my_role()
returns public.user_role language sql stable security definer set search_path = public as $$
  select role from public.profiles where id = auth.uid() and is_active
$$;

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(public.my_role() = 'admin', false)
$$;

-- auth.users → profiles. Үүрэг зөвхөн app_metadata-аас (хэрэглэгч өөрөө өөрчилж чадахгүй)
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, role, full_name, phone)
  values (
    new.id,
    case new.raw_app_meta_data ->> 'role'
      when 'admin' then 'admin'::public.user_role
      when 'courier' then 'courier'::public.user_role
      else null end,
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    new.raw_user_meta_data ->> 'phone'
  )
  on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users for each row execute function public.handle_new_user();

-- ---------- Бодит цагийн broadcast (нийтийн суваг: track:<token>) ----------
-- Токен нь 40 тэмдэгт санамсаргүй тул сувгийн нэрийг мэдэх хүн л сонсоно.
create or replace function public.broadcast_track(p_token text, p_event text, p_payload jsonb)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform realtime.send(p_payload, p_event, 'track:' || p_token, false);
exception when others then
  -- Realtime алдаа нь захиалгын гүйлгээг унагах ёсгүй
  raise warning 'broadcast_track failed: %', sqlerrm;
end $$;

-- ---------- Захиалгын триггерүүд ----------
create or replace function public.orders_before_write()
returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  if tg_op = 'UPDATE' and new.status is distinct from old.status then
    if public.status_rank(new.status) between 1 and 4 and new.left_warehouse_at is null then
      new.left_warehouse_at := now();
    end if;
    if new.status = 'delivered' then
      new.delivered_at := coalesce(new.delivered_at, now());
    end if;
  end if;
  return new;
end $$;

drop trigger if exists orders_before_write on public.orders;
create trigger orders_before_write before insert or update on public.orders
  for each row execute function public.orders_before_write();

create or replace function public.orders_after_write()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  c record;
begin
  if tg_op = 'INSERT' or new.status is distinct from old.status then
    select last_lat, last_lng into c from public.profiles where id = new.courier_id;
    insert into public.order_events (order_id, status, actor, lat, lng)
    values (new.id, new.status, auth.uid(), c.last_lat, c.last_lng);
  end if;

  if tg_op = 'UPDATE' and (
       new.status is distinct from old.status
    or new.courier_id is distinct from old.courier_id
    or new.dest_lat is distinct from old.dest_lat
    or new.dest_lng is distinct from old.dest_lng) then
    perform public.broadcast_track(new.tracking_token, 'update',
      jsonb_build_object('status', new.status, 'at', now()));
  end if;
  return null;
end $$;

drop trigger if exists orders_after_write on public.orders;
create trigger orders_after_write after insert or update on public.orders
  for each row execute function public.orders_after_write();

-- ---------- RPC: нийтийн (anon) ----------
-- Захиалгын кодоор токен олох
create or replace function public.find_order_by_code(p_code text)
returns text language sql stable security definer set search_path = public as $$
  select tracking_token from public.orders
  where code = upper(regexp_replace(trim(p_code), '^(ZM)?-?', 'ZM-', 'i'))
  limit 1
$$;

-- Хянах хуудасны мэдээлэл (линк нээгдэхэд)
create or replace function public.get_tracking(p_token text)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  o public.orders;
  p public.profiles;
  show_location boolean;
begin
  if p_token is null or length(p_token) < 20 then return null; end if;
  select * into o from public.orders where tracking_token = p_token;
  if not found then return null; end if;
  if o.courier_id is not null then
    select * into p from public.profiles where id = o.courier_id;
  end if;
  show_location := o.status in ('left_warehouse', 'in_transit', 'approaching');

  return jsonb_build_object(
    'code', o.code,
    'status', o.status,
    'customer_name', split_part(o.customer_name, ' ', 1),
    'district', o.district,
    'khoroo', o.khoroo,
    'address_detail', o.address_detail,
    'w3w', o.w3w,
    'dest', jsonb_build_object('lat', o.dest_lat, 'lng', o.dest_lng),
    'items', o.items,
    'cash_due', o.cash_due,
    'delivery_date', o.delivery_date,
    'delivered_at', o.delivered_at,
    'created_at', o.created_at,
    'events', coalesce((
      select jsonb_agg(jsonb_build_object('status', e.status, 'at', e.created_at) order by e.created_at)
      from public.order_events e where e.order_id = o.id), '[]'::jsonb),
    'courier', case when p.id is null then null else jsonb_build_object(
      'name', p.full_name,
      'phone', p.phone,
      'vehicle', p.vehicle,
      'plate', p.plate,
      'location', case when show_location and p.last_lat is not null then jsonb_build_object(
        'lat', p.last_lat, 'lng', p.last_lng, 'heading', p.last_heading,
        'speed', p.last_speed, 'at', p.last_seen_at) else null end
    ) end
  );
end $$;

-- ---------- RPC: курьер ----------
-- Байршил илгээх (10 секунд тутам). Ойртсон захиалгуудыг автоматаар "Ойртож байна" болгоно.
create or replace function public.push_location(
  p_lat double precision, p_lng double precision,
  p_heading real default null, p_speed real default null, p_accuracy real default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  approach_km constant double precision := 1.0;
  me uuid := auth.uid();
  o record;
  flipped uuid[] := '{}';
  payload jsonb;
begin
  if public.my_role() is distinct from 'courier' then
    raise exception 'Зөвхөн курьер байршил илгээнэ' using errcode = '42501';
  end if;
  if p_lat is null or p_lng is null or p_lat not between 41 and 52.5 or p_lng not between 87 and 120 then
    raise exception 'Монголын нутаг дэвсгэрээс гадуур байршил' using errcode = '22023';
  end if;

  insert into public.courier_locations (courier_id, lat, lng, heading, speed, accuracy)
  values (me, p_lat, p_lng, p_heading, p_speed, p_accuracy);

  update public.profiles
     set last_lat = p_lat, last_lng = p_lng, last_heading = p_heading,
         last_speed = p_speed, last_accuracy = p_accuracy, last_seen_at = now()
   where id = me;

  payload := jsonb_build_object('lat', p_lat, 'lng', p_lng, 'heading', p_heading,
                                'speed', p_speed, 'at', now());

  for o in
    select id, tracking_token, status, dest_lat, dest_lng from public.orders
    where courier_id = me and status in ('left_warehouse', 'in_transit', 'approaching')
  loop
    perform public.broadcast_track(o.tracking_token, 'location', payload);
    if o.status in ('left_warehouse', 'in_transit')
       and public.haversine_km(p_lat, p_lng, o.dest_lat, o.dest_lng) <= approach_km then
      update public.orders set status = 'approaching' where id = o.id;
      flipped := flipped || o.id;
    end if;
  end loop;

  return jsonb_build_object('approaching', to_jsonb(flipped));
end $$;

-- Статус солих (курьер зөвхөн урагш, админ дурын)
create or replace function public.set_order_status(p_order uuid, p_status public.order_status, p_note text default null)
returns public.orders language plpgsql security definer set search_path = public as $$
declare
  o public.orders;
begin
  select * into o from public.orders where id = p_order for update;
  if not found then raise exception 'Захиалга олдсонгүй' using errcode = 'P0002'; end if;

  if public.is_admin() then
    null;
  elsif public.my_role() = 'courier' and o.courier_id = auth.uid() then
    if p_status in ('delivered', 'cancelled', 'created') then
      raise exception 'Энэ статусыг курьер тохируулах боломжгүй' using errcode = '42501';
    end if;
    if o.status in ('delivered', 'cancelled') then
      raise exception 'Дууссан захиалга' using errcode = '22023';
    end if;
    if public.status_rank(p_status) <= public.status_rank(o.status) then
      raise exception 'Статусыг зөвхөн урагш шилжүүлнэ' using errcode = '22023';
    end if;
  else
    raise exception 'Эрх хүрэхгүй' using errcode = '42501';
  end if;

  update public.orders set status = p_status where id = p_order returning * into o;
  if p_note is not null then
    update public.order_events set note = p_note
     where id = (select max(id) from public.order_events where order_id = p_order);
  end if;
  return o;
end $$;

-- Хүлээлгэн өгөх: зураг/гарын үсэг + бэлэн мөнгө
create or replace function public.complete_delivery(
  p_order uuid,
  p_photo_path text,
  p_signature_path text,
  p_recipient_name text default null,
  p_cash_collected boolean default false,
  p_cash_amount numeric default null,
  p_cash_note text default null)
returns public.orders language plpgsql security definer set search_path = public as $$
declare
  o public.orders;
begin
  select * into o from public.orders where id = p_order for update;
  if not found then raise exception 'Захиалга олдсонгүй' using errcode = 'P0002'; end if;
  if not coalesce(public.is_admin() or (public.my_role() = 'courier' and o.courier_id = auth.uid()), false) then
    raise exception 'Эрх хүрэхгүй' using errcode = '42501';
  end if;
  if o.status in ('delivered', 'cancelled') then
    raise exception 'Дууссан захиалга' using errcode = '22023';
  end if;
  if coalesce(p_photo_path, '') = '' and coalesce(p_signature_path, '') = '' then
    raise exception 'Зураг эсвэл гарын үсэг шаардлагатай' using errcode = '22023';
  end if;
  if o.cash_due > 0 and not p_cash_collected then
    if coalesce(p_cash_note, '') = '' then
      raise exception 'Бэлэн мөнгө аваагүй бол шалтгааныг тэмдэглэнэ үү' using errcode = '22023';
    end if;
  end if;

  update public.orders
     set status = 'delivered',
         proof_photo_path = nullif(p_photo_path, ''),
         signature_path = nullif(p_signature_path, ''),
         recipient_name = p_recipient_name,
         cash_collected = coalesce(p_cash_collected, false),
         cash_amount = case when p_cash_collected then coalesce(p_cash_amount, o.cash_due) else null end,
         cash_note = p_cash_note
   where id = p_order
  returning * into o;
  return o;
end $$;

-- ---------- RPC: админ ----------
create or replace function public.daily_report(p_date date)
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then
    raise exception 'Эрх хүрэхгүй' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'date', p_date,
    'by_status', coalesce((
      select jsonb_object_agg(status, n) from (
        select status, count(*) n from public.orders where delivery_date = p_date group by status) s), '{}'::jsonb),
    'total', (select count(*) from public.orders where delivery_date = p_date),
    'total_amount', (select coalesce(sum(total_amount), 0) from public.orders where delivery_date = p_date and status <> 'cancelled'),
    'cash_due', (select coalesce(sum(cash_due), 0) from public.orders where delivery_date = p_date and status <> 'cancelled'),
    'cash_collected', (select coalesce(sum(cash_amount), 0) from public.orders where delivery_date = p_date and cash_collected),
    'avg_minutes', (select round(avg(extract(epoch from delivered_at - left_warehouse_at) / 60)::numeric, 0)
                    from public.orders where delivery_date = p_date and status = 'delivered' and left_warehouse_at is not null),
    'couriers', coalesce((
      select jsonb_agg(row_to_json(c) order by c.delivered desc) from (
        select p.id, p.full_name, p.plate,
               count(o.*) as assigned,
               count(o.*) filter (where o.status = 'delivered') as delivered,
               count(o.*) filter (where o.status in ('left_warehouse', 'in_transit', 'approaching')) as active,
               coalesce(sum(o.cash_amount) filter (where o.cash_collected), 0) as cash_collected,
               coalesce(sum(o.cash_due) filter (where o.status <> 'cancelled'), 0) as cash_due,
               round(avg(extract(epoch from o.delivered_at - o.left_warehouse_at) / 60)
                     filter (where o.status = 'delivered' and o.left_warehouse_at is not null)::numeric, 0) as avg_minutes,
               round(coalesce((
                 select sum(public.haversine_km(l.lat, l.lng, l.lat2, l.lng2)) from (
                   select lat, lng, lead(lat) over w as lat2, lead(lng) over w as lng2
                   from public.courier_locations
                   where courier_id = p.id
                     and (recorded_at at time zone 'Asia/Ulaanbaatar')::date = p_date
                   window w as (order by recorded_at)) l
                 where l.lat2 is not null), 0)::numeric, 1) as km
        from public.profiles p
        left join public.orders o on o.courier_id = p.id and o.delivery_date = p_date
        where p.role = 'courier'
        group by p.id) c), '[]'::jsonb)
  );
end $$;

-- ---------- RLS ----------
alter table public.profiles enable row level security;
alter table public.orders enable row level security;
alter table public.order_events enable row level security;
alter table public.courier_locations enable row level security;
alter table public.push_subscriptions enable row level security;

drop policy if exists profiles_select on public.profiles;
create policy profiles_select on public.profiles for select to authenticated
  using (id = auth.uid() or public.is_admin());
drop policy if exists profiles_admin_update on public.profiles;
create policy profiles_admin_update on public.profiles for update to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists orders_select on public.orders;
create policy orders_select on public.orders for select to authenticated
  using (public.is_admin() or courier_id = auth.uid());
drop policy if exists orders_admin_insert on public.orders;
create policy orders_admin_insert on public.orders for insert to authenticated
  with check (public.is_admin());
drop policy if exists orders_admin_update on public.orders;
create policy orders_admin_update on public.orders for update to authenticated
  using (public.is_admin()) with check (public.is_admin());
drop policy if exists orders_admin_delete on public.orders;
create policy orders_admin_delete on public.orders for delete to authenticated
  using (public.is_admin());

drop policy if exists events_select on public.order_events;
create policy events_select on public.order_events for select to authenticated
  using (public.is_admin() or exists (
    select 1 from public.orders o where o.id = order_id and o.courier_id = auth.uid()));

drop policy if exists locations_select on public.courier_locations;
create policy locations_select on public.courier_locations for select to authenticated
  using (public.is_admin() or courier_id = auth.uid());

-- ---------- Эрх (grants) ----------
revoke execute on function public.push_location(double precision, double precision, real, real, real) from public, anon;
revoke execute on function public.set_order_status(uuid, public.order_status, text) from public, anon;
revoke execute on function public.complete_delivery(uuid, text, text, text, boolean, numeric, text) from public, anon;
revoke execute on function public.daily_report(date) from public, anon;
revoke execute on function public.broadcast_track(text, text, jsonb) from public, anon, authenticated;
grant execute on function public.push_location(double precision, double precision, real, real, real) to authenticated;
grant execute on function public.set_order_status(uuid, public.order_status, text) to authenticated;
grant execute on function public.complete_delivery(uuid, text, text, text, boolean, numeric, text) to authenticated;
grant execute on function public.daily_report(date) to authenticated;
grant execute on function public.get_tracking(text) to anon, authenticated;
grant execute on function public.find_order_by_code(text) to anon, authenticated;

-- ---------- Storage: хүлээлгэн өгсөн зураг, гарын үсэг ----------
-- Зам: proofs/<order_id>/<файл>
insert into storage.buckets (id, name, public)
values ('proofs', 'proofs', false)
on conflict (id) do nothing;

drop policy if exists proofs_insert on storage.objects;
create policy proofs_insert on storage.objects for insert to authenticated
  with check (
    bucket_id = 'proofs' and (
      public.is_admin() or exists (
        select 1 from public.orders o
        where o.id::text = (storage.foldername(name))[1] and o.courier_id = auth.uid())));

drop policy if exists proofs_select on storage.objects;
create policy proofs_select on storage.objects for select to authenticated
  using (
    bucket_id = 'proofs' and (
      public.is_admin() or exists (
        select 1 from public.orders o
        where o.id::text = (storage.foldername(name))[1] and o.courier_id = auth.uid())));

-- ---------- Realtime: админы газрын зураг, курьерын жагсаалт ----------
do $$ begin
  if not exists (select 1 from pg_publication_tables
                 where pubname = 'supabase_realtime' and tablename = 'profiles' and schemaname = 'public') then
    alter publication supabase_realtime add table public.profiles;
  end if;
  if not exists (select 1 from pg_publication_tables
                 where pubname = 'supabase_realtime' and tablename = 'orders' and schemaname = 'public') then
    alter publication supabase_realtime add table public.orders;
  end if;
end $$;


-- ===== 20261129000000_api_permissions.sql =====
-- Explicit API privileges: new Supabase projects do not grant these automatically.
-- RLS still decides which rows each authenticated staff member can access.
begin;

grant usage on schema public to anon, authenticated, service_role;
revoke all on public.profiles, public.orders, public.order_events,
  public.courier_locations, public.push_subscriptions from anon, authenticated;
grant select, update on public.profiles to authenticated;
grant select, insert, update, delete on public.orders to authenticated;
grant select on public.order_events, public.courier_locations to authenticated;
grant all on public.profiles, public.orders, public.order_events,
  public.courier_locations, public.push_subscriptions to service_role;
grant usage, select on sequence public.order_events_id_seq,
  public.courier_locations_id_seq to service_role;

-- Deactivating a courier must also stop direct API reads and proof uploads.
drop policy if exists orders_select on public.orders;
create policy orders_select on public.orders for select to authenticated
  using (public.is_admin() or (public.my_role() = 'courier' and courier_id = auth.uid()));
drop policy if exists events_select on public.order_events;
create policy events_select on public.order_events for select to authenticated
  using (public.is_admin() or (public.my_role() = 'courier' and exists (
    select 1 from public.orders o where o.id = order_id and o.courier_id = auth.uid())));
drop policy if exists locations_select on public.courier_locations;
create policy locations_select on public.courier_locations for select to authenticated
  using (public.is_admin() or (public.my_role() = 'courier' and courier_id = auth.uid()));
drop policy if exists proofs_insert on storage.objects;
create policy proofs_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'proofs' and (public.is_admin() or (
    public.my_role() = 'courier' and exists (select 1 from public.orders o
      where o.id::text = (storage.foldername(name))[1] and o.courier_id = auth.uid()))));
drop policy if exists proofs_select on storage.objects;
create policy proofs_select on storage.objects for select to authenticated
  using (bucket_id = 'proofs' and (public.is_admin() or (
    public.my_role() = 'courier' and exists (select 1 from public.orders o
      where o.id::text = (storage.foldername(name))[1] and o.courier_id = auth.uid()))));

update storage.buckets set public = false, file_size_limit = 10485760,
  allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp']
  where id = 'proofs';

-- Code lookup goes through /api/lookup so its rate limit cannot be bypassed.
revoke execute on function public.find_order_by_code(text) from public, anon, authenticated;
grant execute on function public.find_order_by_code(text) to service_role;
grant execute on function public.get_tracking(text) to service_role;

-- Trigger entry points are not public RPCs.
revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.orders_before_write() from public, anon, authenticated;
revoke execute on function public.orders_after_write() from public, anon, authenticated;

alter function public.gen_order_code() set search_path = public;
alter function public.gen_tracking_token() set search_path = public;
alter function public.haversine_km(double precision, double precision, double precision, double precision) set search_path = public;
alter function public.status_rank(public.order_status) set search_path = public;
alter function public.ub_today() set search_path = public;
alter function public.orders_before_write() set search_path = public;

notify pgrst, 'reload schema';
commit;


-- ===== 20261130000000_products_note.sql =====
-- Захиалгын бүтээгдэхүүн (зураг, тоо, үнэ, жин) ба хэрэглэгчээс курьерт үлдээх тэмдэглэл.
begin;

-- products: [{ "name": "Ноолууран цамц", "qty": 1, "price": 185000, "image": "https://…", "weight_kg": 0.4 }]
alter table public.orders
  add column if not exists products jsonb not null default '[]'::jsonb,
  add column if not exists customer_note text,
  add column if not exists customer_note_at timestamptz;

do $$ begin
  alter table public.orders add constraint orders_products_is_array
    check (jsonb_typeof(products) = 'array' and jsonb_array_length(products) <= 50);
exception when duplicate_object then null; end $$;
do $$ begin
  alter table public.orders add constraint orders_customer_note_len
    check (customer_note is null or char_length(customer_note) <= 300);
exception when duplicate_object then null; end $$;

-- Бүтээгдэхүүний зураг: нийтэд харагдана (хянах линкэнд), зөвхөн админ байршуулна
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('products', 'products', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set public = true, file_size_limit = 5242880,
  allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp'];

drop policy if exists products_admin_insert on storage.objects;
create policy products_admin_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'products' and public.is_admin());
drop policy if exists products_admin_update on storage.objects;
create policy products_admin_update on storage.objects for update to authenticated
  using (bucket_id = 'products' and public.is_admin());
drop policy if exists products_admin_delete on storage.objects;
create policy products_admin_delete on storage.objects for delete to authenticated
  using (bucket_id = 'products' and public.is_admin());

-- Хэрэглэгч хянах линкээсээ курьерт тэмдэглэл үлдээнэ ("Хаалганы код 1234#")
create or replace function public.set_customer_note(p_token text, p_note text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  o public.orders;
  v_note text := nullif(btrim(coalesce(p_note, '')), '');
begin
  if p_token is null or length(p_token) < 20 then
    raise exception 'Захиалга олдсонгүй' using errcode = 'P0002';
  end if;
  if v_note is not null and char_length(v_note) > 300 then
    raise exception 'Тэмдэглэл 300 тэмдэгтээс хэтэрч болохгүй' using errcode = '22023';
  end if;
  select * into o from public.orders where tracking_token = p_token for update;
  if not found then raise exception 'Захиалга олдсонгүй' using errcode = 'P0002'; end if;
  if o.status in ('delivered', 'cancelled') then
    raise exception 'Дууссан захиалгад тэмдэглэл нэмэх боломжгүй' using errcode = '22023';
  end if;

  update public.orders set customer_note = v_note, customer_note_at = now() where id = o.id;
  perform public.broadcast_track(o.tracking_token, 'update', jsonb_build_object('note', true, 'at', now()));
  return jsonb_build_object('customer_note', v_note, 'at', now());
end $$;

-- get_tracking: бүтээгдэхүүн, нийт дүн, тэмдэглэлийг нэмэв (бусад нь хэвээр)
create or replace function public.get_tracking(p_token text)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  o public.orders;
  p public.profiles;
  show_location boolean;
begin
  if p_token is null or length(p_token) < 20 then return null; end if;
  select * into o from public.orders where tracking_token = p_token;
  if not found then return null; end if;
  if o.courier_id is not null then
    select * into p from public.profiles where id = o.courier_id;
  end if;
  show_location := o.status in ('left_warehouse', 'in_transit', 'approaching');

  return jsonb_build_object(
    'code', o.code,
    'status', o.status,
    'customer_name', split_part(o.customer_name, ' ', 1),
    'district', o.district,
    'khoroo', o.khoroo,
    'address_detail', o.address_detail,
    'w3w', o.w3w,
    'dest', jsonb_build_object('lat', o.dest_lat, 'lng', o.dest_lng),
    'items', o.items,
    'products', o.products,
    'total_amount', o.total_amount,
    'cash_due', o.cash_due,
    'customer_note', o.customer_note,
    'delivery_date', o.delivery_date,
    'delivered_at', o.delivered_at,
    'created_at', o.created_at,
    'events', coalesce((
      select jsonb_agg(jsonb_build_object('status', e.status, 'at', e.created_at) order by e.created_at)
      from public.order_events e where e.order_id = o.id), '[]'::jsonb),
    'courier', case when p.id is null then null else jsonb_build_object(
      'name', p.full_name,
      'phone', p.phone,
      'vehicle', p.vehicle,
      'plate', p.plate,
      'location', case when show_location and p.last_lat is not null then jsonb_build_object(
        'lat', p.last_lat, 'lng', p.last_lng, 'heading', p.last_heading,
        'speed', p.last_speed, 'at', p.last_seen_at) else null end
    ) end
  );
end $$;

revoke execute on function public.set_customer_note(text, text) from public;
grant execute on function public.set_customer_note(text, text) to anon, authenticated, service_role;
grant execute on function public.get_tracking(text) to anon, authenticated, service_role;

notify pgrst, 'reload schema';
commit;


-- ===== 20261130001000_dispatch_settings.sql =====
begin;

create table if not exists public.dispatch_settings (
  id smallint primary key check (id = 1),
  districts text[] check (districts is null or cardinality(districts) between 1 and 9),
  tracking_sms text not null check (char_length(tracking_sms) between 1 and 400 and strpos(tracking_sms, '{link}') > 0),
  approach_sms text not null check (char_length(approach_sms) between 1 and 400 and strpos(approach_sms, '{link}') > 0),
  sms_on_approach boolean not null,
  updated_by uuid references public.profiles(id) on delete set null,
  updated_at timestamptz not null default now()
);

alter table public.dispatch_settings enable row level security;
revoke all on public.dispatch_settings from public, anon, authenticated;
grant select, insert, update on public.dispatch_settings to service_role;

create or replace function public.enforce_dispatch_district()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  coverage text[];
begin
  if tg_op = 'UPDATE' then
    if new.district is not distinct from old.district then return new; end if;
  end if;
  select districts into coverage from public.dispatch_settings where id = 1;
  if coverage is not null and (new.district is null or not (new.district = any(coverage))) then
    raise exception 'Энэ дүүрэг хүргэлтийн бүсэд байхгүй байна.' using errcode = '23514';
  end if;
  return new;
end $$;

revoke execute on function public.enforce_dispatch_district() from public, anon, authenticated;
create or replace trigger orders_dispatch_district before insert or update of district on public.orders
  for each row execute function public.enforce_dispatch_district();

-- Details shown to the customer should refresh even without a status or pin change.
create or replace function public.broadcast_tracking_details()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if (new.customer_name, new.district, new.khoroo, new.address_detail, new.w3w,
      new.items, new.products, new.total_amount, new.cash_due, new.delivery_date)
     is distinct from
     (old.customer_name, old.district, old.khoroo, old.address_detail, old.w3w,
      old.items, old.products, old.total_amount, old.cash_due, old.delivery_date)
     and (new.status, new.courier_id, new.dest_lat, new.dest_lng)
         is not distinct from (old.status, old.courier_id, old.dest_lat, old.dest_lng) then
    perform public.broadcast_track(new.tracking_token, 'update', '{}');
  end if;
  return null;
end $$;

revoke execute on function public.broadcast_tracking_details() from public, anon, authenticated;
create or replace trigger orders_tracking_details after update on public.orders
  for each row execute function public.broadcast_tracking_details();

notify pgrst, 'reload schema';
commit;


-- ===== 20261227000000_cash_handin.sql =====
-- Курьер бэлэн мөнгөө оффист тушаасан цаг. Зөвхөн админ бичнэ (orders-ийн RLS-ээр).
alter table public.orders add column if not exists cash_handed_at timestamptz;
notify pgrst, 'reload schema';

