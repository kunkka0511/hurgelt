export type LatLng = { lat: number; lng: number };

export const UB_CENTER: LatLng = { lat: 47.918, lng: 106.917 };

/** Улаанбаатарын түгжрэлтэй үеийн дундаж хурд (км/ц) */
const CITY_AVG_KMH = 22;
/** Шулуун зайг замын зай руу ойролцоолох коэффициент */
const ROAD_FACTOR = 1.35;

export function haversineKm(a: LatLng, b: LatLng): number {
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const s =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((a.lat * Math.PI) / 180) * Math.cos((b.lat * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(s));
}

export type RouteResult = {
  km: number;
  minutes: number;
  /** [lat, lng][] */
  line: [number, number][];
  source: "osrm" | "estimate";
};

/** Шулуун шугамаар тооцох (OSRM ажиллахгүй үед) */
export function estimateRoute(points: LatLng[]): RouteResult {
  let km = 0;
  for (let i = 1; i < points.length; i++) km += haversineKm(points[i - 1], points[i]) * ROAD_FACTOR;
  return {
    km,
    minutes: (km / CITY_AVG_KMH) * 60,
    line: points.map((p) => [p.lat, p.lng]),
    source: "estimate",
  };
}

const routeCache = new Map<string, RouteResult>();

/**
 * OpenStreetMap-ийн OSRM-ээр замын зай, хугацаа.
 * OSRM-ийн хугацаа хотын түгжрэлийг тооцдоггүй тул дундаж хурдаар дахин тооцно.
 */
export async function fetchRoute(points: LatLng[], signal?: AbortSignal): Promise<RouteResult> {
  if (points.length < 2) return estimateRoute(points);
  const coords = points.map((p) => `${p.lng.toFixed(5)},${p.lat.toFixed(5)}`).join(";");
  const cached = routeCache.get(coords);
  if (cached) return cached;
  const base = process.env.NEXT_PUBLIC_OSRM_URL || "https://router.project-osrm.org";
  try {
    const res = await fetch(`${base}/route/v1/driving/${coords}?overview=full&geometries=geojson`, { signal });
    if (!res.ok) throw new Error(String(res.status));
    const data = await res.json();
    const route = data.routes?.[0];
    if (!route) throw new Error("no route");
    const km = route.distance / 1000;
    const result: RouteResult = {
      km,
      minutes: Math.max(route.duration / 60, (km / CITY_AVG_KMH) * 60),
      line: (route.geometry.coordinates as [number, number][]).map(([lng, lat]) => [lat, lng]),
      source: "osrm",
    };
    routeCache.set(coords, result);
    return result;
  } catch {
    return estimateRoute(points);
  }
}

export function formatKm(km: number): string {
  if (km < 1) return `${Math.max(50, Math.round((km * 1000) / 50) * 50)} м`;
  return `${km.toFixed(km < 10 ? 1 : 0)} км`;
}

export function formatEta(minutes: number): string {
  if (minutes < 2) return "1-2 мин";
  if (minutes < 60) return `${Math.round(minutes)} мин`;
  const h = Math.floor(minutes / 60);
  const m = Math.round(minutes % 60);
  return m ? `${h} ц ${m} мин` : `${h} цаг`;
}

/** Ойролцоо хөршийн аргаар зогсоолуудыг эрэмбэлэх */
export function orderStopsNearest<T extends LatLng>(start: LatLng | null, stops: T[]): T[] {
  if (!start) return stops;
  const rest = [...stops];
  const out: T[] = [];
  let cur = start;
  while (rest.length) {
    let best = 0;
    for (let i = 1; i < rest.length; i++) {
      if (haversineKm(cur, rest[i]) < haversineKm(cur, rest[best])) best = i;
    }
    cur = rest[best];
    out.push(rest.splice(best, 1)[0]);
  }
  return out;
}

export function navigationUrl(dest: LatLng): string {
  return `https://www.google.com/maps/dir/?api=1&destination=${dest.lat},${dest.lng}&travelmode=driving`;
}

/** Маршрутын хүргэгчийн урд үлдсэн хэсэг ба түүний урт (серверээс дахин асуухгүйгээр жигд шинэчлэнэ) */
export function routeAhead(line: [number, number][], at: LatLng): { line: [number, number][]; km: number } {
  let best = 0;
  let bestKm = Infinity;
  line.forEach(([lat, lng], i) => {
    const d = haversineKm(at, { lat, lng });
    if (d < bestKm) {
      bestKm = d;
      best = i;
    }
  });
  const ahead: [number, number][] = [[at.lat, at.lng], ...line.slice(best + 1)];
  let km = 0;
  for (let i = 1; i < ahead.length; i++) {
    km += haversineKm({ lat: ahead[i - 1][0], lng: ahead[i - 1][1] }, { lat: ahead[i][0], lng: ahead[i][1] });
  }
  return { line: ahead, km };
}
