"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Map, { type MapMarker } from "@/components/Map";
import NewOrderForm from "@/components/admin/NewOrderForm";
import { formatPhone } from "@/lib/phone";
import {
  ACTIVE_STATUSES,
  STATUS_COLOR,
  STATUS_LABEL,
  STEPS,
  formatMnt,
  formatTime,
  ubToday,
  type OrderStatus,
} from "@/lib/status";
import { authedFetch, errorText, supabase } from "@/lib/supabase";
import { orderAddress, type Order } from "@/lib/types";
import { useStaff, type Profile } from "@/lib/useStaff";

type Tab = "orders" | "new" | "map" | "report" | "couriers";
const TABS: { id: Tab; label: string }[] = [
  { id: "orders", label: "Захиалга" },
  { id: "new", label: "+ Шинэ" },
  { id: "map", label: "Газрын зураг" },
  { id: "report", label: "Тайлан" },
  { id: "couriers", label: "Курьер" },
];

const ONLINE_MS = 2 * 60_000;
const isOnline = (c: Profile) => !!c.last_seen_at && Date.now() - new Date(c.last_seen_at).getTime() < ONLINE_MS;

export default function AdminPage() {
  const { profile, signOut } = useStaff("admin");
  const [tab, setTab] = useState<Tab>("orders");
  const [date, setDate] = useState(ubToday());
  const [orders, setOrders] = useState<Order[]>([]);
  const [couriers, setCouriers] = useState<Profile[]>([]);
  const [toast, setToast] = useState<string | null>(null);

  const loadOrders = useCallback(async () => {
    const { data, error } = await supabase().from("orders").select("*").eq("delivery_date", date).order("created_at", { ascending: false });
    if (error) setToast(error.message);
    else setOrders(data as Order[]);
  }, [date]);

  const loadCouriers = useCallback(async () => {
    const { data } = await supabase().from("profiles").select("*").eq("role", "courier").order("full_name");
    setCouriers((data ?? []) as Profile[]);
  }, []);

  useEffect(() => {
    if (!profile) return;
    loadOrders();
    loadCouriers();
  }, [profile, loadOrders, loadCouriers]);

  // Realtime: курьерын байршил ба захиалгын өөрчлөлт
  useEffect(() => {
    if (!profile) return;
    const ch = supabase()
      .channel("admin-fleet")
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "profiles" }, ({ new: p }) => {
        setCouriers((list) => list.map((c) => (c.id === (p as Profile).id ? (p as Profile) : c)));
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "orders" }, () => loadOrders())
      .subscribe();
    const tick = setInterval(() => setCouriers((l) => [...l]), 30_000); // онлайн төлөв шинэчлэх
    return () => {
      supabase().removeChannel(ch);
      clearInterval(tick);
    };
  }, [profile, loadOrders]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(t);
  }, [toast]);

  if (!profile) return <main className="page center"><div className="spinner" /></main>;

  return (
    <main className="app admin">
      <header className="topbar">
        <div>
          <div className="topbar-title">Дэлгүүрийн самбар</div>
          <div className="small muted-inv">{profile.full_name}</div>
        </div>
        <button className="duty" onClick={signOut}>Гарах</button>
      </header>
      <nav className="tabs scroll">
        {TABS.map((t) => (
          <button key={t.id} className={tab === t.id ? "on" : ""} onClick={() => setTab(t.id)}>{t.label}</button>
        ))}
      </nav>

      {(tab === "orders" || tab === "report") && (
        <div className="date-bar">
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} aria-label="Огноо" />
          {date !== ubToday() && <button className="link small" onClick={() => setDate(ubToday())}>Өнөөдөр</button>}
        </div>
      )}

      {tab === "orders" && <OrdersTab orders={orders} couriers={couriers} onToast={setToast} onChanged={loadOrders} />}
      {tab === "new" && (
        <NewOrderForm
          couriers={couriers}
          onCreated={(o) => {
            setToast(`${o.code} үүслээ`);
            if (o.delivery_date === date) loadOrders();
          }}
        />
      )}
      {tab === "map" && <FleetTab couriers={couriers} orders={orders} />}
      {tab === "report" && <ReportTab date={date} />}
      {tab === "couriers" && <CouriersTab couriers={couriers} onChanged={loadCouriers} onToast={setToast} />}
      {toast && <div className="toast" role="status">{toast}</div>}
    </main>
  );
}

