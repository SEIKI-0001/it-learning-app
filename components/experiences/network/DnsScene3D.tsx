"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useInView } from "../scene3d/parts";
import type { NodeState } from "./NetworkSceneBase";
import type { CapsuleKind, CapsuleStop, DnsSceneProps, NetworkNodeId } from "./dnsTypes";
import { DnsLookupTable } from "./DnsLookupTable";
import styles from "./dnsdiorama.module.css";
import tagStyles from "../netdev/netdev3d.module.css";
import capStyles from "../scene3d/caption.module.css";
import { along, ASPECT, camAt, paint, pathLength, project, projectLine, Reel, world, type P2, type Place, type V3 } from "./zoomView";

// IPアドレス・DNS の図解の「ひと続きのズーム」版。
// 街の全体（マクロ）と部屋の中（ミクロ）は同じ1つのモデル。データが動くと、カメラが「引く → 街を渡る → 寄る」と途切れずに動く。

const REQUEST = "#3b82f6";
const RESPONSE = "#10b981";
const BLOCKED = "#e11d48";
const COLOR: Record<CapsuleKind, string> = { input: "#64748b", query: "#2563eb", response: "#059669", connect: "#2563eb", connected: "#2563eb", page: "#059669", timeout: "#e11d48" };
const NAME: Record<NetworkNodeId, string> = { user: "あなた", dns: "DNSサーバ", web: "Webサーバ" };
const STATUS_WORD: Partial<Record<NodeState, string>> = { error: "応答なし", disabled: "未接続" };
const PLACES: Place[] = ["user", "dns", "web"];
// 暗い帯の上でも線が見えるよう、ブラウザ任せにせず線とつまみを描く（指で押せる高さは 44px）
const ZOOM_BAR = "h-11 min-w-0 flex-1 cursor-pointer appearance-none bg-transparent [&::-moz-range-thumb]:h-5 [&::-moz-range-thumb]:w-5 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-0 [&::-moz-range-thumb]:bg-amber-400 [&::-moz-range-track]:h-1.5 [&::-moz-range-track]:rounded-full [&::-moz-range-track]:bg-slate-500 [&::-webkit-slider-runnable-track]:h-1.5 [&::-webkit-slider-runnable-track]:rounded-full [&::-webkit-slider-runnable-track]:bg-slate-500 [&::-webkit-slider-thumb]:-mt-[7px] [&::-webkit-slider-thumb]:h-5 [&::-webkit-slider-thumb]:w-5 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-amber-400";
const rev = <T,>(a: T[]) => [...a].reverse();
const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));

/** カメラ：どの場所へ向かう線の、どこにいるか（0=街の全体 / 1=手元） */
type View = { place: Place; t: number };
/** カメラの1区間。zoom は寄り具合の始めと終わり */
type Cut = { place: Place; zoom: [number, number]; dur: number };
/** 台本。光は light の道のり全体を dur 秒かけて同じ速さで進み、カメラは cuts の順に動く */
type Script = { light: V3[]; dur: number; cuts: Cut[] };

// 人の目で追える速さ。光は、室内でも道でも、どの建物の間でも同じ速さで進む（模型の中の m/秒）
const SPEED = 3.9;
// 寄る・引くにかける秒数。サーバ側は、光が建物に近づいてから寄る（早いと光が画面の外に出る）
const ZOOM: Record<Place, number> = { user: 2.4, dns: 2, web: 2 };
const INTRO_LOOK = 1.8;
const INTRO_ZOOM = 2.6;

/** 0→1 を等しい速さで進む。急に動き出したり止まったりしないよう、両端の soft の割合だけなめらかにする */
const glide = (x: number, soft: number) => {
  const k = clamp(x, 0, 1);
  const v = 1 / (1 - soft);
  return k < soft ? (v * k * k) / (2 * soft) : k > 1 - soft ? 1 - (v * (1 - k) ** 2) / (2 * soft) : v * (k - soft / 2);
};

