import "./src/location"; // дэвсгэр таскийг апп эхлэхэд бүртгэнэ
import type { Session } from "@supabase/supabase-js";
import * as Location from "expo-location";
import { StatusBar } from "expo-status-bar";
import { useCallback, useEffect, useMemo, useState } from "react";
import { ActivityIndicator, FlatList, Linking, Pressable, RefreshControl, StyleSheet, Text, View } from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import DeliverySheet from "./src/DeliverySheet";
import { isTracking, onLocationSent, startTracking, stopTracking } from "./src/location";
import Login from "./src/Login";
import RouteMap from "./src/RouteMap";
import { ACTIVE, type Order, STATUS_COLOR, STATUS_LABEL, address, haversineKm, hhmm, mnt, nextStatus, ubToday } from "./src/status";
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

  return (
    <SafeAreaView style={s.app} edges={["top"]}>
      <View style={s.top}>
        <View style={{ flex: 1 }}>
          <Text style={s.topTitle}>{profile?.full_name || "Курьер"}</Text>
          <Text style={s.topSub}>{onDuty ? lastSent ?? "Байршил тодорхойлж байна…" : "Ажилд гараагүй"}</Text>
        </View>
        <Pressable style={[s.duty, onDuty && s.dutyOn]} onPress={toggleDuty}>
          <Text style={s.dutyText}>{onDuty ? "● Ажилд" : "Ажил эхлэх"}</Text>
        </Pressable>
      </View>
      {dutyMsg && <Text style={[ui.err, { margin: 12 }]}>{dutyMsg}</Text>}

      <View style={s.tabs}>
        {(["list", "map"] as const).map((t) => (
          <Pressable key={t} style={[s.tab, tab === t && s.tabOn]} onPress={() => setTab(t)}>
            <Text style={[s.tabText, tab === t && { color: C.ink }]}>{t === "list" ? `Захиалга (${active.length})` : "Маршрут"}</Text>
          </Pressable>
        ))}
      </View>

      {tab === "list" ? (
        <FlatList
          data={active}
          keyExtractor={(o) => o.id}
          contentContainerStyle={{ padding: 12, gap: 12, paddingBottom: 40 }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={async () => { setRefreshing(true); await load(); setRefreshing(false); }} />}
          ListEmptyComponent={<View style={ui.card}><Text style={{ textAlign: "center", color: C.muted }}>Өнөөдөр хүргэх захиалга алга 🎉</Text></View>}
          renderItem={({ item, index }) => (
            <OrderCard o={item} n={index + 1} me={me} onAdvance={() => advance(item)} onDeliver={() => setDelivering(item)} />
          )}
          ListFooterComponent={
            <View style={{ gap: 8, marginTop: 8 }}>
              {done.length > 0 && <Text style={s.section}>Хүргэсэн ({done.length})</Text>}
              {done.map((o) => (
                <View key={o.id} style={[ui.card, { opacity: 0.75, gap: 2 }]}>
                  <View style={s.row}><Text style={{ fontWeight: "700" }}>{o.code}</Text><Text style={ui.muted}>{hhmm(o.delivered_at)}</Text></View>
                  <Text style={ui.muted}>{o.customer_name} · {address(o)}</Text>
                  {o.cash_collected && <Text>💵 {mnt(o.cash_amount)} авсан</Text>}
                </View>
              ))}
              <Pressable style={[ui.btn, ui.btnOutline, { marginTop: 12 }]} onPress={async () => { await stopTracking(); await supabase.auth.signOut(); }}>
                <Text style={ui.btnTextDark}>Гарах</Text>
              </Pressable>
            </View>
          }
        />
      ) : (
        <RouteMap me={me} stops={active} />
      )}

      {delivering && (
        <DeliverySheet
          order={delivering}
          onClose={() => setDelivering(null)}
          onDone={() => {
            setDelivering(null);
            setToast("Хүргэлт баталгаажлаа ✓");
            load();
          }}
        />
      )}
      {toast && <View style={s.toast}><Text style={{ color: "#fff" }}>{toast}</Text></View>}
    </SafeAreaView>
  );
}

