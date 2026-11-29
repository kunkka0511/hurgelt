"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";

const DotLottieReact = dynamic(() => import("@lottiefiles/dotlottie-react").then((m) => m.DotLottieReact), { ssr: false });

export type LottieName = "loading" | "on-the-way" | "approaching" | "delivered" | "empty";

const exists = new Map<string, Promise<string | null>>();

/** /lottie/<name>.lottie эсвэл .json байгаа эсэхийг нэг удаа шалгана */
function findFile(name: string): Promise<string | null> {
  if (!exists.has(name)) {
    exists.set(
      name,
      (async () => {
        for (const ext of ["lottie", "json"]) {
          const url = `/lottie/${name}.${ext}`;
          try {
            const r = await fetch(url, { method: "HEAD" });
            if (r.ok) return url;
          } catch {}
        }
        return null;
      })(),
    );
  }
  return exists.get(name)!;
}

type Props = {
  name: LottieName;
  size?: number;
  loop?: boolean;
  /** Lottie файл байхгүй, эсвэл хэрэглэгч хөдөлгөөн багасгахыг сонгосон үед */
  fallback: React.ReactNode;
};

export default function LottieSlot({ name, size = 120, loop = true, fallback }: Props) {
  const [src, setSrc] = useState<string | null | undefined>(undefined);

  useEffect(() => {
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
      setSrc(null);
      return;
    }
    let alive = true;
    findFile(name).then((u) => alive && setSrc(u));
    return () => {
      alive = false;
    };
  }, [name]);

  if (!src) return <>{fallback}</>;
  return (
    <div style={{ width: size, height: size }} aria-hidden>
      <DotLottieReact src={src} loop={loop} autoplay style={{ width: size, height: size }} />
    </div>
  );
}
