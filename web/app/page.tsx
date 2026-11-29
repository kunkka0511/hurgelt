"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Illo from "@/components/Illo";
import { MiniDots } from "@/components/Progress";
import { DEMO_ORDER_CODE } from "@/lib/demo";
import { getRecent, type RecentOrder } from "@/lib/recent";
import { STATUS_COLOR, STATUS_LABEL, formatTime } from "@/lib/status";

export default function Home() {
  const router = useRouter();
  const [mode, setMode] = useState<"code" | "phone">("code");
  const [value, setValue] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [recent, setRecent] = useState<RecentOrder[]>([]);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => setRecent(getRecent()), []);

  const pick = (m: "code" | "phone") => {
    setMode(m);
    setValue("");
    setMsg(null);
    setTimeout(() => input.current?.focus(), 0);
  };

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
      if (!res.ok) setMsg({ ok: false, text: data.error || "Алдаа гарлаа" });
      else if (data.token) {
        router.push(`/t/${data.token}`);
        return;
      } else setMsg({ ok: true, text: `Хэрэв ${data.masked} дугаарт идэвхтэй захиалга байвал хянах линкийг SMS-ээр илгээлээ.` });
    } catch {
      setMsg({ ok: false, text: "Сервертэй холбогдож чадсангүй. Интернэтээ шалгана уу." });
    }
    setBusy(false);
  };

  return (
    <main className="hm">
      <header className="hm-top">
        <div className="logo">
          <svg viewBox="0 0 64 64" width="40" height="40" aria-hidden><rect width="64" height="64" rx="16" fill="#14213d" /><path d="M32 10c-9.4 0-17 7.4-17 16.6C15 39.2 32 55 32 55s17-15.8 17-28.4C49 17.4 41.4 10 32 10z" fill="#f26a1b" /><path d="M24.5 27.5l5.2 5.2 10-10.4" fill="none" stroke="#fff" strokeWidth="4.4" strokeLinecap="round" strokeLinejoin="round" /></svg>
          <span>Хүрлээ</span>
        </div>
        <a href="/login" className="hm-staff" aria-label="Ажилтны нэвтрэлт">
          <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden><path d="M12 12a4 4 0 100-8 4 4 0 000 8zm0 2c-4 0-8 2-8 5v1h16v-1c0-3-4-5-8-5z" fill="currentColor" /></svg>
        </a>
      </header>

      <section className="hm-hero">
        <div className="hm-hero-text">
          <h1>Хүрлээ.<br />Цагтаа.</h1>
          <p>Курьер газрын зураг дээр шууд. Хэдэн цагт ирэхийг минут тутамд шинэчилнэ.</p>
        </div>
        <Illo name="truck" size={150} className="hm-hero-illo" />
      </section>

      <form className="hm-search" onSubmit={submit} role="search">
        <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden className="hm-search-ico"><path d="M10 4a6 6 0 104.5 10l4.7 4.7 1.4-1.4-4.7-4.7A6 6 0 0010 4zm0 2a4 4 0 110 8 4 4 0 010-8z" fill="currentColor" /></svg>
        <input
          id="lookup"
          ref={input}
          value={value}
          onChange={(e) => setValue(mode === "code" ? e.target.value.toUpperCase() : e.target.value)}
          placeholder={mode === "code" ? "Захиалгын код: ZM-AB12CD3" : "Утасны дугаар: 9911 2233"}
          aria-label={mode === "code" ? "Захиалгын код" : "Утасны дугаар"}
          inputMode={mode === "code" ? "text" : "tel"}
          autoCapitalize={mode === "code" ? "characters" : "off"}
          autoComplete={mode === "code" ? "off" : "tel"}
          maxLength={mode === "code" ? 12 : 13}
        />
        <button className="hm-go" disabled={busy || !value.trim()} aria-label={mode === "code" ? "Хянах" : "Линк авах"}>
          {busy ? "…" : <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden><path d="M5 12h12m-5-6 6 6-6 6" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" /></svg>}
        </button>
      </form>
      {msg && <div className={`notice ${msg.ok ? "ok" : "err"}`} role="status">{msg.text}</div>}

      <div className="hm-tiles">
        <button type="button" className={`hm-tile ${mode === "code" ? "on" : ""}`} onClick={() => pick("code")}>
          <span className="hm-tl">Кодоор<br />хянах</span>
          <Illo name="box" size={84} />
        </button>
        <button type="button" className={`hm-tile ${mode === "phone" ? "on" : ""}`} onClick={() => pick("phone")}>
          <span className="hm-tl">Утсаар<br />хайх</span>
          <Illo name="phone-track" size={84} />
        </button>
      </div>

      <section className="hm-recent">
        <div className="section-head">
          <h2 className="section-title">Сүүлд хянасан</h2>
          {recent.length === 0 && <span className="small muted">Жишээ</span>}
        </div>
        {(recent.length ? recent : [DEMO]).map((r) => (
          <a key={r.token} href={`/t/${r.token}`} className="hm-card">
            <div className="hm-card-top">
              {r.image ? <img src={r.image} alt="" className="hm-thumb" /> : <Illo name="box" size={48} className="hm-thumb" />}
              <div className="grow" style={{ minWidth: 0 }}>
                <div className="hm-code">{r.code}</div>
                <div className="small muted hm-title">{r.title}</div>
              </div>
              <span className="hm-pill" style={{ ["--c" as string]: STATUS_COLOR[r.status] }}>{STATUS_LABEL[r.status]}</span>
            </div>
            <MiniDots status={r.status} />
            <div className="small muted">{r.token === "demo" ? "Жишээ захиалга: хянах хуудас ямар байхыг үзэх" : `Сүүлд шалгасан ${formatTime(r.at)}`}</div>
          </a>
        ))}
      </section>
    </main>
  );
}

const DEMO: RecentOrder = {
  token: "demo",
  code: DEMO_ORDER_CODE,
  status: "in_transit",
  title: "Ноолууран цамц, Ноосон малгай",
  at: "",
};
