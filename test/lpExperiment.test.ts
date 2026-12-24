import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { proxy } from "@/proxy";
import { splitDays } from "@/app/lp/v/c/ExamLine";
import { parseFunnelInput } from "@/lib/growth/funnel";
import {
  LP_NEEDED_PER_VARIANT,
  LP_VARIANTS,
  buildLpExperimentReport,
  lpExposurePlacement,
  pickLpVariant,
  type LpEventRow,
} from "@/lib/growth/lpExperiment";

const rewriteOf = (res: Response) => res.headers.get("x-middleware-rewrite");

describe("LP の3案の振り分け", () => {
  beforeEach(() => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://example.supabase.co");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "anon-key");
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it("乱数を3等分し、端の値でも必ずどれかの案になる", () => {
    expect([0, 0.33, 0.34, 0.66, 0.67, 0.999999, 1].map(pickLpVariant)).toEqual(["a", "a", "b", "b", "c", "c", "c"]);
  });

  it("初回は案を選んで Cookie に覚え、クエリは保ったまま中身だけ差し替える", async () => {
    vi.spyOn(Math, "random").mockReturnValue(0.5);
    const res = await proxy(new NextRequest("https://example.test/lp?utm_source=x"));

    expect(rewriteOf(res)).toBe("https://example.test/lp/v/b?utm_source=x");
    expect(res.headers.get("location")).toBeNull();
    expect(res.headers.get("cache-control")).toBe("private, no-store");
    const cookie = res.headers.get("set-cookie")!;
    expect(cookie).toMatch(/fq_lp=b/);
    expect(cookie).toMatch(/HttpOnly/i);
    expect(cookie).toMatch(/Secure/i);
  });

  it("2回目からは同じ案を出し、Cookie は書き直さない", async () => {
    vi.spyOn(Math, "random").mockReturnValue(0);
    const res = await proxy(new NextRequest("https://example.test/lp", { headers: { cookie: "fq_lp=c" } }));

    expect(rewriteOf(res)).toBe("https://example.test/lp/v/c");
    expect(res.headers.get("set-cookie")).toBeNull();
  });

  it("壊れた Cookie は選び直す", async () => {
    vi.spyOn(Math, "random").mockReturnValue(0);
    const res = await proxy(new NextRequest("https://example.test/lp", { headers: { cookie: "fq_lp=../admin" } }));

    expect(rewriteOf(res)).toBe("https://example.test/lp/v/a");
    expect(res.headers.get("set-cookie")).toMatch(/fq_lp=a/);
  });

  it("/lp 以外（体験・別LP・案の直接表示）は差し替えない", async () => {
    for (const path of ["/lp/try", "/lp/lab", "/lp/v/a", "/guide"]) {
      const res = await proxy(new NextRequest(`https://example.test${path}`));
      expect(rewriteOf(res)).toBeNull();
      expect(res.headers.get("set-cookie")).toBeNull();
    }
  });
});

describe("LP の3案の集計", () => {
  const row = (event: string, visitor_id: string | null, minute: number, placement: string | null = null): LpEventRow => ({
    event,
    visitor_id,
    placement,
    created_at: new Date(Date.UTC(2026, 11, 24, 0, minute)).toISOString(),
  });
  const of = (rows: LpEventRow[], excluded?: Set<string>) =>
    Object.fromEntries(buildLpExperimentReport(rows, excluded).results.map((r) => [r.variant, r]));

  it("計測 API の検証を通る形で、サイト内の移動として送る（訪問数を増やさない）", () => {
    for (const v of LP_VARIANTS) {
      expect(
        parseFunnelInput({ event: "view", path: "/lp", placement: lpExposurePlacement(v), refPath: "/lp" }),
      ).toMatchObject({ placement: `lp_ab_${v}`, refPath: "/lp" });
    }
  });

  it("最初に見た案に、見たあとの行動だけを人数で数える", () => {
    const r = of([
      row("login_start", "early", 0),
      row("view", "early", 1, "lp_ab_a"),
      row("view", "u1", 1, "lp_ab_a"),
      row("trial_start", "u1", 2),
      row("trial_start", "u1", 3),
      row("view", "u1", 4, "lp_ab_b"),
      row("login_start", "u1", 5),
      row("view", "u2", 1, "lp_ab_c"),
      row("onboarding_complete", "u2", 9),
      row("login_start", "stranger", 5),
      row("view", null, 5, "lp_ab_b"),
      row("view", "u3", 5, "xpost_123"),
    ]);
    expect(r.a).toEqual({ variant: "a", visitors: 2, trial_start: 1, login_start: 1, onboarding_complete: 0 });
    expect(r.b.visitors).toBe(0);
    expect(r.c).toEqual({ variant: "c", visitors: 1, trial_start: 0, login_start: 0, onboarding_complete: 1 });
  });

  it("運営の端末を除き、全案が目安の人数に届くまで判定しない", () => {
    expect(of([row("view", "staff", 0, "lp_ab_a")], new Set(["staff"])).a.visitors).toBe(0);
    const people = (v: string, n: number) =>
      Array.from({ length: n }, (_, i) => row("view", `${v}${i}`, 0, `lp_ab_${v}`));
    const full = [...people("a", LP_NEEDED_PER_VARIANT), ...people("b", LP_NEEDED_PER_VARIANT)];
    expect(buildLpExperimentReport([...full, ...people("c", 3)]).enough).toBe(false);
    expect(buildLpExperimentReport([...full, ...people("c", LP_NEEDED_PER_VARIANT)]).enough).toBe(true);
  });
});

it("案Cの逆算は、どの日数でも合計が試験日までの日数に合う", () => {
  for (let d = 21; d <= 180; d += 1) {
    const s = splitDays(d);
    expect(s.learn + s.exam + s.finish).toBe(d);
    expect(Math.min(s.learn, s.exam, s.finish)).toBeGreaterThan(0);
  }
});
