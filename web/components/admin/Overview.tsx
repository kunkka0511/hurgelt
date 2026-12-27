import { formatMnt, STATUS_COLOR, STATUS_LABEL, type OrderStatus } from "@/lib/status";

export type OverviewOrder = { id: string; code: string; customer_name: string; status: OrderStatus; courier_id: string | null; cash_collected: boolean; cash_amount: number | null };
export type OrderFilter = "all" | "unassigned" | "active" | "delivered";

export function needsCourier(order: OverviewOrder) {
  return !order.courier_id && order.status !== "delivered" && order.status !== "cancelled";
}

type Props = {
  date: string;
  orders: OverviewOrder[];
  online: number;
  loading?: boolean;
  error?: string | null;
  onRetry: () => void;
  onOrders: (filter: OrderFilter, orderId?: string) => void;
  onMap: () => void;
  onNew: () => void;
  children?: React.ReactNode;
};

export default function Overview({ date, orders, online, loading, error, onRetry, onOrders, onMap, onNew, children }: Props) {
  const waiting = orders.filter(needsCourier).length;
  const delivered = orders.filter((order) => order.status === "delivered").length;
  const cash = orders.reduce((sum, order) => sum + (order.cash_collected ? Number(order.cash_amount ?? 0) : 0), 0);
  const showNumber = (value: number | string) => loading || error ? "—" : value;
  const recent = orders.slice(0, 6);

  return (
    <section className="admin-overview" aria-labelledby="admin-overview-title" aria-busy={loading}>
      <div className="admin-overview-head">
        <div><h1 id="admin-overview-title">Хүргэлтийн тойм</h1><p className="muted">{date}</p></div>
        <button type="button" className="btn btn-brand" onClick={onNew}>+ Шинэ захиалга</button>
      </div>
      <div className="admin-metrics">
        <button className="admin-metric" type="button" onClick={() => onOrders("all")}><span>Нийт захиалга</span><strong>{showNumber(orders.length)}</strong><small>{loading || error ? "" : `${delivered} хүргэгдсэн`}</small></button>
        <button className="admin-metric" type="button" onClick={() => onOrders("unassigned")}><span>Хүргэгч хүлээж буй</span><strong>{showNumber(waiting)}</strong><small>Хуваарилах</small></button>
        <button className="admin-metric" type="button" onClick={onMap}><span>Онлайн хүргэгч</span><strong>{online}</strong><small>Газрын зураг харах</small></button>
        <div className="admin-metric"><span>Цуглуулсан бэлэн мөнгө</span><strong>{showNumber(formatMnt(cash))}</strong></div>
      </div>
      {children}
      <div className="card admin-recent">
        <div className="row between"><h2>Сүүлийн захиалгууд</h2><button type="button" className="link small" onClick={() => onOrders("all")}>Бүгдийг харах</button></div>
        {error ? <div className="notice err" role="alert">{error} <button className="link" onClick={onRetry}>Дахин оролдох</button></div>
          : loading ? <p className="muted">Захиалга ачаалж байна…</p>
          : recent.length === 0 ? <p className="muted">Сонгосон өдрийн захиалга алга.</p>
          : recent.map((order) => (
            <button className="admin-recent-row" key={order.id} type="button" onClick={() => onOrders("all", order.id)}>
              <span><strong>{order.code}</strong><small>{order.customer_name}</small></span>
              <span className="chip" style={{ background: STATUS_COLOR[order.status] }}>{STATUS_LABEL[order.status]}</span>
            </button>
          ))}
      </div>
    </section>
  );
}
