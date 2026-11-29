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
