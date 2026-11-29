"use client";

import { useState } from "react";

export type IlloName = "box" | "truck" | "courier" | "phone-track" | "delivered" | "empty" | "hero";

type Props = { name: IlloName; size?: number; className?: string; alt?: string };

/**
 * 3D зураг: /public/illustrations/<name>.png байвал түүнийг (ChatGPT-ээр зуруулсан),
 * байхгүй бол брэндийн өнгөөр зурсан орлуулагчийг харуулна.
 */
export default function Illo({ name, size = 120, className, alt = "" }: Props) {
  const [failed, setFailed] = useState(false);
  if (!failed) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={`/illustrations/${name}.png`}
        width={size}
        height={size}
        alt={alt}
        className={className}
        style={{ objectFit: "contain" }}
        onError={() => setFailed(true)}
        draggable={false}
      />
    );
  }
  return (
    <span className={className} style={{ display: "inline-grid", width: size, height: size }} role={alt ? "img" : undefined} aria-label={alt || undefined}>
      <svg viewBox="0 0 120 120" width={size} height={size} aria-hidden>
        {FALLBACK[name]}
      </svg>
    </span>
  );
}

const box = (
  <g>
    <ellipse cx="60" cy="104" rx="40" ry="7" fill="#14213d" opacity="0.12" />
    <path d="M60 22 100 40 60 58 20 40z" fill="#f6c58f" />
    <path d="M20 40 60 58v44L20 84z" fill="#e7a35e" />
    <path d="M100 40 60 58v44l40-18z" fill="#d48b44" />
    <path d="M40 31 80 49v12l-8 4V53L32 35z" fill="#f2ddc0" />
    <path d="M72 65v-12l8-4v12z" fill="#e8cfae" />
    <rect x="72" y="72" width="16" height="11" rx="1.5" transform="skewY(-24) translate(0 32)" fill="#ffffff" opacity="0.9" />
    <path d="M30 70l12 5" stroke="#b56d2c" strokeWidth="2.5" strokeLinecap="round" />
  </g>
);

const FALLBACK: Record<IlloName, React.ReactNode> = {
  box,
  hero: box,
  truck: (
    <g>
      <ellipse cx="60" cy="100" rx="48" ry="7" fill="#14213d" opacity="0.12" />
      <path d="M14 46 70 46 70 88 14 88z" fill="#ffffff" stroke="#dfe3ea" strokeWidth="2" />
      <path d="M70 58h18l14 14v16H70z" fill="#f26a1b" />
      <path d="M76 62h11l9 10H76z" fill="#cfe3ff" />
      <rect x="14" y="82" width="88" height="7" rx="3" fill="#14213d" />
      <circle cx="32" cy="92" r="8" fill="#14213d" /><circle cx="32" cy="92" r="3" fill="#dfe3ea" />
      <circle cx="86" cy="92" r="8" fill="#14213d" /><circle cx="86" cy="92" r="3" fill="#dfe3ea" />
      <path d="M30 58l7 7 13-13" fill="none" stroke="#f26a1b" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
    </g>
  ),
  courier: (
    <g>
      <ellipse cx="60" cy="106" rx="30" ry="6" fill="#14213d" opacity="0.12" />
      <circle cx="60" cy="34" r="16" fill="#f3c9a5" />
      <path d="M44 30a16 16 0 0132 0v-2H44z" fill="#14213d" />
      <path d="M40 104V70c0-11 9-20 20-20s20 9 20 20v34z" fill="#f26a1b" />
      <path d="M52 52h16l-8 14z" fill="#ffffff" opacity="0.8" />
      <rect x="66" y="72" width="22" height="20" rx="3" fill="#e7a35e" />
    </g>
  ),
  "phone-track": (
    <g>
      <ellipse cx="60" cy="106" rx="30" ry="6" fill="#14213d" opacity="0.12" />
      <rect x="34" y="12" width="52" height="92" rx="10" fill="#14213d" />
      <rect x="39" y="20" width="42" height="74" rx="5" fill="#eef1f5" />
      <path d="M45 80 55 60 66 66 75 40" fill="none" stroke="#14213d" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="75" cy="40" r="6" fill="#f26a1b" /><circle cx="75" cy="40" r="2.5" fill="#fff" />
    </g>
  ),
  delivered: (
    <g>
      <circle cx="60" cy="58" r="40" fill="#dcf3e5" />
      <circle cx="60" cy="58" r="28" fill="#1f9d55" />
      <path d="M47 58l9 9 17-18" fill="none" stroke="#fff" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
    </g>
  ),
  empty: (
    <g opacity="0.85">
      <ellipse cx="60" cy="104" rx="40" ry="7" fill="#14213d" opacity="0.1" />
      <path d="M60 30 96 46 60 62 24 46z" fill="#eef1f5" stroke="#cbd2dc" strokeWidth="2" />
      <path d="M24 46 60 62v38L24 84z" fill="#dfe3ea" />
      <path d="M96 46 60 62v38l36-16z" fill="#cbd2dc" />
    </g>
  ),
};
