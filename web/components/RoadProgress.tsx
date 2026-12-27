"use client";

import { BuddyIcon, moodOf } from "@/components/Buddy";
import { STATUS_LABEL, STEPS, type OrderStatus } from "@/lib/status";

/** Автоматаар "Ойртож байна" болох зай: шулуун 1 км ≈ замаар 1.35 км */
const APPROACH_ROAD_KM = 1.35;
const clamp01 = (n: number) => Math.max(0, Math.min(1, n));

/**
 * Одны замын зураас дээрх байрлал (0–100).
 * Шат бүр 25%. Шат дотроо үлдсэн км-ээр урагшилна, тиймээс статус, газрын зураг хоёр үргэлж таарна.
 */
export function roadPercent(status: OrderStatus, remainingKm: number | null, startKm: number | null): number {
  const driven =
    remainingKm != null && startKm != null && startKm > APPROACH_ROAD_KM
      ? clamp01((startKm - remainingKm) / (startKm - APPROACH_ROAD_KM))
      : 0;
  switch (status) {
    case "left_warehouse":
      return 25 + driven * 23;
    case "in_transit":
      return 50 + driven * 23;
    case "approaching":
      return 75 + (remainingKm == null ? 0 : clamp01(1 - remainingKm / APPROACH_ROAD_KM)) * 11;
    case "delivered":
      return 100;
    default:
      return 0;
  }
}

type Props = { status: OrderStatus; remainingKm: number | null; startKm: number | null };

/** Хүргэлтийн явцыг зам дээр явж буй одоор (хүргэгч) харуулна */
export default function RoadProgress({ status, remainingKm, startKm }: Props) {
  if (status === "cancelled") return <div className="stepper-cancelled">Захиалга цуцлагдсан</div>;
  const cur = STEPS.findIndex((s) => s.status === status);
  const arrived = status === "delivered";
  return (
    <div className="road" style={{ ["--p" as string]: roadPercent(status, remainingKm, startKm) }}>
      <div className="road-lane" aria-hidden>
        <span className="road-fill" />
        <span className="road-dash" />
        {STEPS.slice(0, -1).map((s, i) => (
          <i key={s.status} className={i <= cur ? "on" : ""} style={{ left: `${i * 25}%` }} />
        ))}
        <span className={`road-home ${arrived ? "on" : ""}`}>
          <svg width="20" height="20" viewBox="0 0 24 24">
            {arrived ? (
              <path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" />
            ) : (
              <path d="M12 3 3 10.5V21h6.5v-6h5v6H21V10.5z" fill="currentColor" />
            )}
          </svg>
        </span>
        {!arrived && (
          <span className={`road-van ${status === "created" ? "" : "go"}`}>
            <BuddyIcon mood={moodOf(status)} size={36} />
          </span>
        )}
      </div>
      <ol className="road-steps" aria-label={`Явц: ${STATUS_LABEL[status]}`}>
        {STEPS.map((s, i) => (
          <li key={s.status} className={i === cur ? "now" : i < cur ? "done" : ""} aria-current={i === cur ? "step" : undefined} style={{ left: `${i * 25}%` }}>
            {s.short}
          </li>
        ))}
      </ol>
    </div>
  );
}
