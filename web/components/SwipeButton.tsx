"use client";

import { useRef, useState } from "react";

type Props = {
  label: string;
  color: string;
  onConfirm: () => void | Promise<void>;
};

/**
 * Гулсуулж баталгаажуулах товч: жолоо барьж явахад андуурч дарахаас хамгаална.
 * Гарнаас Enter/Space дарахад ч ажиллана.
 */
export default function SwipeButton({ label, color, onConfirm }: Props) {
  const track = useRef<HTMLDivElement>(null);
  const start = useRef<number | null>(null);
  const [x, setX] = useState(0);
  const [done, setDone] = useState(false);
  const KNOB = 44;
  const PAD = 4;

  const max = () => (track.current ? track.current.clientWidth - KNOB - PAD * 2 : 200);

  const finish = async () => {
    setDone(true);
    setX(max());
    try {
      await onConfirm();
    } finally {
      setTimeout(() => {
        setDone(false);
        setX(0);
      }, 600);
    }
  };

  return (
    <div
      ref={track}
      className={`swipe ${done ? "done" : ""}`}
      style={{ ["--c" as string]: color }}
      role="button"
      tabIndex={0}
      aria-label={`${label} (гулсуулах эсвэл Enter)`}
      onKeyDown={(e) => {
        if ((e.key === "Enter" || e.key === " ") && !done) {
          e.preventDefault();
          finish();
        }
      }}
      onPointerDown={(e) => {
        if (done) return;
        start.current = e.clientX - x;
        (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
      }}
      onPointerMove={(e) => {
        if (start.current == null) return;
        setX(Math.max(0, Math.min(max(), e.clientX - start.current)));
      }}
      onPointerUp={() => {
        if (start.current == null) return;
        start.current = null;
        if (x > max() * 0.85) finish();
        else setX(0);
      }}
      onPointerCancel={() => {
        start.current = null;
        setX(0);
      }}
    >
      <span className="swipe-fill" style={{ width: x + KNOB + PAD }} />
      <span className="swipe-label">{done ? "✓" : label}</span>
      <span
        className="swipe-knob"
        style={{ transform: `translateX(${x}px)`, transition: start.current == null ? "transform 0.2s" : "none" }}
        aria-hidden
      >
        ›
      </span>
    </div>
  );
}
