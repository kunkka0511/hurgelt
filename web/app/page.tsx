"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Illo from "@/components/Illo";
import RoadProgress from "@/components/RoadProgress";
import Buddy from "@/components/Buddy";
import CityRoute from "@/components/CityRoute";
import { StarMark } from "@/components/Star";
import { getRecent, type RecentOrder } from "@/lib/recent";
import { STATUS_COLOR, STATUS_LABEL, formatTime } from "@/lib/status";

export default function Home() {
  const router = useRouter();
  const [value, setValue] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [recent, setRecent] = useState<RecentOrder[]>([]);
  const input = useRef<HTMLInputElement>(null);
  // Үсэг орсон бол захиалгын код, зөвхөн тоо бол утасны дугаар
  const isPhone = /^[\d\s+()-]*\d[\d\s+()-]*$/.test(value);

  useEffect(() => setRecent(getRecent()), []);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!value.trim()) return input.current?.focus();
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch("/api/lookup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(isPhone ? { phone: value } : { code: value }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) setMsg({ ok: false, text: data.error || "Алдаа гарлаа" });
      else if (data.token) {
        router.push(`/t/${data.token}`);
        return;
      } else setMsg({ ok: true, text: `${data.masked} дугаар дээр явж байгаа захиалга байвал линк нь мессежээр очно.` });
    } catch {
      setMsg({ ok: false, text: "Сервертэй холбогдож чадсангүй. Интернэтээ шалгана уу." });
    }
    setBusy(false);
  };

  return (
    <main className="hm">
      <div className="hm-map">
        <CityRoute />
        <span className="hm-osm">© OpenStreetMap</span>
      </div>
      <header className="hm-top">
        <div className="logo">
          <StarMark />
          <span>Од хүргэлт</span>
        </div>
        <a href="/login" className="hm-staff" aria-label="Ажилтны нэвтрэлт">
          <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden><path d="M12 12a4 4 0 100-8 4 4 0 000 8zm0 2c-4 0-8 2-8 5v1h16v-1c0-3-4-5-8-5z" fill="currentColor" /></svg>
        </a>
      </header>

      <h1>Захиалга тань <em>хаана явна?</em></h1>

      <div className="hm-sheet">
        <Buddy mood="hello" size={96} className="hm-buddy" />
        <form className="hm-form" onSubmit={submit} role="search">
          <label htmlFor="lookup">Утасны дугаар эсвэл захиалгын код</label>
          <input
            id="lookup"
            ref={input}
            value={value}
            onChange={(e) => { setValue(e.target.value.toUpperCase()); setMsg(null); }}
            placeholder="9911 2233"
            autoCapitalize="characters"
            autoComplete="off"
            spellCheck={false}
            enterKeyHint="search"
            maxLength={16}
          />
          <button className="btn hm-btn" disabled={busy}>
            {busy ? "Түр хүлээнэ үү…" : isPhone ? "Линкээ мессежээр авах" : "Захиалгаа харах"}
          </button>
          {msg && <div className={`notice ${msg.ok ? "ok" : "err"}`} role="status">{msg.text}</div>}
        </form>

      {recent.length === 0 && <a href="/t/demo" className="hm-try">Жишээ хүргэлт үзэх →</a>}

      {recent.length > 0 && <section className="hm-recent">
        <h2 className="section-title">Сүүлд харсан</h2>
        {recent.map((r) => (
          <a key={r.token} href={`/t/${r.token}`} className="hm-card">
            <div className="hm-card-top">
              {r.image ? <img src={r.image} alt="" className="hm-thumb" /> : <Illo name="box" size={48} className="hm-thumb" />}
              <div className="grow" style={{ minWidth: 0 }}>
                <div className="hm-code">{r.code}</div>
                <div className="small muted hm-title">{r.title}</div>
              </div>
              <span className="hm-pill" style={{ ["--c" as string]: STATUS_COLOR[r.status] }}>{STATUS_LABEL[r.status]}</span>
            </div>
            <RoadProgress status={r.status} remainingKm={null} startKm={null} />
            <div className="hm-foot">
              <span className="small muted">{r.token === "demo" ? "Жишээ захиалга" : `Сүүлд шалгасан ${formatTime(r.at)}`}</span>
              <b>Газрын зураг <span aria-hidden>→</span></b>
            </div>
          </a>
        ))}
      </section>}
      </div>
    </main>
  );
}
