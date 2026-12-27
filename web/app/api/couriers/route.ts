import { json, requireStaff, supabaseAdmin } from "@/lib/server";
import { normalizePhone } from "@/lib/phone";

/** Админ: шинэ хүргэгч бүртгэх (Supabase Auth хэрэглэгч + profiles) */
export async function POST(req: Request) {
  const staff = await requireStaff(req, ["admin"]);
  if (staff instanceof Response) return staff;

  const b = (await req.json().catch(() => ({}))) as {
    email?: string;
    password?: string;
    full_name?: string;
    phone?: string;
    vehicle?: string;
    plate?: string;
  };
  const phone = b.phone ? normalizePhone(b.phone) : null;
  if (!b.email || !b.password || b.password.length < 8 || !b.full_name) {
    return json({ error: "Имэйл, нэр, 8+ тэмдэгттэй нууц үг шаардлагатай" }, 400);
  }
  if (b.phone && !phone) return json({ error: "Утасны дугаар буруу" }, 400);

  const db = supabaseAdmin();
  const { data, error } = await db.auth.admin.createUser({
    email: b.email.trim().toLowerCase(),
    password: b.password,
    email_confirm: true,
    app_metadata: { role: "courier" },
    user_metadata: { full_name: b.full_name, phone },
  });
  if (error || !data.user) return json({ error: error?.message || "Үүсгэж чадсангүй" }, 400);

  const { error: pErr } = await db
    .from("profiles")
    .upsert({
      id: data.user.id,
      role: "courier",
      full_name: b.full_name.trim(),
      phone,
      vehicle: b.vehicle?.trim() || null,
      plate: b.plate?.trim().toUpperCase() || null,
    });
  if (pErr) return json({ error: pErr.message }, 500);
  return json({ ok: true, id: data.user.id });
}
