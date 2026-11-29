"use client";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";

let client: SupabaseClient | null = null;

export function isSupabaseConfigured(): boolean {
  return Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && (process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY));
}

/** Хөтөч талын Supabase клиент (сесс localStorage-д хадгалагдана) */
export function supabase(): SupabaseClient {
  if (!client) {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!url || !key) {
      throw new Error("Supabase тохируулаагүй байна: web/.env.local файлд NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY бичнэ үү.");
    }
    client = createClient(url, key, {
      auth: { persistSession: true, autoRefreshToken: true },
      realtime: { params: { eventsPerSecond: 5 } },
    });
  }
  return client;
}

/** API руу нэвтэрсэн хэрэглэгчийн токентой хүсэлт */
export async function authedFetch(path: string, body?: unknown, method: "GET" | "POST" | "PUT" = "POST"): Promise<Response> {
  const { data } = await supabase().auth.getSession();
  return fetch(path, {
    method,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${data.session?.access_token ?? ""}`,
    },
    body: JSON.stringify(body),
  });
}

export function errorText(e: unknown): string {
  if (!e) return "Алдаа гарлаа";
  if (typeof e === "string") return e;
  if (e instanceof Error) return e.message;
  const m = (e as { message?: string }).message;
  return m || "Алдаа гарлаа";
}
