"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Map, { type MapMarker } from "@/components/Map";
import Illo from "@/components/Illo";
import LottieSlot from "@/components/LottieSlot";
import StatusStepper from "@/components/StatusStepper";
import { DotProgress } from "@/components/Progress";
import { DEMO_ORDER_CODE } from "@/lib/demo";
import { fetchRoute, formatEta, formatKm, haversineKm, type LatLng, type RouteResult } from "@/lib/geo";
import { formatPhone } from "@/lib/phone";
import { ACTIVE_STATUSES, STATUS_COLOR, STATUS_LABEL, clockIn, formatMnt, formatTime, type OrderStatus } from "@/lib/status";
import { saveRecent } from "@/lib/recent";
import { errorText, isSupabaseConfigured, supabase } from "@/lib/supabase";
import { productsSummary, productsTotalQty, productsWeight, type Product } from "@/lib/types";

export type Tracking = {
  code: string;
  status: OrderStatus;
  customer_name: string;
  district: string | null;
  khoroo: number | null;
  address_detail: string | null;
  w3w: string | null;
  dest: LatLng;
  items: string | null;
  products?: Product[];
  total_amount?: number;
  customer_note?: string | null;
  cash_due: number;
  delivery_date?: string | null;
  created_at?: string | null;
  delivered_at: string | null;
  events: { status: OrderStatus; at: string }[];
  courier: null | {
    name: string;
    phone: string | null;
    vehicle: string | null;
    plate: string | null;
    location: null | (LatLng & { heading: number | null; speed: number | null; at: string });
  };
};

type Props = { token: string; demo?: boolean };

