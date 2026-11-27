# Handoff: "Хүргэлт" delivery tracking app (Mongolia)

Written for another AI assistant taking over this work. All UI text is Mongolian (Cyrillic) and the design is mobile-first. Code comments are mostly Mongolian.

## 1. What the user asked for

A delivery tracking app for Mongolia, built with Next.js, React Native/Expo and Supabase. It has three user types:

1. **Customer.** Opens tracking by order code or phone number, with no account. Sees the courier live on a map, plus ETA, remaining km, a 5-step status and the courier's name, car and phone. Gets a push notification at "Ойртож байна" (approaching).
   - Steps: Захиалга авсан → Агуулахаас гарсан → Замд явж байна → Ойртож байна → Хүргэгдсэн.
2. **Courier.** Sees today's orders and a route, changes status with buttons, and records handover proof (photo and/or signature) and cash collected. Sends location every 10 seconds.
3. **Admin (shop).** Creates orders, assigns couriers, sees all couriers on one map, and gets a daily report.

Technical requirements:
- Leaflet + OpenStreetMap, centered on Ulaanbaatar (47.918, 106.917).
- Addresses use district/khoroo plus a map pin, with what3words support.
- Supabase Realtime for live location.
- The tracking link is sent by SMS and opens without login.

## 2. Current state (2026-11-27)

| Area | State |
|---|---|
| Supabase schema, RLS and RPCs | Written. Tested on PGlite with stubs for `auth`, `realtime.send` and `storage`. All assertions pass, and it runs twice without errors. |
| Next.js web (customer, courier web, admin, API routes) | Written. `tsc` is clean and `next build` passes. |
| Customer page, demo mode `/t/demo` | Checked in the browser at mobile width: map, OSRM route, ETA/km and the stepper render. |
| Expo courier app (SDK 58) | Written. `tsc` is clean, `expo export --platform android` bundles, and `expo-doctor` passes 20/20. |
| **Real Supabase project** | **Not created.** The user has no project yet. `web/.env.local` and `mobile/.env` exist but are empty. |
| **End-to-end test** | **Not done.** Nothing has been run against a real Supabase project or on a phone. |
| Git | `C:\hurgelt` is a git repo with **no commits** yet. |

