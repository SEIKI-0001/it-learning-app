import { describe, expect, it } from "vitest";
import {
  buildReactionSpec,
  MAX_ARM_DEG,
  REACTION_TOTAL_MS,
  type ReactionMode,
  type ReactionTrack,
} from "@/components/mochit/mochitReactionAnimation";
import {
  MOCHIT_EVENT_REACTION_MS,
  MOCHIT_EVENT_TRIGGERS,
  MOCHIT_TRIGGER_EVENTS,
  type MochitEvent,
} from "@/components/mochit/mochitEvents";

// REACTION_TOTAL_MS に振り付けが定義されている全イベント（Step5 で wakeUp を追加）。
const EVENTS = Object.keys(REACTION_TOTAL_MS) as MochitEvent[];

const FULL: ReactionMode = { compact: false, reducedMotion: false };
const COMPACT: ReactionMode = { compact: true, reducedMotion: false };
const REDUCED: ReactionMode = { compact: false, reducedMotion: true };
const FLOATING = {
  profile: "floating",
  reducedMotion: false,
} as unknown as ReactionMode;

// 仕様レンジ（ms）。totalMsはこの範囲に収まる。
const SPEC_RANGE_MS: Partial<Record<MochitEvent, { min: number; max: number }>> = {
  correct: { min: 600, max: 900 },
  incorrect: { min: 700, max: 1200 },
  allCorrect: { min: 1000, max: 1500 },
  taskComplete: { min: 1200, max: 1800 },
  badgeEarned: { min: 1200, max: 1800 },
  checkpointClear: { min: 1800, max: 2800 },
  tap: { min: 400, max: 700 },
  encourage: { min: 0, max: 1000 },
  wakeUp: { min: 600, max: 800 },
  correctStreak: { min: 800, max: 1000 },
  focusComplete: { min: 1000, max: 1300 },
};

function offsetsOf(track: ReactionTrack): number[] {
  return track.keyframes.map((kf) => kf.offset as number);
}

function translateYPercentValues(track: ReactionTrack): number[] {
  return track.keyframes.map((kf) => {
    const match = String(kf.transform).match(/translateY\(([-\d.]+)%\)/);
    if (!match) throw new Error(`translateYが見つかりません: ${String(kf.transform)}`);
    return Number(match[1]);
  });
}

describe("buildReactionSpec: 時間", () => {
  it("totalMsは仕様レンジ内に収まる", () => {
    for (const event of EVENTS) {
      const { min, max } = SPEC_RANGE_MS[event]!;
      const totalMs = REACTION_TOTAL_MS[event]!;
      expect(totalMs).toBeGreaterThanOrEqual(min);
      expect(totalMs).toBeLessThanOrEqual(max);
    }
  });

  it("totalMsは優先度制御の占有時間（MOCHIT_EVENT_REACTION_MS）以下に収まる", () => {
    for (const event of EVENTS) {
      const totalMs = REACTION_TOTAL_MS[event]!;
      expect(totalMs).toBeLessThanOrEqual(MOCHIT_EVENT_REACTION_MS[event]);
    }
  });

  it("full/compact/reducedいずれのモードでもspec.totalMsはREACTION_TOTAL_MSと一致する", () => {
    for (const event of EVENTS) {
      for (const mode of [FULL, COMPACT, REDUCED]) {
        const spec = buildReactionSpec(event, mode);
        // wakeUp の reduced-motion だけは意図的に再生しない（目を即座に開くだけ）
        if (event === "wakeUp" && mode === REDUCED) {
          expect(spec).toBeNull();
          continue;
        }
        expect(spec).not.toBeNull();
        expect(spec!.totalMs).toBe(REACTION_TOTAL_MS[event]);
      }
    }
  });
});

describe("buildReactionSpec: キーフレーム整合", () => {
  it("全トラックのoffsetは0で始まり1で終わり単調非減少", () => {
    for (const event of EVENTS) {
      for (const mode of [FULL, COMPACT, REDUCED]) {
        const spec = buildReactionSpec(event, mode);
        if (!spec) continue;
        for (const track of spec.tracks) {
          const offsets = offsetsOf(track);
          expect(offsets[0]).toBe(0);
          expect(offsets[offsets.length - 1]).toBe(1);
          for (let i = 1; i < offsets.length; i++) {
            expect(offsets[i]).toBeGreaterThanOrEqual(offsets[i - 1]);
          }
        }
      }
    }
  });
});

