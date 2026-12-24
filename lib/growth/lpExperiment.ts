/**
 * LP（/lp）の3案の出し分け。
 *
 * - 振り分けは proxy.ts。初回に A/B/C を同じ確率で選び、Cookie で固定する（見るたびに変わらない）。
 * - URL は /lp のまま、内部だけ /lp/v/{a,b,c} を表示する（検索の正規URLは /lp のまま）。
 * - 計測は既存の public_funnel_events を使う（migration 不要）。/lp で案を見たとき、通常の view に
 *   加えて placement=lp_ab_{案} の view を1件送る。ref_path を /lp にして「サイト内の移動」扱いにし、
 *   集客分析の訪問数（ref_path is null）を増やさない。以後の行動は visitor_id で突き合わせる。
 * - Cookie も計測もアカウントとは結びつけない。
 *
 * やめるときは LP_EXPERIMENT_ENABLED を false にする（全員に従来の app/lp/page.tsx が出る）。
 */
export const LP_EXPERIMENT_ENABLED: boolean = true;

export const LP_VARIANTS = ["a", "b", "c"] as const;
export type LpVariant = (typeof LP_VARIANTS)[number];

export const LP_VARIANT_LABELS: Record<LpVariant, string> = {
  a: "A 赤ペンノート",
  b: "B モチットと一緒",
  c: "C 合格路線図",
};

export const LP_VARIANT_COOKIE = "fq_lp";
export const LP_VARIANT_MAX_AGE_SECONDS = 60 * 60 * 24 * 90;

export function parseLpVariant(value: string | null | undefined): LpVariant | null {
  return LP_VARIANTS.find((v) => v === value) ?? null;
}

/** random は [0, 1)。 */
export function pickLpVariant(random: number): LpVariant {
  return LP_VARIANTS[Math.min(LP_VARIANTS.length - 1, Math.floor(random * LP_VARIANTS.length))];
}

export function lpVariantPath(variant: LpVariant): string {
  return `/lp/v/${variant}`;
}

const EXPOSURE_PREFIX = "lp_ab_";

export function lpExposurePlacement(variant: LpVariant): string {
  return `${EXPOSURE_PREFIX}${variant}`;
}

export function variantFromExposure(placement: string | null): LpVariant | null {
  return placement?.startsWith(EXPOSURE_PREFIX) ? parseLpVariant(placement.slice(EXPOSURE_PREFIX.length)) : null;
}

// ---- 集計 ----

/** 案を見たあとの到達段階。どれも「人数」（visitor_id の重複なし）で数える。 */
export const LP_GOALS = ["trial_start", "login_start", "onboarding_complete"] as const;
export type LpGoal = (typeof LP_GOALS)[number];

export type LpEventRow = {
  event: string;
  placement: string | null;
  visitor_id: string | null;
  created_at: string;
};

export type LpVariantResult = { variant: LpVariant; visitors: number } & Record<LpGoal, number>;

export type LpExperimentReport = {
  results: LpVariantResult[];
  /** 全案がこの人数に届くまで、割合の差で勝敗を決めない。 */
  neededPerVariant: number;
  enough: boolean;
};

/**
 * 1案あたりに要る人数の目安。登録率 5% と 10% の差を、有意水準5%・検出力80%（両側・2案の比較）で
 * 見分けるのに約435人。差がこれより小さければ、もっと要る。
 */
export const LP_NEEDED_PER_VARIANT = 435;

export function buildLpExperimentReport(
  rows: readonly LpEventRow[],
  excludedVisitorIds: ReadonlySet<string> = new Set(),
): LpExperimentReport {
  // 最初に見た案をその人の案とする（Cookie を消した人が別の案を見ても、最初の案で数える）。
  const first = new Map<string, { variant: LpVariant; at: number }>();
  for (const r of rows) {
    const variant = r.event === "view" ? variantFromExposure(r.placement) : null;
    if (!variant || !r.visitor_id || excludedVisitorIds.has(r.visitor_id)) continue;
    const at = Date.parse(r.created_at);
    const known = first.get(r.visitor_id);
    if (!known || at < known.at) first.set(r.visitor_id, { variant, at });
  }

  const reached = new Map<LpGoal, Set<string>>(LP_GOALS.map((g) => [g, new Set<string>()]));
  for (const r of rows) {
    const goal = LP_GOALS.find((g) => g === r.event);
    const seen = r.visitor_id ? first.get(r.visitor_id) : undefined;
    if (!goal || !r.visitor_id || !seen || Date.parse(r.created_at) < seen.at) continue;
    reached.get(goal)!.add(r.visitor_id);
  }

  const results = LP_VARIANTS.map((variant): LpVariantResult => {
    const ids = [...first].filter(([, v]) => v.variant === variant).map(([id]) => id);
    const count = (goal: LpGoal) => ids.filter((id) => reached.get(goal)!.has(id)).length;
    return {
      variant,
      visitors: ids.length,
      trial_start: count("trial_start"),
      login_start: count("login_start"),
      onboarding_complete: count("onboarding_complete"),
    };
  });
  return {
    results,
    neededPerVariant: LP_NEEDED_PER_VARIANT,
    enough: results.every((r) => r.visitors >= LP_NEEDED_PER_VARIANT),
  };
}
