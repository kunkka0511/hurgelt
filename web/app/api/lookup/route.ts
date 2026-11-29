import { clientIp, json, rateLimited, sendSms, supabaseAdmin, trackingUrl } from "@/lib/server";
import { maskPhone, normalizePhone } from "@/lib/phone";

/**
 * Хэрэглэгч нэвтрэх:
 *  - { code }  → захиалгын кодоор шууд хянах токен буцаана
 *  - { phone } → тухайн дугаарын идэвхтэй захиалгуудын линкийг SMS-ээр илгээнэ
 *    (дугаар эзэмшдэг хүн л линкийг авна — бусдын захиалгыг харуулахгүй)
 */
export async function POST(req: Request) {
  const ip = clientIp(req);
  if (rateLimited(`lookup:${ip}`, 10, 60_000)) {
    return json({ error: "Хэт олон оролдлого. 1 минутын дараа дахин оролдоно уу." }, 429);
  }
  const body = (await req.json().catch(() => ({}))) as { code?: string; phone?: string };
  const db = supabaseAdmin();

  if (body.code) {
    const { data, error } = await db.rpc("find_order_by_code", { p_code: String(body.code).slice(0, 20) });
    if (error) return json({ error: "Хайлт амжилтгүй" }, 500);
    if (!data) return json({ error: "Ийм кодтой захиалга олдсонгүй" }, 404);
    return json({ token: data });
  }

  if (body.phone) {
    const phone = normalizePhone(String(body.phone));
    if (!phone) return json({ error: "Утасны дугаар 8 оронтой байх ёстой" }, 400);
    if (rateLimited(`lookup-phone:${phone}`, 1, 60_000)) {
      return json({ error: "Энэ дугаарт саяхан илгээсэн. 1 минутын дараа дахин оролдоно уу." }, 429);
    }
    const since = new Date(Date.now() - 3 * 86400_000).toISOString().slice(0, 10);
    const { data: orders } = await db
      .from("orders")
      .select("code, tracking_token, status")
      .eq("customer_phone", phone)
      .neq("status", "cancelled")
      .gte("delivery_date", since)
      .order("created_at", { ascending: false })
      .limit(3);

    // Захиалга байгаа эсэхийг задруулахгүйн тулд хариу ижил байна
    if (orders?.length) {
      const lines = orders.map((o) => `${o.code}: ${trackingUrl(req, o.tracking_token)}`).join("\n");
      await sendSms(phone, `Хүрлээ: таны захиалга\n${lines}`);
    }
    return json({ sent: true, masked: maskPhone(phone) });
  }

  return json({ error: "Захиалгын код эсвэл утасны дугаар оруулна уу" }, 400);
}
