import { json, linkProblem, pushToOrder, readDispatchSettings, requireStaff, sendSms, supabaseAdmin, trackingUrl } from "@/lib/server";
import { formatSms } from "@/lib/dispatchSettings";

/**
 * "Ойртож байна" мэдэгдэл. push_location RPC ойртсон захиалгуудын id-г буцаахад
 * курьерын апп (вэб/Expo) энд дуудна. Нэг захиалгад нэг л удаа илгээнэ.
 */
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
    if (!o) continue;

    const url = trackingUrl(req, o.tracking_token);
    const push = await pushToOrder(o.id, {
      title: "Хүрлээ: курьер ойртлоо",
      body: `${o.code} захиалга тань хэдхэн минутад ирнэ. Утсаа ойрхон байлгаарай.`,
      url,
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