function script(stop: CapsuleStop, finale: boolean): Script {
  const { inside: WAY, road: R, points: P } = world;
  const go = (a: Place, b: Place): Script => {
    const server = (a === "user" ? b : a) as "dns" | "web";
    const there = [...WAY.user, ...R.home, ...R[server], ...WAY[server]];
    const dur = pathLength(there) / SPEED;
    return {
      light: a === "user" ? there : rev(there),
      dur,
      cuts: [
        { place: a, zoom: [1, 0], dur: ZOOM[a] },
        { place: b, zoom: [0, 0], dur: dur - ZOOM[a] - ZOOM[b] },
        { place: b, zoom: [0, 1], dur: ZOOM[b] },
      ],
    };
  };
  const stay = (place: Place, at: V3): Script => ({ light: [at, at], dur: 0, cuts: [{ place, zoom: [1, 1], dur: 0 }] });
  if (finale) return { light: [P.userRest, P.userRest], dur: 5.8, cuts: [{ place: "user", zoom: [1, 1], dur: 3.4 }, { place: "user", zoom: [1, 0], dur: 2.4 }] };
  switch (stop) {
    case "dnsIn": return go("user", "dns");
    case "userIn": return go("dns", "user");
    case "webIn": return go("user", "web");
    case "pageIn": return go("web", "user");
    case "dnsBlocked": {
      const light = [...WAY.user, ...R.home, P.block];
      const dur = pathLength(light) / SPEED;
      return { light, dur, cuts: [{ place: "user", zoom: [1, 0], dur: ZOOM.user }, { place: "user", zoom: [0, 0], dur: dur - ZOOM.user }] };
    }
    case "dnsOut": return stay("dns", WAY.dns[WAY.dns.length - 1]);
    case "pageOut": return stay("web", WAY.web[WAY.web.length - 1]);
    default: return stay("user", P.userRest);
  }
}

