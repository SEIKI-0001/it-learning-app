import data from "./zoomScene.json";

// 1つの街・1台のカメラ。Blender で描いた「引き→寄り」の連続カットを、途中の倍率は拡大縮小で補ってつなぐ。
// 位置の計算は同じカメラの数値（zoom.json）を使うので、光や札は絵とずれない。

export type Place = "user" | "dns" | "web";
export type V3 = number[];
export type P2 = [number, number];
type Cam = { p: V3; r: V3; u: V3; f: V3; t: number; h: number };
export const ASPECT = data.aspect;
export const LAST = data.frames.user.length - 1;
const FR = data.frames as Record<Place, Cam[]>;
const mix = (a: number, b: number, k: number) => a + (b - a) * k;
const mix3 = (a: V3, b: V3, k: number) => a.map((x, i) => mix(x, b[i], k));
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

export function camAt(place: Place, t: number): Cam {
  const x = Math.min(1, Math.max(0, t)) * LAST;
  const i = Math.min(LAST - 1, Math.floor(x));
  const [a, b, k] = [FR[place][i], FR[place][i + 1], x - i];
  return { p: mix3(a.p, b.p, k), r: mix3(a.r, b.r, k), u: mix3(a.u, b.u, k), f: mix3(a.f, b.f, k), t: mix(a.t, b.t, k), h: Math.exp(mix(Math.log(a.h), Math.log(b.h), k)) };
}
const NEAR = 0.15;
const toCam = (c: Cam, q: V3): V3 => { const d = q.map((x, i) => x - c.p[i]); return [dot(d, c.r), dot(d, c.u), dot(d, c.f)]; };
const toUv = (c: Cam, v: V3): P2 => [0.5 + v[0] / v[2] / c.t / ASPECT / 2, 0.5 - v[1] / v[2] / c.t / 2];
/** 世界の点 → 画面(0〜1)。後ろにあれば null */
export function project(c: Cam, q: V3): P2 | null {
  const v = toCam(c, q);
  return v[2] < NEAR ? null : toUv(c, v);
}
/** 折れ線。カメラの後ろへ回る区間は切る */
export function projectLine(c: Cam, pts: V3[]): P2[][] {
  const out: P2[][] = [];
  let run: P2[] = [];
  for (let i = 0; i < pts.length - 1; i++) {
    let [a, b] = [toCam(c, pts[i]), toCam(c, pts[i + 1])];
    if (a[2] < NEAR && b[2] < NEAR) continue;
    const cut = (x: V3, y: V3) => mix3(x, y, (NEAR - x[2]) / (y[2] - x[2]));
    const [ca, cb] = [a[2] < NEAR, b[2] < NEAR];
    if (ca) a = cut(a, b);
    if (cb) b = cut(b, a);
    if (!run.length) run.push(toUv(c, a));
    run.push(toUv(c, b));
    if (cb) { out.push(run); run = []; }
  }
  if (run.length) out.push(run);
  return out;
}

const segments = (pts: V3[]) => pts.slice(1).map((p, i) => Math.hypot(...p.map((x, j) => x - pts[i][j])));
/** 折れ線の道のり（m） */
export const pathLength = (pts: V3[]) => segments(pts).reduce((a, b) => a + b, 0);

export function along(pts: V3[], t: number): V3 {
  const seg = segments(pts);
  let d = seg.reduce((a, b) => a + b, 0) * Math.min(1, Math.max(0, t));
  for (let i = 0; i < seg.length; i++) {
    if (d <= seg[i] || i === seg.length - 1) return mix3(pts[i], pts[i + 1], seg[i] ? Math.min(1, d / seg[i]) : 1);
    d -= seg[i];
  }
  return pts[0];
}

