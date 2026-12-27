import { STAR_PATH } from "@/components/Star";

export type IlloName = "box" | "truck" | "delivered" | "empty";

type Props = { name: IlloName; size?: number; className?: string };

/** Нэг зузаантай шугаман дүрсүүд. Өнгийг эргэн тойрны бичвэрээс авна; хүргэгч = од. */
export default function Illo({ name, size = 48, className }: Props) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" className={className} fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      {ICON[name]}
    </svg>
  );
}

const ICON: Record<IlloName, React.ReactNode> = {
  box: <path d="M24 7 39 15v18L24 41 9 33V15zM9 15l15 8 15-8M24 23v18M16.500 11l15 8v6" />,
  truck: <path d={STAR_PATH} transform="translate(5 5) scale(.38)" fill="currentColor" stroke="none" />,
  delivered: (
    <>
      <circle cx="24" cy="24" r="19" fill="#1f9d55" stroke="none" />
      <path d="m15.500 24.500 6 6 11.500-12.500" stroke="#fff" strokeWidth="4" />
    </>
  ),
  empty: <path d="M21 34a13 13 0 1 0 0-26 13 13 0 0 0 0 26zM30.500 30.500 41 41M16.500 21h9" />,
};
