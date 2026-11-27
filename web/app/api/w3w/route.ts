import { json } from "@/lib/server";

/**
 * what3words прокси (API түлхүүрийг хөтөчид задруулахгүй).
 *  GET ?words=index.home.raft   → { lat, lng, words }
 *  GET ?lat=47.9&lng=106.9      → { lat, lng, words }
 */
export async function GET(req: Request) {
  const key = process.env.W3W_API_KEY;
  if (!key) return json({ error: "what3words API түлхүүр тохируулаагүй (W3W_API_KEY)" }, 501);

  const q = new URL(req.url).searchParams;
  const words = q.get("words")?.replace(/^\/+/, "").trim().toLowerCase();
  const lat = q.get("lat");
  const lng = q.get("lng");

  let url: string;
  if (words) {
    if (!/^[^\s./]+\.[^\s./]+\.[^\s./]+$/u.test(words)) return json({ error: "Гурван үгийг цэгээр тусгаарлан бичнэ үү" }, 400);
    url = `https://api.what3words.com/v3/convert-to-coordinates?words=${encodeURIComponent(words)}&key=${key}`;
  } else if (lat && lng) {
    url = `https://api.what3words.com/v3/convert-to-3wa?coordinates=${encodeURIComponent(`${lat},${lng}`)}&language=mn&key=${key}`;
  } else {
    return json({ error: "words эсвэл lat/lng шаардлагатай" }, 400);
  }

  const res = await fetch(url);
  const data = await res.json().catch(() => null);
  if (!res.ok || !data?.coordinates) {
    return json({ error: data?.error?.message || "what3words хаяг олдсонгүй" }, res.status === 200 ? 404 : res.status);
  }
  return json({ lat: data.coordinates.lat, lng: data.coordinates.lng, words: data.words });
}
