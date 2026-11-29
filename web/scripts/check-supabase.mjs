import assert from 'node:assert/strict';
import { createClient } from '@supabase/supabase-js';

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const publicKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const secretKey = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
assert(url && publicKey && secretKey, 'Supabase environment is incomplete');
const options = { auth: { persistSession: false, autoRefreshToken: false } };
const publicClient = createClient(url, publicKey, options);
const serverClient = createClient(url, secretKey, options);

for (const table of ['profiles', 'orders', 'order_events', 'courier_locations', 'push_subscriptions']) {
  const serverRead = await serverClient.from(table).select('*', { head: true, count: 'exact' });
  assert(!serverRead.error, `${table}: server access failed (${serverRead.error?.code})`);
  const publicRead = await publicClient.from(table).select('*').limit(1);
  assert(publicRead.error?.code === '42501', `${table}: public direct access must be denied`);
  console.log(`PASS ${table}: server access, public access denied`);
}
const tracking = await publicClient.rpc('get_tracking', { p_token: 'invalid-test-token-that-does-not-exist' });
assert(!tracking.error && tracking.data === null, 'Public tracking RPC failed');
const lookup = await publicClient.rpc('find_order_by_code', { p_code: 'ZM-NOTREAL' });
assert(lookup.error?.code === '42501', 'Code lookup must require the server');
const location = await publicClient.rpc('push_location', { p_lat: 47.918, p_lng: 106.917 });
assert(location.error?.code === '42501', 'Anonymous location writes must be denied');
const bucket = await serverClient.storage.getBucket('proofs');
assert(!bucket.error && bucket.data?.public === false, 'Proof bucket must be private');
assert(Number(bucket.data.file_size_limit) === 10485760, 'Proof upload size limit missing');
console.log('PASS tracking RPC, server-only lookup, location protection, private storage');
const productsSchema = await serverClient.from('orders').select('products, customer_note, customer_note_at', { head: true });
assert(!productsSchema.error, 'Product/customer note migration is missing');
const productBucket = await serverClient.storage.getBucket('products');
assert(!productBucket.error && productBucket.data?.public === true, 'Product image bucket must be public');
console.log('PASS product schema, customer note columns and public product images');

try {
  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('Realtime subscription timed out')), 20000);
    publicClient.channel('track:setup-verification-no-customer-data').subscribe((status) => {
      if (status === 'SUBSCRIBED') { clearTimeout(timer); resolve(); }
      if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
        clearTimeout(timer); reject(new Error(`Realtime failed: ${status}`));
      }
    });
  });
  console.log('PASS public tracking Realtime connection');
} finally {
  await publicClient.removeAllChannels();
}
console.log('Supabase connection and access checks passed.');