export default function TrackingView({ token, demo = false }: Props) {
  const [data, setData] = useState<Tracking | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [route, setRoute] = useState<RouteResult | null>(null);
  const [live, setLive] = useState(false);
  const routeFrom = useRef<LatLng | null>(null);

  const load = useCallback(async () => {
    if (demo) return;
    const { data: d, error: e } = await supabase().rpc("get_tracking", { p_token: token });
    if (e) setError("Мэдээлэл ачаалж чадсангүй. Интернэт холболтоо шалгана уу.");
    else if (!d) setError("Захиалга олдсонгүй. Линк буруу эсвэл хугацаа нь дууссан байна.");
    else {
      setError(null);
      setData(d as Tracking);
    }
  }, [token, demo]);

  // Анхны ачаалал + Realtime broadcast (track:<token>)
  useEffect(() => {
    if (demo) return;
    if (!isSupabaseConfigured()) {
      setError("Систем тохируулагдаагүй байна.");
      return;
    }
    load();
    const ch = supabase()
      .channel(`track:${token}`)
      .on("broadcast", { event: "location" }, ({ payload }) => {
        setData((prev) =>
          prev?.courier
            ? { ...prev, courier: { ...prev.courier, location: payload as NonNullable<Tracking["courier"]>["location"] } }
            : prev,
        );
      })
      .on("broadcast", { event: "update" }, () => load())
      .subscribe((s) => setLive(s === "SUBSCRIBED"));
    // Утас унтаад сэрэхэд дахин татах
    const onVis = () => document.visibilityState === "visible" && load();
    document.addEventListener("visibilitychange", onVis);
    const poll = setInterval(load, 60_000);
    return () => {
      supabase().removeChannel(ch);
      document.removeEventListener("visibilitychange", onVis);
      clearInterval(poll);
    };
  }, [token, demo, load]);

  // Демо: курьерыг зам дагуу хөдөлгөх
  useDemo(demo, setData, setLive);

  const loc = data?.courier?.location ?? null;
  const showCourier = !!(data && loc && ACTIVE_STATUSES.includes(data.status));

  // Замын зай / ETA — курьер 150 м-ээс илүү хөдөлсөн үед л дахин тооцно
  useEffect(() => {
    if (!data || !loc || !showCourier) {
      setRoute(null);
      return;
    }
    if (routeFrom.current && haversineKm(routeFrom.current, loc) < 0.15 && route) return;
    routeFrom.current = { lat: loc.lat, lng: loc.lng };
    const ac = new AbortController();
    fetchRoute([loc, data.dest], ac.signal).then((r) => !ac.signal.aborted && setRoute(r));
    return () => ac.abort();
  }, [loc?.lat, loc?.lng, data?.dest.lat, data?.dest.lng, showCourier]); // eslint-disable-line react-hooks/exhaustive-deps

  const markers = useMemo<MapMarker[]>(() => {
    if (!data) return [];
    const list: MapMarker[] = [{ id: "dest", kind: "target", lat: data.dest.lat, lng: data.dest.lng, label: "Хүргэх хаяг" }];
    if (showCourier && loc) {
      list.push({
        id: "courier",
        kind: "courier",
        lat: loc.lat,
        lng: loc.lng,
        heading: loc.heading,
        color: "#14213d",
        dim: Date.now() - new Date(loc.at).getTime() > 2 * 60_000,
        label: data.courier?.name,
      });
    }
    return list;
  }, [data, loc, showCourier]);

  // Энэ төхөөрөмж дээр "Сүүлд хянасан" жагсаалтад хадгална
  useEffect(() => {
    if (!data) return;
    saveRecent({
      token,
      code: data.code,
      status: data.status,
      title: productsSummary(data.products, data.items) || "Захиалга",
      image: data.products?.find((p) => p.image)?.image ?? null,
      at: new Date().toISOString(),
    });
  }, [token, data?.code, data?.status]); // eslint-disable-line react-hooks/exhaustive-deps

  const stale = !!loc && Date.now() - new Date(loc.at).getTime() > 2 * 60_000;
  const remainingKm = route ? route.km : loc && data ? haversineKm(loc, data.dest) * 1.35 : null;
  const eta = route?.minutes ?? null;
  const fitKey = data ? `${data.status}-${showCourier}` : undefined;

  if (error && !data) {
    return (
      <main className="page center">
        <div className="card empty">
          <Illo name="empty" size={120} />
          <p>{error}</p>
          <a className="btn btn-brand" href="/">Нүүр хуудас руу</a>
        </div>
      </main>
    );
  }
  if (!data) {
    return (
      <main className="page center">
        <LottieSlot name="loading" size={140} fallback={<div className="spinner" aria-label="Ачаалж байна" />} />
      </main>
    );
  }

  const addr = [data.district && `${data.district} дүүрэг`, data.khoroo && `${data.khoroo}-р хороо`, data.address_detail]
    .filter(Boolean)
    .join(", ");
  const products = data.products ?? [];
  const qty = productsTotalQty(products);
  const kg = productsWeight(products);
  const total = Number(data.total_amount) || products.reduce((n, p) => n + (Number(p.price) || 0) * (Number(p.qty) || 1), 0);
  const finished = data.status === "delivered" || data.status === "cancelled";
  const etaText = data.status === "approaching" && (eta ?? 99) < 5 ? "Удахгүй" : eta != null ? `≈ ${clockIn(eta)}` : "…";

  return (
    <main className="tk">
      <div className="tk-map">
        <Map markers={markers} line={showCourier ? route?.line : undefined} lineColor="#14213d" fitKey={fitKey} follow="courier" />
        <header className="tk-top">
          <a href="/" className="tk-icon" aria-label="Нүүр хуудас">←</a>
          <span className="tk-title">
            Захиалга хянах
            <span className={`tk-live ${live && !demo ? "on" : ""} ${demo ? "demo" : ""}`}>
              {demo ? "Жишээ: жинхэнэ курьер биш" : live ? "● Шууд" : "○ Холбогдож байна"}
            </span>
          </span>
          <ShareButton token={token} />
        </header>
      </div>

      <div className="tk-panel">
        <section className="tk-sheet" aria-label="Захиалгын төлөв">
          <div className="sheet-grip" />
          <div className="tk-head">
            <div>
              <div className="tk-lbl">Захиалгын дугаар</div>
              <div className="tk-code">{data.code}</div>
            </div>
            <span className="tk-status" style={{ ["--c" as string]: STATUS_COLOR[data.status] }}>{STATUS_LABEL[data.status]}</span>
          </div>

          <DotProgress status={data.status} />

          <div className="tk-dates">
            <div>
              <div className="tk-lbl">Захиалсан, {formatDay(data.created_at)}</div>
              <b>{formatTime(data.created_at)}</b>
            </div>
            <div className="right">
              <div className="tk-lbl">{data.status === "delivered" ? "Хүргэгдсэн" : "Хүргэх өдөр"}</div>
              <b>
                {data.status === "delivered"
                  ? formatTime(data.delivered_at)
                  : formatDay(data.delivery_date ?? data.created_at)}
              </b>
            </div>
          </div>

          {showCourier && (
            <div className="tk-eta">
              <LottieSlot name={data.status === "approaching" ? "approaching" : "on-the-way"} size={56} fallback={<Illo name="truck" size={56} />} />
              <div className="grow">
                <div className="tk-eta-big">{etaText}</div>
                <div className="tk-eta-sub">
                  {eta != null && `${eta < 60 ? `${Math.max(1, Math.round(eta))} минут` : formatEta(eta)} · `}
                  {remainingKm != null ? `${formatKm(remainingKm)} үлдлээ` : ""}
                  {stale && ` · сүүлд ${formatTime(loc!.at)}`}
                </div>
              </div>
            </div>
          )}

          {data.status === "created" && (
            <div className="tk-eta">
              <LottieSlot name="loading" size={56} fallback={<Illo name="box" size={56} />} />
              <div className="tk-eta-sub grow">Бараагаа савлаж байна. Курьер гармагц газрын зураг дээр харагдана.</div>
            </div>
          )}

          {data.status === "delivered" && (
            <div className="tk-eta">
              <LottieSlot name="delivered" size={64} loop={false} fallback={<Illo name="delivered" size={56} />} />
              <div className="grow">
                <div className="tk-eta-big">Хүрлээ!</div>
                <div className="tk-eta-sub">Захиалгаа хүлээн авсанд баярлалаа.</div>
              </div>
            </div>
          )}

          <hr className="tk-hr" />

          <div className="tk-grid">
            <Illo name="box" size={128} className="tk-box" />
            <div className="span2">
              <div className="tk-lbl">Хүргэх хаяг</div>
              <div className="tk-val">{addr || "—"}</div>
              {data.w3w && <div className="w3w small">///{data.w3w}</div>}
            </div>
            <div>
              <div className="tk-lbl">Хүлээн авагч</div>
              <div className="tk-val">{data.customer_name}</div>
            </div>
            <div>
              <div className="tk-lbl">{Number(data.cash_due) > 0 ? "Төлөх дүн" : "Үнэ"}</div>
              <div className="tk-val">{Number(data.cash_due) > 0 ? formatMnt(data.cash_due) : total ? formatMnt(total) : "Төлөгдсөн"}</div>
            </div>
            <div>
              <div className="tk-lbl">Тоо</div>
              <div className="tk-val">{qty ? `${qty} ширхэг` : "—"}</div>
            </div>
            <div>
              <div className="tk-lbl">Жин</div>
              <div className="tk-val">{kg ? `${Math.round(kg * 10) / 10} кг` : "—"}</div>
            </div>
          </div>

          {data.courier && !finished && (
            <div className="tk-courier">
              <div className="tk-ava">{data.courier.name.slice(0, 1)}</div>
              <div className="grow" style={{ minWidth: 0 }}>
                <div className="tk-val">{data.courier.name}</div>
                <div className="tk-lbl">{[data.courier.vehicle, data.courier.plate].filter(Boolean).join(" · ") || "Курьер"}</div>
              </div>
              {data.courier.phone && (
                <>
                  <a className="tk-round call" href={`tel:${data.courier.phone}`} aria-label={`Залгах ${formatPhone(data.courier.phone)}`}>
                    <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden><path d="M6.6 10.8a15.1 15.1 0 006.6 6.6l2.2-2.2a1 1 0 011-.25 11.4 11.4 0 003.6.57 1 1 0 011 1V20a1 1 0 01-1 1A17 17 0 013 4a1 1 0 011-1h3.5a1 1 0 011 1c0 1.25.2 2.45.57 3.6a1 1 0 01-.25 1z" fill="currentColor" /></svg>
                  </a>
                  <a className="tk-round chat" href={`sms:${data.courier.phone}`} aria-label="Мессеж бичих">
                    <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden><path d="M4 4h16a2 2 0 012 2v10a2 2 0 01-2 2H8l-4 4V6a2 2 0 012-2zm3 6.5a1.5 1.5 0 100 3 1.5 1.5 0 000-3zm5 0a1.5 1.5 0 100 3 1.5 1.5 0 000-3zm5 0a1.5 1.5 0 100 3 1.5 1.5 0 000-3z" fill="currentColor" /></svg>
                  </a>
                </>
              )}
            </div>
          )}
        </section>

        <section className="tk-more">
          <PushButton token={token} demo={demo} status={data.status} />
          {!finished && <CourierNote token={token} demo={demo} initial={data.customer_note ?? null} />}
          <ProductList data={data} />
          {!products.length && data.items && (
            <div className="card"><div className="small muted">Бараа</div><div>{data.items}</div></div>
          )}
          <details className="tk-details">
            <summary>Хүргэлтийн дэлгэрэнгүй явц</summary>
            <StatusStepper status={data.status} events={data.events} />
          </details>
        </section>
      </div>
    </main>
  );
}

/** "11-р сарын 29", өнөөдөр бол "Өнөөдөр" (хөтчүүд mn-MN огноог дэмждэггүй) */
function formatDay(iso: string | null | undefined): string {
  if (!iso) return "";
  const ub = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Ulaanbaatar" }).format(d);
  const day = /^\d{4}-\d{2}-\d{2}$/.test(iso) ? iso : ub(new Date(iso));
  if (day === ub(new Date())) return "Өнөөдөр";
  const [, m, d] = day.split("-").map(Number);
  return `${m}-р сарын ${d}`;
}

function ShareButton({ token }: { token: string }) {
  const [done, setDone] = useState(false);
  const share = async () => {
    const url = `${location.origin}/t/${token}`;
    try {
      if (navigator.share) await navigator.share({ title: "Хүрлээ: захиалга хянах", url });
      else {
        await navigator.clipboard.writeText(url);
        setDone(true);
        setTimeout(() => setDone(false), 1800);
      }
    } catch {}
  };
  return (
    <button className="tk-icon" onClick={share} aria-label="Линк хуваалцах">
      {done ? "✓" : (
        <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden><path d="M18 8a3 3 0 10-2.8-4H15a3 3 0 00.1.8L8.9 8.2a3 3 0 100 4.6l6.2 3.4A3 3 0 1018 14a3 3 0 00-2.1.9l-6.1-3.4a3 3 0 000-1l6.1-3.4A3 3 0 0018 8z" fill="currentColor" /></svg>
      )}
    </button>
  );
}

// ---------------------------------------------------------------------
// Захиалгад юу байгаа вэ: зураг, тоо, үнэ, жин
function ProductList({ data }: { data: Tracking }) {
  const list = data.products ?? [];
  if (!list.length) return null;
  const qty = productsTotalQty(list);
  const kg = productsWeight(list);
  const total = Number(data.total_amount) || list.reduce((n, p) => n + (Number(p.price) || 0) * (Number(p.qty) || 1), 0);
  return (
    <section className="products" aria-label="Захиалгын бараа">
      <div className="section-head">
        <h2 className="section-title">Таны бараа</h2>
        <span className="small muted">{list.length} төрөл</span>
      </div>
      {list.map((p, i) => (
        <div key={i} className="product">
          {p.image ? (
            <img className="product-img" src={p.image} alt={p.name} loading="lazy" />
          ) : (
            <span className="product-img" aria-hidden>📦</span>
          )}
          <div style={{ minWidth: 0 }}>
            <div className="product-name">{p.name}</div>
            <div className="product-meta">
              {p.qty} ширхэг{p.weight_kg ? ` · ${Number(p.weight_kg) * (Number(p.qty) || 1)} кг` : ""}
            </div>
          </div>
          {p.price ? <span className="product-price">{formatMnt(Number(p.price) * (Number(p.qty) || 1))}</span> : <span />}
        </div>
      ))}
    </section>
  );
}

// ---------------------------------------------------------------------
// Хэрэглэгчээс курьерт тэмдэглэл ("Хаалганы код 1234#")
function CourierNote({ token, demo, initial }: { token: string; demo: boolean; initial: string | null }) {
  const [saved, setSaved] = useState<string | null>(initial);
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(initial ?? "");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    if (!editing) {
      setSaved(initial);
      setText(initial ?? "");
    }
  }, [initial]); // eslint-disable-line react-hooks/exhaustive-deps

  const save = async () => {
    setBusy(true);
    setErr(null);
    try {
      if (!demo) {
        const { error } = await supabase().rpc("set_customer_note", { p_token: token, p_note: text });
        if (error) throw error;
      }
      setSaved(text.trim() || null);
      setEditing(false);
    } catch (e) {
      setErr(errorText(e));
    }
    setBusy(false);
  };

  if (!editing) {
    return saved ? (
      <div className="note-box">
        <div className="small muted">Курьерт үлдээсэн тэмдэглэл</div>
        <div className="note-saved">{saved}</div>
        <button className="link small" style={{ alignSelf: "flex-start" }} onClick={() => setEditing(true)}>Засах</button>
      </div>
    ) : (
      <button className="btn btn-outline wide" onClick={() => setEditing(true)}>✎ Курьерт тэмдэглэл үлдээх</button>
    );
  }
  return (
    <div className="note-box">
      <label htmlFor="courier-note" className="small b">Курьерт хэлэх зүйл</label>
      <textarea
        id="courier-note"
        value={text}
        maxLength={300}
        autoFocus
        onChange={(e) => setText(e.target.value)}
        placeholder="Жишээ: Хаалганы код 1234#, 2-р орц. Харуулд үлдээж болно."
      />
      {err && <div className="notice err">{err}</div>}
      <div className="row gap">
        <button className="btn btn-brand grow" onClick={save} disabled={busy}>{busy ? "Хадгалж байна…" : "Хадгалах"}</button>
        <button className="btn btn-ghost" onClick={() => { setEditing(false); setText(saved ?? ""); }}>Болих</button>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------
// "Ойртож байна" push мэдэгдэл
function PushButton({ token, demo, status }: { token: string; demo: boolean; status: OrderStatus }) {
  const [state, setState] = useState<"idle" | "on" | "denied" | "unsupported" | "busy">("idle");
  useEffect(() => {
    if (typeof window === "undefined") return;
    if (!("serviceWorker" in navigator) || !("PushManager" in window) || !process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY) {
      setState("unsupported");
      return;
    }
    if (Notification.permission === "denied") setState("denied");
    try {
      if (localStorage.getItem(`push:${token}`)) setState("on");
    } catch {}
  }, [token]);

  if (demo || state === "unsupported" || ["approaching", "delivered", "cancelled"].includes(status)) return null;

  const subscribe = async () => {
    setState("busy");
    try {
      const perm = await Notification.requestPermission();
      if (perm !== "granted") return setState("denied");
      const reg = await navigator.serviceWorker.register("/sw.js");
      await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlB64(process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY!),
      });
      const res = await fetch("/api/push/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, subscription: sub.toJSON() }),
      });
      if (!res.ok) throw new Error();
      try {
        localStorage.setItem(`push:${token}`, "1");
      } catch {}
      setState("on");
    } catch {
      setState("idle");
    }
  };

  if (state === "on") return <div className="notice ok">🔔 Курьер ойртоход мэдэгдэл ирнэ</div>;
  if (state === "denied") return <div className="notice">Мэдэгдэл хаалттай байна. Хөтчийн тохиргооноос зөвшөөрнө үү.</div>;
  return (
    <button className="btn btn-outline wide" onClick={subscribe} disabled={state === "busy"}>
      🔔 Ойртоход надад мэдэгдэх
    </button>
  );
}

