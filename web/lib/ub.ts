import type { LatLng } from "./geo";

/** Улаанбаатарын дүүрэг ба хорооны тоо (2024 оны засаг захиргааны хуваарь) */
export const UB_DISTRICTS: { name: string; khoroos: number }[] = [
  { name: "Баянгол", khoroos: 34 },
  { name: "Баянзүрх", khoroos: 43 },
  { name: "Сонгинохайрхан", khoroos: 43 },
  { name: "Сүхбаатар", khoroos: 20 },
  { name: "Хан-Уул", khoroos: 25 },
  { name: "Чингэлтэй", khoroos: 24 },
  { name: "Налайх", khoroos: 8 },
  { name: "Багануур", khoroos: 5 },
  { name: "Багахангай", khoroos: 2 },
];

export function khorooCount(district: string | null | undefined): number {
  return UB_DISTRICTS.find((d) => d.name === district)?.khoroos ?? 0;
}

type DistrictShape = { name: string; rings: [number, number][][] };
let shapes: Promise<DistrictShape[]> | null = null;

export function loadDistrictShapes(): Promise<DistrictShape[]> {
  if (!shapes) {
    shapes = fetch("/data/ub-districts.json")
      .then((r) => r.json())
      .catch(() => {
        shapes = null;
        return [];
      });
  }
  return shapes;
}

function inRing(lng: number, lat: number, ring: [number, number][]): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    if (yi > lat !== yj > lat && lng < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

/** Цэг аль дүүрэгт байгааг олох (OSM/GeoJSON хилээр) */
export async function districtAt(p: LatLng): Promise<string | null> {
  const list = await loadDistrictShapes();
  for (const d of list) {
    const [outer, ...holes] = d.rings;
    if (inRing(p.lng, p.lat, outer) && holes.every((h) => !inRing(p.lng, p.lat, h))) return d.name;
  }
  return null;
}
