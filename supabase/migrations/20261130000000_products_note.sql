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
