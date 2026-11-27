import { json, pushToOrder, requireStaff, sendSms, supabaseAdmin, trackingUrl } from "@/lib/server";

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
      title: "Курьер ойртож байна",
      body: `${o.code} захиалга тань удахгүй хүргэгдэнэ. Утсаа ойрхон байлгана уу.`,
      url,
    });
    let sms = false;
    if (push === 0 && process.env.SMS_ON_APPROACH === "1") {
      sms = (await sendSms(o.customer_phone, `Курьер ойртож байна (${o.code}). Хянах: ${url}`)).ok;
    }
    results.push({ id: o.id, push, sms });
  }
  return json({ ok: true, results });
}
