import { appUrl, dispatchColumns, json, readDispatchSettings, requireStaff, supabaseAdmin } from "@/lib/server";
import type { DispatchSettings, Integration } from "@/lib/dispatchSettings";
import { UB_DISTRICTS } from "@/lib/ub";

export async function GET(req: Request) {
  const staff = await requireStaff(req, ["admin"]);
  if (staff instanceof Response) return staff;
  try {
    const db = supabaseAdmin();
    const [settings, proofs, products] = await Promise.all([
      readDispatchSettings(), db.storage.getBucket("proofs"), db.storage.getBucket("products"),
    ]);
    const httpSms = process.env.SMS_PROVIDER === "http";
    const smsUrl = process.env.SMS_HTTP_URL;
    const baseUrl = new URL(appUrl(req));
    const integrations: Integration[] = [
      { name: "Supabase өгөгдлийн сан", state: "connected" },
      { name: "Хүргэлтийн зураг, гарын үсэг", state: proofs.data?.public === false ? "connected" : "unavailable" },
      { name: "Барааны зураг", state: products.data?.public === true ? "connected" : "unavailable" },
      { name: "SMS", state: httpSms ? (smsUrl?.includes("{to}") && smsUrl.includes("{text}") ? "configured" : "missing") : "test", detail: httpSms ? undefined : "Мессеж зөвхөн серверийн логт бичигдэнэ." },
      { name: "Вэб push", state: process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY ? "configured" : "missing" },
      { name: "what3words", state: process.env.W3W_API_KEY ? "configured" : "missing" },
      { name: "Хянах холбоос", state: baseUrl.protocol === "https:" ? "configured" : "test", detail: baseUrl.origin },
    ];
    return json({ settings, integrations });
  } catch {
    return json({ error: "Тохиргоог ачаалж чадсангүй. Өгөгдлийн сангийн шинэчлэлийг шалгана уу." }, 503);
  }
}

export async function PUT(req: Request) {
  const staff = await requireStaff(req, ["admin"]);
  if (staff instanceof Response) return staff;
  const input = await req.json().catch(() => null) as Partial<DispatchSettings> | null;
  const validDistricts = new Set(UB_DISTRICTS.map(({ name }) => name));
  const districts = input?.districts;
  if (districts !== null && (!Array.isArray(districts) || districts.length === 0 || districts.length > validDistricts.size || districts.some((district) => !validDistricts.has(district)))) {
    return json({ error: "Хүргэлтийн дүүргээ сонгоно уу." }, 400);
  }
  const tracking = typeof input?.tracking_sms === "string" ? input.tracking_sms.trim() : "";
  const approach = typeof input?.approach_sms === "string" ? input.approach_sms.trim() : "";
  if ([tracking, approach].some((template) => !template.includes("{link}") || [...template].length > 400) || typeof input?.sms_on_approach !== "boolean") {
    return json({ error: "SMS бүрт {link} оруулж, загварыг 400 тэмдэгтэд багтаана уу." }, 400);
  }
  const { data, error } = await supabaseAdmin().from("dispatch_settings").upsert({
    id: 1,
    districts: districts === null ? null : [...new Set(districts)],
    tracking_sms: tracking,
    approach_sms: approach,
    sms_on_approach: input.sms_on_approach,
    updated_by: staff.id,
    updated_at: new Date().toISOString(),
  }).select(dispatchColumns).single();
  return error ? json({ error: "Тохиргоог хадгалж чадсангүй." }, 500) : json({ settings: data });
}
