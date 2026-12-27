# Хүргэлт — хүргэлт хянах систем

Монголд зориулсан хүргэлт хянах апп. Бүх текст монголоор (кирилл), гар утсанд түрүүлж зориулсан.

| Хэсэг | Хаана | Хэн |
|---|---|---|
| Хэрэглэгчийн хянах хуудас | `web/` → `/`, `/t/<token>` | Хэрэглэгч (нэвтрэхгүй) |
| Хүргэгчийн апп | `mobile/` (Expo) + вэб хувилбар `web/` → `/courier` | Хүргэгч |
| Дэлгүүрийн самбар | `web/` → `/admin` | Админ |
| Backend | `supabase/migrations/` | Supabase (Postgres, Auth, Realtime, Storage) |

Жишээ (backend-гүй ажиллана): `http://localhost:3100/t/demo`

## Хэрхэн ажилладаг вэ

```
Хүргэгчийн апп ──10 сек тутам──► push_location() RPC
                                 │ courier_locations-д бичнэ, profiles.last_* шинэчилнэ
                                 │ 1 км дотор орвол статус → "Ойртож байна"
                                 ├─► realtime.send('track:<token>')  ──► Хэрэглэгчийн хуудас (шууд хөдөлнө)
                                 └─► буцаах: ойртсон захиалгын id-ууд
Хүргэгчийн апп ──► /api/notify ──► Web Push (+ сонголтоор SMS) "Хүргэгч ойртож байна"
Админ ──► orders INSERT ──► /api/sms ──► SMS: https://…/t/<token>
Админы газрын зураг ◄── postgres_changes (profiles) — бүх хүргэгч нэг дор
```

- **Нэвтрэхгүй линк**: захиалга бүр 40 тэмдэгттэй санамсаргүй `tracking_token`-той. Линк мэдсэн хүн л хардаг; Realtime суваг нь мөн токеноор нэрлэгдсэн.
- **Захиалгын кодоор**: `ZM-XXXXXXX` (31⁷ ≈ 27 тэрбум хувилбар, IP-ээр хурд хязгаарласан).
- **Утасны дугаараар**: тухайн дугаар руу идэвхтэй захиалгуудын линкийг SMS-ээр илгээнэ — бусдын дугаараар захиалга харах боломжгүй.
- **ETA / үлдсэн км**: OSRM (OpenStreetMap)-ээр замын зай, УБ-ын түгжрэлийг тооцож дундаж 22 км/ц-аас удаан биш. OSRM ажиллахгүй бол шулуун зай × 1.35.
- **5 шат**: Захиалга авсан → Агуулахаас гарсан → Замд явж байна → Ойртож байна → Хүргэгдсэн. Хүргэгч зөвхөн урагш шилжүүлнэ; "Хүргэгдсэн" нь зөвхөн зураг эсвэл гарын үсэгтэйгээр.
- **Бэлэн мөнгө**: авах дүнтэй захиалгад "авсан" эсвэл шалтгааны тэмдэглэл заавал.
- **Хаяг**: дүүрэг/хороо сонголт + газрын зураг дээр цэг тавихад дүүрэг автоматаар тодорхойлогдоно (`mongolia-map`-ийн хилийн өгөгдөл), what3words хайлт/автомат бөглөлт.

## Суулгах

### 1. Supabase

