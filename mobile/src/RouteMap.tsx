import { useEffect, useState } from "react";
import { Platform, StyleSheet, Text, View } from "react-native";
import MapView, { Marker, Polyline, UrlTile } from "react-native-maps";
import { OSRM_URL, UB_CENTER } from "./config";
import { type Order, STATUS_COLOR, haversineKm } from "./status";

const REROUTE_KM = 0.2;

type Props = { me: { lat: number; lng: number } | null; stops: Order[] };

/** OpenStreetMap дэвсгэр + OSRM маршрут */
export default function RouteMap({ me, stops }: Props) {
  const [line, setLine] = useState<{ latitude: number; longitude: number }[]>([]);
  const [summary, setSummary] = useState<string>("");
  const key = stops.map((s) => s.id).join(",");
  // Маршрутыг хүргэгч 200 м-ээс илүү хөдлөх бүрд дахин тооцно (10 сек тутам биш)
  const [anchor, setAnchor] = useState(me);
  useEffect(() => {
    if (!me) return;
    setAnchor((a) => (!a || haversineKm(a, me) > REROUTE_KM ? me : a));
  }, [me?.lat, me?.lng]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const pts = [...(anchor ? [anchor] : []), ...stops.slice(0, 20).map((s) => ({ lat: s.dest_lat, lng: s.dest_lng }))];
    if (pts.length < 2) {
      setLine([]);
      setSummary("");
      return;
    }
    const coords = pts.map((p) => `${p.lng.toFixed(5)},${p.lat.toFixed(5)}`).join(";");
    let cancelled = false;
    fetch(`${OSRM_URL}/route/v1/driving/${coords}?overview=full&geometries=geojson`)
      .then((r) => r.json())
      .then((d) => {
        const route = d.routes?.[0];
        if (!route || cancelled) return;
        setLine((route.geometry.coordinates as [number, number][]).map(([lng, lat]) => ({ latitude: lat, longitude: lng })));
        const km = route.distance / 1000;
        const min = Math.max(route.duration / 60, (km / 22) * 60);
        setSummary(`${stops.length} цэг · ${km.toFixed(1)} км · ≈ ${Math.round(min)} мин`);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [key, anchor?.lat, anchor?.lng]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <View style={{ flex: 1 }}>
      <MapView
        style={StyleSheet.absoluteFill}
        mapType={Platform.OS === "android" ? "none" : "standard"}
        initialRegion={{
          latitude: me?.lat ?? UB_CENTER.latitude,
          longitude: me?.lng ?? UB_CENTER.longitude,
          latitudeDelta: 0.12,
          longitudeDelta: 0.12,
        }}
        showsUserLocation
        showsMyLocationButton
      >
        <UrlTile urlTemplate="https://tile.openstreetmap.org/{z}/{x}/{y}.png" maximumZ={19} flipY={false} />
        {line.length > 1 && <Polyline coordinates={line} strokeColor="#2563eb" strokeWidth={5} />}
        {stops.map((o, i) => (
          <Marker key={o.id} coordinate={{ latitude: o.dest_lat, longitude: o.dest_lng }} title={`${i + 1}. ${o.code}`} description={o.customer_name}>
            <View style={[s.stop, { backgroundColor: STATUS_COLOR[o.status] }]}>
              <Text style={s.stopText}>{i + 1}</Text>
            </View>
          </Marker>
        ))}
      </MapView>
      {summary ? (
        <View style={s.summary}>
          <Text style={{ fontWeight: "700" }}>{summary}</Text>
        </View>
      ) : null}
      <Text style={s.attrib}>© OpenStreetMap</Text>
    </View>
  );
}

const s = StyleSheet.create({
  stop: { width: 30, height: 30, borderRadius: 15, alignItems: "center", justifyContent: "center", borderWidth: 2.5, borderColor: "#fff" },
  stopText: { color: "#fff", fontWeight: "800" },
  summary: { position: "absolute", left: 12, right: 12, bottom: 16, backgroundColor: "#fff", borderRadius: 12, padding: 12, alignItems: "center", elevation: 3 },
  attrib: { position: "absolute", right: 4, top: 4, fontSize: 10, color: "#475569", backgroundColor: "rgba(255,255,255,0.7)", paddingHorizontal: 4 },
});
