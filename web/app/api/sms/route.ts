import { json, linkProblem, readDispatchSettings, requireStaff, sendSms, supabaseAdmin, trackingUrl } from "@/lib/server";
import { formatSms } from "@/lib/dispatchSettings";

/** Админ: захиалгын хянах линкийг хэрэглэгчид SMS-ээр илгээх */
export async function POST(req: Request) {
  const staff = await requireStaff(req, ["admin"]);
  if (staff instanceof Response) return staff;

  const { orderId } = (await req.json().catch(() => ({}))) as { orderId?: string };
  if (!orderId) return json({ error: "orderId шаардлагатай" }, 400);

  const db = supabaseAdmin();
  const { data: o } = await db
    .from("orders")
    .select("id, code, customer_phone, tracking_token")
    .eq("id", orderId)
    .single();
  if (!o) return json({ error: "Захиалга олдсонгүй" }, 404);

  const settings = await readDispatchSettings(true).catch(() => null);
  if (!settings) return json({ error: "SMS-ийн тохиргоог уншиж чадсангүй." }, 503);
  const link = trackingUrl(req, o.tracking_token);
  const warning = linkProblem(link);
  // Жинхэнэ SMS-ээр нээгдэхгүй линк илгээхгүй (хэрэглэгчийн мөнгө, итгэлийг үрэхгүй)
  if (warning && (process.env.SMS_PROVIDER || "console") !== "console") return json({ error: warning }, 409);
  const text = formatSms(settings.tracking_sms, o.code, link);
  const result = await sendSms(o.customer_phone, text);
  if (!result.ok) return json({ error: `SMS илгээгдсэнгүй (${result.info})` }, 502);

  if (result.info !== "console") await db.from("orders").update({ sms_sent_at: new Date().toISOString() }).eq("id", o.id);
  return json({ ok: true, provider: result.info, warning });
}