// ---------------------------------------------------------------------
function OrdersTab({
  orders,
  couriers,
  onToast,
  onChanged,
}: {
  orders: Order[];
  couriers: Profile[];
  onToast: (s: string) => void;
  onChanged: () => void;
}) {
  const [filter, setFilter] = useState<"all" | "unassigned" | "active" | "delivered">("all");
  const [q, setQ] = useState("");
  const [open, setOpen] = useState<string | null>(null);

  const list = orders.filter((o) => {
    if (filter === "unassigned" && o.courier_id) return false;
    if (filter === "active" && !ACTIVE_STATUSES.includes(o.status)) return false;
    if (filter === "delivered" && o.status !== "delivered") return false;
    if (q) {
      const s = q.toLowerCase();
      return [o.code, o.customer_name, o.customer_phone, o.address_detail].some((v) => v?.toLowerCase().includes(s));
    }
    return true;
  });
  const courierName = (id: string | null) => couriers.find((c) => c.id === id)?.full_name;

  const assign = async (o: Order, courierId: string) => {
    const { error } = await supabase().from("orders").update({ courier_id: courierId || null }).eq("id", o.id);
    if (error) onToast(error.message);
    else {
      onToast(courierId ? `${o.code} → ${courierName(courierId)}` : `${o.code} хуваарилалт цуцлагдлаа`);
      onChanged();
    }
  };
  const setStatus = async (o: Order, s: OrderStatus) => {
    const { error } = await supabase().rpc("set_order_status", { p_order: o.id, p_status: s });
    if (error) onToast(error.message);
    else onChanged();
  };
  const sms = async (o: Order) => {
    const r = await authedFetch("/api/sms", { orderId: o.id });
    const d = await r.json().catch(() => ({}));
    onToast(r.ok ? `${o.code}: SMS илгээлээ` : d.error || "SMS алдаа");
    if (r.ok) onChanged();
  };
  const copyLink = (o: Order) => {
    navigator.clipboard?.writeText(`${location.origin}/t/${o.tracking_token}`);
    onToast("Линк хуулагдлаа");
  };
  const viewProof = async (path: string) => {
    const { data, error } = await supabase().storage.from("proofs").createSignedUrl(path, 300);
    if (error) onToast(error.message);
    else window.open(data.signedUrl, "_blank");
  };

  return (
    <div className="list">
      <div className="filters">
        <input className="grow" placeholder="Хайх: код, нэр, утас" value={q} onChange={(e) => setQ(e.target.value)} />
        <div className="chips">
          {([["all", "Бүгд"], ["unassigned", "Хуваарилаагүй"], ["active", "Замд"], ["delivered", "Хүргэсэн"]] as const).map(([k, l]) => (
            <button key={k} className={`fchip ${filter === k ? "on" : ""}`} onClick={() => setFilter(k)}>
              {l} ({orders.filter((o) => k === "all" || (k === "unassigned" ? !o.courier_id : k === "active" ? ACTIVE_STATUSES.includes(o.status) : o.status === "delivered")).length})
            </button>
          ))}
        </div>
      </div>
      {list.length === 0 && <div className="card empty">Захиалга алга</div>}
      {list.map((o) => (
        <article key={o.id} className="card order">
          <div className="row between" onClick={() => setOpen(open === o.id ? null : o.id)} style={{ cursor: "pointer" }}>
            <div>
              <b>{o.code}</b> <span className="muted small">{formatTime(o.created_at)}</span>
              <div className="small">{o.customer_name} · {formatPhone(o.customer_phone)}</div>
              <div className="small muted">{orderAddress(o)}</div>
            </div>
            <span className="chip" style={{ background: STATUS_COLOR[o.status] }}>{STATUS_LABEL[o.status]}</span>
          </div>
          <div className="row gap wrap">
            <select className="grow" value={o.courier_id ?? ""} onChange={(e) => assign(o, e.target.value)} disabled={o.status === "delivered"} aria-label="Курьер хуваарилах">
              <option value="">— Курьер сонгох —</option>
              {couriers.filter((c) => c.is_active || c.id === o.courier_id).map((c) => (
                <option key={c.id} value={c.id}>{isOnline(c) ? "● " : ""}{c.full_name}</option>
              ))}
            </select>
            <button className="btn btn-outline sm" onClick={() => sms(o)} title="SMS илгээх">✉ SMS{o.sms_sent_at ? " ✓" : ""}</button>
            <button className="btn btn-outline sm" onClick={() => copyLink(o)} title="Линк хуулах">🔗</button>
          </div>
          {open === o.id && (
            <div className="order-more">
              {o.items && <div className="small">📦 {o.items}</div>}
              <div className="small">Нийт: {formatMnt(o.total_amount)} · Бэлнээр: {formatMnt(o.cash_due)}</div>
              {o.status === "delivered" && (
                <div className="small">
                  ✓ {formatTime(o.delivered_at)} · {o.recipient_name || "—"} ·{" "}
                  {o.cash_collected ? `💵 ${formatMnt(o.cash_amount)} авсан` : o.cash_note ? `📝 ${o.cash_note}` : ""}
                  <div className="row gap">
                    {o.proof_photo_path && <button className="link small" onClick={() => viewProof(o.proof_photo_path!)}>Зураг харах</button>}
                    {o.signature_path && <button className="link small" onClick={() => viewProof(o.signature_path!)}>Гарын үсэг</button>}
                  </div>
                </div>
              )}
              <div className="row gap wrap">
                <span className="small muted">Статус:</span>
                <select value={o.status} onChange={(e) => setStatus(o, e.target.value as OrderStatus)} aria-label="Статус солих">
                  {[...STEPS.map((s) => s.status), "cancelled" as OrderStatus].map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}
                </select>
                <a className="link small" href={`/t/${o.tracking_token}`} target="_blank" rel="noreferrer">Хэрэглэгчийн харагдац →</a>
              </div>
            </div>
          )}
        </article>
      ))}
    </div>
  );
}

