import { STEPS, statusRank, formatTime, type OrderStatus } from "@/lib/status";

type Props = {
  status: OrderStatus;
  events?: { status: OrderStatus; at: string }[];
};

/** 5 шатны статус (Захиалга авсан → … → Хүргэгдсэн) */
export default function StatusStepper({ status, events = [] }: Props) {
  if (status === "cancelled") {
    return <div className="stepper-cancelled">Захиалга цуцлагдсан</div>;
  }
  const current = statusRank(status);
  const timeOf = (s: OrderStatus) => {
    const e = [...events].reverse().find((ev) => ev.status === s);
    return e ? formatTime(e.at) : "";
  };
  return (
    <ol className="stepper" aria-label="Хүргэлтийн явц">
      {STEPS.map((step, i) => {
        const state = i < current ? "done" : i === current ? "current" : "todo";
        return (
          <li key={step.status} className={`step step-${state}`} aria-current={state === "current" ? "step" : undefined}>
            <span className="step-dot">{state === "done" ? "✓" : i + 1}</span>
            <span className="step-label">{step.label}</span>
            <span className="step-time">{state !== "todo" ? timeOf(step.status) : ""}</span>
          </li>
        );
      })}
    </ol>
  );
}
