"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Map, { type MapMarker } from "@/components/Map";
import NewOrderForm from "@/components/admin/NewOrderForm";
import Overview, { needsCourier, type OrderFilter } from "@/components/admin/Overview";
import Commander, { type HeldCash } from "@/components/admin/Commander";
import SettingsPanel from "@/components/admin/SettingsPanel";
import CourierDetailsForm from "@/components/admin/CourierDetailsForm";
import type { DispatchSettings, Integration } from "@/lib/dispatchSettings";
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
import { orderAddress, productsSummary, type Order } from "@/lib/types";
import { useStaff, type Profile } from "@/lib/useStaff";

type Tab = "overview" | "orders" | "new" | "map" | "report" | "couriers" | "settings";
const TABS: { id: Tab; label: string }[] = [
  { id: "overview", label: "Тойм" },
  { id: "orders", label: "Захиалга" },
  { id: "new", label: "+ Шинэ" },
  { id: "map", label: "Газрын зураг" },
  { id: "report", label: "Тайлан" },
  { id: "couriers", label: "Хүргэгч" },
  { id: "settings", label: "Тохиргоо" },
];

const ONLINE_MS = 2 * 60_000;
const isOnline = (c: Profile) => !!c.last_seen_at && Date.now() - new Date(c.last_seen_at).getTime() < ONLINE_MS;

