-- Run as postgres in the SQL Editor. All fixtures are rolled back.
begin;
do $$
declare
  admin_id uuid := gen_random_uuid();
  courier_id uuid := gen_random_uuid();
  other_id uuid := gen_random_uuid();
  unassigned_id uuid := gen_random_uuid();
  order_id uuid := gen_random_uuid();
begin
  perform set_config('test.admin', admin_id::text, true);
  perform set_config('test.courier', courier_id::text, true);
  perform set_config('test.other', other_id::text, true);
  perform set_config('test.unassigned', unassigned_id::text, true);
  perform set_config('test.order', order_id::text, true);
  insert into auth.users (id, raw_app_meta_data, raw_user_meta_data) values
    (admin_id, '{"role":"admin"}', '{"full_name":"Setup test admin"}'),
    (courier_id, '{"role":"courier"}', '{"full_name":"Setup test courier"}'),
    (other_id, '{"role":"courier"}', '{}'),
    (unassigned_id, '{}', '{}');
  insert into public.orders (id, customer_name, customer_phone, dest_lat, dest_lng, courier_id, cash_due)
    values (order_id, 'Setup test customer', '00000000', 47.918, 106.917, courier_id, 1000);
  perform set_config('test.token', (select tracking_token from public.orders where id = order_id), true);
end $$;

set local role anon;
do $$
declare tracking jsonb;
begin
  tracking := public.get_tracking(current_setting('test.token'));
  assert tracking->'products' = '[]'::jsonb, 'Tracking product list missing';
  assert tracking ? 'total_amount', 'Tracking total amount missing';
  perform public.set_customer_note(current_setting('test.token'), 'Setup test note');
  assert public.get_tracking(current_setting('test.token'))->>'customer_note' = 'Setup test note',
    'Customer note was not saved';
  begin
    perform public.set_customer_note('invalid-test-token-not-an-order', 'test');
    raise exception 'Unknown token wrote a customer note';
  exception when no_data_found then null; end;
  begin
    perform public.set_customer_note(current_setting('test.token'), repeat('x', 301));
    raise exception 'Oversized customer note accepted';
  exception when invalid_parameter_value then null; end;
end $$;
reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub', current_setting('test.other'), true);
do $$ begin
  assert not exists (select 1 from public.orders where id = current_setting('test.order')::uuid),
    'Courier must not read another courier order';
  begin
    perform public.complete_delivery(current_setting('test.order')::uuid, null, 'test.png');
    raise exception 'Other courier completed an order';
  exception when insufficient_privilege then null; end;
end $$;

select set_config('request.jwt.claim.sub', current_setting('test.unassigned'), true);
do $$ begin
  begin
    perform public.complete_delivery(current_setting('test.order')::uuid, null, 'test.png');
    raise exception 'Role-less user bypassed delivery authorization';
  exception when insufficient_privilege then null; end;
end $$;

select set_config('request.jwt.claim.sub', current_setting('test.courier'), true);
do $$
declare result jsonb;
begin
  assert exists (select 1 from public.orders where id = current_setting('test.order')::uuid),
    'Assigned courier cannot read their order';
  begin
    perform public.push_location(null, 106.917);
    raise exception 'Null coordinates accepted';
  exception when invalid_parameter_value then null; end;
  perform public.set_order_status(current_setting('test.order')::uuid, 'in_transit');
  result := public.push_location(47.918, 106.917);
  assert result->'approaching' @> jsonb_build_array(current_setting('test.order')),
    'Nearby delivery did not approach';
  begin
    perform public.complete_delivery(current_setting('test.order')::uuid, null, null);
    raise exception 'Missing handover proof accepted';
  exception when invalid_parameter_value then null; end;
  begin
    perform public.complete_delivery(current_setting('test.order')::uuid, null, 'test.png');
    raise exception 'Missing cash explanation accepted';
  exception when invalid_parameter_value then null; end;
  perform public.complete_delivery(current_setting('test.order')::uuid, null, 'test.png', 'Test', true, 1000);
  assert (select status = 'delivered' and cash_collected and cash_amount = 1000
    from public.orders where id = current_setting('test.order')::uuid), 'Delivery completion failed';
  assert (select count(*) = 4 from public.order_events where order_id = current_setting('test.order')::uuid),
    'Status audit trail is incomplete';
  begin
    perform public.set_customer_note(current_setting('test.token'), 'too late');
    raise exception 'Delivered order accepted a customer note';
  exception when invalid_parameter_value then null; end;
end $$;

select set_config('request.jwt.claim.sub', current_setting('test.admin'), true);
do $$ begin
  assert public.is_admin(), 'Admin profile trigger failed';
  perform public.daily_report(public.ub_today());
  update public.profiles set is_active = false where id = current_setting('test.courier')::uuid;
end $$;
select set_config('request.jwt.claim.sub', current_setting('test.courier'), true);
do $$ begin
  assert not exists (select 1 from public.orders where id = current_setting('test.order')::uuid),
    'Inactive courier still has order access';
  begin
    perform public.push_location(47.918, 106.917);
    raise exception 'Inactive courier sent a location';
  exception when insufficient_privilege then null; end;
end $$;
reset role;
rollback;
select 'PASS: courier isolation, role-less access, products, customer notes, location, status, cash, audit, admin and deactivation; fixtures rolled back' as result;
