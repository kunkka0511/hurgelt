"use client";

import { useEffect, useRef, useState } from "react";
import { STAR_PATH } from "@/components/Star";
import type { OrderStatus } from "@/lib/status";

export type Mood = "hello" | "wait" | "go" | "near" | "happy";

export const moodOf = (s: OrderStatus): Mood =>
  s === "delivered" ? "happy" : s === "approaching" ? "near" : s === "in_transit" ? "go" : "wait";

/** Бөөрөнхий үзүүртэй од: 100×100 координат */
export const BUDDY_BODY = "M50 9Q62 38 91 50Q62 62 50 91Q38 62 9 50Q38 38 50 9Z";
const INK = "#14213d";
const MOUTH: Record<Mood, string> = {
  hello: "M43 56Q50 65 57 56",
  wait: "M46 58Q50 61 54 58",
  go: "M44 57Q50 63 56 57",
  near: "M44 56Q50 69 56 56Z",
  happy: "M41 55Q50 72 59 55Z",
};

/** Одны бие, царай. Өөр SVG дотор ч, дангаараа ч зурж болно. */
export function BuddyShape({ mood }: { mood: Mood }) {
  return (
    <g>
      <path d={BUDDY_BODY} fill="#ff7a2e" stroke="#ff7a2e" strokeWidth="14" strokeLinejoin="round" />
      <path d="M47 14Q41 33 30 41" fill="none" stroke="#ffc08f" strokeWidth="5" strokeLinecap="round" />
      <g className="bd-face">
        <circle cx="31" cy="57" r="5" fill="#f2435a" opacity="0.6" />
        <circle cx="69" cy="57" r="5" fill="#f2435a" opacity="0.6" />
        {mood === "happy" ? (
          <path d="M34 50Q40 41 46 50M54 50Q60 41 66 50" fill="none" stroke={INK} strokeWidth="4.5" strokeLinecap="round" />
        ) : (
          <g className="bd-eyes">
            <ellipse cx="40" cy="47" rx="5" ry="6.6" fill={INK} />
            <ellipse cx="60" cy="47" rx="5" ry="6.6" fill={INK} />
            <circle cx="41.8" cy="44.4" r="1.9" fill="#fff" />
            <circle cx="61.8" cy="44.4" r="1.9" fill="#fff" />
          </g>
        )}
        <path d={MOUTH[mood]} fill={MOUTH[mood].endsWith("Z") ? "#7a1f12" : "none"} stroke={INK} strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" />
      </g>
    </g>
  );
}

export function BuddyIcon({ mood, size }: { mood: Mood; size: number }) {
  return <svg width={size} height={size} viewBox="0 0 100 100" aria-hidden><BuddyShape mood={mood} /></svg>;
}

const LINES: Record<Mood, string[]> = {
  hello: ["Сайн уу!", "Кодоо бичээрэй", "Захиалгаа шалгах уу?"],
  wait: ["Бэлдэж байна!", "Удахгүй гарна"],
  go: ["Замдаа гарчихлаа!", "Явж байна аа!", "Удахгүй очлоо шүү"],
  near: ["Ирэх дөхлөө!", "Хаалгаа онгойлгоорой"],
  happy: ["Баярлалаа!", "Захиалга тань ирлээ!"],
};
const TRICKS = ["jump", "spin", "wiggle"];

/** Амьд од: нүдээрээ дагаж, дарахад үсэрч ярина, хүргэгдэхэд гялалзана */
export default function Buddy({ mood, size = 92, className = "" }: { mood: Mood; size?: number; className?: string }) {
  const el = useRef<HTMLButtonElement>(null);
  const [taps, setTaps] = useState(0);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    const look = (e: PointerEvent) => {
      const b = el.current;
      if (!b) return;
      const r = b.getBoundingClientRect();
      const x = e.clientX - (r.left + r.width / 2);
      const y = e.clientY - (r.top + r.height / 2);
      const k = 5 / Math.max(60, Math.hypot(x, y));
      b.style.setProperty("--gx", `${x * k}px`);
      b.style.setProperty("--gy", `${y * k}px`);
    };
    window.addEventListener("pointermove", look, { passive: true });
    return () => window.removeEventListener("pointermove", look);
  }, []);

  useEffect(() => {
    if (!taps) return;
    setPlaying(true);
    const id = setTimeout(() => setPlaying(false), 1900);
    return () => clearTimeout(id);
  }, [taps]);

  const n = taps - 1;
  return (
    <span className={`bd-wrap ${className}`}>
      <button
        ref={el}
        type="button"
        className={`bd bd-${mood}`}
        style={{ width: size, height: size }}
        aria-label="Одтой тоглох"
        onClick={() => {
          setTaps((t) => t + 1);
          navigator.vibrate?.(12);
        }}
      >
        <span className="bd-rays" aria-hidden />
        <span key={taps} className={`bd-body ${taps ? `bd-${TRICKS[n % TRICKS.length]}` : ""}`}>
          <svg viewBox="-6 -6 112 112" aria-hidden><BuddyShape mood={playing ? "happy" : mood} /></svg>
        </span>
        {(playing || mood === "happy") && (
          <span className="bd-sparks" key={`s${taps}`} aria-hidden>
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <svg key={i} viewBox="0 0 100 100" style={{ ["--a" as string]: `${i * 60 + 20}deg` }}><path d={STAR_PATH} fill="#ffd166" /></svg>
            ))}
          </span>
        )}
      </button>
      <span className="bd-say" role="status">{playing && <b key={taps}>{LINES[mood][n % LINES[mood].length]}</b>}</span>
    </span>
  );
}