/** 連続カットの読み込み。圧縮のまま持ち、使う前後だけ展開する（スマホのメモリを食わない） */
export class Reel {
  private stills = new Map<string, HTMLImageElement>();
  private packs = new Map<Place, Blob[]>();
  private live = new Map<string, ImageBitmap | "wait">();
  private dead = false;
  constructor(private base: string, readonly size: "l" | "s") {}
  still(id: "all" | Place) {
    const img = new Image();
    img.src = `${this.base}${id}-${this.size}.webp`;
    return img.decode().then(() => { this.stills.set(id, img); });
  }
  async pack(place: Place) {
    const res = await fetch(`${this.base}${place}-${this.size}.bin`);
    if (!res.ok) throw new Error(`zoom pack ${res.status}`);
    const buf = await res.arrayBuffer();
    let at = 0;
    this.packs.set(place, data.packs[this.size][place].map((n) => new Blob([buf.slice(at, (at += n))], { type: "image/webp" })));
  }
  /** i 枚目の前後を展開しておき、遠いものは捨てる */
  warm(place: Place, i: number) {
    for (const [key, v] of this.live) {
      const [p, n] = key.split(":");
      if (v !== "wait" && (p !== place || Math.abs(+n - i) > 7)) { v.close(); this.live.delete(key); }
    }
    const blobs = this.packs.get(place);
    if (!blobs) return;
    for (let n = Math.max(1, i - 5); n <= Math.min(LAST - 1, i + 6); n++) {
      const key = `${place}:${n}`;
      if (this.live.has(key)) continue;
      this.live.set(key, "wait");
      createImageBitmap(blobs[n - 1]).then((b) => (this.dead ? b.close() : void this.live.set(key, b)), () => {}) /* 展開できない枚は、近い絵で補う */;
    }
  }
  /** その枚数の絵。まだなら一番近いもの（拡大縮小で合わせる） */
  get(place: Place, i: number): { img: CanvasImageSource; i: number } | null {
    for (let d = 0; d <= LAST; d++) for (const n of d ? [i - d, i + d] : [i]) {
      if (n < 0 || n > LAST) continue;
      const v = n === 0 ? this.stills.get("all") : n === LAST ? this.stills.get(place) : this.live.get(`${place}:${n}`);
      if (v && v !== "wait") return { img: v, i: n };
    }
    return null;
  }
  close() { this.dead = true; for (const v of this.live.values()) if (v !== "wait") v.close(); this.live.clear(); }
}

/** 今の倍率に合わせて連続カットを描く。隣り合う2枚を同じ大きさにそろえて重ねる */
export function paint(g: CanvasRenderingContext2D, reel: Reel, place: Place, t: number, w: number, h: number) {
  const x = Math.min(1, Math.max(0, t)) * LAST;
  const i = Math.floor(x + 1e-4);
  const k = x - i;
  reel.warm(place, i);
  const now = camAt(place, t);
  const one = (n: number, alpha: number) => {
    const s = reel.get(place, n);
    if (!s) return;
    const c = FR[place][s.i];
    // 寄り先の点を基準に、位置と倍率を合わせる
    const v0 = toCam(c, ANCHOR[place]);
    const v1 = toCam(now, ANCHOR[place]);
    const z = (c.t * v0[2]) / (now.t * v1[2]);
    const [a, b] = [toUv(c, v0), toUv(now, v1)];
    g.globalAlpha = alpha;
    g.drawImage(s.img, (b[0] - a[0] * z) * w, (b[1] - a[1] * z) * h, w * z, h * z);
  };
  one(i, 1);
  if (k > 0.02 && i < LAST) one(i + 1, k);
  g.globalAlpha = 1;
}

const ANCHOR: Record<Place, V3> = { user: data.points.user, dns: data.points.dns, web: data.points.web };
export const world = data as unknown as {
  inside: Record<Place, V3[]>;
  road: Record<"home" | "dns" | "web", V3[]>;
  screen: V3[];
  points: Record<Place | "userRest" | "block", V3>;
  floors: Record<Place, V3[]>;
};
