"use client";

import { useState } from "react";
import Overview, { needsCourier, type OrderFilter, type OverviewOrder } from "./Overview";
import { ACTIVE_STATUSES, STATUS_COLOR, STATUS_LABEL, ubToday } from "@/lib/status";
import { APPROACH_SMS, TRACKING_SMS, type DispatchSettings, type Integration } from "@/lib/dispatchSettings";
import SettingsPanel from "./SettingsPanel";

const ORDERS: OverviewOrder[] = [
  { id: "1", code: "ZM-2489ABC", customer_name: "Наран", status: "created", courier_id: null, cash_collected: false, cash_amount: null },
  { id: "2", code: "ZM-2489ABD", customer_name: "Болор", status: "in_transit", courier_id: "courier-1", cash_collected: false, cash_amount: null },
  { id: "3", code: "ZM-2489ABE", customer_name: "Тэмүүлэн", status: "approaching", courier_id: "courier-2", cash_collected: false, cash_amount: null },
  { id: "4", code: "ZM-2489ABF", customer_name: "Саруул", status: "delivered", courier_id: "courier-1", cash_collected: true, cash_amount: 78000 },
  { id: "5", code: "ZM-2489ABG", customer_name: "Хулан", status: "delivered", courier_id: "courier-2", cash_collected: true, cash_amount: 45000 },
  { id: "6", code: "ZM-2489ABH", customer_name: "Энхжин", status: "created", courier_id: null, cash_collected: false, cash_amount: null },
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
  const [section, setSection] = useState<"overview" | "orders" | "couriers" | "settings">("overview");
  const [filter, setFilter] = useState<OrderFilter>("all");
  const [selected, setSelected] = useState<string>();
  const [settings, setSettings] = useState<DispatchSettings>({ districts: null, tracking_sms: TRACKING_SMS, approach_sms: APPROACH_SMS, sms_on_approach: false });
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
        <div><div className="topbar-title">Хүрлээ · Самбар</div><div className="small muted-inv">Жишээ өгөгдөл</div></div>
        <a className="duty" href="/login">Нэвтрэх</a>
      </header>
      <nav className="tabs scroll" aria-label="Жишээ самбар">
        <button className={section === "overview" ? "on" : ""} onClick={() => setSection("overview")}>Тойм</button>
        <button className={section === "orders" ? "on" : ""} onClick={() => openOrders("all")}>Захиалга</button>
        <button className={section === "couriers" ? "on" : ""} onClick={() => setSection("couriers")}>Курьер</button>
        <button className={section === "settings" ? "on" : ""} onClick={() => setSection("settings")}>Тохиргоо</button>
      </nav>
      {section === "overview" && <Overview date={ubToday()} orders={ORDERS} online={2} onRetry={() => {}} onOrders={openOrders} onMap={() => setSection("couriers")} onNew={() => { window.location.assign("/login"); }} />}
      {section === "orders" && <div className="list"><h1>{filter === "unassigned" ? "Курьер хүлээж буй" : "Захиалга"}</h1>
        {orders.map((order) => <div className="card" key={order.id}><div className="row between"><strong>{order.code} · {order.customer_name}</strong><span className="chip" style={{ background: STATUS_COLOR[order.status] }}>{STATUS_LABEL[order.status]}</span></div></div>)}
      </div>}
      {section === "couriers" && <div className="list"><h1>Онлайн курьер</h1><div className="card">Эрдэнэ · Онлайн</div><div className="card">Анхбаяр · Онлайн</div><p className="small muted">Шууд байршлыг өөрийн админ бүртгэлээр нэвтэрч харна.</p></div>}
      {section === "settings" && <SettingsPanel preview settings={settings} integrations={INTEGRATIONS} realtime="connected" onSaved={setSettings} onRefresh={() => {}} />}
    </main>
  );
}
