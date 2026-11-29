import "./src/location"; // дэвсгэр таскийг апп эхлэхэд бүртгэнэ
import type { Session } from "@supabase/supabase-js";
import * as Location from "expo-location";
import { StatusBar } from "expo-status-bar";
import { useCallback, useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import DeliverySheet from "./src/DeliverySheet";
import { isTracking, onLocationSent, startTracking, stopTracking } from "./src/location";
import Login from "./src/Login";
import RouteMap from "./src/RouteMap";
import { CurrentCard, NextCard } from "./src/Cards";
import { ACTIVE, type Order, STATUS_LABEL, haversineKm, hhmm, mnt, nextStatus, ubToday } from "./src/status";
import { notifyApproaching, supabase } from "./src/supabase";
import { C, ui } from "./src/ui";

export default function App() {
  const [session, setSession] = useState<Session | null | undefined>(undefined);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);

  return (
    <SafeAreaProvider>
      <StatusBar style={session ? "light" : "dark"} />
      {session === undefined ? (
        <View style={s.center}><ActivityIndicator /></View>
      ) : session ? (
        <Main userId={session.user.id} />
      ) : (
        <Login />
      )}
    </SafeAreaProvider>
  );
}

type Profile = { full_name: string; role: string | null; is_active: boolean };

function Main({ userId }: { userId: string }) {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  const [tab, setTab] = useState<"list" | "map">("list");
  const [onDuty, setOnDuty] = useState(false);
  const [dutyMsg, setDutyMsg] = useState<string | null>(null);
  const [lastSent, setLastSent] = useState<string | null>(null);
  const [me, setMe] = useState<{ lat: number; lng: number } | null>(null);
  const [delivering, setDelivering] = useState<Order | null>(null);
  const [focusId, setFocusId] = useState<string | null>(null);
  const [showDone, setShowDone] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const load = useCallback(async () => {
    const today = ubToday();
    const { data, error } = await supabase
      .from("orders")
      .select("*")
      .eq("courier_id", userId)
      .or(`delivery_date.eq.${today},status.in.(created,left_warehouse,in_transit,approaching)`)
      .neq("status", "cancelled")
      .order("route_seq", { ascending: true, nullsFirst: false })
      .order("created_at");
    if (error) setToast(error.message);
    else setOrders(data as Order[]);
  }, [userId]);

  useEffect(() => {
    supabase.from("profiles").select("full_name, role, is_active").eq("id", userId).single().then(({ data }) => {
      if (!data || data.role !== "courier" || !data.is_active) {
        setToast("Курьерын эрхгүй бүртгэл");
        supabase.auth.signOut();
        return;
      }
      setProfile(data as Profile);
    });
    load();
    isTracking().then(setOnDuty);
    const ch = supabase
      .channel(`courier-${userId}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "orders", filter: `courier_id=eq.${userId}` }, () => load())
      .subscribe();
    const off = onLocationSent(({ at, error }) => setLastSent(error ? `⚠ ${error}` : `Илгээсэн ${hhmm(at.toISOString())}`));
    return () => {
      supabase.removeChannel(ch);
      off();
    };
  }, [userId, load]);

  // Дэлгэц дээрх байршил (жагсаалтын зай, маршрут)
  useEffect(() => {
    let sub: Location.LocationSubscription | null = null;
    Location.getForegroundPermissionsAsync().then(async (p) => {
      if (p.status !== "granted") return;
      sub = await Location.watchPositionAsync({ accuracy: Location.Accuracy.Balanced, timeInterval: 10_000, distanceInterval: 30 }, (l) =>
        setMe({ lat: l.coords.latitude, lng: l.coords.longitude }),
      );
    });
    return () => sub?.remove();
  }, [onDuty]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(t);
  }, [toast]);

  const toggleDuty = async () => {
    setDutyMsg(null);
    if (onDuty) {
      await stopTracking();
      setOnDuty(false);
      return;
    }
    const err = await startTracking();
    if (err) setDutyMsg(err);
    else setOnDuty(true);
  };

  const { active, done } = useMemo(() => {
    const open = orders.filter((o) => o.status !== "delivered");
    const seq = open.filter((o) => o.route_seq != null);
    let rest = open.filter((o) => o.route_seq == null);
    // Ойрын хөршийн дараалал
    const sorted: Order[] = [];
    let cur = me;
    while (rest.length && cur) {
      const from = cur;
      rest.sort((a, b) => haversineKm(from, { lat: a.dest_lat, lng: a.dest_lng }) - haversineKm(from, { lat: b.dest_lat, lng: b.dest_lng }));
      const next = rest.shift()!;
      sorted.push(next);
      cur = { lat: next.dest_lat, lng: next.dest_lng };
    }
    return { active: [...seq, ...sorted, ...rest], done: orders.filter((o) => o.status === "delivered") };
  }, [orders, me?.lat, me?.lng]); // eslint-disable-line react-hooks/exhaustive-deps

  const advance = async (o: Order) => {
    const next = nextStatus(o.status);
    if (!next) return;
    const { error } = await supabase.rpc("set_order_status", { p_order: o.id, p_status: next });
    if (error) return setToast(error.message);
    setToast(`${o.code}: ${STATUS_LABEL[next]}`);
    if (next === "approaching") notifyApproaching([o.id]);
    if (next === "left_warehouse" && !onDuty) toggleDuty();
    load();
  };

  const current = active.find((o) => o.id === focusId) ?? active.find((o) => ACTIVE.includes(o.status)) ?? active[0] ?? null;
  const rest = active.filter((o) => o.id !== current?.id);
  const cashInHand = done.reduce((n, o) => n + (o.cash_collected ? Number(o.cash_amount) || 0 : 0), 0);
  const name = profile?.full_name || "Курьер";

  return (
    <SafeAreaView style={s.app} edges={["top"]}>
      <View style={s.top}>
        <View style={s.ava}><Text style={s.avaText}>{name.slice(0, 1)}</Text></View>
        <View style={{ flex: 1 }}>
          <Text style={s.hello}>Сайн уу,</Text>
          <Text style={s.name} numberOfLines={1}>{name}</Text>
        </View>
        <Pressable style={[s.duty, onDuty && s.dutyOn]} onPress={toggleDuty} accessibilityState={{ checked: onDuty }}>
          <View style={[s.dutyDot, onDuty && { backgroundColor: "#fff" }]} />
          <Text style={s.dutyText}>{onDuty ? "Ажилд" : "Ажил эхлэх"}</Text>
        </Pressable>
      </View>
      <Text style={[s.loc, onDuty && s.locOn]}>
        {onDuty ? lastSent ?? "Байршил тодорхойлж байна…" : "Ажилд гараагүй: хэрэглэгч таныг харахгүй"}
      </Text>
      {dutyMsg && <Text style={[ui.err, { marginHorizontal: 16, marginTop: 8 }]}>{dutyMsg}</Text>}

      <View style={s.seg}>
        {(["list", "map"] as const).map((t) => (
          <Pressable key={t} style={[s.segBtn, tab === t && s.segOn]} onPress={() => setTab(t)}>
            <Text style={[s.segText, tab === t && { color: C.ink }]}>{t === "list" ? `Захиалга (${active.length})` : "Маршрут"}</Text>
          </Pressable>
        ))}
      </View>

      {tab === "list" ? (
        <ScrollView
          contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 48 }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={async () => { setRefreshing(true); await load(); setRefreshing(false); }} />}
        >
          {current ? (
            <CurrentCard o={current} me={me} onAdvance={() => advance(current)} onDeliver={() => setDelivering(current)} />
          ) : (
            <View style={[ui.card, { alignItems: "center", paddingVertical: 28 }]}>
              <Text style={{ fontSize: 44 }}>✅</Text>
              <Text style={{ fontWeight: "800", fontSize: 16 }}>Өнөөдрийн хүргэлт дууслаа</Text>
              <Text style={ui.muted}>Шинэ захиалга хуваарилагдмагц энд гарна.</Text>
            </View>
          )}

          <View style={s.stats}>
            <View style={s.stat}><Text style={s.statVal}>{done.length}/{orders.length}</Text><Text style={s.statLbl}>Хүргэсэн</Text></View>
            <View style={s.stat}><Text style={s.statVal} numberOfLines={1}>{mnt(cashInHand)}</Text><Text style={s.statLbl}>Гарт байгаа</Text></View>
            <View style={s.stat}><Text style={s.statVal}>{active.length}</Text><Text style={s.statLbl}>Үлдсэн</Text></View>
          </View>

          {rest.length > 0 && (
            <View style={{ gap: 10 }}>
              <View style={s.row}>
                <Text style={s.section}>Дараагийн хүргэлтүүд</Text>
                <Text style={ui.muted}>Дарж сонгоно</Text>
              </View>
              {rest.map((o, i) => (
                <NextCard key={o.id} o={o} n={i + 2} me={me} onPick={() => setFocusId(o.id)} />
              ))}
            </View>
          )}

          {done.length > 0 && (
            <View style={ui.card}>
              <Pressable onPress={() => setShowDone((v) => !v)} style={s.row}>
                <Text style={{ fontWeight: "700" }}>Хүргэсэн ({done.length})</Text>
                <Text style={ui.muted}>{showDone ? "▲" : "▼"}</Text>
              </Pressable>
              {showDone &&
                done.map((o) => (
                  <View key={o.id} style={{ gap: 2 }}>
                    <View style={s.row}>
                      <Text style={{ fontWeight: "700" }}>{o.code}</Text>
                      <Text style={ui.muted}>{hhmm(o.delivered_at)}</Text>
                    </View>
                    <Text style={ui.muted}>
                      {o.customer_name} · {o.cash_collected ? `💵 ${mnt(o.cash_amount)} авсан` : o.cash_note ? `📝 ${o.cash_note}` : "Төлбөргүй"}
                    </Text>
                  </View>
                ))}
            </View>
          )}

          <Pressable style={[ui.btn, ui.btnOutline]} onPress={async () => { await stopTracking(); await supabase.auth.signOut(); }}>
            <Text style={ui.btnTextDark}>Гарах</Text>
          </Pressable>
        </ScrollView>
      ) : (
        <RouteMap me={me} stops={active} />
      )}

      {delivering && (
        <DeliverySheet
          order={delivering}
          onClose={() => setDelivering(null)}
          onDone={() => {
            setDelivering(null);
            setFocusId(null);
            setToast("Хүрлээ! Хүргэлт баталгаажлаа ✓");
            load();
          }}
        />
      )}
      {toast && <View style={s.toast}><Text style={{ color: "#fff" }}>{toast}</Text></View>}
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  app: { flex: 1, backgroundColor: C.bg },
  top: { paddingHorizontal: 16, paddingTop: 10, paddingBottom: 8, flexDirection: "row", alignItems: "center", gap: 10 },
  ava: { width: 46, height: 46, borderRadius: 23, backgroundColor: C.brandSoft, alignItems: "center", justifyContent: "center" },
  avaText: { color: C.brandInk, fontWeight: "900", fontSize: 18 },
  hello: { color: C.muted, fontSize: 12 },
  name: { color: C.ink, fontWeight: "900", fontSize: 18 },
  duty: { flexDirection: "row", alignItems: "center", gap: 8, backgroundColor: C.ink, borderRadius: 999, paddingHorizontal: 16, minHeight: 44 },
  dutyOn: { backgroundColor: C.ok },
  dutyDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: "#8a93a6" },
  dutyText: { color: "#fff", fontWeight: "700" },
  loc: { marginHorizontal: 16, fontSize: 12, color: C.muted, backgroundColor: "#e9ecf1", paddingHorizontal: 12, paddingVertical: 8, borderRadius: 12, overflow: "hidden" },
  locOn: { backgroundColor: "#dcf3e5", color: "#146c3b" },
  seg: { flexDirection: "row", margin: 16, marginBottom: 0, backgroundColor: "#e6e9ef", borderRadius: 12, padding: 4 },
  segBtn: { flex: 1, minHeight: 42, borderRadius: 9, alignItems: "center", justifyContent: "center" },
  segOn: { backgroundColor: "#fff" },
  segText: { fontWeight: "600", color: C.muted },
  stats: { flexDirection: "row", gap: 10 },
  stat: { flex: 1, backgroundColor: "#fff", borderRadius: 18, padding: 12, gap: 2 },
  statVal: { fontWeight: "900", fontSize: 16, color: C.ink },
  statLbl: { fontSize: 12, color: C.muted },
  row: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 8 },
  section: { fontWeight: "800", fontSize: 15, color: C.ink },
  toast: { position: "absolute", left: 16, right: 16, bottom: 30, backgroundColor: C.ink, borderRadius: 12, padding: 14, alignItems: "center" },
});
