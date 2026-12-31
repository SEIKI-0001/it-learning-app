import { describe, expect, it } from "vitest";
import {
  canNudge,
  lessonNudge,
  NUDGE_LIMITS,
  stuckNudge,
  teachNudge,
  todayNudge,
  type MochitNudgeRecord,
} from "@/components/mochit/mochitNudges";
import type { MochitTodaySnapshot } from "@/lib/mochitAi/types";

const record = (over: Partial<MochitNudgeRecord> = {}): MochitNudgeRecord => ({
  date: "2026-12-31", keys: [], closes: 0, lastAt: 0, ...over,
});
const NOW = 1_800_000_000_000;

describe("todayNudge", () => {
  const today = (state: "now" | "done"): MochitTodaySnapshot => ({
    date: "2026-12-31",
    tasks: [{ title: "DNS", kind: "new", minutes: 10, state }],
  });

  it("画面が決めた次の1件を、時間帯のあいさつと一緒に伝える", () => {
    expect(todayNudge(today("now"), 8)?.text).toBe("おはよう！まずは「DNS」からいこうか。");
    expect(todayNudge(today("now"), 13)?.text).toContain("こんにちは");
    expect(todayNudge(today("now"), 1)?.text).toContain("こんばんは");
  });

  it("次にやるものが分からない・もう終わっているときは話しかけない", () => {
    expect(todayNudge(null, 8)).toBeNull();
    expect(todayNudge(today("done"), 8)).toBeNull();
  });
});

describe("canNudge（言いすぎない）", () => {
  it("同じ話は1日1回。レッスンが違えば別の話", () => {
    const seen = record({ keys: ["lesson:a"] });
    expect(canNudge(seen, lessonNudge("a"), NOW)).toBe(false);
    expect(canNudge(seen, lessonNudge("b"), NOW)).toBe(true);
  });

  it("画面を開いただけの声かけは間隔を空け、まちがい続き・学び終わりはすぐ話す", () => {
    const recent = record({ keys: ["today"], lastAt: NOW - 1_000 });
    expect(canNudge(recent, lessonNudge("a"), NOW)).toBe(false);
    expect(canNudge(recent, stuckNudge("a"), NOW)).toBe(true);
    expect(canNudge(recent, teachNudge("a"), NOW)).toBe(true);
  });

  it("何度も閉じられた日と、1日の上限に達した日は話しかけない", () => {
    expect(canNudge(record({ closes: NUDGE_LIMITS.closesPerDay }), stuckNudge("a"), NOW)).toBe(false);
    const keys = Array.from({ length: NUDGE_LIMITS.perDay }, (_, i) => `lesson:${i}`);
    expect(canNudge(record({ keys }), stuckNudge("a"), NOW)).toBe(false);
  });
});
