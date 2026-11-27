import type { OrderStatus } from "./status";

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
  sms_sent_at: string | null;
  left_warehouse_at: string | null;
  delivered_at: string | null;
  created_at: string;
};

export function orderAddress(o: Pick<Order, "district" | "khoroo" | "address_detail">): string {
  return [o.district && `${o.district}`, o.khoroo && `${o.khoroo}-р хороо`, o.address_detail].filter(Boolean).join(", ");
}
