import { clientIp, json, rateLimited, supabaseAdmin } from "@/lib/server";

/** Хэрэглэгч хянах хуудаснаас push мэдэгдэлд бүртгүүлэх (нэвтрэхгүй, токеноор) */
export async function POST(req: Request) {
  if (rateLimited(`push:${clientIp(req)}`, 10, 60_000)) return json({ error: "Хэт олон хүсэлт" }, 429);

  const body = (await req.json().catch(() => ({}))) as {
    token?: string;
    subscription?: { endpoint?: string; keys?: { p256dh?: string; auth?: string } };
  };
  const sub = body.subscription;
  if (!body.token || !sub?.endpoint || !sub.keys?.p256dh || !sub.keys?.auth) {
    return json({ error: "Буруу хүсэлт" }, 400);
  }
  if (!/^https:\/\//.test(sub.endpoint)) return json({ error: "Буруу endpoint" }, 400);

  const db = supabaseAdmin();
  const { data: o } = await db.from("orders").select("id").eq("tracking_token", body.token).maybeSingle();
  if (!o) return json({ error: "Захиалга олдсонгүй" }, 404);

  const { error } = await db.from("push_subscriptions").upsert(
    { order_id: o.id, endpoint: sub.endpoint, p256dh: sub.keys.p256dh, auth: sub.keys.auth },
    { onConflict: "order_id,endpoint" },
  );
  if (error) return json({ error: "Хадгалж чадсангүй" }, 500);
  return json({ ok: true });
}
