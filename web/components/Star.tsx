/** ОД логоны дөрвөн үзүүрт од. Хүргэгчийг бүх дэлгэцэнд энэ одоор тэмдэглэнэ. */
export const STAR_PATH = "M50 0 58 41 100 50 58 59 50 100 42 59 0 50 42 41Z";

export function Star({ size = 24, className }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" className={className} aria-hidden>
      <path d={STAR_PATH} fill="currentColor" />
    </svg>
  );
}

/** Логоны гурван од: жижиг хэмжээнд (брэнд номын дагуу) */
export function StarMark({ size = 40 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden>
      <rect width="64" height="64" rx="16" fill="#14213d" />
      <path d="M36 14 39.6 33.4 56 37 39.6 40.6 36 58 32.4 40.6 16 37 32.4 33.4Z" fill="#ff7a2e" />
      <path d="M19 8 21 18.5 31 20.5 21 22.5 19 33 17 22.5 7 20.5 17 18.5Z" fill="#fff" />
      <path d="M50 14 51.3 20.7 58 22 51.3 23.3 50 30 48.7 23.3 42 22 48.7 20.7Z" fill="#fff" />
    </svg>
  );
}