describe("buildReactionSpec: 基底復帰（位置飛びなし）", () => {
  it("transformを持つトラックは最初と最後のtransformが同一（基底に戻る）", () => {
    for (const event of EVENTS) {
      for (const mode of [FULL, COMPACT]) {
        const spec = buildReactionSpec(event, mode);
        if (!spec) continue;
        for (const track of spec.tracks) {
          const first = track.keyframes[0];
          const last = track.keyframes[track.keyframes.length - 1];
          if (first.transform === undefined) continue;
          expect(String(last.transform)).toBe(String(first.transform));
        }
      }
    }
  });

  it("bodyトラックの基底はtranslateY(0%) rotate(0deg) scale(1, 1)", () => {
    for (const event of EVENTS) {
      for (const mode of [FULL, COMPACT]) {
        const spec = buildReactionSpec(event, mode);
        if (!spec) continue;
        const body = spec.tracks.find((t) => t.target === "body");
        if (!body) continue; // compact の wakeUp は体を動かさない
        expect(String(body.keyframes[0].transform)).toBe("translateY(0%) rotate(0deg) scale(1, 1)");
        expect(String(body.keyframes[body.keyframes.length - 1].transform)).toBe(
          "translateY(0%) rotate(0deg) scale(1, 1)",
        );
      }
    }
  });
});

describe("buildReactionSpec: 口の復帰", () => {
  it("mouthNeutralはoffset0/1でopacity1、変形口（Smile/Thinking/Open）はoffset0/1でopacity0", () => {
    for (const event of EVENTS) {
      for (const mode of [FULL, COMPACT, REDUCED]) {
        const spec = buildReactionSpec(event, mode);
        if (!spec) continue;
        for (const track of spec.tracks) {
          if (track.target === "mouthNeutral") {
            expect(track.keyframes[0].opacity).toBe(1);
            expect(track.keyframes[track.keyframes.length - 1].opacity).toBe(1);
          } else if (
            track.target === "mouthSmile" ||
            track.target === "mouthThinking" ||
            track.target === "mouthOpen"
          ) {
            expect(track.keyframes[0].opacity).toBe(0);
            expect(track.keyframes[track.keyframes.length - 1].opacity).toBe(0);
          }
        }
      }
    }
  });
});

describe("buildReactionSpec: Core発光", () => {
  it("coreGlowのopacityは全キーフレームで0〜1", () => {
    for (const event of EVENTS) {
      for (const mode of [FULL, COMPACT, REDUCED]) {
        const spec = buildReactionSpec(event, mode);
        if (!spec) continue;
        const glow = spec.tracks.find((t) => t.target === "coreGlow");
        if (!glow) continue;
        for (const kf of glow.keyframes) {
          expect(kf.opacity as number).toBeGreaterThanOrEqual(0);
          expect(kf.opacity as number).toBeLessThanOrEqual(1);
        }
      }
    }
  });

  it("incorrectにはcoreGlowトラックが無い（否定的でない＝無発光の設計）", () => {
    for (const mode of [FULL, COMPACT, REDUCED]) {
      const spec = buildReactionSpec("incorrect", mode)!;
      expect(spec.tracks.find((t) => t.target === "coreGlow")).toBeUndefined();
    }
  });
});

describe("buildReactionSpec: compact抑制", () => {
  it("compactのbody移動量はfullより小さく、3%以下（大ジャンプなし）", () => {
    for (const event of EVENTS) {
      const fullSpec = buildReactionSpec(event, FULL)!;
      const compactSpec = buildReactionSpec(event, COMPACT)!;
      const fullBody = fullSpec.tracks.find((t) => t.target === "body")!;
      const compactBody = compactSpec.tracks.find((t) => t.target === "body");
      if (!compactBody) continue; // compact の wakeUp は体を動かさない
      const fullMax = Math.max(...translateYPercentValues(fullBody).map(Math.abs));
      const compactMax = Math.max(...translateYPercentValues(compactBody).map(Math.abs));
      expect(compactMax).toBeLessThan(fullMax);
      expect(compactMax).toBeLessThanOrEqual(3);
    }
  });
});

