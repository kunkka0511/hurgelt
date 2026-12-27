// Ажилтны нууц үг тохируулах: npm run set-password
// Нууц үг дэлгэцэнд харагдахгүй, хаана ч бичигдэхгүй. Зөвхөн Supabase руу илгээнэ.
import { createClient } from '@supabase/supabase-js';

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;

function stop(message) {
  console.error(`\n✗ ${message}`);
  process.exit(1);
}

if (!url || !key) stop('web/.env.local дотор Supabase-ийн түлхүүр алга.');
if (!process.stdin.isTTY) stop('Энэ командыг терминал дээр өөрөө ажиллуулна уу.');

function ask(label, hidden = false) {
  return new Promise((resolve) => {
    process.stdout.write(label);
    let value = '';
    const onData = (chunk) => {
      for (const ch of chunk) {
        if (ch === '\r' || ch === '\n') {
          process.stdin.off('data', onData);
          process.stdin.setRawMode(false);
          process.stdin.pause();
          process.stdout.write('\n');
          resolve(value);
          return;
        }
        if (ch === '\u0003') stop('Цуцаллаа. Юу ч өөрчлөгдөөгүй.');
        if (ch === '\u007f' || ch === '\b') {
          if (value) {
            value = value.slice(0, -1);
            process.stdout.write('\b \b');
          }
        } else if (ch >= ' ') {
          value += ch;
          process.stdout.write(hidden ? '*' : ch);
        }
      }
    };
    process.stdin.setEncoding('utf8');
    process.stdin.setRawMode(true);
    process.stdin.resume();
    process.stdin.on('data', onData);
  });
}

const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });

const email = (await ask('Имэйл: ')).trim().toLowerCase();
let user = null;
for (let page = 1; !user; page++) {
  const { data, error } = await db.auth.admin.listUsers({ page, perPage: 200 });
  if (error) stop(`Supabase-тэй холбогдож чадсангүй: ${error.message || 'төсөл зогссон эсэхийг шалгана уу'}`);
  user = data.users.find((u) => u.email?.toLowerCase() === email) ?? null;
  if (data.users.length < 200) break;
}
if (!user) stop('Ийм имэйлтэй бүртгэл алга.');

const password = await ask('Шинэ нууц үг (8+ тэмдэгт): ', true);
if (password.length < 8) stop('Нууц үг дор хаяж 8 тэмдэгттэй байна. Юу ч өөрчлөгдөөгүй.');
if ((await ask('Дахин бичнэ үү: ', true)) !== password) stop('Хоёр нууц үг таарсангүй. Юу ч өөрчлөгдөөгүй.');

const { error } = await db.auth.admin.updateUserById(user.id, { password });
if (error) stop(`Солигдсонгүй: ${error.message}`);
console.log('\n✓ Нууц үг тохирлоо. Одоо /login хуудсаар нэвтэрнэ үү.');
process.exit(0);
