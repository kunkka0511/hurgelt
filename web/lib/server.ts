import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import webpush from "web-push";
import { APPROACH_SMS, TRACKING_SMS, type DispatchSettings } from "./dispatchSettings";

let admin: SupabaseClient | null = null;

export function isConfigured(): boolean {
  return Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && (process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY));
}

/** Service role клиент — RLS-ийг тойрно, зөвхөн серверт */
export function supabaseAdmin(): SupabaseClient {
  if (!admin) {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!url || !key) throw new Error("SUPABASE_SECRET_KEY тохируулаагүй");
    admin = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  }
  return admin;
}

export type Staff = { id: string; role: "admin" | "courier" };

/** Authorization: Bearer <jwt> толгойгоос ажилтныг тодорхойлох */
export async function requireStaff(req: Request, roles: Staff["role"][]): Promise<Staff | Response> {
  const token = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!token) return json({ error: "Нэвтрээгүй байна" }, 401);
  const db = supabaseAdmin();
  const { data, error } = await db.auth.getUser(token);
  if (error || !data.user) return json({ error: "Нэвтрэлт хүчингүй" }, 401);
  const { data: profile } = await db.from("profiles").select("role, is_active").eq("id", data.user.id).single();
  if (!profile?.is_active || !roles.includes(profile.role)) return json({ error: "Эрх хүрэхгүй" }, 403);
  return { id: data.user.id, role: profile.role };
}

export function json(data: unknown, status = 200): Response {
  return Response.json(data, { status });
}

export function appUrl(req: Request): string {
  return process.env.NEXT_PUBLIC_APP_URL || new URL(req.url).origin;
}

export function trackingUrl(req: Request, token: string): string {
  return `${appUrl(req).replace(/\/$/, "")}/t/${token}`;
}

/**
 * Хэрэглэгчийн утаснаас нээгдэхгүй линк үү (localhost, гэрийн сүлжээний IP)?
 * Асуудалтай бол тайлбар буцаана, үгүй бол null.
 */
export function linkProblem(url: string): string | null {
  let host = "";
  try {
    host = new URL(url).hostname.toLowerCase();
  } catch {
    return "Хянах линкийн хаяг буруу байна.";
  }
  const local =
    host === "localhost" ||
    host.endsWith(".localhost") ||
    host.endsWith(".local") ||
    host === "0.0.0.0" ||
    host === "[::1]" ||
    /^127\./.test(host) ||
    /^10\./.test(host) ||
    /^192\.168\./.test(host) ||
    /^172\.(1[6-9]|2\d|3[01])\./.test(host);
  return local
    ? `Хянах линк ${host} хаягтай тул захиалагчийн утсан дээр нээгдэхгүй. Вэбийг интернэтэд байршуулаад web/.env.local дотор NEXT_PUBLIC_APP_URL-д нийтийн хаягаа (жишээ: https://таны-домэйн.mn) бичнэ үү.`
    : null;
}

export const dispatchColumns = "districts, tracking_sms, approach_sms, sms_on_approach";

export async function readDispatchSettings(allowMissingTable = false): Promise<DispatchSettings> {
  const { data, error } = await supabaseAdmin().from("dispatch_settings").select(dispatchColumns).eq("id", 1).maybeSingle();
  if (error && !(allowMissingTable && ["PGRST205", "42P01"].includes(error.code))) throw error;
  return data ?? {
    districts: null,
    tracking_sms: TRACKING_SMS,
    approach_sms: APPROACH_SMS,
    sms_on_approach: process.env.SMS_ON_APPROACH === "1",
  };
}

// ---------- SMS ----------
export async function sendSms(to: string, text: string): Promise<{ ok: boolean; info: string }> {
  const provider = process.env.SMS_PROVIDER || "console";
  if (provider === "http") {
    const tpl = process.env.SMS_HTTP_URL;
    if (!tpl) return { ok: false, info: "SMS_HTTP_URL тохируулаагүй" };
    const url = tpl.replace("{to}", encodeURIComponent(to)).replace("{text}", encodeURIComponent(text));
    try {
      const res = await fetch(url, { method: "GET" });
      return { ok: res.ok, info: `HTTP ${res.status}` };
    } catch (e) {
      return { ok: false, info: e instanceof Error ? e.message : "SMS алдаа" };
    }
  }
  console.log(`[SMS → ${to}] ${text}`);
  return { ok: true, info: "console" };
}

// ---------- Web Push ----------
let vapidReady: boolean | null = null;
function ensureVapid(): boolean {
  if (vapidReady !== null) return vapidReady;
  const pub = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const priv = process.env.VAPID_PRIVATE_KEY;
  vapidReady = Boolean(pub && priv);
  if (vapidReady) webpush.setVapidDetails(process.env.VAPID_SUBJECT || "mailto:admin@example.mn", pub!, priv!);
  return vapidReady;
}

export async function pushToOrder(orderId: string, payload: { title: string; body: string; url: string; tag?: string; alert?: boolean }): Promise<number> {
  if (!ensureVapid()) return 0;
  const db = supabaseAdmin();
  const { data: subs } = await db.from("push_subscriptions").select("*").eq("order_id", orderId);
  let sent = 0;
  for (const s of subs ?? []) {
    try {
      await webpush.sendNotification(
        { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
        JSON.stringify(payload),
        { TTL: 600, urgency: "high" },
      );
      sent++;
    } catch (e) {
      const code = (e as { statusCode?: number }).statusCode;
      if (code === 404 || code === 410) await db.from("push_subscriptions").delete().eq("id", s.id);
    }
  }
  return sent;
}

// ---------- Энгийн хурд хязгаарлагч (нэг серверийн санах ойд) ----------
const hits = new Map<string, number[]>();
export function rateLimited(key: string, max: number, windowMs: number): boolean {
  const now = Date.now();
  const list = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
  list.push(now);
  hits.set(key, list);
  return list.length > max;
}

export function clientIp(req: Request): string {
  return req.headers.get("x-forwarded-for")?.split(",")[0].trim() || req.headers.get("x-real-ip") || "local";
}
