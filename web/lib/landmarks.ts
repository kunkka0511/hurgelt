import { haversineKm, type LatLng } from "@/lib/geo";

/** Улаанбаатарын хүн бүр таних газрууд. Байршил: OpenStreetMap. */
export const LANDMARKS = [
  { id: "palace", name: "Төрийн ордон", lat: 47.9207, lng: 106.9172 },
  { id: "gandan", name: "Гандантэгчэнлин хийд", lat: 47.92202, lng: 106.89475 },
  { id: "store", name: "Улсын их дэлгүүр", lat: 47.91703, lng: 106.90625 },
  { id: "zaisan", name: "Зайсан толгой", lat: 47.88399, lng: 106.91551 },
  { id: "circus", name: "Төв цирк", lat: 47.91196, lng: 106.90726 },
  { id: "bluesky", name: "Блю Скай", lat: 47.91631, lng: 106.91893 },
  { id: "opera", name: "Дуурь бүжгийн театр", lat: 47.918, lng: 106.9197 },
  { id: "station", name: "Төмөр замын вокзал", lat: 47.90849, lng: 106.88391 },
  { id: "choijin", name: "Чойжин ламын сүм", lat: 47.91507, lng: 106.9183 },
  { id: "market", name: "Нарантуул зах", lat: 47.90962, lng: 106.94989 },
  { id: "yaarmag", name: "Яармаг", lat: 47.87145, lng: 106.81002 },
] as const;

export type Landmark = (typeof LANDMARKS)[number];
const PASSING_KM = 0.7;
/** Яармаг бол нэг барилга биш, бүхэл хороолол: төвөөсөө захаа хүртэл ойролцоогоор 2.2 км */
const YAARMAG_KM = 2.2;

/** Хүргэгч аль алдартай газрын хажуугаар өнгөрч байна */
export function passingLandmark(at: LatLng): Landmark | null {
  let best: Landmark | null = null;
  let km = Infinity;
  for (const l of LANDMARKS) {
    const d = haversineKm(at, l);
    if (d < km && d < (l.id === "yaarmag" ? YAARMAG_KM : PASSING_KM)) {
      km = d;
      best = l;
    }
  }
  return best;
}

// ---------- Изометр зураач: бүх барилга нэг гэрэл, нэг хэв маягтай ----------
type P = [number, number];
const iso = (x: number, y: number, z: number): P => [(x - y) * 0.866, (x + y) * 0.5 - z];
const f = (n: number) => +n.toFixed(1);
const shade = (hex: string, k: number) =>
  "#" + [1, 3, 5].map((i) => Math.min(255, Math.round(parseInt(hex.slice(i, i + 2), 16) * k)).toString(16).padStart(2, "0")).join("");
const LEFT = 0.9;
const RIGHT = 0.68;

