"use client";

import { useId, useRef, useState } from "react";
import Map, { type MapMarker } from "@/components/Map";
import { normalizePhone } from "@/lib/phone";
import { ubToday } from "@/lib/status";
import { authedFetch, errorText, supabase } from "@/lib/supabase";
import { productsSummary, type Order } from "@/lib/types";
import ProductEditor, { draftsToProducts, emptyProduct, type ProductDraft } from "./ProductEditor";
import { UB_DISTRICTS, districtAt, khorooCount } from "@/lib/ub";
import type { Profile } from "@/lib/useStaff";

type Props = { couriers: Profile[]; onCreated: (o: Order) => void; order?: Order; districts?: string[] | null; onCancel?: () => void; preview?: boolean };

export default function NewOrderForm({ couriers, onCreated, order, districts, onCancel, preview = false }: Props) {
  const [f, setF] = useState({
    customer_name: order?.customer_name ?? "",
    customer_phone: order?.customer_phone ?? "",
    district: order?.district ?? "",
    khoroo: order?.khoroo?.toString() ?? "",
    address_detail: order?.address_detail ?? "",
    w3w: order?.w3w ?? "",
    items: order?.products?.length ? "" : (order?.items ?? ""),
    note: order?.note ?? "",
    total_amount: order?.total_amount.toString() ?? "",
    cash_due: order?.cash_due.toString() ?? "",
    courier_id: order?.courier_id ?? "",
    delivery_date: order?.delivery_date ?? ubToday(),
  });
  const [products, setProducts] = useState<ProductDraft[]>(() => order?.products?.length
    ? order.products.map((p) => ({ name: p.name, qty: String(p.qty), price: p.price?.toString() ?? "", image: p.image ?? null, weight_kg: p.weight_kg }))
    : [emptyProduct()]);
  const [pin, setPin] = useState<{ lat: number; lng: number } | null>(order ? { lat: order.dest_lat, lng: order.dest_lng } : null);
  const [uploading, setUploading] = useState(false);
  const mapRequest = useRef(0);
  const formTitleId = useId();
  const [sendSms, setSendSms] = useState(true);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [w3wBusy, setW3wBusy] = useState(false);
  const set = (k: keyof typeof f, v: string) => setF((s) => ({ ...s, [k]: v }));

  const placePin = async (p: { lat: number; lng: number }, fromW3w = false) => {
    const request = ++mapRequest.current;
    setPin(p);
    const d = await districtAt(p);
    if (request !== mapRequest.current) return;
    setF((s) => ({ ...s, district: d ?? "", khoroo: s.district === d ? s.khoroo : "", w3w: fromW3w ? s.w3w : "" }));
    if (!fromW3w) {
      // what3words тохируулсан бол 3 үгийн хаягийг автоматаар бөглөнө
      fetch(`/api/w3w?lat=${p.lat}&lng=${p.lng}`)
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => request === mapRequest.current && d?.words && setF((s) => ({ ...s, w3w: s.w3w || d.words })))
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
    if (!f.customer_name.trim()) return setMsg({ ok: false, text: "Захиалагчийн нэрийг бичнэ үү." });
    if (!pin) return setMsg({ ok: false, text: "Газрын зураг дээр хүргэх цэгийг тавина уу" });
    if (districts && (!order || (order.district ?? "") !== f.district) && !districts.includes(f.district)) {
      return setMsg({ ok: false, text: "Хүргэлтийн бүсэд багтсан дүүрэг сонгоно уу." });
    }
    if (preview) return setMsg({ ok: true, text: `Захиалга бэлэн.${sendSms ? " Хянах линк мессежээр очно." : ""} (Жишээ хувилбар тул хадгалахгүй.)` });
    setBusy(true);
    const list = draftsToProducts(products);
    const productsTotal = list.reduce((n, p) => n + (p.price ?? 0) * p.qty, 0);
    try {
      const fields = {
          customer_name: f.customer_name.trim(),
          customer_phone: phone,
          district: f.district || null,
          khoroo: f.khoroo ? Number(f.khoroo) : null,
          address_detail: f.address_detail.trim() || null,
          w3w: f.w3w.trim().replace(/^\/+/, "") || null,
          dest_lat: pin.lat,
          dest_lng: pin.lng,
          items: productsSummary(list) || f.items.trim() || null,
          products: list,
          note: f.note.trim() || null,
          total_amount: f.total_amount.trim() ? Number(f.total_amount.replace(/\D/g, "")) : productsTotal,
          cash_due: Number(f.cash_due.replace(/\D/g, "")) || 0,
          courier_id: f.courier_id || null,
          delivery_date: f.delivery_date,
      };
      const table = supabase().from("orders");
      const mutation = order
        ? table.update(fields).eq("id", order.id).eq("updated_at", order.updated_at).not("status", "in", "(delivered,cancelled)")
        : table.insert(fields);
      const { data, error } = await mutation.select("*").maybeSingle();
      if (error) throw error;
      if (!data) throw new Error("Захиалга өөрчлөгдсөн байна. Жагсаалт руу буцаж дахин нээнэ үү.");
      if (order) {
        onCreated(data as Order);
        return;
      }
      let smsText = "";
      if (sendSms) {
        const response = await authedFetch("/api/sms", { orderId: data.id }).catch(() => null);
        const sms = await response?.json().catch(() => null);
        smsText = response?.ok
          ? (sms?.provider === "console" ? " SMS туршилтын логт бичигдлээ." : " SMS илгээлээ.") + (sms?.warning ? ` ⚠ ${sms.warning}` : "")
          : ` SMS илгээгдсэнгүй.${sms?.error ? ` ${sms.error}` : ""}`;
      }
      setMsg({ ok: true, text: `${data.code} захиалга үүслээ.${smsText}` });
      onCreated(data as Order);
      setF((s) => ({ ...s, customer_name: "", customer_phone: "", address_detail: "", w3w: "", items: "", note: "", total_amount: "", cash_due: "" }));
      setPin(null);
      setProducts([emptyProduct()]);
    } catch (e) {
      setMsg({ ok: false, text: errorText(e) });
    } finally {
      setBusy(false);
    }
  };

  const markers: MapMarker[] = pin ? [{ id: "pin", kind: "pin", lat: pin.lat, lng: pin.lng, label: "Хүргэх цэг" }] : [];
  const kh = khorooCount(f.district);

  return (
    <form className="new-order" onSubmit={submit} aria-labelledby={formTitleId}>
      <div className="no-map">
        <Map markers={markers} onMapClick={placePin} fitKey={pin ? `${pin.lat},${pin.lng}` : undefined} />
        <div className="map-hint">{pin ? `📍 ${pin.lat.toFixed(5)}, ${pin.lng.toFixed(5)}` : "Газрын зураг дээр дарж хүргэх цэгээ тавина уу"}</div>
        <button type="button" className="map-fab" onClick={useMyLocation} aria-label="Миний байршил">◎</button>
      </div>

      <div className="no-fields card">
        <h2 id={formTitleId}>{order ? `${order.code} захиалгыг засах` : "Шинэ захиалга"}</h2>
        <div className="grid2">
          <label className="field">
            <span>Захиалагчийн нэр *</span>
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
              {f.district && !UB_DISTRICTS.some((d) => d.name === f.district) && <option value={f.district}>{f.district}</option>}
              {UB_DISTRICTS.filter((d) => !districts || d.name === f.district || districts.includes(d.name)).map((d) => <option key={d.name} value={d.name}>{d.name}</option>)}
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

        {!order?.products?.length && order?.items && <label className="field">Барааны өмнөх тайлбар<input value={f.items} onChange={(e) => set("items", e.target.value)} /></label>}
        <ProductEditor value={products} onChange={setProducts} onUploading={setUploading} />

        <div className="grid2">
          <label className="field">
            <span>Нийт дүн (₮)</span>
            <input inputMode="numeric" value={f.total_amount} onChange={(e) => set("total_amount", e.target.value)} placeholder="Хоосон бол өөрөө бодно" />
          </label>
          <label className="field">
            <span>Бэлнээр авах (₮)</span>
            <input inputMode="numeric" value={f.cash_due} onChange={(e) => set("cash_due", e.target.value)} placeholder="Төлсөн бол 0" />
          </label>
        </div>

        <div className="grid2">
          <label className="field">
            <span>Хүргэгч</span>
            <select value={f.courier_id} onChange={(e) => set("courier_id", e.target.value)}>
              <option value="">— Дараа хуваарилна —</option>
              {couriers.filter((c) => c.is_active || c.id === order?.courier_id).map((c) => <option key={c.id} value={c.id}>{c.full_name}{c.plate ? ` (${c.plate})` : ""}</option>)}
            </select>
          </label>
          <label className="field">
            <span>Хүргэх өдөр</span>
            <input required type="date" value={f.delivery_date} onChange={(e) => set("delivery_date", e.target.value)} />
          </label>
        </div>

        <label className="field">
          <span>Хүргэгчид тэмдэглэл</span>
          <input value={f.note} onChange={(e) => set("note", e.target.value)} placeholder="Жишээ: 18:00-аас хойш" />
        </label>

        {!order && <label className="check">
          <input type="checkbox" checked={sendSms} onChange={(e) => setSendSms(e.target.checked)} />
          <span>Хянах линкийг захиалагчид мессежээр явуулах</span>
        </label>}

        {msg && <div className={`notice ${msg.ok ? "ok" : "err"}`}>{msg.text}</div>}
        <button className="btn btn-brand wide" disabled={busy || uploading}>{busy ? "Хадгалж байна…" : order ? "Өөрчлөлт хадгалах" : "Захиалга үүсгэх"}</button>
        {onCancel && <button type="button" className="btn btn-outline" disabled={busy} onClick={onCancel}>Буцах</button>}
      </div>
    </form>
  );
}