function urlB64(base64: string): Uint8Array<ArrayBuffer> {
  const pad = "=".repeat((4 - (base64.length % 4)) % 4);
  const raw = atob((base64 + pad).replace(/-/g, "+").replace(/_/g, "/"));
  const out = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

// ---------------------------------------------------------------------
// Демо горим (/t/demo): backend-гүйгээр дизайныг харуулах
const DEMO_PATH: LatLng[] = [
  { lat: 47.9137, lng: 106.8836 },
  { lat: 47.9152, lng: 106.8935 },
  { lat: 47.9165, lng: 106.9052 },
  { lat: 47.9183, lng: 106.9167 },
  { lat: 47.9203, lng: 106.9262 },
  { lat: 47.9221, lng: 106.9343 },
  { lat: 47.9238, lng: 106.9399 },
];
const DEMO_DEST: LatLng = { lat: 47.9262, lng: 106.9425 };

function useDemo(demo: boolean, setData: (d: Tracking) => void, setLive: (b: boolean) => void) {
  useEffect(() => {
    if (!demo) return;
    setLive(true);
    const t0 = Date.now();
    const base = new Date(t0 - 25 * 60_000);
    const ev = (s: OrderStatus, min: number) => ({ status: s, at: new Date(base.getTime() + min * 60_000).toISOString() });
    let i = 0;
    const tick = () => {
      const seg = Math.min(i / 6, DEMO_PATH.length - 1.001);
      const a = DEMO_PATH[Math.floor(seg)];
      const b = DEMO_PATH[Math.floor(seg) + 1];
      const k = seg - Math.floor(seg);
      const p = { lat: a.lat + (b.lat - a.lat) * k, lng: a.lng + (b.lng - a.lng) * k };
      const near = haversineKm(p, DEMO_DEST) < 1;
      const heading = (Math.atan2(b.lng - a.lng, b.lat - a.lat) * 180) / Math.PI;
      setData({
        code: DEMO_ORDER_CODE,
        status: near ? "approaching" : "in_transit",
        customer_name: "Сараа",
        district: "Баянзүрх",
        khoroo: 4,
        address_detail: "Энхтайвны өргөн чөлөө, 17-р байр, 2-р орц, 45 тоот",
        w3w: null,
        dest: DEMO_DEST,
        items: "Ноолууран цамц ×1, Малгай ×1",
        products: [
          { name: "Ноолууран цамц, саарал, M", qty: 1, price: 159000, weight_kg: 0.4 },
          { name: "Ноосон малгай", qty: 1, price: 26000, weight_kg: 0.1 },
        ],
        total_amount: 185000,
        customer_note: null,
        cash_due: 185000,
        created_at: base.toISOString(),
        delivery_date: base.toISOString(),
        delivered_at: null,
        events: [ev("created", 0), ev("left_warehouse", 12), ev("in_transit", 14), ...(near ? [ev("approaching", 25)] : [])],
        courier: {
          name: "Бат-Эрдэнэ",
          phone: "99112233",
          vehicle: "Toyota Prius, цагаан",
          plate: "1234 УБА",
          location: { ...p, heading, speed: 8, at: new Date().toISOString() },
        },
      });
      i = (i + 1) % 40;
    };
    tick();
    const id = setInterval(tick, 3000);
    return () => clearInterval(id);
  }, [demo, setData, setLive]);
}
