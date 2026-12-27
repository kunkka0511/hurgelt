"use client";

import { useEffect, useRef, useState } from "react";
import { authedFetch, supabase } from "./supabase";

export const LOCATION_INTERVAL_MS = 10_000;

type State = {
  lastSentAt: Date | null;
  error: string | null;
  position: { lat: number; lng: number; heading: number | null; speed: number | null } | null;
};

/**
 * Хүргэгчийн байршлыг 10 секунд тутам Supabase руу илгээнэ (вэб хувилбар).
 * Хөтөч дэвсгэрт байршил илгээдэггүй тул дэлгэцийг асаалттай байлгана (Wake Lock).
 * Бүрэн дэвсгэр горимд Expo апп ашиглана.
 */
export function useLocationSender(enabled: boolean): State {
  const [state, setState] = useState<State>({ lastSentAt: null, error: null, position: null });
  const latest = useRef<GeolocationPosition | null>(null);

  useEffect(() => {
    if (!enabled) return;
    if (!("geolocation" in navigator)) {
      setState((s) => ({ ...s, error: "Энэ төхөөрөмж байршил дэмжихгүй" }));
      return;
    }

    const watch = navigator.geolocation.watchPosition(
      (pos) => {
        latest.current = pos;
        setState((s) => ({
          ...s,
          error: null,
          position: {
            lat: pos.coords.latitude,
            lng: pos.coords.longitude,
            heading: pos.coords.heading,
            speed: pos.coords.speed,
          },
        }));
      },
      (err) =>
        setState((s) => ({
          ...s,
          error: err.code === err.PERMISSION_DENIED ? "Байршлын зөвшөөрөл өгнө үү" : "Байршил тодорхойлж чадсангүй",
        })),
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 20000 },
    );

    let wakeLock: WakeLockSentinel | null = null;
    const lock = async () => {
      try {
        wakeLock = await navigator.wakeLock?.request("screen");
      } catch {}
    };
    lock();
    const onVis = () => document.visibilityState === "visible" && lock();
    document.addEventListener("visibilitychange", onVis);

    const send = async () => {
      const pos = latest.current;
      if (!pos) return;
      const { data, error } = await supabase().rpc("push_location", {
        p_lat: pos.coords.latitude,
        p_lng: pos.coords.longitude,
        p_heading: pos.coords.heading,
        p_speed: pos.coords.speed,
        p_accuracy: pos.coords.accuracy,
      });
      if (error) {
        setState((s) => ({ ...s, error: error.message }));
        return;
      }
      setState((s) => ({ ...s, lastSentAt: new Date() }));
      const ids = (data as { approaching?: string[] })?.approaching ?? [];
      if (ids.length) authedFetch("/api/notify", { orderIds: ids }).catch(() => {});
    };
    const first = setTimeout(send, 1500);
    const timer = setInterval(send, LOCATION_INTERVAL_MS);

    return () => {
      navigator.geolocation.clearWatch(watch);
      clearTimeout(first);
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVis);
      wakeLock?.release().catch(() => {});
    };
  }, [enabled]);

  return state;
}
