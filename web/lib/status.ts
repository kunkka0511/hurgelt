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

export const STATUS_COLOR: Record<OrderStatus, string> = {
  created: "#64748b",
  left_warehouse: "#7c3aed",
  in_transit: "#2563eb",
  approaching: "#ea580c",
  delivered: "#16a34a",
  cancelled: "#dc2626",
};

export function statusRank(s: OrderStatus): number {
  const i = STEPS.findIndex((step) => step.status === s);
  return i === -1 ? -1 : i;
}

export const ACTIVE_STATUSES: OrderStatus[] = ["left_warehouse", "in_transit", "approaching"];

/** Курьерын дараагийн товч */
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
