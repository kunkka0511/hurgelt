export type OrderStatus = "created" | "left_warehouse" | "in_transit" | "approaching" | "delivered" | "cancelled";

export const STATUS_LABEL: Record<OrderStatus, string> = {
  created: "Захиалга авсан",
  left_warehouse: "Агуулахаас гарсан",
  in_transit: "Замд явж байна",
  approaching: "Ойртож байна",
  delivered: "Хүргэгдсэн",
  cancelled: "Цуцлагдсан",
};

export const STATUS_COLOR: Record<OrderStatus, string> = {
  created: "#8a93a6",
  left_warehouse: "#7c5ce0",
  in_transit: "#2f6fed",
  approaching: "#f26a1b",
  delivered: "#1f9d55",
  cancelled: "#d64545",
};

export const ACTIVE: OrderStatus[] = ["left_warehouse", "in_transit", "approaching"];

export function nextStatus(s: OrderStatus): OrderStatus | null {
  return s === "created" ? "left_warehouse" : s === "left_warehouse" ? "in_transit" : s === "in_transit" ? "approaching" : null;
}

export type Product = { name: string; qty: number; price?: number | null; image?: string | null; weight_kg?: number | null };

export const productsSummary = (list: Product[] | null | undefined) =>
  (list ?? []).map((p) => `${p.name}${p.qty > 1 ? ` ×${p.qty}` : ""}`).join(", ");

export type Order = {
  id: string;
  code: string;
  customer_name: string;
  customer_phone: string;
  district: string | null;
  khoroo: number | null;
  address_detail: string | null;
  w3w: string | null;
  dest_lat: number;
  dest_lng: number;
  items: string | null;
  products: Product[] | null;
  customer_note: string | null;
  note: string | null;
  cash_due: number;
  status: OrderStatus;
  route_seq: number | null;
  delivery_date: string;
  cash_collected: boolean;
  cash_amount: number | null;
  cash_note: string | null;
  delivered_at: string | null;
};

export const address = (o: Order) =>
  [o.district, o.khoroo && `${o.khoroo}-р хороо`, o.address_detail].filter(Boolean).join(", ");

export const mnt = (n: number | null | undefined) => `${Math.round(Number(n ?? 0)).toLocaleString("en-US").replace(/,/g, "'")}₮`;

export const ubToday = () => new Date(Date.now() + 8 * 3600_000).toISOString().slice(0, 10);

export const hhmm = (iso: string | null) => {
  if (!iso) return "";
  const d = new Date(new Date(iso).getTime() + 8 * 3600_000);
  return d.toISOString().slice(11, 16);
};

export function haversineKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const s = Math.sin(dLat / 2) ** 2 + Math.cos((a.lat * Math.PI) / 180) * Math.cos((b.lat * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(s));
}
