"use client";

import { useEffect, useState } from "react";
import Buddy, { moodOf } from "@/components/Buddy";
import CityRoute from "@/components/CityRoute";
import LandmarkArt from "@/components/LandmarkArt";
import PhoneScreen from "@/components/PhoneScreen";
import Tilt from "@/components/Tilt";
import { LANDMARKS } from "@/lib/landmarks";
import type { OrderStatus } from "@/lib/status";

const START_KM = 6;
/** Нэг эргэлт: 6 км-ээс хүргэгдтэл, дараа нь дахин эхэлнэ */
const STEPS = 15;

const SCREENS: { href: string; img: string; from: string; title: string; text: string }[] = [
  { href: "/t/demo", img: "/branding/screen-customer.jpg", from: "-34%", title: "Захиалагч", text: "Линкээ нээгээд л хүргэгч хаана явааг харна. Апп татах, бүртгүүлэх шаардлагагүй." },
  { href: "/courier?demo", img: "/branding/screen-courier.jpg", from: "-29%", title: "Хүргэгч", text: "Залгах, зам заалгах, гарын үсэг авах, мөнгөө тооцох бүгд нэг дор." },
  { href: "/admin/preview", img: "/branding/screen-shop.jpg", from: "-32%", title: "Дэлгүүр", text: "Захиалга, хүргэгч, мөнгөө нэг дороос хянана." },
];

export default function DemoPage() {
  const [tick, setTick] = useState(5);
  useEffect(() => {
    const id = setInterval(() => setTick((t) => (t + 1) % (STEPS + 3)), 1600);
    return () => clearInterval(id);
  }, []);
  const km = Math.max(0, START_KM * (1 - tick / STEPS));
  const status: OrderStatus = tick === 0 ? "left_warehouse" : km === 0 ? "delivered" : km <= 1.35 ? "approaching" : "in_transit";

  return (
    <main className="dm">
      <CityRoute className="dm-city" />
      <section className="dm-hero">
        <div className="dm-copy">
          <Buddy mood={moodOf(status)} size={128} className="dm-buddy" />
          <h1><em>Од</em>оо хаана явна?</h1>
          <p>Дэлгүүр, хүргэгч, захиалагч гурвыг холбосон хүргэлтийн систем. Бараа хаана явааг бүгд шууд харна.</p>
          <div className="dm-cta">
            <a className="btn btn-brand" href="/t/demo">Шууд үзэх</a>
            <a className="btn btn-glass" href="#screens">Бүх дэлгэц</a>
          </div>
        </div>
        <Tilt className="dm-phones" max={7}>
          <PhoneScreen platform="ios" status={status} km={km} startKm={START_KM} />
          <PhoneScreen platform="android" status={status} km={km} startKm={START_KM} />
        </Tilt>
        <p className="dm-note">Утасны түгжээтэй дэлгэц дээр ингэж харагдах загвар. Линкээр хянах, мэдэгдэл авах нь одоо ажиллаж байгаа.</p>
      </section>

      <section id="screens" className="dm-screens" aria-label="Гурван дэлгэц">
        {SCREENS.map((s) => (
          <Tilt key={s.href}>
            <a className="dm-card" href={s.href}>
              <h2>{s.title}</h2>
              <p>{s.text}</p>
              <span className="dm-go">Нээж үзэх →</span>
              <span className="dm-shot"><img src={s.img} alt="" loading="lazy" style={{ marginTop: s.from }} /></span>
            </a>
          </Tilt>
        ))}
      </section>
      <section className="dm-places" aria-labelledby="places">
        <h2 id="places">Таны мэдэх Улаанбаатар</h2>
        <p>Хүргэгч эдгээр газрын хажуугаар өнгөрөхөд зураг нь захиалагчийн утсан дээр гарч ирнэ.</p>
        <ul>
          {LANDMARKS.map((l) => (
            <li key={l.id}><LandmarkArt id={l.id} /><span>{l.name}</span></li>
          ))}
        </ul>
      </section>
      <footer className="dm-foot">© OpenStreetMap. Жишээ хувилбар. Жинхэнэ захиалга, хүний мэдээлэл ороогүй.</footer>
    </main>
  );
}
