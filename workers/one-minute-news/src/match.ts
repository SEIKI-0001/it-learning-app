// 会社のタイプ（業種・従業員数・悩み）を受け取り、記事の順番と「御社ならどうする？」を決める。
// 文はすべて content.ts に書いた確認済みのもので、その場で作文はしない。

import {
  INDUSTRIES,
  SIZES,
  WORRIES,
  type Article,
  type Industry,
  type Size,
  type Verdict,
  type Worry,
} from "./content";

export type Profile = { industry: Industry; size: Size | ""; worry: Worry | "" };

const pick = <K extends string>(value: string | null, map: Record<K, unknown>): K | "" =>
  value !== null && Object.hasOwn(map, value) ? (value as K) : "";

/** URLの i・s・w から読む。知らない値は選ばなかったものとして扱う。 */
export const parseProfile = (params: URLSearchParams): Profile => ({
  industry: pick(params.get("i"), INDUSTRIES) || "all",
  size: pick(params.get("s"), SIZES),
  worry: pick(params.get("w"), WORRIES),
});

export const isBlank = (p: Profile) => p.industry === "all" && !p.size && !p.worry;

/** プロフィールを引き継ぐリンク。 */
export function withProfile(path: string, p: Profile): string {
  if (isBlank(p)) return path;
  const query = new URLSearchParams({ i: p.industry });
  if (p.size) query.set("s", p.size);
  if (p.worry) query.set("w", p.worry);
  return `${path}?${query}`;
}

/** 例：製造業・従業員20〜49人・悩みは人手不足 */
export const describe = (p: Profile) =>
  [
    p.industry !== "all" && INDUSTRIES[p.industry],
    p.size && `従業員${SIZES[p.size]}`,
    p.worry && `悩みは${WORRIES[p.worry]}`,
  ]
    .filter(Boolean)
    .join("・");

const isSmall = (size: Size) => size === "1" || size === "20";

/** 記事に出てくる会社と、業種・規模の両方が近いか。 */
export const isPeer = (a: Article, p: Profile) =>
  a.peer !== undefined && a.peer.industry === p.industry && a.peer.sizes.some((s) => s === p.size);

/** 選んだ悩みに関係し、動く余地もある記事か。様子見の記事は、悩みが合っても勧めない。 */
export const fitsWorry = (a: Article, p: Profile) =>
  p.worry !== "" && a.byWorry[p.worry] !== undefined && a.use[p.industry][0] !== "wait";

export function advise(a: Article, p: Profile): { verdict: Verdict; lines: { label: string; text: string }[] } {
  const [verdict, use] = a.use[p.industry];
  const lines = [{ label: verdict === "wait" ? "今は" : "まずは", text: use }];
  // 「様子見」と言いながら進め方を示すと矛盾するため、見立てだけを出す。
  if (verdict === "wait") return { verdict, lines };
  if (p.size) {
    lines.push({ label: "進め方", text: isSmall(p.size) ? a.bySize.small : a.bySize.large });
  }
  const worry = p.worry && a.byWorry[p.worry];
  if (p.worry && worry) lines.push({ label: `${WORRIES[p.worry]}には`, text: worry });
  return { verdict, lines };
}

const VERDICT_POINTS: Record<Verdict, number> = { now: 20, prep: 10, wait: 0 };

/** 一覧は見立てごとにまとめるため、見立ての強さを必ず優先する。その中では、悩みとの一致、似た会社の例の順。同点なら掲載順。 */
export function rank(articles: readonly Article[], p: Profile): Article[] {
  const score = (a: Article) =>
    VERDICT_POINTS[a.use[p.industry][0]] +
    (fitsWorry(a, p) ? 3 : 0) +
    (isPeer(a, p) ? 2 : 0);
  return [...articles].sort((a, b) => score(b) - score(a));
}