// ---------------------------------------------------------------------
function FleetTab({ couriers, orders }: { couriers: Profile[]; orders: Order[] }) {
  const [focus, setFocus] = useState<string | null>(null);
  const withLoc = couriers.filter((c) => c.last_lat != null && c.is_active);
  const markers: MapMarker[] = useMemo(
    () => [
      ...orders
        .filter((o) => o.status !== "delivered" && o.status !== "cancelled" && (!focus || o.courier_id === focus))
        .map((o) => ({
          id: `o-${o.id}`,
          kind: "dest" as const,
          lat: o.dest_lat,
          lng: o.dest_lng,
          color: STATUS_COLOR[o.status],
          label: `${o.code} · ${o.customer_name} · ${STATUS_LABEL[o.status]}`,
        })),
      ...withLoc.map((c) => ({
        id: c.id,
        kind: "courier" as const,
        lat: c.last_lat!,
        lng: c.last_lng!,
        heading: c.last_heading,
        dim: !isOnline(c),
        color: focus === c.id ? "#ea580c" : "#2563eb",
        label: `${c.full_name}${c.plate ? ` · ${c.plate}` : ""}`,
        onClick: () => setFocus(c.id),
      })),
    ],
    [orders, withLoc, focus],
  );

  return (
    <div className="fleet">
      <div className="fleet-map">
        <Map markers={markers} fitKey={`${withLoc.length}-${focus}`} follow={focus} />
      </div>
      <div className="fleet-list">
        {couriers.length === 0 && <div className="card empty">Курьер бүртгэгдээгүй байна</div>}
        {couriers.map((c) => {
          const mine = orders.filter((o) => o.courier_id === c.id);
          const done = mine.filter((o) => o.status === "delivered").length;
          return (
            <button key={c.id} className={`fleet-item ${focus === c.id ? "on" : ""}`} onClick={() => setFocus(focus === c.id ? null : c.id)}>
              <span className={`dot ${isOnline(c) ? "on" : ""}`} />
              <span className="grow left">
                <b>{c.full_name}</b>
                <span className="small muted block">
                  {c.plate || "—"} · {c.last_seen_at ? `сүүлд ${formatTime(c.last_seen_at)}` : "байршилгүй"}
                </span>
              </span>
              <span className="small">{done}/{mine.length}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------
type Report = {
  total: number;
  by_status: Partial<Record<OrderStatus, number>>;
  total_amount: number;
  cash_due: number;
  cash_collected: number;
  avg_minutes: number | null;
  couriers: {
    id: string;
    full_name: string;
    plate: string | null;
    assigned: number;
    delivered: number;
    active: number;
    cash_collected: number;
    cash_due: number;
    avg_minutes: number | null;
    km: number;
  }[];
};

function ReportTab({ date }: { date: string }) {
  const [r, setR] = useState<Report | null>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    setR(null);
    supabase()
      .rpc("daily_report", { p_date: date })
      .then(({ data, error }) => (error ? setErr(errorText(error)) : setR(data as Report)));
  }, [date]);

  const csv = () => {
    if (!r) return;
    const rows = [
      ["Курьер", "Улсын дугаар", "Хуваарилсан", "Хүргэсэн", "Замд", "Авах бэлэн", "Авсан бэлэн", "Дундаж мин", "Км"],
      ...r.couriers.map((c) => [c.full_name, c.plate ?? "", c.assigned, c.delivered, c.active, c.cash_due, c.cash_collected, c.avg_minutes ?? "", c.km]),
    ];
    const text = "﻿" + rows.map((row) => row.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(",")).join("\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([text], { type: "text/csv;charset=utf-8" }));
    a.download = `tailan-${date}.csv`;
    a.click();
  };

  if (err) return <div className="list"><div className="notice err">{err}</div></div>;
  if (!r) return <div className="page center"><div className="spinner" /></div>;
  const delivered = r.by_status.delivered ?? 0;
  const rate = r.total ? Math.round((delivered / (r.total - (r.by_status.cancelled ?? 0) || 1)) * 100) : 0;

  return (
    <div className="list">
      <div className="kpis">
        <Kpi label="Нийт захиалга" value={String(r.total)} />
        <Kpi label="Хүргэсэн" value={`${delivered}`} sub={`${rate}%`} />
        <Kpi label="Борлуулалт" value={formatMnt(r.total_amount)} />
        <Kpi label="Бэлэн мөнгө" value={formatMnt(r.cash_collected)} sub={`/ ${formatMnt(r.cash_due)}`} />
        <Kpi label="Дундаж хүргэлт" value={r.avg_minutes != null ? `${r.avg_minutes} мин` : "—"} />
      </div>

      <div className="card">
        <h3 className="section-title">Статусаар</h3>
        <div className="bars">
          {[...STEPS.map((s) => s.status), "cancelled" as OrderStatus].map((s) => {
            const n = r.by_status[s] ?? 0;
            return (
              <div key={s} className="bar-row">
                <span className="bar-lbl">{STATUS_LABEL[s]}</span>
                <span className="bar-track"><span className="bar-fill" style={{ width: `${r.total ? (n / r.total) * 100 : 0}%`, background: STATUS_COLOR[s] }} /></span>
                <span className="bar-n">{n}</span>
              </div>
            );
          })}
        </div>
      </div>

      <div className="card">
        <div className="row between">
          <h3 className="section-title">Курьераар</h3>
          <button className="btn btn-outline sm" onClick={csv}>CSV татах</button>
        </div>
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr><th>Курьер</th><th>Хүргэсэн</th><th>Бэлэн</th><th>Дундаж</th><th>Км</th></tr>
            </thead>
            <tbody>
              {r.couriers.map((c) => (
                <tr key={c.id}>
                  <td>{c.full_name}<div className="small muted">{c.plate}</div></td>
                  <td>{c.delivered}/{c.assigned}</td>
                  <td>{formatMnt(c.cash_collected)}{c.cash_due > c.cash_collected && <div className="small warn">−{formatMnt(c.cash_due - c.cash_collected)}</div>}</td>
                  <td>{c.avg_minutes != null ? `${c.avg_minutes}м` : "—"}</td>
                  <td>{c.km}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function Kpi({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="kpi card">
      <div className="kpi-lbl">{label}</div>
      <div className="kpi-val">{value}</div>
      {sub && <div className="small muted">{sub}</div>}
    </div>
  );
}

// ---------------------------------------------------------------------
function CouriersTab({ couriers, onChanged, onToast }: { couriers: Profile[]; onChanged: () => void; onToast: (s: string) => void }) {
  const [f, setF] = useState({ full_name: "", email: "", password: "", phone: "", vehicle: "", plate: "" });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    const r = await authedFetch("/api/couriers", f);
    const d = await r.json().catch(() => ({}));
    setBusy(false);
    if (!r.ok) return setErr(d.error || "Алдаа");
    onToast(`${f.full_name} бүртгэгдлээ`);
    setF({ full_name: "", email: "", password: "", phone: "", vehicle: "", plate: "" });
    onChanged();
  };
  const toggle = async (c: Profile) => {
    const { error } = await supabase().from("profiles").update({ is_active: !c.is_active }).eq("id", c.id);
    if (error) onToast(error.message);
    else onChanged();
  };

  return (
    <div className="list">
      {couriers.map((c) => (
        <div key={c.id} className="card row between">
          <div>
            <b>{c.full_name}</b> {!c.is_active && <span className="chip" style={{ background: "#94a3b8" }}>Идэвхгүй</span>}
            <div className="small muted">{formatPhone(c.phone)} · {[c.vehicle, c.plate].filter(Boolean).join(", ") || "—"}</div>
          </div>
          <button className="btn btn-outline sm" onClick={() => toggle(c)}>{c.is_active ? "Түр хаах" : "Идэвхжүүлэх"}</button>
        </div>
      ))}
      <form className="card" onSubmit={add}>
        <h3 className="section-title">Шинэ курьер</h3>
        <div className="grid2">
          <label className="field"><span>Нэр *</span><input required value={f.full_name} onChange={(e) => setF({ ...f, full_name: e.target.value })} /></label>
          <label className="field"><span>Утас</span><input inputMode="tel" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} /></label>
          <label className="field"><span>Имэйл (нэвтрэх) *</span><input type="email" required value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></label>
          <label className="field"><span>Нууц үг * (8+)</span><input type="password" minLength={8} required value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} autoComplete="new-password" /></label>
          <label className="field"><span>Машин</span><input value={f.vehicle} onChange={(e) => setF({ ...f, vehicle: e.target.value })} placeholder="Toyota Prius, цагаан" /></label>
          <label className="field"><span>Улсын дугаар</span><input value={f.plate} onChange={(e) => setF({ ...f, plate: e.target.value })} placeholder="1234 УБА" /></label>
        </div>
        {err && <div className="notice err">{err}</div>}
        <button className="btn wide" disabled={busy}>{busy ? "Бүртгэж байна…" : "Курьер нэмэх"}</button>
      </form>
    </div>
  );
}
