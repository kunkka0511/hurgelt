import { Image, Linking, Pressable, StyleSheet, Text, View } from "react-native";
import SwipeButton from "./SwipeButton";
import { ACTIVE, type Order, type OrderStatus, STATUS_COLOR, STATUS_LABEL, address, haversineKm, mnt, nextStatus, productsSummary } from "./status";
import { C } from "./ui";

const STEPS: { status: OrderStatus; short: string }[] = [
  { status: "created", short: "Авсан" },
  { status: "left_warehouse", short: "Гарсан" },
  { status: "in_transit", short: "Замд" },
  { status: "approaching", short: "Ойрхон" },
  { status: "delivered", short: "Хүргэсэн" },
];

const km = (o: Order, me: { lat: number; lng: number } | null) => {
  if (!me) return null;
  const d = haversineKm(me, { lat: o.dest_lat, lng: o.dest_lng }) * 1.35;
  return d < 1 ? `${Math.max(50, Math.round(d * 20) * 50)} м` : `${d.toFixed(1)} км`;
};

/** Бараан карт дээрх цэгэн 5 шат */
export function DotProgress({ status }: { status: OrderStatus }) {
  const cur = STEPS.findIndex((s) => s.status === status);
  return (
    <View style={d.row} accessibilityLabel={`Явц: ${STATUS_LABEL[status]}`}>
      {STEPS.map((st, i) => {
        const done = i < cur || status === "delivered";
        const now = i === cur && !done;
        return (
          <View key={st.status} style={d.cell}>
            {i < STEPS.length - 1 && <View style={[d.line, done && { borderColor: C.brand }]} />}
            <View style={[d.node, done && d.nodeDone, now && d.nodeNow]}>
              <Text style={[d.nodeText, done && { color: C.ink }]}>{done ? "✓" : now ? "🚚" : ""}</Text>
            </View>
            <Text style={[d.label, now && { color: "#fff", fontWeight: "700" }]}>{st.short}</Text>
          </View>
        );
      })}
    </View>
  );
}

export function MiniDots({ status }: { status: OrderStatus }) {
  const cur = STEPS.findIndex((s) => s.status === status);
  return (
    <View style={{ flexDirection: "row", gap: 6 }}>
      {STEPS.map((s, i) => (
        <View
          key={s.status}
          style={{ flex: 1, height: 6, borderRadius: 3, backgroundColor: i < cur || status === "delivered" ? C.brand : i === cur ? "#f8b48c" : "#e6e9ef" }}
        />
      ))}
    </View>
  );
}