Pending with the user: the user agreed to set up Supabase. The supabase.com sign-in page was opened in the browser pane, and the user must sign in themselves. After that, the plan was:
- Create the project (region Singapore, password generated with Supabase's own button).
- Run the migration in the SQL Editor.
- Fill the env files.
- Promote the admin user and add a test courier and order.
- Test the full flow.

## 3. Repository layout (`C:\hurgelt`)

```
supabase/migrations/20261126000000_init.sql   entire backend (schema, RLS, RPCs, storage, realtime)
web/                     Next.js 16.2.6, React 19.2.4, react-leaflet 5, supabase-js 2, web-push
  app/page.tsx           customer entry: order code or phone
  app/t/[token]/page.tsx tracking page (token "demo" = offline simulator)
  app/login/             staff login (email+password) → redirects by role
  app/courier/page.tsx   courier web fallback (location only while screen is on, Wake Lock)
  app/admin/page.tsx     tabs: orders, new order, fleet map, report, couriers
  app/api/lookup         POST {code}→{token}; POST {phone}→SMS links to that phone (rate-limited)
  app/api/sms            admin: SMS tracking link to the customer
  app/api/notify         courier/admin: send "approaching" web push once per order
  app/api/push/subscribe customer: save web push subscription by tracking token
  app/api/w3w            what3words proxy (words→coords, coords→words, lang mn)
  app/api/couriers       admin: create courier (auth.admin.createUser + profile)
  components/LiveMap.tsx Leaflet map with divIcon markers and animated courier marker
  components/TrackingView.tsx, StatusStepper.tsx, SignaturePad.tsx, admin/NewOrderForm.tsx
  lib/geo.ts             haversine, OSRM route, ETA (≥ 22 km/h city average), nearest-neighbour stop order
  lib/ub.ts              9 UB districts with khoroo counts; point-in-polygon district lookup
  lib/server.ts          service-role client, requireStaff (Bearer JWT), SMS provider, web push, rate limiter
  public/data/ub-districts.json  UB district polygons (from the user's mongolia-map zip)
  public/sw.js           service worker for push
mobile/                  Expo SDK 58, RN 0.88, no Expo Router (simple state navigation)
  App.tsx                login gate; order list, route tab, status buttons, call and navigation
  src/location.ts        TaskManager background task: startLocationUpdatesAsync every 10 s, Android foreground service
  src/DeliverySheet.tsx  camera photo (expo-image-picker), signature (react-native-signature-canvas), cash
  src/RouteMap.tsx       react-native-maps with OSM UrlTile and OSRM polyline
README.md                setup guide (Mongolian)
```

Dev server: `npm run dev` in `web/` runs on port 3100. A launch config named `hurgelt-web` was added to `C:\Users\ASUS\Downloads\zam application\.claude\launch.json`.

## 4. Backend design

### Tables
- `profiles`: role (`admin` | `courier` | null), name, phone, vehicle, plate, `is_active`, and the last location fields (`last_lat`, `last_lng`, `last_heading`, `last_speed`, `last_seen_at`).
- `orders`:
  - identifiers: `code` (`ZM-` + 7 chars), `tracking_token` (40 hex chars)
  - customer: name, phone (8 digits), district, khoroo, address detail, `w3w`, `dest_lat` / `dest_lng`
  - order details: items, amounts, `cash_due`, status enum, `courier_id`, `route_seq`, `delivery_date`
  - handover proof: photo path, signature path, recipient, cash fields
  - timestamps: `sms_sent_at`, `approaching_notified_at`, `left_warehouse_at`, `delivered_at`
- `order_events`: status history, filled by a trigger.
- `courier_locations`: full location history.
- `push_subscriptions`: service role only.

### Auth and roles
- The role comes **only** from `auth.users.raw_app_meta_data.role`, set by a trigger, so users cannot set their own role.
- Public sign-up should be disabled.
- Couriers are created through `/api/couriers`.
- The first admin is promoted with SQL (see the README).

### RPCs (security definer)

| Function | Caller | What it does |
|---|---|---|
| `get_tracking(token)` | anon | Returns the customer-facing JSON. The courier's location appears only while the status is left_warehouse, in_transit or approaching. Only the customer's first name is returned. |
| `find_order_by_code(code)` | anon | Returns the order's tracking token. Accepts the code with or without `ZM-`. |
| `push_location(lat, lng, heading, speed, accuracy)` | courier | Writes the location history and `profiles.last_*`. Broadcasts to each active order's channel. Changes in_transit or left_warehouse to `approaching` within 1.0 km and returns those order ids. |
| `set_order_status(order, status, note)` | courier / admin | A courier can only move status forward, never to created, delivered or cancelled. An admin can set any status. |
| `complete_delivery(...)` | courier / admin | Requires a photo or a signature. If cash was due but not collected, a note is required. |
| `daily_report(date)` | admin | Totals, counts by status, cash, average minutes from leaving the warehouse to delivery, and per-courier km from the location history. |

### Realtime
- **Customer:** a public broadcast channel `track:<token>`, sent from the database with `realtime.send(..., private => false)`. Events are `location` (the payload) and `update` (the client refetches `get_tracking`). Security relies on the token being unguessable.
- **Admin and courier:** `postgres_changes` on `profiles` and `orders`, which are added to the `supabase_realtime` publication and filtered by RLS.

### Storage
- Private bucket `proofs`, with paths `<order_id>/photo-*.jpg` and `<order_id>/signature-*.png`.
- Insert and select are allowed for an admin or the assigned courier.

### "Approaching" notification flow
1. `push_location` returns the ids of orders that just became "approaching".
2. The courier client (web or Expo) calls `POST /api/notify` with its JWT.
3. The server atomically sets `approaching_notified_at`, so each order is notified only once.
4. It sends a web push. If `SMS_ON_APPROACH=1` and there is no push subscription, it sends an SMS instead.

This avoids needing `pg_net` or database webhooks.

## 5. Environment variables

**`web/.env.local`**
- `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`
- `NEXT_PUBLIC_APP_URL`
- `SMS_PROVIDER` (`console` | `http`), `SMS_HTTP_URL` (a GET template with `{to}` and `{text}`), `SMS_ON_APPROACH`
- `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`
- `W3W_API_KEY`
- optional `NEXT_PUBLIC_OSRM_URL`

**`mobile/.env`**
- `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_ANON_KEY`
- `EXPO_PUBLIC_API_URL` (the web app's address as the phone can reach it)
- optional `EXPO_PUBLIC_OSRM_URL`

Do not ask the user to paste the service_role key into chat. It belongs only in the env file.

## 6. Open items and next steps

1. **Supabase setup and an end-to-end test.** This is the highest priority; see section 2.
2. **Separate API layer (user asked; not built).**
   - Today the customer page calls the Supabase RPC and Realtime directly with the anon key. The customer still needs no account.
   - Recommended option A: `GET /api/track/[token]` proxying `get_tracking`, plus an SSE endpoint that relays the Realtime broadcast, so the browser only talks to our server. Roughly an hour of work.
   - Option B, replacing Supabase entirely, was described to the user as several days of work.
   - Waiting on the user's reason (privacy, cost, vendor independence, other clients).
3. **Courier trail on the admin map (not built).** The data already exists in `courier_locations`.
4. **Expo app on a device (not tested).** It needs a development build (`npx expo run:android` or an EAS build), because background location and maps don't work fully in Expo Go.
5. **Production.**
   - Real SMS provider (MessagePro, Unitel, Callpro…)
   - VAPID keys
   - Deploy the web app (for example Vercel) with HTTPS, which push requires
   - Self-hosted OSRM and tiles, because the public demo servers are rate-limited
   - A Redis-backed rate limiter if more than one server instance runs
6. **Known limits.**
   - Single shop only; multi-tenant would need `orders.shop_id` plus RLS.
   - Khoroo is picked by hand because there is no khoroo polygon data; the district is detected automatically.
   - iOS web push only works after the customer adds the page to the Home Screen.

## 7. Notes on the user
- Communicates in Mongolian (often Latin transliteration) and short English.
- Non-specialist on backend topics. Explain plainly and do the setup work for them where policy allows.
- They must handle account sign-ins and passwords themselves.
