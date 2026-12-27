"use client";

import { useState } from "react";
import Commander, { type CommandCourier, type HeldCash } from "./Commander";
import Overview, { needsCourier, type OrderFilter, type OverviewOrder } from "./Overview";
import { ACTIVE_STATUSES, STATUS_COLOR, STATUS_LABEL, ubToday } from "@/lib/status";
import { APPROACH_SMS, TRACKING_SMS, type DispatchSettings, type Integration } from "@/lib/dispatchSettings";
import NewOrderForm from "./NewOrderForm";
import SettingsPanel from "./SettingsPanel";
import { DEMO_COURIER } from "@/lib/useStaff";

const ORDERS: (OverviewOrder & { dest_lat: number; dest_lng: number })[] = [
  { id: "1", code: "ZM-2489ABC", customer_name: "Наран", status: "created", courier_id: null, cash_collected: false, cash_amount: null, dest_lat: 47.919, dest_lng: 106.879 },
  { id: "2", code: "ZM-2489ABD", customer_name: "Болор", status: "in_transit", courier_id: "courier-1", cash_collected: false, cash_amount: null, dest_lat: 47.9262, dest_lng: 106.9425 },
  { id: "3", code: "ZM-2489ABE", customer_name: "Тэмүүлэн", status: "approaching", courier_id: "courier-2", cash_collected: false, cash_amount: null, dest_lat: 47.9195, dest_lng: 106.9298 },
  { id: "4", code: "ZM-2489ABF", customer_name: "Саруул", status: "delivered", courier_id: "courier-1", cash_collected: true, cash_amount: 78000, dest_lat: 47.915, dest_lng: 106.898 },
  { id: "5", code: "ZM-2489ABG", customer_name: "Хулан", status: "delivered", courier_id: "courier-2", cash_collected: true, cash_amount: 45000, dest_lat: 47.908, dest_lng: 106.921 },
  { id: "6", code: "ZM-2489ABH", customer_name: "Энхжин", status: "created", courier_id: null, cash_collected: false, cash_amount: null, dest_lat: 47.896, dest_lng: 106.908 },
];

const COURIERS: CommandCourier[] = [
  { id: "courier-1", name: "Эрдэнэ", online: true, lat: 47.9165, lng: 106.9052, heading: 80 },
  { id: "courier-2", name: "Анхбаяр", online: true, lat: 47.9235, lng: 106.9195, heading: 100 },
];

const INTEGRATIONS: Integration[] = [
  { name: "Supabase өгөгдлийн сан", state: "connected" },
  { name: "Хүргэлтийн зураг, гарын үсэг", state: "connected" },
  { name: "Барааны зураг", state: "connected" },
  { name: "SMS", state: "test" },
  { name: "Вэб push", state: "configured" },
  { name: "what3words", state: "missing" },
];

export default function AdminPreview() {
  const [section, setSection] = useState<"overview" | "orders" | "new" | "couriers" | "settings">("overview");
  const [filter, setFilter] = useState<OrderFilter>("all");
  const [selected, setSelected] = useState<string>();
  const [settings, setSettings] = useState<DispatchSettings>({ districts: null, tracking_sms: TRACKING_SMS, approach_sms: APPROACH_SMS, sms_on_approach: false });
  const [held, setHeld] = useState<HeldCash[]>(ORDERS.filter((o) => o.cash_collected));
  const commander = <Commander couriers={COURIERS} orders={ORDERS} held={held} onHandIn={(ids) => setHeld((list) => list.filter((h) => !ids.includes(h.id)))} />;
  const openOrders = (nextFilter: OrderFilter, id?: string) => {
    setFilter(nextFilter);
    setSelected(id);
    setSection("orders");
  };
  const orders = ORDERS.filter((order) => (!selected || order.id === selected)
    && (filter === "all" || (filter === "unassigned" && needsCourier(order))
      || (filter === "delivered" && order.status === "delivered")
      || (filter === "active" && ACTIVE_STATUSES.includes(order.status))));

  return (
    <main className="app admin">
      <header className="topbar">
        <div><div className="topbar-title">Од хүргэлт · Самбар</div><div className="small muted-inv">Жишээ өгөгдөл</div></div>
        <a className="duty" href="/login">Нэвтрэх</a>
      </header>
      <nav className="tabs scroll" aria-label="Жишээ самбар">
        <button className={section === "overview" ? "on" : ""} onClick={() => setSection("overview")}>Тойм</button>
        <button className={section === "orders" ? "on" : ""} onClick={() => openOrders("all")}>Захиалга</button>
        <button className={section === "new" ? "on" : ""} onClick={() => setSection("new")}>+ Шинэ</button>
        <button className={section === "couriers" ? "on" : ""} onClick={() => setSection("couriers")}>Хүргэгч</button>
        <button className={section === "settings" ? "on" : ""} onClick={() => setSection("settings")}>Тохиргоо</button>
      </nav>
      {section === "overview" && <Overview date={ubToday()} orders={ORDERS} online={2} onRetry={() => {}} onOrders={openOrders} onMap={() => setSection("couriers")} onNew={() => setSection("new")}>{commander}</Overview>}
      {section === "orders" && <div className="list"><h1>{filter === "unassigned" ? "Хүргэгч хүлээж буй" : "Захиалга"}</h1>
        {orders.map((order) => <div className="card" key={order.id}><div className="row between"><strong>{order.code} · {order.customer_name}</strong><span className="chip" style={{ background: STATUS_COLOR[order.status] }}>{STATUS_LABEL[order.status]}</span></div></div>)}
      </div>}
      {section === "new" && <NewOrderForm preview couriers={COURIERS.map((c) => ({ ...DEMO_COURIER, id: c.id, full_name: c.name, plate: null }))} onCreated={() => {}} />}
      {section === "couriers" && <div className="admin-overview"><h1>Хүргэгчид</h1>{commander}</div>}
      {section === "settings" && <SettingsPanel preview settings={settings} integrations={INTEGRATIONS} realtime="connected" onSaved={setSettings} onRefresh={() => {}} />}
    </main>
  );
}
