import type { OrderStatus } from "./status";

/** Захиалга доторх нэг бүтээгдэхүүн */
export type Product = {
  name: string;
  qty: number;
  price?: number | null;
  image?: string | null;
  weight_kg?: number | null;
};

export function productsTotalQty(list: Product[] | null | undefined): number {
  return (list ?? []).reduce((n, p) => n + (Number(p.qty) || 0), 0);
}

export function productsWeight(list: Product[] | null | undefined): number {
  return (list ?? []).reduce((n, p) => n + (Number(p.weight_kg) || 0) * (Number(p.qty) || 1), 0);
}

/** Хуучин "items" текст эсвэл бүтээгдэхүүний жагсаалтаас нэг мөр тайлбар */
export function productsSummary(list: Product[] | null | undefined, fallback?: string | null): string {
  if (list && list.length) return list.map((p) => `${p.name}${p.qty > 1 ? ` ×${p.qty}` : ""}`).join(", ");
  return fallback ?? "";
}

export type Order = {
  id: string;
  code: string;
  tracking_token: string;
  customer_name: string;
  customer_phone: string;
  district: string | null;
  khoroo: number | null;
  address_detail: string | null;
  w3w: string | null;
  dest_lat: number;
  dest_lng: number;
  items: string | null;
  products: Product[];
  customer_note: string | null;
  customer_note_at: string | null;
  note: string | null;
  total_amount: number;
  cash_due: number;
  status: OrderStatus;
  courier_id: string | null;
  route_seq: number | null;
  delivery_date: string;
  recipient_name: string | null;
  proof_photo_path: string | null;
  signature_path: string | null;
  cash_collected: boolean;
  cash_amount: number | null;
  cash_note: string | null;
  cash_handed_at: string | null;
  sms_sent_at: string | null;
  left_warehouse_at: string | null;
  delivered_at: string | null;
  created_at: string;
  updated_at: string;
};

export function orderAddress(o: Pick<Order, "district" | "khoroo" | "address_detail">): string {
  return [o.district && `${o.district}`, o.khoroo && `${o.khoroo}-р хороо`, o.address_detail].filter(Boolean).join(", ");
}