describe("buildReactionSpec: floating強度", () => {
  it("correctのバウンドをcompactより強くfullの65%にする", () => {
    const fullBody = buildReactionSpec("correct", FULL)!.tracks.find(
      (track) => track.target === "body",
    )!;
    const compactBody = buildReactionSpec("correct", COMPACT)!.tracks.find(
      (track) => track.target === "body",
    )!;
    const floatingBody = buildReactionSpec("correct", FLOATING)!.tracks.find(
      (track) => track.target === "body",
    )!;

    const fullPeak = Math.min(...translateYPercentValues(fullBody));
    const compactPeak = Math.min(...translateYPercentValues(compactBody));
    const floatingPeak = Math.min(...translateYPercentValues(floatingBody));

    expect(floatingPeak).toBe(-2.08);
    expect(floatingPeak).toBeGreaterThan(fullPeak);
    expect(floatingPeak).toBeLessThan(compactPeak);
  });

  it("correctで笑顔・両腕・アンテナ・Core発光を同じ反応に含める", () => {
    const targets = buildReactionSpec("correct", FLOATING)!.tracks.map(
      (track) => track.target,
    );
    expect(targets).toContain("mouthSmile");
    expect(targets).toContain("armL");
    expect(targets).toContain("armR");
    expect(targets).toContain("antenna");
    expect(targets).toContain("coreGlow");
  });

  it("incorrectの傾き・視線・アンテナへfloating係数を適用する", () => {
    const spec = buildReactionSpec("incorrect", FLOATING)!;
    const body = spec.tracks.find((track) => track.target === "body")!;
    const gaze = spec.tracks.find((track) => track.target === "gaze")!;
    const antenna = spec.tracks.find((track) => track.target === "antenna")!;

    expect(String(body.keyframes[1].transform)).toContain("rotate(1.76deg)");
    expect(String(gaze.keyframes[1].transform)).toContain(
      "translate(7.2px, 2.7px)",
    );
    expect(String(antenna.keyframes[1].transform)).toContain("rotate(-2deg)");
  });
});

describe("buildReactionSpec: reduced-motion", () => {
  it("全トラックのキーフレームにtransformプロパティが存在しない（opacityのみ）", () => {
    for (const event of EVENTS) {
      const spec = buildReactionSpec(event, REDUCED);
      if (!spec) continue;
      for (const track of spec.tracks) {
        for (const kf of track.keyframes) {
          expect(kf.transform).toBeUndefined();
        }
      }
    }
  });

  it("coreGlowのピークは0.35以下", () => {
    for (const event of EVENTS) {
      const spec = buildReactionSpec(event, REDUCED);
      if (!spec) continue;
      const glow = spec.tracks.find((t) => t.target === "coreGlow");
      if (!glow) continue;
      const peak = Math.max(...glow.keyframes.map((kf) => kf.opacity as number));
      expect(peak).toBeLessThanOrEqual(0.35);
    }
  });

  it("incorrectのreducedにはcoreGlowが無い", () => {
    const spec = buildReactionSpec("incorrect", REDUCED)!;
    expect(spec.tracks.find((t) => t.target === "coreGlow")).toBeUndefined();
  });
});

describe("buildReactionSpec: checkpointClearのジャンプ", () => {
  it("bodyトラックの大ジャンプ（translateY<=-3%）は連続した1区間のみ（連続ジャンプなし）", () => {
    const spec = buildReactionSpec("checkpointClear", FULL)!;
    const body = spec.tracks.find((t) => t.target === "body")!;
    const jumpFlags = translateYPercentValues(body).map((y) => y <= -3);
    let regions = 0;
    let inRegion = false;
    for (const isJump of jumpFlags) {
      if (isJump && !inRegion) {
        regions += 1;
        inRegion = true;
      } else if (!isJump) {
        inRegion = false;
      }
    }
    expect(regions).toBe(1);
  });
});

