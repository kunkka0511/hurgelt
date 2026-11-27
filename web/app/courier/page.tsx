"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Map, { type MapMarker } from "@/components/Map";
import SignaturePad, { compressImage, type SignaturePadHandle } from "@/components/SignaturePad";
import { fetchRoute, haversineKm, navigationUrl, orderStopsNearest, formatKm, formatEta, type RouteResult } from "@/lib/geo";
import { formatPhone } from "@/lib/phone";
import {
  ACTIVE_STATUSES,
  STATUS_COLOR,
  STATUS_LABEL,
  formatMnt,
  formatTime,
  nextCourierStatus,
  ubToday,
} from "@/lib/status";
import { authedFetch, errorText, supabase } from "@/lib/supabase";
import { orderAddress, type Order } from "@/lib/types";
import { useLocationSender } from "@/lib/useLocationSender";
import { useStaff } from "@/lib/useStaff";

export default function CourierPage() {
  const { profile, signOut } = useStaff("courier");
  const [orders, setOrders] = useState<Order[]>([]);
  const [tab, setTab] = useState<"list" | "map">("list");
  const [onDuty, setOnDuty] = useState(false);
  const [delivering, setDelivering] = useState<Order | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const loc = useLocationSender(onDuty);

  useEffect(() => {
    try {
      setOnDuty(localStorage.getItem("onDuty") === "1");
    } catch {}
  }, []);
  const toggleDuty = () => {
    const v = !onDuty;
    setOnDuty(v);
    try {
      localStorage.setItem("onDuty", v ? "1" : "0");
    } catch {}
  };

  const load = useCallback(async () => {
    if (!profile) return;
    const today = ubToday();
    const { data, error } = await supabase()
      .from("orders")
      .select("*")
      .eq("courier_id", profile.id)
      .or(`delivery_date.eq.${today},status.in.(created,left_warehouse,in_transit,approaching)`)
      .neq("status", "cancelled")
      .order("route_seq", { ascending: true, nullsFirst: false })
      .order("created_at");
    if (error) setToast(error.message);
    else setOrders(data as Order[]);
  }, [profile]);

  useEffect(() => {
    if (!profile) return;
    load();
    const ch = supabase()
      .channel(`courier-orders-${profile.id}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "orders", filter: `courier_id=eq.${profile.id}` }, () => load())
      .subscribe();
    return () => {
      supabase().removeChannel(ch);
    };
  }, [profile, load]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(t);
  }, [toast]);

  const me = loc.position ?? (profile?.last_lat ? { lat: profile.last_lat, lng: profile.last_lng! } : null);

  // Идэвхтэй захиалгуудыг ойрын дарааллаар (админ route_seq тавьсан бол түүгээр)
  const { active, done } = useMemo(() => {
    const open = orders.filter((o) => o.status !== "delivered");
    const withSeq = open.filter((o) => o.route_seq != null);
    const noSeq = open.filter((o) => o.route_seq == null).map((o) => ({ ...o, lat: o.dest_lat, lng: o.dest_lng }));
    return {
      active: [...withSeq, ...orderStopsNearest(me, noSeq)],
      done: orders.filter((o) => o.status === "delivered"),
    };
  }, [orders, me?.lat, me?.lng]); // eslint-disable-line react-hooks/exhaustive-deps

  const advance = async (o: Order) => {
    const next = nextCourierStatus(o.status);
    if (!next) return;
    const { error } = await supabase().rpc("set_order_status", { p_order: o.id, p_status: next });
    if (error) setToast(error.message);
    else {
      setToast(`${o.code}: ${STATUS_LABEL[next]}`);
      if (next === "approaching") authedFetch("/api/notify", { orderIds: [o.id] }).catch(() => {});
      if (!onDuty && next === "left_warehouse") toggleDuty();
      load();
    }
  };

  if (!profile) return <main className="page center"><div className="spinner" /></main>;

  return (
    <main className="app">
      <header className="topbar">
        <div>
          <div className="topbar-title">{profile.full_name || "Курьер"}</div>
          <div className="small muted-inv">
            {onDuty
              ? loc.error
                ? `⚠ ${loc.error}`
                : loc.lastSentAt
                  ? `Байршил илгээсэн ${formatTime(loc.lastSentAt.toISOString())}`
                  : "Байршил тодорхойлж байна…"
              : "Ажилд гараагүй"}
          </div>
        </div>
        <button className={`duty ${onDuty ? "on" : ""}`} onClick={toggleDuty} aria-pressed={onDuty}>
          {onDuty ? "● Ажилд" : "Ажил эхлэх"}
        </button>
      </header>

      <div className="tabs">
        <button className={tab === "list" ? "on" : ""} onClick={() => setTab("list")}>Захиалга ({active.length})</button>
        <button className={tab === "map" ? "on" : ""} onClick={() => setTab("map")}>Маршрут</button>
      </div>

      {tab === "list" ? (
        <div className="list">
          {active.length === 0 && <div className="empty card">Өнөөдөр хүргэх захиалга алга 🎉</div>}
          {active.map((o, i) => (
            <OrderCard key={o.id} o={o} n={i + 1} me={me} onAdvance={() => advance(o)} onDeliver={() => setDelivering(o)} />
          ))}
          {done.length > 0 && (
            <>
              <h3 className="section-title">Хүргэсэн ({done.length})</h3>
              {done.map((o) => (
                <div key={o.id} className="card order done">
                  <div className="row between">
                    <b>{o.code}</b>
                    <span className="small muted">{formatTime(o.delivered_at)}</span>
                  </div>
                  <div className="small muted">{o.customer_name} · {orderAddress(o)}</div>
                  {o.cash_collected && <div className="small">💵 {formatMnt(o.cash_amount)} авсан</div>}
                  {!o.cash_collected && o.cash_note && <div className="small">📝 {o.cash_note}</div>}
                </div>
              ))}
            </>
          )}
          <button className="btn btn-ghost wide" onClick={signOut}>Гарах</button>
        </div>
      ) : (
        <RouteMap me={me} heading={loc.position?.heading ?? null} stops={active} />
      )}

      {delivering && (
        <DeliverySheet
          o={delivering}
          onClose={() => setDelivering(null)}
          onDone={() => {
            setDelivering(null);
            setToast("Хүргэлт баталгаажлаа ✓");
            load();
          }}
        />
      )}
      {toast && <div className="toast" role="status">{toast}</div>}
    </main>
  );
}

function OrderCard({
  o,
  n,
  me,
  onAdvance,
  onDeliver,
}: {
  o: Order;
  n: number;
  me: { lat: number; lng: number } | null;
  onAdvance: () => void;
  onDeliver: () => void;
}) {
  const next = nextCourierStatus(o.status);
  const dist = me ? haversineKm(me, { lat: o.dest_lat, lng: o.dest_lng }) * 1.35 : null;
  return (
    <article className="card order">
      <div className="row between">
        <div className="row gap">
          <span className="num">{n}</span>
          <b>{o.code}</b>
        </div>
        <span className="chip" style={{ background: STATUS_COLOR[o.status] }}>{STATUS_LABEL[o.status]}</span>
      </div>
      <div className="order-cust">
        <div>
          <div className="b">{o.customer_name}</div>
          <div className="small muted">{orderAddress(o)}</div>
          {o.w3w && <div className="w3w small">///{o.w3w}</div>}
        </div>
        <a className="call-btn sm" href={`tel:${o.customer_phone}`} aria-label={`Залгах ${formatPhone(o.customer_phone)}`}>📞</a>
      </div>
      {o.items && <div className="small">📦 {o.items}</div>}
      {o.note && <div className="small">💬 {o.note}</div>}
      <div className="row between small">
        <span>{Number(o.cash_due) > 0 ? <b>💵 Авах: {formatMnt(o.cash_due)}</b> : <span className="muted">Төлбөр төлөгдсөн</span>}</span>
        {dist != null && <span className="muted">≈ {formatKm(dist)}</span>}
      </div>
      <div className="actions">
        <a className="btn btn-outline" href={navigationUrl({ lat: o.dest_lat, lng: o.dest_lng })} target="_blank" rel="noreferrer">
          🧭 Чиглэл
        </a>
        {next && <button className="btn" style={{ background: STATUS_COLOR[next] }} onClick={onAdvance}>{STATUS_LABEL[next]}</button>}
        {ACTIVE_STATUSES.includes(o.status) && (
          <button className="btn btn-ok" onClick={onDeliver}>✓ Хүлээлгэн өгөх</button>
        )}
      </div>
    </article>
  );
}

function RouteMap({ me, heading, stops }: { me: { lat: number; lng: number } | null; heading: number | null; stops: Order[] }) {
  const [route, setRoute] = useState<RouteResult | null>(null);
  const key = stops.map((s) => s.id).join(",");
  const meRef = useRef(me);
  meRef.current = me;

  useEffect(() => {
    const pts = [...(meRef.current ? [meRef.current] : []), ...stops.slice(0, 20).map((s) => ({ lat: s.dest_lat, lng: s.dest_lng }))];
    if (pts.length < 2) {
      setRoute(null);
      return;
    }
    const ac = new AbortController();
    fetchRoute(pts, ac.signal).then((r) => !ac.signal.aborted && setRoute(r));
    return () => ac.abort();
  }, [key, !!me]); // eslint-disable-line react-hooks/exhaustive-deps

  const markers: MapMarker[] = [
    ...stops.map((s, i) => ({
      id: s.id,
      kind: "stop" as const,
      num: i + 1,
      lat: s.dest_lat,
      lng: s.dest_lng,
      color: STATUS_COLOR[s.status],
      label: `${s.code} · ${s.customer_name}`,
    })),
    ...(me ? [{ id: "me", kind: "courier" as const, lat: me.lat, lng: me.lng, heading, label: "Би" }] : []),
  ];

  return (
    <div className="route-wrap">
      <Map markers={markers} line={route?.line} fitKey={key} />
      {route && (
        <div className="route-summary">
          {stops.length} цэг · {formatKm(route.km)} · ≈ {formatEta(route.minutes)}
        </div>
      )}
    </div>
  );
}

function DeliverySheet({ o, onClose, onDone }: { o: Order; onClose: () => void; onDone: () => void }) {
  const [photo, setPhoto] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [sigEmpty, setSigEmpty] = useState(true);
  const [recipient, setRecipient] = useState(o.customer_name);
  const cashDue = Number(o.cash_due) > 0;
  const [cash, setCash] = useState(cashDue);
  const [cashAmount, setCashAmount] = useState(String(o.cash_due ?? 0));
  const [cashNote, setCashNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const sig = useRef<SignaturePadHandle>(null);

  useEffect(() => () => {
    if (preview) URL.revokeObjectURL(preview);
  }, [preview]);

  const submit = async () => {
    setErr(null);
    if (!photo && sigEmpty) return setErr("Зураг эсвэл гарын үсгийн аль нэгийг авна уу");
    if (cashDue && !cash && !cashNote.trim()) return setErr("Бэлэн мөнгө аваагүй шалтгаанаа бичнэ үү");
    setBusy(true);
    try {
      const db = supabase();
      const ts = Date.now();
      let photoPath = "";
      let sigPath = "";
      if (photo) {
        const blob = await compressImage(photo);
        photoPath = `${o.id}/photo-${ts}.jpg`;
        const { error } = await db.storage.from("proofs").upload(photoPath, blob, { contentType: "image/jpeg" });
        if (error) throw error;
      }
      const sigBlob = await sig.current?.toBlob();
      if (sigBlob) {
        sigPath = `${o.id}/signature-${ts}.png`;
        const { error } = await db.storage.from("proofs").upload(sigPath, sigBlob, { contentType: "image/png" });
        if (error) throw error;
      }
      const { error } = await db.rpc("complete_delivery", {
        p_order: o.id,
        p_photo_path: photoPath,
        p_signature_path: sigPath,
        p_recipient_name: recipient.trim() || null,
        p_cash_collected: cash,
        p_cash_amount: cash ? Number(cashAmount.replace(/\D/g, "")) || 0 : null,
        p_cash_note: cashNote.trim() || null,
      });
      if (error) throw error;
      onDone();
    } catch (e) {
      setErr(errorText(e));
    }
    setBusy(false);
  };

  return (
    <div className="modal" role="dialog" aria-modal="true" aria-label="Хүлээлгэн өгөх">
      <div className="modal-card">
        <div className="row between">
          <h2>Хүлээлгэн өгөх · {o.code}</h2>
          <button className="icon-btn" onClick={onClose} aria-label="Хаах">✕</button>
        </div>

        <label className="photo-input">
          {preview ? <img src={preview} alt="Хүлээлгэн өгсөн зураг" /> : <span>📷 Зураг авах</span>}
          <input
            type="file"
            accept="image/*"
            capture="environment"
            onChange={(e) => {
              const f = e.target.files?.[0] ?? null;
              setPhoto(f);
              setPreview(f ? URL.createObjectURL(f) : null);
            }}
          />
        </label>

        <div className="field">
          <div className="row between">
            <span>Гарын үсэг</span>
            {!sigEmpty && <button className="link small" onClick={() => sig.current?.clear()}>Арилгах</button>}
          </div>
          <SignaturePad ref={sig} onChange={setSigEmpty} />
        </div>

        <label className="field">
          <span>Хүлээн авсан хүн</span>
          <input value={recipient} onChange={(e) => setRecipient(e.target.value)} />
        </label>

        {cashDue && (
          <div className="cash-box">
            <label className="check">
              <input type="checkbox" checked={cash} onChange={(e) => setCash(e.target.checked)} />
              <span>Бэлэн мөнгө авсан ({formatMnt(o.cash_due)})</span>
            </label>
            {cash ? (
              <label className="field">
                <span>Авсан дүн (₮)</span>
                <input inputMode="numeric" value={cashAmount} onChange={(e) => setCashAmount(e.target.value)} />
              </label>
            ) : null}
          </div>
        )}
        <label className="field">
          <span>Тэмдэглэл {cashDue && !cash ? "(заавал)" : ""}</span>
          <input
            value={cashNote}
            onChange={(e) => setCashNote(e.target.value)}
            placeholder={cashDue && !cash ? "Жишээ: дансаар шилжүүлсэн" : "Нэмэлт тэмдэглэл"}
          />
        </label>

        {err && <div className="notice err">{err}</div>}
        <button className="btn btn-ok wide" onClick={submit} disabled={busy}>
          {busy ? "Илгээж байна…" : "✓ Хүргэлт баталгаажуулах"}
        </button>
      </div>
    </div>
  );
}
