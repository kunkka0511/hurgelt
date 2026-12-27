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
import SwipeButton from "@/components/SwipeButton";
import Illo from "@/components/Illo";
import { DotProgress, MiniDots } from "@/components/Progress";
import { orderAddress, productsSummary, productsTotalQty, type Order } from "@/lib/types";
import { useLocationSender } from "@/lib/useLocationSender";
import { demoOrders } from "@/lib/demo";
import { useStaff } from "@/lib/useStaff";

export default function CourierPage() {
  const { profile, signOut } = useStaff("courier");
  const [orders, setOrders] = useState<Order[]>([]);
  const [tab, setTab] = useState<"list" | "map">("list");
  const [onDuty, setOnDuty] = useState(false);
  const [delivering, setDelivering] = useState<Order | null>(null);
  const [focusId, setFocusId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const demo = profile?.id === "demo";
  const loc = useLocationSender(onDuty && !demo);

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
    if (profile.id === "demo") {
      setOrders((prev) => (prev.length ? prev : demoOrders()));
      return;
    }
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
    if (profile.id === "demo") return;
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
    if (demo) {
      setOrders((list) => list.map((x) => (x.id === o.id ? { ...x, status: next } : x)));
      setToast(`${o.code}: ${STATUS_LABEL[next]}`);
      return;
    }
    const { error } = await supabase().rpc("set_order_status", { p_order: o.id, p_status: next });
    if (error) setToast(error.message);
    else {
      setToast(`${o.code}: ${STATUS_LABEL[next]}`);
      authedFetch("/api/notify", { orderIds: [o.id] }).catch(() => {});
      if (!onDuty && next === "left_warehouse") toggleDuty();
      load();
    }
  };

  if (!profile) return <main className="page center"><div className="spinner" /></main>;

  // Одоогийн хүргэлт: хүргэгчийн сонгосон, эсвэл замд байгаа эхний, эсвэл дарааллын эхнийх
  const current =
    active.find((o) => o.id === focusId) ?? active.find((o) => ACTIVE_STATUSES.includes(o.status)) ?? active[0] ?? null;
  const rest = active.filter((o) => o.id !== current?.id);
  const cashInHand = done.reduce((n, o) => n + (o.cash_collected ? Number(o.cash_amount) || 0 : 0), 0);
  const locText = onDuty
    ? loc.error
      ? `⚠ ${loc.error}`
      : loc.lastSentAt
        ? `Байршил илгээсэн ${formatTime(loc.lastSentAt.toISOString())}`
        : "Байршил тодорхойлж байна…"
    : "Ажилд гараагүй: захиалагчид харагдахгүй";

  return (
    <main className="cr">
      <header className="cr-top">
        <div className="cr-hello">
          <div className="tk-ava">{(profile.full_name || "К").slice(0, 1)}</div>
          <div style={{ minWidth: 0 }}>
            <div className="small muted">Сайн уу,</div>
            <div className="cr-name">{profile.full_name || "Хүргэгч"}</div>
          </div>
        </div>
        <button className={`cr-duty ${onDuty ? "on" : ""}`} onClick={toggleDuty} aria-pressed={onDuty}>
          <span className="cr-duty-dot" />
          {onDuty ? "Ажилд" : "Ажил эхлэх"}
        </button>
      </header>
      <div className={`cr-loc ${onDuty && !loc.error ? "on" : ""}`}>{locText}</div>

      <div className="seg cr-seg" role="tablist">
        <button role="tab" aria-selected={tab === "list"} className={tab === "list" ? "on" : ""} onClick={() => setTab("list")}>
          Захиалга ({active.length})
        </button>
        <button role="tab" aria-selected={tab === "map"} className={tab === "map" ? "on" : ""} onClick={() => setTab("map")}>
          Маршрут
        </button>
      </div>

      {tab === "list" ? (
        <div className="cr-body">
          {current ? (
            <CurrentCard o={current} me={me} onAdvance={() => advance(current)} onDeliver={() => setDelivering(current)} />
          ) : (
            <div className="card empty">
              <Illo name="delivered" size={110} />
              <b>Өнөөдрийн хүргэлт дууслаа</b>
              <span className="small muted">Шинэ захиалга ирэхээр энд харагдана.</span>
            </div>
          )}

          <div className="cr-stats">
            <div><b>{done.length}/{orders.length}</b><span>Хүргэсэн</span></div>
            <div><b>{formatMnt(cashInHand)}</b><span>Бэлэн мөнгө</span></div>
            <div><b>{active.length}</b><span>Үлдсэн</span></div>
          </div>

          {rest.length > 0 && (
            <section className="hm-recent">
              <div className="section-head">
                <h2 className="section-title">Дараагийн хүргэлтүүд</h2>
                <span className="small muted">Дарж сонгоно</span>
              </div>
              {rest.map((o, i) => (
                <NextCard key={o.id} o={o} n={i + 2} me={me} onPick={() => { setFocusId(o.id); window.scrollTo({ top: 0, behavior: "smooth" }); }} />
              ))}
            </section>
          )}

          {done.length > 0 && (
            <details className="tk-details">
              <summary>Хүргэсэн ({done.length})</summary>
              <div className="cr-done">
                {done.map((o) => (
                  <div key={o.id} className="cr-done-row">
                    <span className="hm-pill" style={{ ["--c" as string]: STATUS_COLOR.delivered }}>{formatTime(o.delivered_at)}</span>
                    <div className="grow" style={{ minWidth: 0 }}>
                      <b>{o.code}</b> <span className="small muted">{o.customer_name}</span>
                      <div className="small muted">
                        {o.cash_collected ? `💵 ${formatMnt(o.cash_amount)} авсан` : o.cash_note ? `📝 ${o.cash_note}` : "Төлбөргүй"}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </details>
          )}
          <button className="btn btn-ghost wide" onClick={demo ? () => location.assign("/") : signOut}>Гарах</button>
        </div>
      ) : (
        <RouteMap me={me} heading={loc.position?.heading ?? null} stops={active} />
      )}

      {delivering && (
        <DeliverySheet
          o={delivering}
          demo={demo}
          onClose={() => setDelivering(null)}
          onDone={() => {
            if (demo) {
              const id = delivering.id;
              setOrders((list) =>
                list.map((x) =>
                  x.id === id
                    ? { ...x, status: "delivered", delivered_at: new Date().toISOString(), cash_collected: Number(x.cash_due) > 0, cash_amount: x.cash_due }
                    : x,
                ),
              );
            }
            setDelivering(null);
            setFocusId(null);
            setToast("Хүргэгдлээ! Баталгаажлаа ✓");
            load();
          }}
        />
      )}
      {toast && <div className="toast" role="status">{toast}</div>}
    </main>
  );
}

/** Бараан "Одоогийн хүргэлт" карт: бүх үйлдэл нэг дор */
function CurrentCard({
  o,
  me,
  onAdvance,
  onDeliver,
}: {
  o: Order;
  me: { lat: number; lng: number } | null;
  onAdvance: () => void;
  onDeliver: () => void;
}) {
  const next = nextCourierStatus(o.status);
  const dist = me ? haversineKm(me, { lat: o.dest_lat, lng: o.dest_lng }) * 1.35 : null;
  const thumbs = (o.products ?? []).filter((p) => p.image).slice(0, 3);
  return (
    <article className="cr-current">
      <div className="tk-head">
        <div style={{ minWidth: 0 }}>
          <div className="tk-lbl">Одоогийн хүргэлт{dist != null ? ` · ≈ ${formatKm(dist)}` : ""}</div>
          <div className="tk-code">{o.code}</div>
        </div>
        <span className="tk-status" style={{ ["--c" as string]: STATUS_COLOR[o.status] }}>{STATUS_LABEL[o.status]}</span>
      </div>

      <DotProgress status={o.status} />

      <div className="cr-cust">
        <div className="grow" style={{ minWidth: 0 }}>
          <div className="tk-val">{o.customer_name}</div>
          <div className="tk-lbl">{orderAddress(o) || "Хаяг оруулаагүй"}</div>
          {o.w3w && <div className="w3w small">///{o.w3w}</div>}
        </div>
        <a className="tk-round call" href={`tel:${o.customer_phone}`} aria-label={`Залгах ${formatPhone(o.customer_phone)}`}>
          <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden><path d="M6.6 10.8a15.1 15.1 0 006.6 6.6l2.2-2.2a1 1 0 011-.25 11.4 11.4 0 003.6.57 1 1 0 011 1V20a1 1 0 01-1 1A17 17 0 013 4a1 1 0 011-1h3.5a1 1 0 011 1c0 1.25.2 2.45.57 3.6a1 1 0 01-.25 1z" fill="currentColor" /></svg>
        </a>
        <a className="tk-round chat" href={`sms:${o.customer_phone}`} aria-label="Мессеж бичих">
          <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden><path d="M4 4h16a2 2 0 012 2v10a2 2 0 01-2 2H8l-4 4V6a2 2 0 012-2zm3 6.5a1.5 1.5 0 100 3 1.5 1.5 0 000-3zm5 0a1.5 1.5 0 100 3 1.5 1.5 0 000-3zm5 0a1.5 1.5 0 100 3 1.5 1.5 0 000-3z" fill="currentColor" /></svg>
        </a>
      </div>

      {o.customer_note && <div className="cr-note">✎ Захиалагч: {o.customer_note}</div>}
      {o.note && <div className="cr-note shop">💬 Дэлгүүр: {o.note}</div>}

      <div className="cr-goods">
        {thumbs.length ? (
          thumbs.map((p, i) => <img key={i} src={p.image!} alt={p.name} className="cr-goods-img" />)
        ) : (
          <Illo name="box" size={44} />
        )}
        <div className="grow" style={{ minWidth: 0 }}>
          <div className="tk-val small">{productsSummary(o.products, o.items) || "Бараа"}</div>
          <div className="tk-lbl">{productsTotalQty(o.products) ? `${productsTotalQty(o.products)} ширхэг` : ""}</div>
        </div>
        <div className="cr-cash">
          {Number(o.cash_due) > 0 ? (
            <>
              <span className="tk-lbl">Авах</span>
              <b>{formatMnt(o.cash_due)}</b>
            </>
          ) : (
            <span className="cr-paid">Төлсөн</span>
          )}
        </div>
      </div>

      <div className="cr-actions">
        <a className="btn cr-nav" href={navigationUrl({ lat: o.dest_lat, lng: o.dest_lng })} target="_blank" rel="noreferrer">
          🧭 Чиглэл
        </a>
        {ACTIVE_STATUSES.includes(o.status) && (
          <button className="btn btn-ok" onClick={onDeliver}>✓ Хүлээлгэн өгөх</button>
        )}
      </div>
      {next && <SwipeButton label={`Гулсуулж «${STATUS_LABEL[next]}»`} color={STATUS_COLOR[next]} onConfirm={onAdvance} />}
    </article>
  );
}

/** Цагаан жижиг карт (лавлагаа зургийн "Recent shipment") */
function NextCard({ o, n, me, onPick }: { o: Order; n: number; me: { lat: number; lng: number } | null; onPick: () => void }) {
  const dist = me ? haversineKm(me, { lat: o.dest_lat, lng: o.dest_lng }) * 1.35 : null;
  const img = o.products?.find((p) => p.image)?.image;
  return (
    <button type="button" className="hm-card cr-next" onClick={onPick}>
      <div className="hm-card-top">
        {img ? <img src={img} alt="" className="hm-thumb" /> : <span className="hm-thumb cr-num">{n}</span>}
        <div className="grow" style={{ minWidth: 0, textAlign: "left" }}>
          <div className="hm-code">{o.code}</div>
          <div className="small muted hm-title">{o.customer_name} · {orderAddress(o)}</div>
        </div>
        <span className="hm-pill" style={{ ["--c" as string]: STATUS_COLOR[o.status] }}>{STATUS_LABEL[o.status]}</span>
      </div>
      <MiniDots status={o.status} />
      <div className="row between small">
        <span>{Number(o.cash_due) > 0 ? <b>💵 {formatMnt(o.cash_due)}</b> : <span className="muted">Төлсөн</span>}</span>
        {dist != null && <span className="muted">≈ {formatKm(dist)}</span>}
      </div>
      {o.customer_note && <div className="cust-note small">✎ {o.customer_note}</div>}
    </button>
  );
}

function RouteMap({ me, heading, stops }: { me: { lat: number; lng: number } | null; heading: number | null; stops: Order[] }) {
  const [route, setRoute] = useState<RouteResult | null>(null);
  const key = stops.map((s) => s.id).join(",");
  // Маршрутыг хүргэгч 200 м-ээс илүү хөдлөх бүрд дахин тооцно (10 сек тутам биш)
  const [anchor, setAnchor] = useState(me);
  useEffect(() => {
    if (!me) return;
    setAnchor((a) => (!a || haversineKm(a, me) > 0.2 ? me : a));
  }, [me?.lat, me?.lng]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const pts = [...(anchor ? [anchor] : []), ...stops.slice(0, 20).map((s) => ({ lat: s.dest_lat, lng: s.dest_lng }))];
    if (pts.length < 2) {
      setRoute(null);
      return;
    }
    const ac = new AbortController();
    fetchRoute(pts, ac.signal).then((r) => !ac.signal.aborted && setRoute(r));
    return () => ac.abort();
  }, [key, anchor?.lat, anchor?.lng]); // eslint-disable-line react-hooks/exhaustive-deps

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

function DeliverySheet({ o, demo = false, onClose, onDone }: { o: Order; demo?: boolean; onClose: () => void; onDone: () => void }) {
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
    if (!photo && sigEmpty) return setErr("Зургийг нь авах эсвэл гарын үсэг зуруулна уу");
    if (cashDue && !cash && !cashNote.trim()) return setErr("Бэлэн мөнгө аваагүй шалтгаанаа бичнэ үү");
    setBusy(true);
    if (demo) {
      onDone();
      return;
    }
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
      authedFetch("/api/notify", { orderIds: [o.id] }).catch(() => {});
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
