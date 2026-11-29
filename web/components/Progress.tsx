import { STATUS_LABEL, STEPS, type OrderStatus } from "@/lib/status";

/** Цэгэн шугамтай 5 шат (бараан дэвсгэр дээр): дууссан = ✓, одоогийнх = машин */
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
                <svg width="16" height="16" viewBox="0 0 24 24"><path d="M3 6h11v9H3zM14 9h4l3 3v3h-7z" fill="currentColor" /><circle cx="7" cy="17" r="2" fill="currentColor" /><circle cx="17" cy="17" r="2" fill="currentColor" /></svg>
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
