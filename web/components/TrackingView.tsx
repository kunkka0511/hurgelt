"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Map, { type MapMarker } from "@/components/Map";
import StatusStepper from "@/components/StatusStepper";
import { fetchRoute, formatEta, formatKm, haversineKm, type LatLng, type RouteResult } from "@/lib/geo";
import { formatPhone } from "@/lib/phone";
import { ACTIVE_STATUSES, STATUS_COLOR, STATUS_LABEL, formatMnt, formatTime, type OrderStatus } from "@/lib/status";
import { isSupabaseConfigured, supabase } from "@/lib/supabase";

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
  cash_due: number;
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
    const list: MapMarker[] = [{ id: "dest", kind: "dest", lat: data.dest.lat, lng: data.dest.lng, label: "Хүргэх хаяг" }];
    if (showCourier && loc) {
      const stale = Date.now() - new Date(loc.at).getTime() > 2 * 60_000;
      list.push({
        id: "courier",
        kind: "courier",
        lat: loc.lat,
        lng: loc.lng,
        heading: loc.heading,
        color: STATUS_COLOR[data.status],
        dim: stale,
        label: data.courier?.name,
      });
    }
    return list;
  }, [data, loc, showCourier]);

  const remainingKm = route ? route.km : loc && data ? haversineKm(loc, data.dest) * 1.35 : null;
  const eta = route?.minutes ?? null;
  const fitKey = data ? `${data.status}-${showCourier}` : undefined;

  if (error && !data) {
    return (
      <main className="page center">
        <div className="card empty">
          <div className="empty-icon">📦</div>
          <p>{error}</p>
          <a className="btn" href="/">Буцах</a>
        </div>
      </main>
    );
  }
  if (!data) {
    return (
      <main className="page center">
        <div className="spinner" aria-label="Ачаалж байна" />
      </main>
    );
  }

  const addr = [data.district && `${data.district} дүүрэг`, data.khoroo && `${data.khoroo}-р хороо`, data.address_detail]
    .filter(Boolean)
    .join(", ");

  return (
    <main className="track">
      <div className="track-map">
        <Map markers={markers} line={showCourier ? route?.line : undefined} lineColor={STATUS_COLOR[data.status]} fitKey={fitKey} follow="courier" />
        <a href="/" className="map-back" aria-label="Нүүр хуудас">←</a>
        <span className={`live-badge ${live ? "on" : ""}`}>{live ? "● Шууд" : "○ Холбогдож байна"}</span>
      </div>

      <section className="sheet">
        <div className="sheet-grip" />
        <div className="sheet-head">
          <div>
            <div className="muted small">Захиалга {data.code}</div>
            <h1 className="status-title" style={{ color: STATUS_COLOR[data.status] }}>{STATUS_LABEL[data.status]}</h1>
          </div>
          {data.status === "delivered" && data.delivered_at && (
            <div className="pill ok">{formatTime(data.delivered_at)}</div>
          )}
        </div>

        {showCourier && (
          <div className="eta-row">
            <div className="eta-box">
              <div className="eta-val">{data.status === "approaching" && (eta ?? 99) < 5 ? "Удахгүй" : eta != null ? formatEta(eta) : "…"}</div>
              <div className="eta-lbl">Ирэх хугацаа</div>
            </div>
            <div className="eta-box">
              <div className="eta-val">{remainingKm != null ? formatKm(remainingKm) : "…"}</div>
              <div className="eta-lbl">Үлдсэн зай</div>
            </div>
          </div>
        )}

        {data.status === "created" && <p className="muted">Захиалгыг бэлтгэж байна. Курьер гарахад газрын зураг дээр харагдана.</p>}

        <StatusStepper status={data.status} events={data.events} />

        {data.courier && data.status !== "delivered" && data.status !== "cancelled" && (
          <div className="courier-card">
            <div className="avatar">{data.courier.name.slice(0, 1)}</div>
            <div className="courier-info">
              <div className="courier-name">{data.courier.name}</div>
              <div className="muted small">
                {[data.courier.vehicle, data.courier.plate].filter(Boolean).join(" · ") || "Курьер"}
              </div>
            </div>
            {data.courier.phone && (
              <a className="call-btn" href={`tel:${data.courier.phone}`} aria-label={`Залгах ${formatPhone(data.courier.phone)}`}>
                📞
              </a>
            )}
          </div>
        )}

        <PushButton token={token} demo={demo} status={data.status} />

        <dl className="details">
          <dt>Хаяг</dt>
          <dd>{addr || "—"}{data.w3w && <div className="w3w">///{data.w3w}</div>}</dd>
          {data.items && (<><dt>Бараа</dt><dd>{data.items}</dd></>)}
          {Number(data.cash_due) > 0 && (<><dt>Төлөх дүн</dt><dd><b>{formatMnt(data.cash_due)}</b> (бэлнээр/шилжүүлгээр)</dd></>)}
        </dl>
      </section>
    </main>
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
        code: "ZM-DEMO24",
        status: near ? "approaching" : "in_transit",
        customer_name: "Сараа",
        district: "Баянзүрх",
        khoroo: 4,
        address_detail: "Энхтайвны өргөн чөлөө, 17-р байр, 2-р орц, 45 тоот",
        w3w: null,
        dest: DEMO_DEST,
        items: "Ноолууран цамц ×1, Малгай ×1",
        cash_due: 185000,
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