class Draw {
  body = "";
  private min: P = [1e9, 1e9];
  private max: P = [-1e9, -1e9];
  private see(p: P): P {
    this.min = [Math.min(this.min[0], p[0]), Math.min(this.min[1], p[1])];
    this.max = [Math.max(this.max[0], p[0]), Math.max(this.max[1], p[1])];
    return p;
  }
  face(pts: [number, number, number][], fill: string) {
    this.body += `<path d="M${pts.map((p) => this.see(iso(...p)).map(f).join(" ")).join("L")}Z" fill="${fill}"/>`;
    return this;
  }
  /** Дээш нь in-ээр нарийсдаг (сөрөг бол өргөсдөг) хайрцаг: хана, дээвэр хоёуланд */
  box(x: number, y: number, z: number, w: number, d: number, h: number, c: string, inset = 0, top = c) {
    const i = inset, X = x + w, Y = y + d, Z = z + h;
    this.face([[x, Y, z], [X, Y, z], [X - i, Y - i, Z], [x + i, Y - i, Z]], shade(c, LEFT));
    this.face([[X, Y, z], [X, y, z], [X - i, y + i, Z], [X - i, Y - i, Z]], shade(c, RIGHT));
    return this.face([[x + i, y + i, Z], [X - i, y + i, Z], [X - i, Y - i, Z], [x + i, Y - i, Z]], top);
  }
  /** Зүүн (урд) ханын цонх */
  winL(x: number, Y: number, z: number, w: number, h: number, cols: number, rows: number, c: string, fill = 0.6) {
    const cw = w / cols, rh = h / rows;
    for (let r = 0; r < rows; r++) for (let k = 0; k < cols; k++) {
      const a = x + k * cw + (cw * (1 - fill)) / 2, b = a + cw * fill, lo = z + r * rh + (rh * (1 - fill)) / 2, hi = lo + rh * fill;
      this.face([[a, Y, lo], [b, Y, lo], [b, Y, hi], [a, Y, hi]], c);
    }
    return this;
  }
  /** Баруун ханын цонх */
  winR(X: number, y: number, z: number, d: number, h: number, cols: number, rows: number, c: string, fill = 0.6) {
    const cw = d / cols, rh = h / rows;
    for (let r = 0; r < rows; r++) for (let k = 0; k < cols; k++) {
      const a = y + k * cw + (cw * (1 - fill)) / 2, b = a + cw * fill, lo = z + r * rh + (rh * (1 - fill)) / 2, hi = lo + rh * fill;
      this.face([[X, b, lo], [X, a, lo], [X, a, hi], [X, b, hi]], shade(c, 0.8));
    }
    return this;
  }
  /** Дугуй бие: h өндөртэй, дээд хэлбэр нь хавтгай, шовх эсвэл бөмбөгөр */
  round(cx: number, cy: number, z: number, r: number, h: number, c: string, kind: "flat" | "cone" | "dome" = "flat") {
    const [X, Y] = iso(cx, cy, z), rx = r * 1.2247, ry = r * 0.7071;
    this.see([X - rx, Y + ry]); this.see([X + rx, Y - h - (kind === "flat" ? ry : 0)]);
    const side = (s: 1 | -1, fill: string) => {
      const e = `M${f(X)} ${f(Y + ry)}A${f(rx)} ${f(ry)} 0 0 ${s === -1 ? 1 : 0} ${f(X + s * rx)} ${f(Y)}`;
      const up = kind === "flat" ? `L${f(X + s * rx)} ${f(Y - h)}A${f(rx)} ${f(ry)} 0 0 ${s === -1 ? 0 : 1} ${f(X)} ${f(Y - h + ry)}` : kind === "cone" ? `L${f(X)} ${f(Y - h)}` : `A${f(rx)} ${f(h)} 0 0 ${s === -1 ? 1 : 0} ${f(X)} ${f(Y - h)}`;
      this.body += `<path d="${e}${up}Z" fill="${fill}"/>`;
    };
    side(-1, shade(c, kind === "flat" ? LEFT : 1));
    side(1, shade(c, RIGHT + (kind === "flat" ? 0 : 0.08)));
    if (kind === "flat") this.body += `<ellipse cx="${f(X)}" cy="${f(Y - h)}" rx="${f(rx)}" ry="${f(ry)}" fill="${c}"/>`;
    return this;
  }
  done() {
    const [x, y] = this.min;
    return { viewBox: `${f(x - 2)} ${f(y - 2)} ${f(this.max[0] - x + 4)} ${f(this.max[1] - y + 4)}`, body: this.body };
  }
}

const GLASS = "#3f5f8c", LIT = "#ffd98a", STONE = "#f1e6cd", GOLD = "#f2b63c", RED = "#d9482f", SNOW = "#eef3f8";

/** Ханан сүмийн нэг давхар: бие, эрээн хүрээ, ирмэг нь дэвсэн дээвэр */
const tier = (g: Draw, o: number, z: number, s: number, h: number, wall: string, roof: string) =>
  g.box(o, o, z, s, s, h, wall).box(o - 1, o - 1, z + h, s + 2, s + 2, 3, RED).box(o - 8, o - 8, z + h + 3, s + 16, s + 16, 2, GOLD).box(o - 8, o - 8, z + h + 5, s + 16, s + 16, 9, roof, 12);

