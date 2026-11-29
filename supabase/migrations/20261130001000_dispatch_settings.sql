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
