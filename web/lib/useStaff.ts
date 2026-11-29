"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { isSupabaseConfigured, supabase } from "./supabase";

export type Profile = {
  id: string;
  role: "admin" | "courier" | null;
  full_name: string;
  phone: string | null;
  vehicle: string | null;
  plate: string | null;
  is_active: boolean;
  last_lat: number | null;
  last_lng: number | null;
  last_heading: number | null;
  last_speed: number | null;
  last_seen_at: string | null;
};

export const DEMO_COURIER: Profile = {
  id: "demo",
  role: "courier",
  full_name: "Бат-Эрдэнэ",
  phone: "99112233",
  vehicle: "Toyota Prius",
  plate: "1234 УБА",
  is_active: true,
  last_lat: 47.9137,
  last_lng: 106.8836,
  last_heading: null,
  last_speed: null,
  last_seen_at: null,
};

/** Нэвтэрсэн ажилтныг шалгаж, эрхгүй бол /login руу шилжүүлнэ */
export function useStaff(role: "admin" | "courier") {
  const router = useRouter();
  const [profile, setProfile] = useState<Profile | null>(null);

  useEffect(() => {
    // Дизайныг backend-гүйгээр харах: /courier?demo
    if (role === "courier" && new URLSearchParams(location.search).has("demo")) {
      setProfile(DEMO_COURIER);
      return;
    }
    if (!isSupabaseConfigured()) {
      router.replace("/login");
      return;
    }
    let cancelled = false;
    (async () => {
      const { data: u } = await supabase().auth.getUser();
      if (!u.user) return router.replace("/login");
      const { data: p } = await supabase().from("profiles").select("*").eq("id", u.user.id).single();
      if (cancelled) return;
      if (!p || p.role !== role || !p.is_active) return router.replace("/login");
      setProfile(p as Profile);
    })();
    const { data: sub } = supabase().auth.onAuthStateChange((ev) => {
      if (ev === "SIGNED_OUT") router.replace("/login");
    });
    return () => {
      cancelled = true;
      sub.subscription.unsubscribe();
    };
  }, [role, router]);

  const signOut = () => supabase().auth.signOut();
  return { profile, signOut };
}
