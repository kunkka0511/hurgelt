"use client";

import { useState } from "react";
import { compressImage } from "@/components/SignaturePad";
import { errorText, supabase } from "@/lib/supabase";
import type { Product } from "@/lib/types";

export type ProductDraft = { name: string; qty: string; price: string; image: string | null; weight_kg?: number | null };

export const emptyProduct = (): ProductDraft => ({ name: "", qty: "1", price: "", image: null });

export function draftsToProducts(list: ProductDraft[]): Product[] {
  return list
    .filter((p) => p.name.trim())
    .map((p) => ({
      name: p.name.trim(),
      qty: Math.max(1, Number(p.qty.replace(/\D/g, "")) || 1),
      price: Number(p.price.replace(/\D/g, "")) || null,
      image: p.image,
      weight_kg: p.weight_kg,
    }));
}

/** Захиалгын бараа: зураг, нэр, тоо, нэгжийн үнэ */
export default function ProductEditor({ value, onChange, onUploading }: { value: ProductDraft[]; onChange: (v: ProductDraft[]) => void; onUploading?: (uploading: boolean) => void }) {
  const [uploading, setUploading] = useState<number | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const set = (i: number, patch: Partial<ProductDraft>) => onChange(value.map((p, j) => (j === i ? { ...p, ...patch } : p)));

  const upload = async (i: number, file: File) => {
    setErr(null);
    setUploading(i);
    onUploading?.(true);
    try {
      const blob = await compressImage(file, 800, 0.82);
      const path = `${crypto.randomUUID()}.jpg`;
      const { error } = await supabase().storage.from("products").upload(path, blob, { contentType: "image/jpeg" });
      if (error) throw error;
      set(i, { image: supabase().storage.from("products").getPublicUrl(path).data.publicUrl });
    } catch (e) {
      setErr(`Зураг байршуулж чадсангүй: ${errorText(e)}`);
    }
    setUploading(null);
    onUploading?.(false);
  };

  return (
    <div className="field">
      <span>Бараа</span>
      {value.map((p, i) => (
        <div key={i} className="prod-row">
          <label className="prod-thumb" title="Зураг нэмэх">
            {uploading === i ? "…" : p.image ? <img src={p.image} alt="" /> : "📷"}
            <input type="file" accept="image/*" disabled={uploading !== null} onChange={(e) => e.target.files?.[0] && upload(i, e.target.files[0])} />
          </label>
          <input disabled={uploading !== null} aria-label="Барааны нэр" placeholder="Нэр" value={p.name} onChange={(e) => set(i, { name: e.target.value })} />
          <input disabled={uploading !== null} aria-label="Тоо" inputMode="numeric" placeholder="Тоо" value={p.qty} onChange={(e) => set(i, { qty: e.target.value })} />
          <input disabled={uploading !== null} className="prod-price" aria-label="Нэгжийн үнэ (₮)" inputMode="numeric" placeholder="Үнэ ₮" value={p.price} onChange={(e) => set(i, { price: e.target.value })} />
          <button
            type="button"
            className="icon-btn"
            aria-label="Мөр устгах"
            disabled={uploading !== null}
            onClick={() => onChange(value.length > 1 ? value.filter((_, j) => j !== i) : [emptyProduct()])}
          >
            ✕
          </button>
        </div>
      ))}
      {err && <div className="notice err">{err}</div>}
      <button type="button" className="link small" disabled={uploading !== null || value.length >= 50} style={{ alignSelf: "flex-start" }} onClick={() => onChange([...value, emptyProduct()])}>
        + Бараа нэмэх
      </button>
    </div>
  );
}
