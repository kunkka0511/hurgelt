"use client";

import { useState } from "react";
import Map, { type MapMarker } from "@/components/Map";
import { normalizePhone } from "@/lib/phone";
import { ubToday } from "@/lib/status";
import { authedFetch, errorText, supabase } from "@/lib/supabase";
import type { Order } from "@/lib/types";
import { UB_DISTRICTS, districtAt, khorooCount } from "@/lib/ub";
import type { Profile } from "@/lib/useStaff";

type Props = { couriers: Profile[]; onCreated: (o: Order) => void };

export default function NewOrderForm({ couriers, onCreated }: Props) {
  const [f, setF] = useState({
    customer_name: "",
    customer_phone: "",
    district: "",
    khoroo: "",
    address_detail: "",
    w3w: "",
    items: "",
    note: "",
    total_amount: "",
    cash_due: "",
    courier_id: "",
    delivery_date: ubToday(),
  });
  const [pin, setPin] = useState<{ lat: number; lng: number } | null>(null);
  const [sendSms, setSendSms] = useState(true);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [w3wBusy, setW3wBusy] = useState(false);
  const set = (k: keyof typeof f, v: string) => setF((s) => ({ ...s, [k]: v }));

  const placePin = async (p: { lat: number; lng: number }, fromW3w = false) => {
    setPin(p);
    const d = await districtAt(p);
    if (d) setF((s) => ({ ...s, district: d, khoroo: s.district === d ? s.khoroo : "" }));
    if (!fromW3w) {
      // what3words тохируулсан бол 3 үгийн хаягийг автоматаар бөглөнө
      fetch(`/api/w3w?lat=${p.lat}&lng=${p.lng}`)
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => d?.words && setF((s) => ({ ...s, w3w: d.words })))
        .catch(() => {});
    }
  };

  const findW3w = async () => {
    if (!f.w3w.trim()) return;
    setW3wBusy(true);
    setMsg(null);
    const res = await fetch(`/api/w3w?words=${encodeURIComponent(f.w3w.trim().replace(/^\/+/, ""))}`);
    const data = await res.json().catch(() => ({}));
    setW3wBusy(false);
    if (!res.ok) return setMsg({ ok: false, text: data.error || "what3words хаяг олдсонгүй" });
    set("w3w", data.words);
    placePin({ lat: data.lat, lng: data.lng }, true);
  };

  const useMyLocation = () =>
    navigator.geolocation?.getCurrentPosition(
      (p) => placePin({ lat: p.coords.latitude, lng: p.coords.longitude }),
      () => setMsg({ ok: false, text: "Байршил авч чадсангүй" }),
    );

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    const phone = normalizePhone(f.customer_phone);
    if (!phone) return setMsg({ ok: false, text: "Утасны дугаар буруу (8 оронтой)" });
    if (!pin) return setMsg({ ok: false, text: "Газрын зураг дээр хүргэх цэгийг тавина уу" });
    setBusy(true);
    try {
      const { data, error } = await supabase()
        .from("orders")
        .insert({
          customer_name: f.customer_name.trim(),
          customer_phone: phone,
          district: f.district || null,
          khoroo: f.khoroo ? Number(f.khoroo) : null,
          address_detail: f.address_detail.trim() || null,
          w3w: f.w3w.trim().replace(/^\/+/, "") || null,
          dest_lat: pin.lat,
          dest_lng: pin.lng,
          items: f.items.trim() || null,
          note: f.note.trim() || null,
          total_amount: Number(f.total_amount.replace(/\D/g, "")) || 0,
          cash_due: Number(f.cash_due.replace(/\D/g, "")) || 0,
          courier_id: f.courier_id || null,
          delivery_date: f.delivery_date,
        })
        .select("*")
        .single();
      if (error) throw error;
      let smsText = "";
      if (sendSms) {
        const r = await authedFetch("/api/sms", { orderId: data.id });
        smsText = r.ok ? " SMS илгээлээ." : " SMS илгээгдсэнгүй.";
      }
      setMsg({ ok: true, text: `${data.code} захиалга үүслээ.${smsText}` });
      onCreated(data as Order);
      setF((s) => ({ ...s, customer_name: "", customer_phone: "", address_detail: "", w3w: "", items: "", note: "", total_amount: "", cash_due: "" }));
      setPin(null);
    } catch (e) {
      setMsg({ ok: false, text: errorText(e) });
    }
    setBusy(false);
  };

  const markers: MapMarker[] = pin ? [{ id: "pin", kind: "pin", lat: pin.lat, lng: pin.lng, label: "Хүргэх цэг" }] : [];
  const kh = khorooCount(f.district);

  return (
    <form className="new-order" onSubmit={submit}>
      <div className="no-map">
        <Map markers={markers} onMapClick={placePin} fitKey={pin ? `${pin.lat},${pin.lng}` : undefined} />
        <div className="map-hint">{pin ? `📍 ${pin.lat.toFixed(5)}, ${pin.lng.toFixed(5)}` : "Газрын зураг дээр дарж хүргэх цэгээ тавина уу"}</div>
        <button type="button" className="map-fab" onClick={useMyLocation} aria-label="Миний байршил">◎</button>
      </div>

      <div className="no-fields card">
        <div className="grid2">
          <label className="field">
            <span>Хэрэглэгчийн нэр *</span>
            <input required value={f.customer_name} onChange={(e) => set("customer_name", e.target.value)} />
          </label>
          <label className="field">
            <span>Утас *</span>
            <input required inputMode="tel" value={f.customer_phone} onChange={(e) => set("customer_phone", e.target.value)} placeholder="9911 2233" />
          </label>
        </div>

        <div className="grid2">
          <label className="field">
            <span>Дүүрэг</span>
            <select value={f.district} onChange={(e) => { set("district", e.target.value); set("khoroo", ""); }}>
              <option value="">— Сонгох —</option>
              {UB_DISTRICTS.map((d) => <option key={d.name} value={d.name}>{d.name}</option>)}
            </select>
          </label>
          <label className="field">
            <span>Хороо</span>
            <select value={f.khoroo} onChange={(e) => set("khoroo", e.target.value)} disabled={!kh}>
              <option value="">—</option>
              {Array.from({ length: kh }, (_, i) => <option key={i + 1} value={i + 1}>{i + 1}-р хороо</option>)}
            </select>
          </label>
        </div>

        <label className="field">
          <span>Дэлгэрэнгүй хаяг</span>
          <input value={f.address_detail} onChange={(e) => set("address_detail", e.target.value)} placeholder="Байр, орц, давхар, тоот" />
        </label>

        <div className="field">
          <span>what3words</span>
          <div className="row gap">
            <input className="grow" value={f.w3w} onChange={(e) => set("w3w", e.target.value)} placeholder="///гурав.үгтэй.хаяг" onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); findW3w(); } }} />
            <button type="button" className="btn btn-outline" onClick={findW3w} disabled={w3wBusy}>Хайх</button>
          </div>
        </div>

        <label className="field">
          <span>Бараа</span>
          <input value={f.items} onChange={(e) => set("items", e.target.value)} placeholder="Жишээ: Цамц ×2" />
        </label>

        <div className="grid2">
          <label className="field">
            <span>Нийт дүн (₮)</span>
            <input inputMode="numeric" value={f.total_amount} onChange={(e) => set("total_amount", e.target.value)} />
          </label>
          <label className="field">
            <span>Бэлнээр авах (₮)</span>
            <input inputMode="numeric" value={f.cash_due} onChange={(e) => set("cash_due", e.target.value)} placeholder="0 = төлсөн" />
          </label>
        </div>

        <div className="grid2">
          <label className="field">
            <span>Курьер</span>
            <select value={f.courier_id} onChange={(e) => set("courier_id", e.target.value)}>
              <option value="">— Дараа хуваарилна —</option>
              {couriers.filter((c) => c.is_active).map((c) => <option key={c.id} value={c.id}>{c.full_name}{c.plate ? ` (${c.plate})` : ""}</option>)}
            </select>
          </label>
          <label className="field">
            <span>Хүргэх өдөр</span>
            <input type="date" value={f.delivery_date} onChange={(e) => set("delivery_date", e.target.value)} />
          </label>
        </div>

        <label className="field">
          <span>Курьерт тэмдэглэл</span>
          <input value={f.note} onChange={(e) => set("note", e.target.value)} placeholder="Жишээ: 18:00-аас хойш" />
        </label>

        <label className="check">
          <input type="checkbox" checked={sendSms} onChange={(e) => setSendSms(e.target.checked)} />
          <span>Хэрэглэгчид хянах линкийг SMS-ээр илгээх</span>
        </label>

        {msg && <div className={`notice ${msg.ok ? "ok" : "err"}`}>{msg.text}</div>}
        <button className="btn wide" disabled={busy}>{busy ? "Хадгалж байна…" : "Захиалга үүсгэх"}</button>
      </div>
    </form>
  );
}