const ART: Record<Landmark["id"], (g: Draw) => Draw> = {
  palace: (g) => {
    g.box(-6, -4, 0, 122, 46, 3, "#dcd6c8").box(0, 0, 3, 110, 28, 24, STONE).winL(4, 28, 6, 102, 18, 17, 1, GLASS, 0.62).box(-1, -1, 27, 112, 30, 3, "#fff6e0");
    for (const x of [2, 92]) g.box(x, 6, 30, 16, 16, 5, STONE).round(x + 8, 14, 35, 8, 9, "#5b86b8", "dome");
    g.box(38, 4, 3, 34, 32, 32, "#fbf1da").winL(41, 36, 5, 28, 25, 4, 1, "#5a6f92", 0.5).winL(50, 36.100, 5, 10, 21, 1, 1, "#33476b", 0.9).box(36, 2, 35, 38, 36, 3, "#fff6e0");
    return g.round(55, 20, 38, 12, 4, STONE).round(55, 20, 42, 11, 13, "#5b86b8", "dome").box(54.500, 19.500, 54, 1, 1, 14, "#8b95a8").face([[55.500, 20, 62], [66, 20, 62], [66, 20, 68], [55.500, 20, 68]], RED);
  },
  gandan: (g) => {
    g.box(-8, -8, 0, 66, 66, 4, "#d8d3c7").box(0, 0, 4, 50, 50, 26, "#fffaf0").winL(3, 50, 12, 44, 11, 5, 1, "#7a4a33", 0.55).winR(50, 3, 12, 44, 11, 5, 1, "#7a4a33", 0.55).winL(19, 50.100, 4, 12, 17, 1, 1, RED, 0.9);
    g.box(-1, -1, 30, 52, 52, 7, "#e2703a").box(-7, -7, 37, 64, 64, 2, GOLD).box(-7, -7, 39, 64, 64, 9, "#4c5f4a", 12);
    tier(g, 9, 48, 32, 9, "#3f9aa0", "#4c5f4a"); tier(g, 15, 71, 20, 7, "#e2703a", "#4c5f4a");
    return g.round(25, 25, 95, 4, 4, GOLD).round(25, 25, 99, 3, 11, GOLD, "cone");
  },
  store: (g) => g.box(-5, -5, 0, 98, 46, 3, "#d5dae2").box(0, 0, 3, 88, 36, 52, "#c3ccd9").winL(3, 36, 15, 82, 38, 13, 5, LIT, 0.62).winR(88, 2, 15, 32, 38, 5, 5, LIT, 0.62).winL(3, 36.100, 4, 82, 9, 8, 1, "#fff0c4", 0.84)
    .box(-2, 34, 12, 92, 5, 3, RED).box(-3, -3, 55, 94, 42, 4, "#e7ecf3").box(10, 8, 59, 68, 20, 7, "#aab6c6").winL(12, 28, 60, 64, 5, 14, 1, LIT, 0.8).box(8, 6, 66, 72, 24, 2, "#e7ecf3"),
  zaisan: (g) => {
    g.round(0, 0, 0, 58, 40, "#a7b48b", "dome");
    for (let i = 0; i < 8; i++) g.box(-6 + i * 0.300, 47 - i * 4.600, 5 + i * 4, 13, 5, 2, "#e9e2d2");
    return g.round(0, 0, 36, 24, 3, "#d9d0bd").round(0, 0, 39, 21, 7, RED).round(0, 0, 46, 22, 3, STONE).box(-20, -16, 38, 9, 14, 62, STONE, 1.500).box(-12, -4, 39, 6, 7, 24, "#e3d7be", 1);
  },
  circus: (g) => {
    g.round(0, 0, 0, 44, 3, "#d5dae2").round(0, 0, 3, 36, 20, STONE);
    for (let a = -0.550; a < 2.200; a += 0.270) { const x = Math.cos(a) * 36.200, y = Math.sin(a) * 36.200, s = 3.600; g.face([[x + Math.sin(a) * s, y - Math.cos(a) * s, 7], [x - Math.sin(a) * s, y + Math.cos(a) * s, 7], [x - Math.sin(a) * s, y + Math.cos(a) * s, 19], [x + Math.sin(a) * s, y - Math.cos(a) * s, 19]], GLASS); }
    return g.round(0, 0, 23, 41, 7, RED).round(0, 0, 30, 38, 20, SNOW, "cone").round(0, 0, 44, 9, 4, RED).round(0, 0, 48, 8, 8, "#6fb0dd", "dome").box(-0.500, -0.500, 55, 1, 1, 9, "#8b95a8");
  },
  bluesky: (g) => {
    g.box(-8, -8, 0, 60, 34, 3, "#d5dae2").box(-3, -3, 3, 50, 24, 7, "#dfe7f0");
    const n = 14, H = 92, W = 40, at = (i: number): P => { const t = (i / n) * Math.PI / 2; return [W * Math.cos(t), 10 + H * Math.sin(t)]; };
    for (let i = 0; i < n; i++) { const [a, z] = at(i), [b, y] = at(i + 1); g.face([[a, 18, z], [a, 0, z], [b, 0, y], [b, 18, y]], shade("#4a9be0", 0.660 + (i / n) * 0.500)); }
    g.face([[0, 18, 10], ...Array.from({ length: n + 1 }, (_, i): [number, number, number] => [at(i)[0], 18, at(i)[1]])], "#3f8fd8");
    for (let z = 18; z < 98; z += 7) { const x = W * Math.sqrt(Math.max(0, 1 - ((z - 10) / H) ** 2)); g.face([[0, 18.100, z], [x, 18.100, z], [x, 18.100, z + 1.300], [0, 18.100, z + 1.300]], "#a9d6f7"); }
    return g;
  },
  opera: (g) => {
    g.box(-6, -6, 0, 82, 62, 4, "#d8d3c7").box(0, 0, 4, 70, 44, 28, "#eda79b").winL(2, 44, 9, 14, 18, 2, 2, "#ffffff", 0.55).winL(54, 44, 9, 14, 18, 2, 2, "#ffffff", 0.55).winR(70, 3, 9, 38, 18, 5, 2, "#ffffff", 0.5).box(-2, -2, 32, 74, 48, 3, "#fff3ee").box(2, 2, 35, 66, 40, 8, "#d98a7d", 12);
    g.box(17, 44, 4, 36, 8, 26, "#d98a7d");
    for (let i = 0; i < 6; i++) g.box(18 + i * 6.200, 50, 4, 3, 3, 26, "#fffaf5");
    return g.box(15, 43, 30, 40, 12, 3, "#fff3ee").face([[15, 55, 33], [55, 55, 33], [35, 55, 43]], "#f8d9d2");
  },
  station: (g) => {
    g.box(-6, -5, 0, 124, 38, 3, "#d5dae2").box(0, 0, 3, 112, 24, 18, "#f3cd6b").winL(3, 24, 6, 106, 12, 18, 1, "#fff8e2", 0.6).box(-1, -1, 21, 114, 26, 2, "#fff3d2").box(1, 1, 23, 110, 22, 6, "#5f8f6a", 7);
    g.box(42, -2, 3, 28, 30, 30, "#f7d77e").winL(45, 28, 6, 22, 14, 3, 1, "#fff8e2", 0.66).box(40, -4, 33, 32, 34, 2, "#fff3d2").box(41, -3, 35, 30, 32, 11, "#5f8f6a", 11);
    return g.round(56, 28.500, 26, 0, 0, "#ffffff").winL(52.500, 28.200, 23, 7, 7, 1, 1, "#ffffff", 1).winL(54.500, 28.300, 25, 3, 3, 1, 1, "#33476b", 1);
  },
  choijin: (g) => {
    g.box(-10, -10, 0, 66, 66, 4, "#d8d3c7").box(0, 0, 4, 46, 46, 18, "#b8472f").winL(3, 46, 6, 40, 14, 5, 1, "#3c6f63", 0.62).winR(46, 3, 6, 40, 14, 5, 1, "#3c6f63", 0.62);
    g.box(-2, -2, 22, 50, 50, 4, "#2f7f8f").box(-9, -9, 26, 64, 64, 2, GOLD).box(-9, -9, 28, 64, 64, 11, "#3f7d5c", 17);
    tier(g, 12, 39, 22, 8, "#b8472f", "#3f7d5c");
    return g.round(23, 23, 63, 3, 9, GOLD, "cone");
  },
  market: (g) => {
    g.box(-6, -6, 0, 104, 80, 3, "#d8d3c7");
    const c = ["#2f7fd0", RED, "#e9a92e", "#3f9a68"];
    for (let r = 0; r < 3; r++) for (let k = 0; k < 4; k++) g.box(k * 24, r * 24, 3, 19, 15, 9, "#f4efe4").winL(k * 24 + 2, r * 24 + 15, 3, 15, 8, 1, 1, "#6b5542", 0.9).box(k * 24 - 2, r * 24 - 2, 12, 23, 19, 6, c[(r + k) % 4], 7);
    return g;
  },
  yaarmag: (g) => {
    g.box(-6, -6, 0, 100, 84, 3, "#a7b48b");
    const tower = (x: number, y: number, h: number, c: string) =>
      g.box(x, y, 3, 24, 20, h, "#f4efe4").winL(x + 2, y + 20, 8, 20, h - 8, 4, Math.round(h / 9), GLASS, 0.58).winR(x + 24, y + 2, 8, 16, h - 8, 3, Math.round(h / 9), GLASS, 0.58).box(x - 1, y - 1, h + 3, 26, 22, 4, c);
    tower(0, 0, 72, "#e2703a"); tower(32, 0, 88, "#2f7fd0"); tower(64, 0, 64, "#e2703a");
    tower(0, 46, 42, "#2f7fd0"); tower(64, 46, 36, "#3f9a68");
    for (const [x, y] of [[34, 50], [48, 58], [36, 66]]) g.box(x, y, 3, 2, 2, 5, "#6b5542").round(x + 1, y + 1, 8, 5, 12, "#5f8f6a", "cone");
    return g;
  },
};

const cache = new Map<string, { viewBox: string; body: string }>();
export function landmarkArt(id: Landmark["id"]) {
  let a = cache.get(id);
  if (!a) cache.set(id, (a = ART[id](new Draw()).done()));
  return a;
}