export default function AdminPage() {
  const { profile, signOut } = useStaff("admin");
  const [tab, setTab] = useState<Tab>("overview");
  const [date, setDate] = useState(ubToday());
  const [orders, setOrders] = useState<Order[]>([]);
  const [couriers, setCouriers] = useState<Profile[]>([]);
  const [toast, setToast] = useState<string | null>(null);
  const [held, setHeld] = useState<HeldCash[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(true);
  const [ordersError, setOrdersError] = useState<string | null>(null);
  const [orderSelection, setOrderSelection] = useState<{ filter: OrderFilter; id?: string }>({ filter: "all" });
  const [editingOrder, setEditingOrder] = useState<Order>();
  const [settings, setSettings] = useState<DispatchSettings | null>(null);
  const [integrations, setIntegrations] = useState<Integration[]>([]);
  const [settingsError, setSettingsError] = useState<string | null>(null);
  const [settingsLoading, setSettingsLoading] = useState(true);
  const [realtime, setRealtime] = useState<Integration["state"]>("unavailable");
  const requestSequence = useRef(0);

  const loadOrders = useCallback(async () => {
    const request = ++requestSequence.current;
    const ordersForDate: Order[] = [];
    const pageSize = 500;
    for (let offset = 0; ; offset += pageSize) {
      const { data, error } = await supabase().from("orders").select("*").eq("delivery_date", date)
        .order("created_at", { ascending: false }).order("id").range(offset, offset + pageSize - 1);
      if (request !== requestSequence.current) return;
      if (error) {
        setOrdersError("Захиалгын мэдээлэл ачаалж чадсангүй.");
        setOrdersLoading(false);
        return;
      }
      ordersForDate.push(...data as Order[]);
      if (data.length < pageSize) break;
    }
    setOrders(ordersForDate);
    setOrdersError(null);
    setOrdersLoading(false);
  }, [date]);

  const loadHeld = useCallback(async () => {
    // shortcut: Supabase нэг удаад 1000 мөр буцаана, түүнээс олон тушаагаагүй захиалгатай болбол хуудаслана
    const { data, error } = await supabase().from("orders").select("id, courier_id, cash_amount")
      .eq("cash_collected", true).is("cash_handed_at", null).not("courier_id", "is", null);
    if (error) setToast("Хүргэгчийн бэлэн мөнгийг уншиж чадсангүй.");
    else setHeld(data);
  }, []);

  const handIn = async (ids: string[]) => {
    const { error } = await supabase().from("orders").update({ cash_handed_at: new Date().toISOString() }).in("id", ids);
    setToast(error ? "Мөнгө хүлээн авсныг хадгалж чадсангүй." : "Мөнгө хүлээн авлаа ✓");
    loadHeld();
  };

  const loadCouriers = useCallback(async () => {
    const { data, error } = await supabase().from("profiles").select("*").eq("role", "courier").order("full_name");
    if (error) setToast("Хүргэгчийн мэдээлэл ачаалж чадсангүй.");
    else setCouriers(data as Profile[]);
  }, []);

  const loadSettings = useCallback(async () => {
    setSettingsLoading(true);
    setSettingsError(null);
    try {
      const response = await authedFetch("/api/admin/settings", undefined, "GET");
      const body = await response.json();
      if (!response.ok) throw new Error(body.error);
      setSettings(body.settings);
      setIntegrations(body.integrations);
    } catch (cause) {
      setSettingsError(errorText(cause));
    } finally {
      setSettingsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (profile) loadSettings();
  }, [profile, loadSettings]);

  useEffect(() => {
    if (!profile) return;
    loadOrders();
    loadCouriers();
    loadHeld();
  }, [profile, loadOrders, loadCouriers, loadHeld]);

  // Realtime: хүргэгчийн байршил ба захиалгын өөрчлөлт
  useEffect(() => {
    if (!profile) return;
    const ch = supabase()
      .channel("admin-fleet")
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "profiles" }, ({ new: p }) => {
        setCouriers((list) => list.map((c) => (c.id === (p as Profile).id ? (p as Profile) : c)));
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "orders" }, () => { loadOrders(); loadHeld(); })
      .subscribe((status) => setRealtime(status === "SUBSCRIBED" ? "connected" : "unavailable"));
    const tick = setInterval(() => setCouriers((l) => [...l]), 30_000); // онлайн төлөв шинэчлэх
    return () => {
      supabase().removeChannel(ch);
      clearInterval(tick);
    };
  }, [profile, loadOrders, loadHeld]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(t);
  }, [toast]);

  if (!profile) return <main className="page center"><div className="spinner" /></main>;
  const unassigned = orders.filter(needsCourier).length;
  const openOrders = (filter: OrderFilter, id?: string) => {
    setEditingOrder(undefined);
    setOrderSelection({ filter, id });
    setTab("orders");
  };
  const openTab = (next: Tab) => {
    if (next === "orders") return openOrders("all");
    setEditingOrder(undefined);
    setTab(next);
  };
  const selectDate = (value: string) => {
    if (!value || date === value) return;
    requestSequence.current++;
    setOrdersLoading(true);
    setDate(value);
  };

  return (
    <main className="app admin">
      <header className="topbar">
        <div>
          <div className="topbar-title">Од хүргэлт · Самбар</div>
          <div className="small muted-inv">{profile.full_name}</div>
        </div>
        <button className="duty" onClick={signOut}>Гарах</button>
      </header>
      <nav className="tabs scroll" aria-label="Админ самбар">
        {TABS.map((t) => (
          <button key={t.id} className={tab === t.id ? "on" : ""} aria-current={tab === t.id ? "page" : undefined} onClick={() => openTab(t.id)}>
            {t.label}
            {t.id === "orders" && unassigned > 0 && (
              <span className="count-badge" aria-label={`${unassigned} хуваарилаагүй`}>{unassigned}</span>
            )}
          </button>
        ))}
      </nav>

      {(tab === "overview" || tab === "orders" || tab === "map" || tab === "report") && (
        <div className="date-bar">
          <input type="date" value={date} onChange={(e) => selectDate(e.target.value)} aria-label="Хүргэх огноо" />
          {date !== ubToday() && <button className="link small" onClick={() => selectDate(ubToday())}>Өнөөдөр</button>}
        </div>
      )}

      {tab === "overview" && <Overview date={date} orders={orders} online={couriers.filter((c) => c.is_active && isOnline(c)).length} loading={ordersLoading} error={ordersError} onRetry={loadOrders} onOrders={openOrders} onMap={() => openTab("map")} onNew={() => openTab("new")}>
        <Commander
          couriers={couriers.filter((c) => c.is_active).map((c) => ({ id: c.id, name: c.full_name, online: isOnline(c), lat: c.last_lat, lng: c.last_lng, heading: c.last_heading }))}
          orders={ordersLoading || ordersError ? [] : orders}
          held={held}
          onHandIn={handIn}
        />
      </Overview>}
      {tab === "orders" && (ordersLoading || ordersError
        ? <div className="list"><div className={ordersError ? "notice err" : "notice"}>{ordersError ?? "Захиалга ачаалж байна…"} {ordersError && <button className="link" onClick={loadOrders}>Дахин оролдох</button>}</div></div>
        : <OrdersTab key={`${orderSelection.filter}:${orderSelection.id ?? ""}`} selection={orderSelection} orders={orders} couriers={couriers} onToast={setToast} onChanged={loadOrders} onEdit={(order) => { setEditingOrder(order); setTab("new"); }} />)}
      {tab === "new" && (
        <NewOrderForm
          key={editingOrder?.id ?? "new"}
          couriers={couriers}
          districts={settings?.districts}
          order={editingOrder}
          onCancel={editingOrder ? () => openOrders("all", editingOrder.id) : undefined}
          onCreated={(o) => {
            if (editingOrder) {
              setToast(`${o.code} шинэчлэгдлээ`);
              if (o.delivery_date === date) loadOrders();
              else selectDate(o.delivery_date);
              openOrders("all", o.id);
              return;
            }
            setToast(`${o.code} үүслээ`);
            if (o.delivery_date === date) loadOrders();
          }}
        />
      )}
      {tab === "map" && <FleetTab couriers={couriers} orders={ordersLoading || ordersError ? [] : orders} />}
      {tab === "report" && <ReportTab date={date} />}
      {tab === "couriers" && <CouriersTab couriers={couriers} onChanged={loadCouriers} onToast={setToast} />}
      {tab === "settings" && (settingsLoading ? <div className="list">Тохиргоо ачаалж байна…</div>
        : settingsError || !settings ? <div className="list"><div className="notice err" role="alert">{settingsError ?? "Тохиргоог уншиж чадсангүй."} <button className="link" onClick={loadSettings}>Дахин оролдох</button></div></div>
        : <SettingsPanel settings={settings} integrations={integrations} realtime={realtime} onSaved={setSettings} onRefresh={loadSettings} />)}
      {toast && <div className="toast" role="status">{toast}</div>}
    </main>
  );
}