/** Бараан "Одоогийн хүргэлт" карт */
export function CurrentCard({
  o,
  me,
  onAdvance,
  onDeliver,
}: {
  o: Order;
  me: { lat: number; lng: number } | null;
  onAdvance: () => void;
  onDeliver: () => void;
}) {
  const next = nextStatus(o.status);
  const dist = km(o, me);
  const thumbs = (o.products ?? []).filter((p) => p.image).slice(0, 3);
  const nav = () => Linking.openURL(`https://www.google.com/maps/dir/?api=1&destination=${o.dest_lat},${o.dest_lng}&travelmode=driving`);
  return (
    <View style={c.card}>
      <View style={c.head}>
        <View style={{ flex: 1 }}>
          <Text style={c.lbl}>Одоогийн хүргэлт{dist ? ` · ≈ ${dist}` : ""}</Text>
          <Text style={c.code}>{o.code}</Text>
        </View>
        <View style={c.status}>
          <View style={[c.statusDot, { backgroundColor: STATUS_COLOR[o.status] }]} />
          <Text style={c.statusText}>{STATUS_LABEL[o.status]}</Text>
        </View>
      </View>

      <DotProgress status={o.status} />

      <View style={c.cust}>
        <View style={{ flex: 1 }}>
          <Text style={c.val}>{o.customer_name}</Text>
          <Text style={c.lbl}>{address(o) || "Хаяг оруулаагүй"}</Text>
          {o.w3w && <Text style={{ color: "#ff8a80", fontWeight: "600" }}>///{o.w3w}</Text>}
        </View>
        <Pressable style={[c.round, { backgroundColor: C.brand }]} onPress={() => Linking.openURL(`tel:${o.customer_phone}`)} accessibilityLabel="Залгах">
          <Text style={{ fontSize: 18 }}>📞</Text>
        </Pressable>
        <Pressable style={[c.round, { backgroundColor: "#fff" }]} onPress={() => Linking.openURL(`sms:${o.customer_phone}`)} accessibilityLabel="Мессеж бичих">
          <Text style={{ fontSize: 18 }}>💬</Text>
        </Pressable>
      </View>

      {o.customer_note && <Text style={c.note}>✎ Хэрэглэгч: {o.customer_note}</Text>}
      {o.note && <Text style={[c.note, c.shopNote]}>💬 Дэлгүүр: {o.note}</Text>}

      <View style={c.goods}>
        {thumbs.length ? (
          <View style={{ flexDirection: "row" }}>
            {thumbs.map((p, i) => (
              <Image key={i} source={{ uri: p.image! }} style={[c.goodsImg, i > 0 && { marginLeft: -20, borderWidth: 2, borderColor: C.ink }]} />
            ))}
          </View>
        ) : (
          <View style={[c.goodsImg, { alignItems: "center", justifyContent: "center", backgroundColor: "#f6c58f" }]}>
            <Text style={{ fontSize: 20 }}>📦</Text>
          </View>
        )}
        <View style={{ flex: 1 }}>
          <Text style={[c.val, { fontSize: 14 }]} numberOfLines={2}>{productsSummary(o.products) || o.items || "Бараа"}</Text>
        </View>
        {Number(o.cash_due) > 0 ? (
          <View style={{ alignItems: "flex-end" }}>
            <Text style={c.lbl}>Авах</Text>
            <Text style={c.cash}>{mnt(o.cash_due)}</Text>
          </View>
        ) : (
          <Text style={c.paid}>Төлсөн</Text>
        )}
      </View>

      <View style={{ flexDirection: "row", gap: 10 }}>
        <Pressable style={[c.btn, { backgroundColor: "#fff" }]} onPress={nav}>
          <Text style={[c.btnText, { color: C.ink }]}>🧭 Чиглэл</Text>
        </Pressable>
        {ACTIVE.includes(o.status) && (
          <Pressable style={[c.btn, { backgroundColor: C.ok }]} onPress={onDeliver}>
            <Text style={c.btnText}>✓ Хүлээлгэн өгөх</Text>
          </Pressable>
        )}
      </View>
      {next && <SwipeButton label={`Гулсуулж «${STATUS_LABEL[next]}»`} color={STATUS_COLOR[next]} onConfirm={onAdvance} dark />}
    </View>
  );
}

/** Цагаан жижиг карт: дараагийн хүргэлт */
export function NextCard({ o, n, me, onPick }: { o: Order; n: number; me: { lat: number; lng: number } | null; onPick: () => void }) {
  const img = o.products?.find((p) => p.image)?.image;
  const dist = km(o, me);
  return (
    <Pressable style={n_.card} onPress={onPick} accessibilityHint="Одоогийн хүргэлт болгож сонгоно">
      <View style={n_.top}>
        {img ? (
          <Image source={{ uri: img }} style={n_.thumb} />
        ) : (
          <View style={[n_.thumb, { backgroundColor: C.brandSoft, alignItems: "center", justifyContent: "center" }]}>
            <Text style={{ fontWeight: "800", color: C.ink }}>{n}</Text>
          </View>
        )}
        <View style={{ flex: 1 }}>
          <Text style={n_.code}>{o.code}</Text>
          <Text style={n_.sub} numberOfLines={1}>{o.customer_name} · {address(o)}</Text>
        </View>
        <Text style={[n_.pill, { color: STATUS_COLOR[o.status], backgroundColor: STATUS_COLOR[o.status] + "22" }]}>{STATUS_LABEL[o.status]}</Text>
      </View>
      <MiniDots status={o.status} />
      <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
        {Number(o.cash_due) > 0 ? <Text style={{ fontWeight: "700" }}>💵 {mnt(o.cash_due)}</Text> : <Text style={n_.sub}>Төлсөн</Text>}
        {dist && <Text style={n_.sub}>≈ {dist}</Text>}
      </View>
      {o.customer_note && <Text style={n_.note}>✎ {o.customer_note}</Text>}
    </Pressable>
  );
}

const d = StyleSheet.create({
  row: { flexDirection: "row" },
  cell: { flex: 1, alignItems: "center", gap: 6 },
  line: { position: "absolute", top: 13, left: "50%", right: "-50%", marginLeft: 16, marginRight: 16, borderTopWidth: 2, borderStyle: "dotted", borderColor: "rgba(255,255,255,0.3)" },
  node: { width: 28, height: 28, borderRadius: 14, borderWidth: 2, borderColor: "rgba(255,255,255,0.3)", alignItems: "center", justifyContent: "center", backgroundColor: C.ink },
  nodeDone: { backgroundColor: "#fff", borderColor: "#fff" },
  nodeNow: { backgroundColor: C.brand, borderColor: C.brand },
  nodeText: { color: "#fff", fontWeight: "800", fontSize: 12 },
  label: { color: "#9aa4b8", fontSize: 11 },
});

const c = StyleSheet.create({
  card: { backgroundColor: C.ink, borderRadius: 26, padding: 18, gap: 16, shadowColor: C.ink, shadowOpacity: 0.25, shadowRadius: 16, shadowOffset: { width: 0, height: 10 }, elevation: 6 },
  head: { flexDirection: "row", alignItems: "flex-start", gap: 12 },
  lbl: { color: "#9aa4b8", fontSize: 12 },
  code: { color: "#fff", fontSize: 26, fontWeight: "900", letterSpacing: -0.3 },
  status: { flexDirection: "row", alignItems: "center", gap: 6, backgroundColor: "rgba(255,255,255,0.1)", paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999 },
  statusDot: { width: 8, height: 8, borderRadius: 4 },
  statusText: { color: "#fff", fontWeight: "700", fontSize: 12 },
  cust: { flexDirection: "row", alignItems: "center", gap: 10 },
  val: { color: "#fff", fontWeight: "600", fontSize: 16 },
  round: { width: 46, height: 46, borderRadius: 23, alignItems: "center", justifyContent: "center" },
  note: { backgroundColor: "rgba(242,106,27,0.18)", color: "#ffc7a6", fontWeight: "600", padding: 10, borderRadius: 12, overflow: "hidden" },
  shopNote: { backgroundColor: "rgba(255,255,255,0.08)", color: "#dfe3ea", fontWeight: "500" },
  goods: { flexDirection: "row", alignItems: "center", gap: 10, backgroundColor: "rgba(255,255,255,0.07)", borderRadius: 16, padding: 10 },
  goodsImg: { width: 44, height: 44, borderRadius: 10, backgroundColor: "#fff" },
  cash: { color: "#fff", fontWeight: "900", fontSize: 17 },
  paid: { color: "#7ee2a8", backgroundColor: "rgba(31,157,85,0.2)", fontWeight: "700", fontSize: 12, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999, overflow: "hidden" },
  btn: { flex: 1, minHeight: 50, borderRadius: 14, alignItems: "center", justifyContent: "center" },
  btnText: { color: "#fff", fontWeight: "700", fontSize: 15 },
});

const n_ = StyleSheet.create({
  card: { backgroundColor: "#fff", borderRadius: 22, padding: 14, gap: 12, shadowColor: C.ink, shadowOpacity: 0.06, shadowRadius: 12, shadowOffset: { width: 0, height: 4 }, elevation: 2 },
  top: { flexDirection: "row", alignItems: "center", gap: 12 },
  thumb: { width: 48, height: 48, borderRadius: 14 },
  code: { fontWeight: "900", fontSize: 16, color: C.ink },
  sub: { color: C.muted, fontSize: 13 },
  pill: { fontSize: 11, fontWeight: "700", paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999, overflow: "hidden" },
  note: { backgroundColor: C.brandSoft, color: C.brandInk, fontWeight: "600", padding: 8, borderRadius: 10, overflow: "hidden", fontSize: 13 },
});
