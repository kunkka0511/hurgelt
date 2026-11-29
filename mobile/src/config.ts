/** .env файлд (Expo нь EXPO_PUBLIC_ угтвартайг аппад оруулна) */
export const SUPABASE_URL = process.env.EXPO_PUBLIC_SUPABASE_URL ?? "";
export const SUPABASE_ANON_KEY = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY || "";
/** Next.js вэбийн хаяг — "Ойртож байна" мэдэгдэл илгээх /api/notify */
export const API_URL = (process.env.EXPO_PUBLIC_API_URL ?? "").replace(/\/$/, "");
export const OSRM_URL = process.env.EXPO_PUBLIC_OSRM_URL ?? "https://router.project-osrm.org";

export const LOCATION_INTERVAL_MS = 10_000;
export const UB_CENTER = { latitude: 47.918, longitude: 106.917 };
