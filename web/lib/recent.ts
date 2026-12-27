"use client";

import type { OrderStatus } from "./status";

/** Энэ төхөөрөмж дээр хянасан захиалгууд (нүүр хуудасны "Сүүлд хянасан") */
export type RecentOrder = {
  token: string;
  code: string;
  status: OrderStatus;
  title: string;
  image?: string | null;
  at: string;
};

const KEY = "od-hurgelt:recent";

export function getRecent(): RecentOrder[] {
  try {
    const list = JSON.parse(localStorage.getItem(KEY) || "[]");
    return Array.isArray(list) ? list.slice(0, 5) : [];
  } catch {
    return [];
  }
}

export function saveRecent(o: RecentOrder): void {
  try {
    const list = getRecent().filter((r) => r.token !== o.token);
    localStorage.setItem(KEY, JSON.stringify([o, ...list].slice(0, 5)));
  } catch {}
}
