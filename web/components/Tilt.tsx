"use client";

import type { CSSProperties, ReactNode } from "react";

/** Хулгана/хурууны хөдөлгөөнийг дагаж 3D хазайдаг хэсэг. Гүнийг дотор нь translateZ-ээр өгнө. */
export default function Tilt({ children, className = "", max = 9 }: { children: ReactNode; className?: string; max?: number }) {
  return (
    <div
      className={`tilt ${className}`}
      onPointerMove={(e) => {
        const r = e.currentTarget.getBoundingClientRect();
        e.currentTarget.style.setProperty("--ry", `${((e.clientX - r.left) / r.width - 0.5) * 2 * max}deg`);
        e.currentTarget.style.setProperty("--rx", `${(0.5 - (e.clientY - r.top) / r.height) * 2 * max}deg`);
      }}
      onPointerLeave={(e) => {
        e.currentTarget.style.setProperty("--ry", "0deg");
        e.currentTarget.style.setProperty("--rx", "0deg");
      }}
      style={{ "--rx": "0deg", "--ry": "0deg" } as CSSProperties}
    >
      <div className="tilt-in">{children}</div>
    </div>
  );
}