1. [supabase.com](https://supabase.com)-д төсөл үүсгэнэ.
2. **SQL Editor** → `supabase/migrations/` доторх SQL файлуудыг нэрийн дарааллаар бүтнээр нь ажиллуулна (эсвэл `supabase db push`). Үүнд анхны бүтэц болон API/RLS эрхийн тохиргоо хоёул орно.
3. **Authentication → Sign In / Providers** → "Allow new users to sign up"-ийг **унтраана** (хүргэгчийг админ үүсгэнэ).
4. **Realtime → Settings** → "Allow public access" асаалттай байх (хэрэглэгчийн хуудас токен нэртэй нийтийн сувгийг сонсоно).
5. Анхны админ: **Authentication → Users → Add user** (имэйл + нууц үг), дараа нь SQL:

```sql
update auth.users set raw_app_meta_data = raw_app_meta_data || '{"role":"admin"}' where email = 'admin@shop.mn';
update public.profiles set role = 'admin', full_name = 'Дэлгүүр' where id = (select id from auth.users where email = 'admin@shop.mn');
```

Хүргэгчдийг админ самбарын **Хүргэгч** таб-аас нэмнэ.

### 2. Вэб (Next.js)

```powershell
cd web
copy .env.example .env.local   # утгуудаа бөглөнө
npm install
npm run dev                    # http://localhost:3100
```

`.env.local`:

| Хувьсагч | Тайлбар |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Supabase → Project Settings → API Keys → Publishable key |
| `SUPABASE_SECRET_KEY` | Зөвхөн сервер: API Keys → Secret key; SMS, push, хүргэгч үүсгэх |
| `NEXT_PUBLIC_APP_URL` | SMS-ийн линкийн домэйн (жишээ: `https://hurgelt.mn`) |
| `SMS_PROVIDER` | `console` (лог руу) эсвэл `http` |
| `SMS_HTTP_URL` | `http` үед: `{to}`, `{text}` орлуулагдах GET URL — MessagePro, Unitel, Callpro г.м. аль ч үйлчилгээ |
| `SMS_ON_APPROACH=1` | Push бүртгүүлээгүй хэрэглэгчид "ойртож байна" SMS илгээх |
| `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` | `npx web-push generate-vapid-keys` |
| `W3W_API_KEY` | what3words (сонголттой) |

Push мэдэгдэл HTTPS дээр л ажиллана (localhost-оос бусад). iPhone дээр хэрэглэгч хуудсыг "Home Screen"-д нэмсэн үед л push ирнэ (iOS 16.4+).

Хуучин `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` нэрийг код нөөц хувилбараар дэмжинэ. Шинэ төсөлд publishable/secret түлхүүр ашиглана. Secret key-г `NEXT_PUBLIC_` эсвэл `EXPO_PUBLIC_` хувьсагчид хэзээ ч хийхгүй.

Холболт, хүснэгтийн хамгаалалт, хувийн storage, Realtime-ийг шалгах:

```powershell
cd web
npm run supabase:check
```

`supabase/tests/access_and_delivery.sql`-ийг SQL Editor-д ажиллуулахад хүргэгчийн тусгаарлалт, эрхгүй хэрэглэгч, байршил, хүргэлт, бэлэн мөнгө, үйлдлийн түүх болон ажилтан идэвхгүй болгохыг шалгана. Бүх туршилтын өгөгдлийг transaction rollback-аар буцаана.

### 3. Хүргэгчийн апп (Expo SDK 58)

```powershell
cd mobile
copy .env.example .env         # Supabase + вэбийн хаяг (утаснаас хүрэх IP)
npm install
npx expo run:android           # эсвэл: npx eas-cli@latest build --profile development
```

Гар утасны `.env`-д `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `EXPO_PUBLIC_API_URL` тохируулна. API URL нь утаснаас хүрэх вэб серверийн хаяг байна; компьютерийн LAN IP солигдвол шинэчилнэ.

Дэвсгэр байршил, `react-native-maps` нь Expo Go-д бүрэн ажиллахгүй тул **development build** хэрэгтэй.
"Ажил эхлэх" дарахад "Байнга зөвшөөрөх" (Allow all the time) сонгоно — Android-д мэдэгдэл бүхий foreground service-ээр апп хаалттай үед ч 10 секунд тутам байршил илгээнэ.

Хүргэгч утсандаа апп суулгаагүй бол `/courier` вэб хувилбарыг ашиглаж болно (дэлгэц асаалттай байх үед байршил илгээнэ).

## Бүтэц

```
supabase/migrations/   схем, RLS, RPC (get_tracking, push_location, set_order_status,
                       complete_delivery, daily_report), storage, realtime
web/app/               /, /t/[token], /login, /courier, /admin, api/*
web/components/        LiveMap (Leaflet + OSM), TrackingView, StatusStepper, SignaturePad, admin/NewOrderForm
web/lib/               geo (OSRM, ETA), ub (дүүрэг/хороо), status, phone, server (SMS, push)
web/public/data/       ub-districts.json — УБ-ын 9 дүүргийн хил
mobile/App.tsx         хүргэгчийн жагсаалт, статус, маршрут
mobile/src/location.ts дэвсгэр байршлын таск (10 сек)
```

## Анхаарах зүйлс

- `router.project-osrm.org` ба `tile.openstreetmap.org` нь демо/хязгаарлалттай үйлчилгээ. Ачаалал ихтэй бол өөрийн OSRM (`NEXT_PUBLIC_OSRM_URL`, `EXPO_PUBLIC_OSRM_URL`) болон tile сервер ашиглана.
- Хорооны хил өгөгдөлд байхгүй тул хороог гараар сонгоно (дүүрэг автоматаар).
- `/api/lookup`-ийн хурд хязгаарлагч нэг серверийн санах ойд ажилладаг; олон инстанц дээр Redis/Upstash ашиглана.
- Нэг дэлгүүрт зориулсан (админ бүх захиалгыг харна). Олон дэлгүүр болгох бол `orders.shop_id` + RLS нэмнэ.
