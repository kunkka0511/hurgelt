import { clientIp, isConfigured, json, linkProblem, rateLimited, sendSms, supabaseAdmin, trackingUrl } from "@/lib/server";
import { maskPhone, normalizePhone } from "@/lib/phone";
import { DEMO_ORDER_CODE } from "@/lib/demo";

/**
 * Хэрэглэгч нэвтрэх:
 *  - { code }  → захиалгын кодоор шууд хянах токен буцаана
 *  - { phone } → тухайн дугаарын идэвхтэй захиалгуудын линкийг SMS-ээр илгээнэ
 *    (дугаар эзэмшдэг хүн л линкийг авна — бусдын захиалгыг харуулахгүй)
 */
export async function POST(req: Request) {
  const ip = clientIp(req);
  // null, массив, тоо гэх мэт буруу JSON ирвэл 500 биш 400 буцаана
  const raw: unknown = await req.json().catch(() => null);
  const body = (raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {}) as { code?: unknown; phone?: unknown };
  // Олон хэрэглэгч нэг IP хуваалцдаг (оффисын Wi-Fi, гар утасны сүлжээ). Код таах боломжгүй тул (31^7) 60 хангалттай;
  // утсаар хайх нь SMS-ийн мөнгө зарцуулдаг тул 10 хэвээр.
  const byPhone = typeof body.phone === "string";
  if (rateLimited(`lookup:${byPhone ? "phone" : "code"}:${ip}`, byPhone ? 10 : 60, 60_000)) {
    return json({ error: "Хэт олон оролдлого. 1 минутын дараа дахин оролдоно уу." }, 429);
  }
  if (typeof body.code === "string" && body.code.trim()) {
    const code = body.code.trim();
    if (code.toUpperCase() === DEMO_ORDER_CODE) return json({ token: "demo" });
    if (!isConfigured()) return json({ error: `Жишээ хувилбар байна. ${DEMO_ORDER_CODE} кодыг туршина уу.` }, 503);
    const { data, error } = await supabaseAdmin().rpc("find_order_by_code", { p_code: code.slice(0, 20) });
    if (error) return json({ error: "Хайлт амжилтгүй" }, 500);
    if (!data) return json({ error: "Ийм кодтой захиалга олдсонгүй" }, 404);
    return json({ token: data });
  }

  if (typeof body.phone === "string" && body.phone.trim()) {
    if (!isConfigured()) return json({ error: `Жишээ хувилбар байна. ${DEMO_ORDER_CODE} кодыг туршина уу.` }, 503);
    const phone = normalizePhone(body.phone);
    if (!phone) return json({ error: "Утасны дугаар 8 оронтой байх ёстой" }, 400);
    if (rateLimited(`lookup-phone:${phone}`, 1, 60_000)) {
      return json({ error: "Энэ дугаарт саяхан илгээсэн. 1 минутын дараа дахин оролдоно уу." }, 429);
    }
    const since = new Date(Date.now() - 3 * 86400_000).toISOString().slice(0, 10);
    const { data: orders } = await supabaseAdmin()
      .from("orders")
      .select("code, tracking_token, status")
      .eq("customer_phone", phone)
      .neq("status", "cancelled")
      .gte("delivery_date", since)
      .order("created_at", { ascending: false })
      .limit(3);

    // Захиалга байгаа эсэхийг задруулахгүйн тулд хариу ижил байна
    const badLink = orders?.length ? linkProblem(trackingUrl(req, orders[0].tracking_token)) : null;
    if (badLink && (process.env.SMS_PROVIDER || "console") !== "console") {
      console.warn(`[SMS алгасав] ${badLink}`);
    } else if (orders?.length) {
      const lines = orders.map((o) => `${o.code}: ${trackingUrl(req, o.tracking_token)}`).join("\n");
      await sendSms(phone, `Од хүргэлт: таны захиалга\n${lines}`);
    }
    return json({ sent: true, masked: maskPhone(phone) });
  }

  return json({ error: "Захиалгын код эсвэл утасны дугаар оруулна уу" }, 400);
}
