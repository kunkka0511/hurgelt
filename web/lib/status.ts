export type OrderStatus =
  | "created"
  | "left_warehouse"
  | "in_transit"
  | "approaching"
  | "delivered"
  | "cancelled";

/** Хэрэглэгчид харагдах 5 шат */
export const STEPS: { status: OrderStatus; label: string; short: string }[] = [
  { status: "created", label: "Захиалга авсан", short: "Авсан" },
  { status: "left_warehouse", label: "Агуулахаас гарсан", short: "Гарсан" },
  { status: "in_transit", label: "Замд явж байна", short: "Замд" },
  { status: "approaching", label: "Ойртож байна", short: "Ойрхон" },
  { status: "delivered", label: "Хүргэгдсэн", short: "Хүргэсэн" },
];

export const STATUS_LABEL: Record<OrderStatus, string> = {
  created: "Захиалга авсан",
  left_warehouse: "Агуулахаас гарсан",
  in_transit: "Замд явж байна",
  approaching: "Ойртож байна",
  delivered: "Хүргэгдсэн",
  cancelled: "Цуцлагдсан",
};

/** Од хүргэлт брэндийн статусын шат: ногоон = болсон, улбар = одоо болж байна */
export const STATUS_COLOR: Record<OrderStatus, string> = {
  created: "#8a93a6",
  left_warehouse: "#7c5ce0",
  in_transit: "#2f6fed",
  approaching: "#f26a1b",
  delivered: "#1f9d55",
  cancelled: "#d64545",
};

/** "14:35" — ирэх цаг (Улаанбаатарын цагаар) */
export function clockIn(minutes: number): string {
  return formatTime(new Date(Date.now() + minutes * 60_000).toISOString());
}

export function statusRank(s: OrderStatus): number {
  const i = STEPS.findIndex((step) => step.status === s);
  return i === -1 ? -1 : i;
}

export const ACTIVE_STATUSES: OrderStatus[] = ["left_warehouse", "in_transit", "approaching"];

/** Хүргэгчийн дараагийн товч */
export function nextCourierStatus(s: OrderStatus): OrderStatus | null {
  switch (s) {
    case "created":
      return "left_warehouse";
    case "left_warehouse":
      return "in_transit";
    case "in_transit":
      return "approaching";
    default:
      return null;
  }
}

export function formatMnt(n: number | null | undefined): string {
  return `${Math.round(Number(n ?? 0)).toLocaleString("en-US").replace(/,/g, "'")}₮`;
}

export function formatTime(iso: string | null | undefined): string {
  if (!iso) return "";
  return new Date(iso).toLocaleTimeString("mn-MN", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: "Asia/Ulaanbaatar",
  });
}

export function ubToday(): string {
  // YYYY-MM-DD, Улаанбаатарын цагаар
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Ulaanbaatar" }).format(new Date());
}
