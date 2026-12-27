"use client";

import { useState } from "react";
import Map, { type MapMarker } from "@/components/Map";
import { STATUS_COLOR, STATUS_LABEL, formatMnt, type OrderStatus } from "@/lib/status";

export type CommandCourier = { id: string; name: string; online: boolean; lat: number | null; lng: number | null; heading: number | null };
export type CommandOrder = { id: string; code: string; status: OrderStatus; courier_id: string | null; customer_name: string; dest_lat: number; dest_lng: number };
/** Хүргэгчийн гарт байгаа, оффист тушаагаагүй мөнгө (бүх өдрийн) */
export type HeldCash = { id: string; courier_id: string | null; cash_amount: number | null };

type Props = {
  couriers: CommandCourier[];
  orders: CommandOrder[];
  held: HeldCash[];
  onHandIn: (orderIds: string[]) => Promise<void> | void;
};

/** Нэг дэлгэцэнд: хэн хаана яваа, хэдэн хүргэлт үлдсэн, хэдэн төгрөг тушаах ёстой */
export default function Commander({ couriers, orders, held, onHandIn }: Props) {
  const [focus, setFocus] = useState<string | null>(null);
  const [confirming, setConfirming] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const markers: MapMarker[] = [
    ...orders
      .filter((o) => o.status !== "delivered" && o.status !== "cancelled" && (!focus || o.courier_id === focus))
      .map((o) => ({ id: `o-${o.id}`, kind: "dest" as const, lat: o.dest_lat, lng: o.dest_lng, color: STATUS_COLOR[o.status], label: `${o.code} · ${o.customer_name} · ${STATUS_LABEL[o.status]}` })),
    ...couriers
      .filter((c) => c.lat != null && c.lng != null)
      .map((c) => ({ id: c.id, kind: "courier" as const, lat: c.lat!, lng: c.lng!, heading: c.heading, dim: !c.online, color: "#14213d", bubble: c.name, onClick: () => setFocus(c.id) })),
  ];

  return (
    <div className="cmd">
      <div className="cmd-map">
        <Map markers={markers} fitKey={`${markers.length > 0}-${focus}`} fitPadding={[84, 56, 40]} />
      </div>
      <div className="cmd-list card">
        <h2>Хүргэгчид</h2>
        {couriers.length === 0 && <p className="muted">Хүргэгч бүртгэгдээгүй байна.</p>}
        {couriers.map((c) => {
          const mine = orders.filter((o) => o.courier_id === c.id && o.status !== "cancelled");
          const done = mine.filter((o) => o.status === "delivered").length;
          const cash = held.filter((h) => h.courier_id === c.id);
          const sum = cash.reduce((n, h) => n + Number(h.cash_amount ?? 0), 0);
          return (
            <div key={c.id} className={`cmd-row ${focus === c.id ? "on" : ""}`}>
              <button type="button" className="cmd-who" aria-pressed={focus === c.id} onClick={() => setFocus(focus === c.id ? null : c.id)}>
                <span className={`dot ${c.online ? "on" : ""}`} />
                <b className="grow">{c.name}</b>
                <span className="small muted">{done}/{mine.length} хүргэсэн</span>
              </button>
              <div className="cmd-bar" aria-hidden><span style={{ width: `${mine.length ? (done / mine.length) * 100 : 0}%` }} /></div>
              {sum > 0 && (
                <div className="cmd-cash">
                  <span>Гарт нь <b>{formatMnt(sum)}</b></span>
                  {confirming === c.id ? (
                    <span className="row gap">
                      <button
                        type="button"
                        className="btn btn-ok sm"
                        disabled={busy}
                        onClick={async () => {
                          setBusy(true);
                          await onHandIn(cash.map((h) => h.id));
                          setBusy(false);
                          setConfirming(null);
                        }}
                      >
                        Тийм, авсан
                      </button>
                      <button type="button" className="btn btn-outline sm" onClick={() => setConfirming(null)}>Болих</button>
                    </span>
                  ) : (
                    <button type="button" className="btn btn-outline sm" onClick={() => setConfirming(c.id)}>Мөнгө хүлээн авах</button>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
