import { json, linkProblem, pushToOrder, readDispatchSettings, requireStaff, sendSms, supabaseAdmin, trackingUrl } from "@/lib/server";
import { formatSms } from "@/lib/dispatchSettings";
import type { OrderStatus } from "@/lib/status";

/**
 * Хүргэлтийн алхмын мэдэгдэл. Хүргэгчийн апп (вэб/Expo) статус солигдох бүрд дуудна.
 * "Ойртож байна"-г нэг л удаа илгээнэ; бусад алхам чимээгүй, өмнөх мэдэгдлээ сольж шинэчилнэ.
 */
const STEP_TEXT: Partial<Record<OrderStatus, string>> = {
  left_warehouse: "Агуулахаас гарлаа. Хаана явааг газрын зургаас хараарай.",
  in_transit: "Замдаа гарлаа. Хэдэн цагт ирэхийг эндээс хараарай.",
  delivered: "Хүргэгдлээ. Баярлалаа!",
};

export async function POST(req: Request) {
  const staff = await requireStaff(req, ["courier", "admin"]);
  if (staff instanceof Response) return staff;

  const { orderIds } = (await req.json().catch(() => ({}))) as { orderIds?: string[] };
  if (!Array.isArray(orderIds) || orderIds.length === 0) return json({ error: "orderIds шаардлагатай" }, 400);

  const db = supabaseAdmin();
  const settings = await readDispatchSettings(true).catch(() => null);
  const results: { id: string; push: number; sms: boolean }[] = [];

  for (const id of orderIds.slice(0, 20)) {
    // Зөвхөн нэг удаа: approaching_notified_at хоосон бол л түгжиж авна
    let query = db
      .from("orders")
      .update({ approaching_notified_at: new Date().toISOString() })
      .eq("id", id)
      .eq("status", "approaching")
      .is("approaching_notified_at", null);
    if (staff.role === "courier") query = query.eq("courier_id", staff.id);
    const { data: o } = await query.select("id, code, customer_phone, tracking_token").maybeSingle();
    if (!o) {
      let other = db.from("orders").select("id, code, status, tracking_token").eq("id", id);
      if (staff.role === "courier") other = other.eq("courier_id", staff.id);
      const { data: step } = await other.maybeSingle();
      const body = step && STEP_TEXT[step.status as OrderStatus];
      if (step && body) {
        await pushToOrder(step.id, { title: `Од хүргэлт · ${step.code}`, body, url: trackingUrl(req, step.tracking_token), tag: step.id, alert: step.status === "delivered" });
      }
      continue;
    }

    const url = trackingUrl(req, o.tracking_token);
    const push = await pushToOrder(o.id, {
      title: "Од хүргэлт: хүргэгч ойртлоо",
      body: `${o.code} захиалга тань хэдхэн минутад ирнэ. Утсаа дэргэдээ байлгаарай.`,
      url,
      tag: o.id,
    });
    let sms = false;
    const badLink = linkProblem(url);
    if (badLink && (process.env.SMS_PROVIDER || "console") !== "console") console.warn(`[SMS алгасав] ${badLink}`);
    else if (push === 0 && settings?.sms_on_approach) {
      const result = await sendSms(o.customer_phone, formatSms(settings.approach_sms, o.code, url));
      sms = result.ok && result.info !== "console";
    }
    results.push({ id: o.id, push, sms });
  }
  return json({ ok: true, results });
}
