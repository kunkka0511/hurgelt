import { Star } from "@/components/Star";
import { STATUS_LABEL, STEPS, type OrderStatus } from "@/lib/status";

/** Цэгэн шугамтай 5 шат (бараан дэвсгэр дээр): дууссан = ✓, одоогийнх = од */
export function DotProgress({ status }: { status: OrderStatus }) {
  if (status === "cancelled") return <div className="stepper-cancelled">Захиалга цуцлагдсан</div>;
  const cur = STEPS.findIndex((s) => s.status === status);
  return (
    <ol className="dots" aria-label={`Явц: ${STATUS_LABEL[status]}`}>
      {STEPS.map((st, i) => {
        const done = i < cur || status === "delivered";
        return (
          <li key={st.status} className={done ? "done" : i === cur ? "now" : "todo"} title={st.label}>
            <span className="dot-node" aria-hidden>
              {done ? "✓" : i === cur ? (
                <Star size={18} />
              ) : null}
            </span>
            <span className="dot-label">{st.short}</span>
          </li>
        );
      })}
    </ol>
  );
}

/** Жижиг 5 зурвас (цагаан карт дээр) */
export function MiniDots({ status }: { status: OrderStatus }) {
  const cur = STEPS.findIndex((s) => s.status === status);
  return (
    <div className="mini-dots" aria-label={STATUS_LABEL[status]}>
      {STEPS.map((s, i) => (
        <span key={s.status} className={i < cur || status === "delivered" ? "done" : i === cur ? "now" : ""} />
      ))}
    </div>
  );
}