describe("buildReactionSpec: wakeUp", () => {
  it("約0.6〜0.8秒の軽い反応（跳ね＋アンテナ）で、口は変えない", () => {
    const spec = buildReactionSpec("wakeUp", FULL)!;
    expect(spec.totalMs).toBeGreaterThanOrEqual(600);
    expect(spec.totalMs).toBeLessThanOrEqual(800);
    const targets = spec.tracks.map((t) => t.target);
    expect(targets).toContain("body");
    expect(targets).toContain("antenna");
    expect(targets.some((t) => t.startsWith("mouth"))).toBe(false);
    // 大げさな驚きにしない: 跳ねは translateY -2% 以内
    const body = spec.tracks.find((t) => t.target === "body")!;
    const ys = body.keyframes.map((kf) => Number(/translateY\((-?[\d.]+)%\)/.exec(String(kf.transform))![1]));
    expect(Math.min(...ys)).toBeGreaterThanOrEqual(-2);
  });

  it("reduced-motion では再生しない（目は即座に開くだけ）", () => {
    expect(buildReactionSpec("wakeUp", REDUCED)).toBeNull();
  });

  it("compact では体を動かさずアンテナだけ", () => {
    const spec = buildReactionSpec("wakeUp", COMPACT)!;
    expect(spec.tracks.map((t) => t.target)).toEqual(["antenna"]);
  });
});

describe("mochitEvents: 逆引きマップ", () => {
  it("MOCHIT_TRIGGER_EVENTS[MOCHIT_EVENT_TRIGGERS[event]] === eventが全イベントで成立", () => {
    for (const event of Object.keys(MOCHIT_EVENT_TRIGGERS) as MochitEvent[]) {
      expect(MOCHIT_TRIGGER_EVENTS[MOCHIT_EVENT_TRIGGERS[event]]).toBe(event);
    }
  });
});

describe("buildReactionSpec: 喜びの強さの序列（Step 8〜10）", () => {
  const peakJump = (event: MochitEvent) => {
    const body = buildReactionSpec(event, FULL)!.tracks.find((t) => t.target === "body")!;
    return -Math.min(...translateYPercentValues(body));
  };
  const peakArm = (event: MochitEvent) => {
    const arms = buildReactionSpec(event, FULL)!.tracks.filter((t) => t.target === "armL" || t.target === "armR");
    return Math.max(
      0,
      ...arms.flatMap((t) =>
        t.keyframes.map((kf) => Math.abs(Number(String(kf.transform).match(/rotate\(([-\d.]+)deg\)/)?.[1] ?? 0))),
      ),
    );
  };

  it("通常正解 < 連続正解 < 全問正解 < バッジ < チェックポイント の順にジャンプが高い", () => {
    const order: MochitEvent[] = ["correct", "correctStreak", "allCorrect", "badgeEarned", "checkpointClear"];
    const jumps = order.map(peakJump);
    for (let i = 1; i < jumps.length; i++) expect(jumps[i]).toBeGreaterThan(jumps[i - 1]);
  });

  it("連続正解は通常正解に腕の動きを足し、全問正解より腕を上げない", () => {
    expect(peakArm("correct")).toBe(0);
    expect(peakArm("correctStreak")).toBeGreaterThan(0);
    expect(peakArm("correctStreak")).toBeLessThan(peakArm("allCorrect"));
  });

  it("全問正解・チェックポイントでは腕を体の横より上へ上げ、どの強さでも上限を超えない", () => {
    expect(peakArm("allCorrect")).toBeGreaterThanOrEqual(60);
    expect(peakArm("checkpointClear")).toBeGreaterThanOrEqual(80);
    const lively = buildReactionSpec("checkpointClear", { ...FLOATING, lively: true })!;
    for (const t of lively.tracks.filter((x) => x.target === "armL" || x.target === "armR")) {
      for (const kf of t.keyframes) {
        const deg = Math.abs(Number(String(kf.transform).match(/rotate\(([-\d.]+)deg\)/)![1]));
        expect(deg).toBeLessThanOrEqual(MAX_ARM_DEG);
      }
    }
  });

  it("集中完了は小さな達成（taskComplete より低いジャンプ・優先度は checkpoint/badge/task より下）", () => {
    expect(peakJump("focusComplete")).toBeLessThan(peakJump("taskComplete"));
    expect(MOCHIT_EVENT_TRIGGERS.focusComplete).toBe("triggerFocusComplete");
    expect(MOCHIT_EVENT_TRIGGERS.correctStreak).toBe("triggerCorrectStreak");
  });
});