// ---------------------------------------------------------------------
function OrdersTab({
  selection,
  orders,
  couriers,
  onToast,
  onChanged,
  onEdit,
}: {
  selection: { filter: OrderFilter; id?: string };
  orders: Order[];
  couriers: Profile[];
  onToast: (s: string) => void;
  onChanged: () => void;
  onEdit: (order: Order) => void;
}) {
  const [filter, setFilter] = useState<OrderFilter>(selection.filter);
  const [q, setQ] = useState("");
  const [open, setOpen] = useState<string | null>(selection.id ?? null);

  const list = orders.filter((o) => {
    if (filter === "unassigned" && !needsCourier(o)) return false;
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
    try {
      const r = await authedFetch("/api/sms", { orderId: o.id });
      const d = await r.json().catch(() => ({}));
      onToast(
        r.ok
          ? `${o.code}: ${d.provider === "console" ? "SMS туршилтын логт бичигдлээ" : "SMS илгээлээ"}${d.warning ? `. ⚠ ${d.warning}` : ""}`
          : d.error || "SMS алдаа",
      );
      if (r.ok) onChanged();
    } catch {
      onToast("SMS илгээх хүсэлт амжилтгүй.");
    }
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

  const waiting = orders.filter(needsCourier).length;

  return (
    <div className="list">
      {waiting > 0 && filter !== "unassigned" && (
        <div className="alert-bar" role="status">
          <span>{waiting} захиалга хүргэгч хүлээж байна</span>
          <button className="btn btn-outline sm" onClick={() => setFilter("unassigned")}>Харах</button>
        </div>
      )}
      <div className="filters">
        <input className="grow" placeholder="Хайх: код, нэр, утас" value={q} onChange={(e) => setQ(e.target.value)} />
        <div className="chips">
          {([["all", "Бүгд"], ["unassigned", "Хуваарилаагүй"], ["active", "Замд"], ["delivered", "Хүргэсэн"]] as const).map(([k, l]) => (
            <button key={k} className={`fchip ${filter === k ? "on" : ""}`} onClick={() => setFilter(k)}>
              {l} ({orders.filter((o) => k === "all" || (k === "unassigned" ? needsCourier(o) : k === "active" ? ACTIVE_STATUSES.includes(o.status) : o.status === "delivered")).length})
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
          {o.products?.length > 0 && (
            <div className="row gap small">
              {o.products.slice(0, 4).map((p, i) =>
                p.image ? <img key={i} src={p.image} alt={p.name} className="product-img" style={{ width: 32, height: 32, borderRadius: 8 }} /> : null,
              )}
              <span className="muted grow">{productsSummary(o.products)}</span>
            </div>
          )}
          {o.customer_note && <div className="cust-note">✎ Захиалагч: {o.customer_note}</div>}
          <div className="row gap wrap">
            <select className="grow" value={o.courier_id ?? ""} onChange={(e) => assign(o, e.target.value)} disabled={o.status === "delivered"} aria-label="Хүргэгч хуваарилах">
              <option value="">— Хүргэгч сонгох —</option>
              {couriers.filter((c) => c.is_active || c.id === o.courier_id).map((c) => (
                <option key={c.id} value={c.id}>{isOnline(c) ? "● " : ""}{c.full_name}</option>
              ))}
            </select>
            <button className="btn btn-outline sm" onClick={() => sms(o)} title="SMS илгээх">✉ SMS{o.sms_sent_at ? " ✓" : ""}</button>
            <button className="btn btn-outline sm" onClick={() => copyLink(o)} title="Линк хуулах">🔗</button>
          </div>
          {open === o.id && (
            <div className="order-more">
              {o.status !== "delivered" && o.status !== "cancelled" && <button type="button" className="btn btn-outline sm" onClick={() => onEdit(o)}>Захиалга засах</button>}
              {!o.products?.length && o.items && <div className="small">📦 {o.items}</div>}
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
                <a className="link small" href={`/t/${o.tracking_token}`} target="_blank" rel="noreferrer">Захиалагчид харагдах байдал →</a>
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
        {couriers.length === 0 && <div className="card empty">Хүргэгч бүртгэгдээгүй байна</div>}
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
      ["Хүргэгч", "Улсын дугаар", "Хуваарилсан", "Хүргэсэн", "Замд", "Авах бэлэн", "Авсан бэлэн", "Дундаж мин", "Км"],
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
          <h3 className="section-title">Хүргэгчээр</h3>
          <button className="btn btn-outline sm" onClick={csv}>CSV татах</button>
        </div>
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr><th>Хүргэгч</th><th>Хүргэсэн</th><th>Бэлэн</th><th>Дундаж</th><th>Км</th></tr>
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
  const [editing, setEditing] = useState<string | null>(null);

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
      {couriers.map((c) => editing === c.id ? <CourierDetailsForm key={c.id} courier={c} onCancel={() => setEditing(null)} onSaved={(name) => { setEditing(null); onToast(`${name}: мэдээлэл хадгалагдлаа`); onChanged(); }} /> : (
        <div key={c.id} className="card row between">
          <div>
            <b>{c.full_name}</b> {!c.is_active && <span className="chip" style={{ background: "#94a3b8" }}>Идэвхгүй</span>}
            <div className="small muted">{formatPhone(c.phone)} · {[c.vehicle, c.plate].filter(Boolean).join(", ") || "—"}</div>
          </div>
          <div className="row gap wrap"><button className="btn btn-outline sm" onClick={() => setEditing(c.id)}>Засах</button><button className="btn btn-outline sm" onClick={() => toggle(c)}>{c.is_active ? "Түр хаах" : "Идэвхжүүлэх"}</button></div>
        </div>
      ))}
      <form className="card" onSubmit={add}>
        <h3 className="section-title">Шинэ хүргэгч</h3>
        <div className="grid2">
          <label className="field"><span>Нэр *</span><input required value={f.full_name} onChange={(e) => setF({ ...f, full_name: e.target.value })} /></label>
          <label className="field"><span>Утас</span><input inputMode="tel" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} /></label>
          <label className="field"><span>Имэйл (нэвтрэх) *</span><input type="email" required value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></label>
          <label className="field"><span>Нууц үг * (8+)</span><input type="password" minLength={8} required value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} autoComplete="new-password" /></label>
          <label className="field"><span>Машин</span><input value={f.vehicle} onChange={(e) => setF({ ...f, vehicle: e.target.value })} placeholder="Toyota Prius, цагаан" /></label>
          <label className="field"><span>Улсын дугаар</span><input value={f.plate} onChange={(e) => setF({ ...f, plate: e.target.value })} placeholder="1234 УБА" /></label>
        </div>
        {err && <div className="notice err">{err}</div>}
        <button className="btn wide" disabled={busy}>{busy ? "Бүртгэж байна…" : "Хүргэгч нэмэх"}</button>
      </form>
    </div>
  );
}
