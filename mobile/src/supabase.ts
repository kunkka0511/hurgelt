import AsyncStorage from "@react-native-async-storage/async-storage";
import { createClient } from "@supabase/supabase-js";
import { AppState } from "react-native";
import { API_URL, SUPABASE_ANON_KEY, SUPABASE_URL } from "./config";

export const supabase = createClient(SUPABASE_URL || "https://invalid.local", SUPABASE_ANON_KEY || "missing", {
  auth: {
    storage: AsyncStorage,
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: false,
  },
});

// Апп идэвхтэй үед л токен автоматаар сэргээнэ (Supabase-ийн зөвлөмж)
AppState.addEventListener("change", (state) => {
  if (state === "active") supabase.auth.startAutoRefresh();
  else supabase.auth.stopAutoRefresh();
});

export const isConfigured = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);

/** Хүргэлтийн алхам бүрийн push мэдэгдлийг вэб серверээр дамжуулан хэрэглэгчид илгээх */
export async function notifyStep(orderIds: string[]): Promise<void> {
  if (!API_URL || orderIds.length === 0) return;
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) return;
  await fetch(`${API_URL}/api/notify`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify({ orderIds }),
  }).catch(() => {});
}

export function errorText(e: unknown): string {
  if (!e) return "Алдаа гарлаа";
  if (typeof e === "string") return e;
  const m = (e as { message?: string }).message;
  return m || "Алдаа гарлаа";
}
