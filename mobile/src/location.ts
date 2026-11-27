import * as Location from "expo-location";
import * as TaskManager from "expo-task-manager";
import { LOCATION_INTERVAL_MS } from "./config";
import { notifyApproaching, supabase } from "./supabase";

/**
 * Курьерын байршлыг 10 секунд тутам илгээх дэвсгэр таск.
 * Апп хаалттай / дэлгэц унтсан үед ч Android-д foreground service мэдэгдэлтэйгээр ажиллана.
 */
export const LOCATION_TASK = "hurgelt-courier-location";

let lastSent = 0;
type Listener = (info: { at: Date; error?: string }) => void;
const listeners = new Set<Listener>();
export function onLocationSent(l: Listener): () => void {
  listeners.add(l);
  return () => listeners.delete(l);
}

export async function sendLocation(loc: Location.LocationObject): Promise<void> {
  const now = Date.now();
  if (now - lastSent < LOCATION_INTERVAL_MS - 1500) return; // OS олон байршил багцалж өгч болно
  lastSent = now;
  const c = loc.coords;
  const { data, error } = await supabase.rpc("push_location", {
    p_lat: c.latitude,
    p_lng: c.longitude,
    p_heading: c.heading != null && c.heading >= 0 ? c.heading : null,
    p_speed: c.speed != null && c.speed >= 0 ? c.speed : null,
    p_accuracy: c.accuracy,
  });
  listeners.forEach((l) => l({ at: new Date(), error: error?.message }));
  if (error) return;
  const ids = (data as { approaching?: string[] } | null)?.approaching ?? [];
  if (ids.length) await notifyApproaching(ids);
}

TaskManager.defineTask<{ locations: Location.LocationObject[] }>(LOCATION_TASK, async ({ data, error }) => {
  if (error || !data?.locations?.length) return;
  const latest = data.locations[data.locations.length - 1];
  try {
    await sendLocation(latest);
  } catch {
    // Сүлжээгүй үед дараагийн удаа дахин оролдоно
  }
});

export async function startTracking(): Promise<string | null> {
  const fg = await Location.requestForegroundPermissionsAsync();
  if (fg.status !== "granted") return "Байршлын зөвшөөрөл өгнө үү";
  const bg = await Location.requestBackgroundPermissionsAsync();
  if (bg.status !== "granted") return "\"Байнга зөвшөөрөх\" (Allow all the time) сонгоно уу — апп хаалттай үед ч байршил илгээнэ";

  if (await Location.hasStartedLocationUpdatesAsync(LOCATION_TASK)) return null;
  await Location.startLocationUpdatesAsync(LOCATION_TASK, {
    accuracy: Location.Accuracy.High,
    timeInterval: LOCATION_INTERVAL_MS,
    distanceInterval: 0,
    deferredUpdatesInterval: LOCATION_INTERVAL_MS,
    pausesUpdatesAutomatically: false,
    activityType: Location.ActivityType.AutomotiveNavigation,
    showsBackgroundLocationIndicator: true,
    foregroundService: {
      notificationTitle: "Хүргэлт: ажилд байна",
      notificationBody: "Таны байршлыг хэрэглэгчидтэй хуваалцаж байна",
      notificationColor: "#f97316",
    },
  });
  return null;
}

export async function stopTracking(): Promise<void> {
  if (await Location.hasStartedLocationUpdatesAsync(LOCATION_TASK)) {
    await Location.stopLocationUpdatesAsync(LOCATION_TASK);
  }
}

export async function isTracking(): Promise<boolean> {
  return Location.hasStartedLocationUpdatesAsync(LOCATION_TASK).catch(() => false);
}