export default function DnsScene3D({ nodes, lanes, capsule, showBrowser = false, outage, reducedMotion, inspectOpen, onInspect, forward, caption = null, lookup = null, onBusy }: DnsSceneProps) {
  const wrap = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const cap = useRef<HTMLDivElement>(null);
  const bubble = useRef<HTMLDivElement>(null);
  const slider = useRef<HTMLInputElement>(null);
  const tags = useRef<Partial<Record<Place, HTMLButtonElement | null>>>({});
  const reel = useRef<Reel | null>(null);
  const visible = useInView(wrap);
  const [size, setSize] = useState<P2>([0, 0]);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  if (failed) throw new Error("zoom images failed to load"); // 元と同じ 2.5D の代替図へ

  const stop = capsule?.stop ?? "input";
  const play = useMemo(() => script(stop, showBrowser), [stop, showBrowser]);
  const total = play.dur;
  const end = play.cuts[play.cuts.length - 1];
  const travel = forward && !reducedMotion && total > 0;
  // 最後の場面へ飛んだときは、表示されたページが見える手元で止める
  const restT = showBrowser && !travel ? 1 : end.zoom[1];
  const [landed, setLanded] = useState<Script | null>(null);
  const [intro, setIntro] = useState(!reducedMotion);
  const arrived = !travel || landed === play;
  const showIntro = intro && stop === "input" && !outage;
  const view = useRef<View>({ place: "user", t: reducedMotion ? 1 : 0 });
  /** 学習者が自分で動かしたズーム。場面が進むと元の台本へ戻る */
  const [own, setOwn] = useState<{ scene: string; to: View } | null>(null);
  const scene = `${stop}|${caption?.id ?? ""}|${capsule?.tag ?? ""}`;
  const manual = own?.scene === scene && arrived ? own.to : null;
  const [near, setNear] = useState<Place | null>(null);

  const settled = arrived && ready && !showIntro;
  useEffect(() => { onBusy?.(!settled); }, [onBusy, settled, scene]);
  useEffect(() => () => onBusy?.(false), [onBusy]);

  useLayoutEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const read = () => setSize([el.clientWidth, el.clientHeight]);
    read();
    const ro = new ResizeObserver(read);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    const px = (wrap.current?.clientWidth ?? 640) * Math.min(2, window.devicePixelRatio || 1);
    const r = new Reel("/models/dns-zoom/", px > 800 ? "l" : "s");
    reel.current = r;
    let on = true;
    // まず全体と自宅。サーバ側は、その後に続けて読む
    Promise.all([r.still("all"), r.still("user"), r.pack("user")])
      .then(() => { if (on) setReady(true); return Promise.all([r.still("dns"), r.pack("dns")]); })
      .then(() => Promise.all([r.still("web"), r.pack("web")]))
      .catch(() => on && setFailed(true));
    return () => { on = false; r.close(); };
  }, []);

  const active = (id: keyof typeof lanes) => lanes[id] === "active";
  const down = nodes.dns === "error";
  const done = showBrowser && arrived;
  const tone = (go: boolean, back: boolean, blocked: boolean) => (go ? { c: REQUEST, back: false, blocked: false } : back ? { c: RESPONSE, back: true, blocked: false } : blocked ? { c: BLOCKED, back: false, blocked: true } : null);
  const tones = {
    home: tone(active("query") || active("web") || down, active("response") || active("page") || done, false),
    dns: tone(active("query"), active("response") || done, lanes.query === "blocked" || lanes.response === "blocked"),
    web: tone(active("web"), active("page") || done, lanes.web === "blocked" || lanes.page === "blocked"),
  };
  const color = capsule ? COLOR[capsule.kind] : REQUEST;
  // 描画ループから読む最新の値
  const live = { tones, nodes, down, color, caption, capsule, showPage: showBrowser, manual, showIntro, arrived };
  const liveRef = useRef(live);
  useLayoutEffect(() => { liveRef.current = live; });

  useEffect(() => {
    const [w, h] = size;
    const cv = canvas.current;
    const g = cv?.getContext("2d");
    if (!w || !ready || !cv || !g || !reel.current) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.width = Math.round(w * dpr);
    cv.height = Math.round(h * dpr);
    const H = w / ASPECT;
    const oy = (h - H) / 2; // 幅いっぱい・縦は中央でそろえる
    const px = (p: P2): P2 => [p[0] * w, p[1] * H + oy];
    let id = 0;
    let last = 0;
    let clock = travel ? 0 : total;
    let introAt = 0;
    let told = !travel;
    let nearNow: Place | null | undefined;
    if (!travel && !liveRef.current.showIntro) view.current = { place: end.place, t: restT };

    const draw = (now: number) => {
      id = requestAnimationFrame(draw);
      const L = liveRef.current;
      const dt = last ? Math.min(1, (now - last) / 1000) : 0; // 実時間で進める。遅い端末では、遅れずにコマが減る
      last = now;
      if (!visible) return;
      const V = view.current;
      let light = play.light[play.light.length - 1];
      if (L.showIntro) {
        // 始まりは街の全体。少し見せてから自宅へ寄る
        introAt += dt;
        V.place = "user";
        V.t = glide((introAt - INTRO_LOOK) / INTRO_ZOOM, 0.25);
        if (introAt >= INTRO_LOOK + INTRO_ZOOM) setIntro(false);
      } else if (clock < total) {
        clock = Math.min(total, clock + dt);
        let c = clock;
        let i = 0;
        while (i < play.cuts.length - 1 && c > play.cuts[i].dur) c -= play.cuts[i++].dur;
        const cut = play.cuts[i];
        V.place = cut.place;
        V.t = cut.zoom[0] + (cut.zoom[1] - cut.zoom[0]) * glide(cut.dur ? c / cut.dur : 1, 0.25);
        light = along(play.light, glide(clock / total, 0.06));
      } else {
        if (!told) { told = true; setLanded(play); }
        const to = L.manual ?? { place: end.place, t: restT };
        // 別の建物へは、いったん全体に引いてから寄る
        const goal = to.place === V.place ? to.t : 0;
        const d = goal - V.t;
        V.t = reducedMotion ? goal : Math.abs(d) < 0.002 ? goal : V.t + Math.sign(d) * Math.min(Math.abs(d), Math.max(0.0015, Math.min(0.55 * dt, Math.abs(d) * 4 * dt)));
        if (V.t < 0.002 && to.place !== V.place) V.place = to.place;
      }
      const { place, t } = V;
      const cam = camAt(place, t);
      const at = (q: V3) => { const p = project(cam, q); return p && px(p); };

      g.setTransform(dpr, 0, 0, dpr, 0, oy * dpr);
      paint(g, reel.current!, place, t, w, H);
      g.setTransform(dpr, 0, 0, dpr, 0, 0);

      // 引いているとき：関係のない所を暗くし、働いている建物だけを残す
      const far = clamp(1 - t * 2.2, 0, 1);
      const box = (n: Place) => { const f = world.floors[n]; return [f[0], f[1], [f[1][0], f[1][1], 2.6], [f[2][0], f[2][1], 2.7], [f[3][0], f[3][1], 2.7], [f[0][0], f[0][1], 2.6]]; };
      if (far > 0) {
        const shape = (n: Place) => { const p = box(n).map(at); if (p.every(Boolean)) { p.forEach((q, i) => (i ? g.lineTo(q![0], q![1]) : g.moveTo(q![0], q![1]))); g.closePath(); } };
        g.globalAlpha = far;
        g.beginPath();
        g.rect(0, 0, w, h);
        for (const n of PLACES) if (L.nodes[n] === "active" || L.nodes[n] === "sending" || L.nodes[n] === "error" || (L.showPage && L.arrived)) shape(n);
        g.fillStyle = "rgba(10,18,34,.42)";
        g.fill("evenodd");
        for (const n of PLACES) if (L.nodes[n] !== "idle" && L.nodes[n] !== "disabled") {
          const bad = L.nodes[n] === "error";
          g.beginPath();
          shape(n);
          if (bad) { g.fillStyle = "rgba(225,29,72,.42)"; g.fill(); }
          g.strokeStyle = bad ? BLOCKED : n === "web" ? RESPONSE : REQUEST;
          g.lineWidth = Math.max(2, w * 0.005);
          g.lineJoin = "round";
          g.stroke();
        }
        g.globalAlpha = 1;
      }

      // 回線：同じ線が、引けば街の道に、寄れば部屋のケーブルに見える
      const flow = reducedMotion ? 0 : now * 0.03;
      const lane = (pts: V3[], o: typeof L.tones.home, alpha: number) => {
        if (!o || alpha <= 0.01) return;
        const lw = clamp((0.05 / cam.h) * H, 2, 5);
        for (const run of projectLine(cam, pts)) {
          g.beginPath();
          run.map(px).forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
          g.lineJoin = g.lineCap = "round";
          g.strokeStyle = o.c;
          g.setLineDash([]);
          g.globalAlpha = 0.32 * alpha; g.lineWidth = lw * 2.8; g.stroke();
          g.globalAlpha = alpha; g.lineWidth = lw; if (o.blocked) g.setLineDash([1, lw * 2.6]); g.stroke();
          if (!o.blocked) { g.strokeStyle = "#fff"; g.lineWidth = lw * 0.5; g.setLineDash([1, 11]); g.lineDashOffset = (o.back ? 1 : -1) * flow; g.stroke(); }
        }
        g.setLineDash([]);
        g.globalAlpha = 1;
      };
      // 寄っている間は、その部屋の外の線を壁ごしに見せない
      const out = clamp(1.6 - t * 2.4, 0, 1);
      const inn = (n: Place) => (n === place ? 1 : out);
      lane(world.inside.user, L.tones.home, inn("user"));
      lane(world.road.home, L.tones.home, out);
      lane(L.tones.dns?.blocked ? [world.points.block, ...world.road.dns.slice(1)] : world.road.dns, L.tones.dns, out);
      lane(world.road.web, L.tones.web, out);
      lane(world.inside.dns, L.tones.dns, inn("dns"));
      lane(world.inside.web, L.tones.web, inn("web"));

      // PC の画面（十分に寄ってから中身を出す）
      if (place === "user" && t > 0.8) {
        const s = world.screen.map(at);
        if (s.every(Boolean)) {
          const [a, b, , d] = s as P2[];
          g.save();
          g.globalAlpha = clamp((t - 0.8) / 0.12, 0, 1);
          g.transform((b[0] - a[0]) / 160, (b[1] - a[1]) / 160, (d[0] - a[0]) / 90, (d[1] - a[1]) / 90, a[0], a[1]);
          g.fillStyle = "#f8fafc"; g.fillRect(0, 0, 160, 90);
          g.fillStyle = "#cfd6e1"; g.fillRect(0, 0, 160, 19);
          g.fillStyle = "#fff"; g.fillRect(8, 4, 144, 11);
          g.fillStyle = "#0f172a"; g.font = "700 9px ui-monospace,Menlo,monospace"; g.fillText("example.com", 13, 12.8);
          if (L.showPage) { g.fillStyle = "#3b82f6"; g.fillRect(12, 27, 136, 24); g.fillStyle = "#0f172a"; g.font = "800 11px sans-serif"; g.fillText("Example Domain", 12, 65); g.fillStyle = "#94a3b8"; g.fillRect(12, 72, 136, 4); g.fillRect(12, 80, 90, 4); }
          else if (L.down) { g.fillStyle = "#be123c"; for (const i of [0, 1, 2]) { g.beginPath(); g.arc(68 + i * 12, 52, 3.5, 0, 7); g.fill(); } }
          g.restore();
        }
      }

      // 寄っているときは、光がその部屋にあるときだけ見せる（壁ごしに別の部屋の光を出さない）
      const fl = world.floors[place];
      const here = light[0] > fl[0][0] - 0.3 && light[0] < fl[1][0] + 0.3 && light[1] > fl[0][1] - 1.5 && light[1] < fl[2][1] + 0.3;
      const dot = L.capsule && (t < 0.5 || here) ? at(light) : null;
      if (dot) {
        const r = clamp((0.045 / cam.h) * H, 6, 9);
        g.fillStyle = L.color; g.globalAlpha = 0.35; g.beginPath(); g.arc(dot[0], dot[1], r * 2.1, 0, 7); g.fill();
        g.globalAlpha = 1; g.beginPath(); g.arc(dot[0], dot[1], r, 0, 7); g.fill(); g.strokeStyle = "#fff"; g.lineWidth = 2.5; g.stroke();
      }
      const el = wrap.current!;
      el.dataset.zoom = t.toFixed(3);
      el.dataset.place = place;
      el.dataset.at = light.map((x) => x.toFixed(3)).join(",");
      el.dataset.light = dot ? dot.map(Math.round).join(",") : "";

      // データの札は最下段で光を追う
      const card = cap.current;
      if (card) {
        const [cw, ch] = [card.offsetWidth, card.offsetHeight];
        const x = clamp((dot?.[0] ?? w / 2) - cw / 2, 8, w - cw - 8);
        card.style.transform = `translate(${x.toFixed(1)}px, ${(h - ch - 8).toFixed(1)}px)`;
        card.style.visibility = "visible";
      }
      // 名前の札：引いていれば建物の手前、寄っていればその部屋の名前だけを左上に
      const top = bubble.current ? bubble.current.offsetTop + bubble.current.offsetHeight + 6 : 8;
      const close = t > 0.55;
      for (const n of PLACES) {
        const tag = tags.current[n];
        if (!tag) continue;
        const show = !close || n === place;
        tag.style.visibility = show ? "visible" : "hidden";
        if (!show) continue;
        const f = world.floors[n];
        const q = at([(f[0][0] + f[1][0]) / 2, f[0][1], 0]);
        const [tw, th] = [tag.offsetWidth, tag.offsetHeight];
        const [x, y] = close || !q ? [8, top] : [clamp(q[0] - tw / 2, 6, w - tw - 6), clamp(q[1] - th / 2, top, h - th - 66)];
        tag.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
      }
      const nn = close ? place : null;
      if (nn !== nearNow) { nearNow = nn; setNear(nn); }
      if (slider.current && document.activeElement !== slider.current) slider.current.value = String(Math.round(t * 100));
    };
    id = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(id);
  }, [play, end, travel, total, restT, size, ready, visible, reducedMotion]);

  const zoomTo = (t: number, place: Place = view.current.place) => { if (arrived) { setIntro(false); setOwn({ scene, to: { place, t: clamp(t, 0, 1) } }); } };
  // ピンチ（タッチ2本指・トラックパッド）
  const pinch = useRef(0);
  const zoomRef = useRef(zoomTo);
  useLayoutEffect(() => { zoomRef.current = zoomTo; });
  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const wheel = (e: WheelEvent) => { if (!e.ctrlKey) return; e.preventDefault(); zoomRef.current(view.current.t - e.deltaY * 0.012); };
    const gap = (e: TouchEvent) => Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
    const start = (e: TouchEvent) => { if (e.touches.length === 2) pinch.current = gap(e); };
    const move = (e: TouchEvent) => { if (e.touches.length !== 2 || !pinch.current) return; e.preventDefault(); const d = gap(e); zoomRef.current(view.current.t + Math.log(d / pinch.current) * 0.9); pinch.current = d; };
    el.addEventListener("wheel", wheel, { passive: false });
    el.addEventListener("touchstart", start, { passive: true });
    el.addEventListener("touchmove", move, { passive: false });
    return () => { el.removeEventListener("wheel", wheel); el.removeEventListener("touchstart", start); el.removeEventListener("touchmove", move); };
  }, []);

  return (
    <div data-light-island className="w-full overflow-hidden rounded-2xl" data-testid="zoom-frame">
    <div
      ref={wrap}
      className="relative aspect-[4/3] w-full overflow-hidden bg-[#d9d8d4] sm:aspect-[16/11]"
      style={{ touchAction: "pan-x pan-y" }}
      data-testid="network-scene"
      data-scene="zoom"
      data-arrived={settled ? "true" : "false"}
      data-outage={outage ? "true" : "false"}
      data-reduced-motion={reducedMotion ? "true" : "false"}
      role="group"
      aria-label="自宅、DNSサーバ、Webサーバがある1つの街の模型。全体から部屋の中まで続けて拡大できる"
    >
      <canvas ref={canvas} className="absolute inset-0 h-full w-full" aria-hidden />
      <div className="pointer-events-none absolute inset-0">
        {PLACES.map((n) => (
          <button key={n} type="button" ref={(e) => { tags.current[n] = e; }} onClick={() => zoomTo(near ? 0 : 1, n)} aria-label={near ? "街の全体を見る" : `${NAME[n]}に寄る`} className="pointer-events-auto absolute left-0 top-0 cursor-pointer" style={{ visibility: "hidden" }}>
            <span className={tagStyles.tag} style={{ position: "static", transform: "none", background: nodes[n] === "error" ? "#be123c" : "rgba(15,23,42,.84)" }} data-node-label={n} data-state={nodes[n]}>
              {NAME[n]}
              {STATUS_WORD[nodes[n]] && <span className="ml-1 text-rose-200">{STATUS_WORD[nodes[n]]}</span>}
            </span>
          </button>
        ))}
        {/* 対応表が出ている間は、同じ中身の札を重ねない */}
        {capsule && !(lookup && arrived) && (
          <div ref={cap} className="absolute left-0 top-0" style={{ visibility: "hidden" }}>
            <button type="button" onClick={onInspect} aria-expanded={inspectOpen} aria-label="流れているデータの中身を見る" className={`pointer-events-auto ${styles.capsule}`} data-capsule-kind={capsule.kind}>
              <span className={styles.capsuleTag}>{capsule.tag}</span>
              <span className={styles.capsulePayload}>{capsule.payload}</span>
            </button>
          </div>
        )}
        {lookup && arrived && (
          <div className="absolute bottom-2 right-2"><DnsLookupTable state={lookup} /></div>
        )}
        {caption && (
            <div ref={bubble} className="absolute left-2 top-2 max-w-[80%]">
              <p key={caption.id} className={capStyles.caption} data-tone={caption.tone === "danger" ? "danger" : undefined} data-target={caption.focus} data-testid="network-scene-caption" role="status">{caption.text}</p>
            </div>
        )}
      </div>
    </div>
      {/* ズーム：いつでも自分で「全体 ⇄ 手元」を行き来できる。絵や札を隠さないよう、画面の外に置く */}
      <div className="flex items-center gap-1 bg-slate-900 px-2 text-white" data-zoom-control="">
        <button type="button" className="min-h-11 min-w-11 rounded-md text-[12px] font-extrabold" onClick={() => zoomTo(0)}>全体</button>
        <input ref={slider} type="range" min={0} max={100} defaultValue={0} aria-label="ズーム（全体から手元まで）" onChange={(e) => zoomTo(+e.target.value / 100)} onPointerUp={(e) => e.currentTarget.blur()} className={ZOOM_BAR} />
        <button type="button" className="min-h-11 min-w-11 rounded-md text-[12px] font-extrabold" onClick={() => zoomTo(1)}>手元</button>
      </div>
    </div>
  );
}
