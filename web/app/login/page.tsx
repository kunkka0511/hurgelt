"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { errorText, isSupabaseConfigured, supabase } from "@/lib/supabase";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const goByRole = async () => {
    const { data: u } = await supabase().auth.getUser();
    if (!u.user) return false;
    const { data: p } = await supabase().from("profiles").select("role").eq("id", u.user.id).single();
    if (p?.role === "admin") router.replace("/admin");
    else if (p?.role === "courier") router.replace("/courier");
    else {
      setErr("Таны бүртгэлд эрх олгогдоогүй байна. Админд хандана уу.");
      await supabase().auth.signOut();
    }
    return true;
  };

  useEffect(() => {
    if (isSupabaseConfigured()) goByRole();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    try {
      const { error } = await supabase().auth.signInWithPassword({ email: email.trim(), password });
      if (error) throw new Error(error.message === "Invalid login credentials" ? "Имэйл эсвэл нууц үг буруу" : error.message);
      await goByRole();
    } catch (e) {
      setErr(errorText(e));
    }
    setBusy(false);
  };

  return (
    <main className="page center">
      <form className="card login" onSubmit={submit}>
        <h1>Ажилтны нэвтрэлт</h1>
        <p className="muted small">Хүргэгч болон дэлгүүрийн админ</p>
        {!isSupabaseConfigured() && (
          <div className="notice login-demo">
            <span>Жишээ хувилбар. Нууц үггүйгээр шууд орж үзнэ үү:</span>
            <a className="btn btn-brand" href="/admin/preview">Админаар үзэх</a>
            <a className="btn" href="/courier?demo">Хүргэгчээр үзэх</a>
          </div>
        )}
        <label className="field">
          <span>Имэйл</span>
          <input type="email" autoFocus value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="username" required />
        </label>
        <label className="field">
          <span className="row between">Нууц үг <button type="button" className="link small" aria-pressed={show} onClick={() => setShow(!show)}>{show ? "Нуух" : "Харах"}</button></span>
          <input type={show ? "text" : "password"} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" required />
        </label>
        {err && <div className="notice err">{err}</div>}
        <button className="btn btn-brand wide" disabled={busy}>{busy ? "Нэвтэрч байна…" : "Нэвтрэх"}</button>
        <a href="/" className="link small center-text">← Захиалга хянах</a>
      </form>
    </main>
  );
}