function OrderCard({ o, n, me, onAdvance, onDeliver }: { o: Order; n: number; me: { lat: number; lng: number } | null; onAdvance: () => void; onDeliver: () => void }) {
  const next = nextStatus(o.status);
  const km = me ? haversineKm(me, { lat: o.dest_lat, lng: o.dest_lng }) * 1.35 : null;
  const nav = () => Linking.openURL(`https://www.google.com/maps/dir/?api=1&destination=${o.dest_lat},${o.dest_lng}&travelmode=driving`);
  return (
    <View style={ui.card}>
      <View style={s.row}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <View style={s.num}><Text style={s.numText}>{n}</Text></View>
          <Text style={{ fontWeight: "800" }}>{o.code}</Text>
        </View>
        <View style={[ui.chip, { backgroundColor: STATUS_COLOR[o.status] }]}><Text style={ui.chipText}>{STATUS_LABEL[o.status]}</Text></View>
      </View>
      <View style={s.row}>
        <View style={{ flex: 1 }}>
          <Text style={{ fontWeight: "600" }}>{o.customer_name}</Text>
          <Text style={ui.muted}>{address(o)}</Text>
          {o.w3w && <Text style={{ color: "#e11f26", fontWeight: "600" }}>///{o.w3w}</Text>}
        </View>
        <Pressable style={s.call} onPress={() => Linking.openURL(`tel:${o.customer_phone}`)} accessibilityLabel="Залгах">
          <Text style={{ fontSize: 18 }}>📞</Text>
        </Pressable>
      </View>
      {o.items && <Text>📦 {o.items}</Text>}
      {o.note && <Text>💬 {o.note}</Text>}
      <View style={s.row}>
        {Number(o.cash_due) > 0 ? <Text style={{ fontWeight: "700" }}>💵 Авах: {mnt(o.cash_due)}</Text> : <Text style={ui.muted}>Төлбөр төлөгдсөн</Text>}
        {km != null && <Text style={ui.muted}>≈ {km < 1 ? `${Math.round(km * 1000)} м` : `${km.toFixed(1)} км`}</Text>}
      </View>
      <View style={s.actions}>
        <Pressable style={[ui.btn, ui.btnOutline, { flex: 1 }]} onPress={nav}><Text style={ui.btnTextDark}>🧭 Чиглэл</Text></Pressable>
        {next && (
          <Pressable style={[ui.btn, { flex: 1, backgroundColor: STATUS_COLOR[next] }]} onPress={onAdvance}>
            <Text style={ui.btnText} numberOfLines={1}>{STATUS_LABEL[next]}</Text>
          </Pressable>
        )}
      </View>
      {ACTIVE.includes(o.status) && (
        <Pressable style={[ui.btn, { backgroundColor: C.ok }]} onPress={onDeliver}><Text style={ui.btnText}>✓ Хүлээлгэн өгөх</Text></Pressable>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  app: { flex: 1, backgroundColor: C.bg },
  top: { backgroundColor: C.ink, paddingHorizontal: 16, paddingVertical: 12, flexDirection: "row", alignItems: "center", gap: 12 },
  topTitle: { color: "#fff", fontWeight: "800", fontSize: 16 },
  topSub: { color: "#cbd5e1", fontSize: 12 },
  duty: { borderWidth: 1.5, borderColor: "#475569", borderRadius: 999, paddingHorizontal: 14, paddingVertical: 8 },
  dutyOn: { backgroundColor: C.ok, borderColor: C.ok },
  dutyText: { color: "#fff", fontWeight: "700" },
  tabs: { flexDirection: "row", backgroundColor: "#fff", borderBottomWidth: 1, borderBottomColor: C.line },
  tab: { flex: 1, paddingVertical: 14, alignItems: "center", borderBottomWidth: 3, borderBottomColor: "transparent" },
  tabOn: { borderBottomColor: C.brand },
  tabText: { fontWeight: "600", color: C.muted },
  row: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 8 },
  num: { width: 26, height: 26, borderRadius: 13, backgroundColor: C.ink, alignItems: "center", justifyContent: "center" },
  numText: { color: "#fff", fontWeight: "800", fontSize: 12 },
  call: { width: 44, height: 44, borderRadius: 22, backgroundColor: C.ok, alignItems: "center", justifyContent: "center" },
  actions: { flexDirection: "row", gap: 8 },
  section: { fontWeight: "700", marginTop: 8 },
  toast: { position: "absolute", left: 16, right: 16, bottom: 30, backgroundColor: C.ink, borderRadius: 12, padding: 14, alignItems: "center" },
});
