"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function Home() {
  const router = useRouter();
  const [mode, setMode] = useState<"code" | "phone">("code");
  const [value, setValue] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!value.trim()) return;
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch("/api/lookup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(mode === "code" ? { code: value } : { phone: value }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setMsg({ ok: false, text: data.error || "Алдаа гарлаа" });
      } else if (data.token) {
        router.push(`/t/${data.token}`);
        return;
      } else {
        setMsg({
          ok: true,
          text: `Хэрэв ${data.masked} дугаарт идэвхтэй захиалга байвал хянах линкийг SMS-ээр илгээлээ.`,
        });
      }
    } catch {
      setMsg({ ok: false, text: "Сервертэй холбогдож чадсангүй" });
    }
    setBusy(false);
  };

  return (
    <main className="page home">
      <div className="home-hero">
        <div className="logo">
          <svg viewBox="0 0 64 64" width="44" height="44" aria-hidden><rect width="64" height="64" rx="14" fill="#0f172a" /><path d="M32 12c-8.3 0-15 6.6-15 14.8C17 38 32 52 32 52s15-14 15-25.2C47 18.6 40.3 12 32 12z" fill="#f97316" /><circle cx="32" cy="27" r="6" fill="#fff" /></svg>
          <span>Хүргэлт</span>
        </div>
        <h1>Захиалга тань хаана явна?</h1>
        <p className="muted">Курьерыг газрын зураг дээр бодит цагаар харж, ирэх хугацааг мэдээрэй.</p>
      </div>

      <form className="card" onSubmit={submit}>
        <div className="seg" role="tablist">
          <button type="button" role="tab" aria-selected={mode === "code"} className={mode === "code" ? "on" : ""} onClick={() => { setMode("code"); setValue(""); setMsg(null); }}>
            Захиалгын код
          </button>
          <button type="button" role="tab" aria-selected={mode === "phone"} className={mode === "phone" ? "on" : ""} onClick={() => { setMode("phone"); setValue(""); setMsg(null); }}>
            Утасны дугаар
          </button>
        </div>

        {mode === "code" ? (
          <label className="field">
            <span>Захиалгын код</span>
            <input
              autoFocus
              value={value}
              onChange={(e) => setValue(e.target.value.toUpperCase())}
              placeholder="ZM-AB12CD3"
              autoCapitalize="characters"
              autoComplete="off"
              inputMode="text"
              maxLength={12}
            />
          </label>
        ) : (
          <label className="field">
            <span>Утасны дугаар</span>
            <input
              autoFocus
              value={value}
              onChange={(e) => setValue(e.target.value)}
              placeholder="9911 2233"
              inputMode="tel"
              autoComplete="tel"
              maxLength={13}
            />
            <small className="muted">Таны дугаарт хянах линкийг SMS-ээр илгээнэ.</small>
          </label>
        )}

        {msg && <div className={`notice ${msg.ok ? "ok" : "err"}`}>{msg.text}</div>}

        <button className="btn wide" disabled={busy || !value.trim()}>
          {busy ? "Хайж байна…" : mode === "code" ? "Хянах" : "Линк авах"}
        </button>
      </form>

      <p className="center-text">
        <a href="/t/demo" className="link">Жишээ харах →</a>
      </p>
      <footer className="home-foot">
        <a href="/login" className="muted small">Ажилтны нэвтрэлт</a>
      </footer>
    </main>
  );
}
