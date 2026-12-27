"use client";

import { BuddyIcon, moodOf } from "@/components/Buddy";
import RoadProgress from "@/components/RoadProgress";
import type { OrderStatus } from "@/lib/status";

type Props = { platform: "ios" | "android"; status: OrderStatus; km: number; startKm: number };

/** Түгжээтэй утасны дэлгэц дээр хүргэлт хэрхэн харагдахыг үзүүлэх загвар (суулгадаг апп-д зориулсан) */
export default function PhoneScreen({ platform, status, km, startKm }: Props) {
  const min = Math.max(1, Math.round((km / 22) * 60));
  const done = status === "delivered";
  const headline = done ? "Хүргэгдлээ!" : status === "approaching" ? "Хүргэгч ойртлоо" : `${min} минутын дараа ирнэ`;
  return (
    <figure className={`ph ph-${platform}`}>
      <div className="ph-screen">
        {platform === "ios" ? (
          <div className="ph-island">
            <BuddyIcon mood={moodOf(status)} size={28} />
            <b>{done ? "✓" : `${min} мин`}</b>
          </div>
        ) : (
          <div className="ph-status">
            <span>9:41</span>
            <span className="ph-chip"><BuddyIcon mood={moodOf(status)} size={20} /> {done ? "✓" : `${min} мин`}</span>
          </div>
        )}
        <div className="ph-clock"><small>Ням гараг, 12-р сарын 27</small>9:41</div>
        <div className="ph-card">
          <div className="ph-app"><i />Од хүргэлт<span>{done ? "" : `${km.toFixed(1)} км`}</span></div>
          <strong>{headline}</strong>
          <RoadProgress status={status} remainingKm={km} startKm={startKm} />
        </div>
      </div>
      <figcaption>{platform === "ios" ? "iPhone" : "Android"}</figcaption>
    </figure>
  );
}
