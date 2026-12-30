// 回答の検証・保存・集計。

import {
  ARTICLES,
  FITS,
  INDUSTRIES,
  REASONS,
  ROLES,
  SIZES,
  WANTS,
  WORRIES,
  type Industry,
  type Size,
  type Worry,
} from "./content";
import type { D1 } from "./config";
import { isBlank } from "./match";

export const RETENTION_DAYS = 365;
const TEXT_MAX = 500;
const RID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

export type Answer = {
  fit: keyof typeof FITS | "";
  wants: (keyof typeof WANTS)[];
  note: string;
  copied: boolean;
  /** 記事を開いてから最初に答えるまでの秒数。 */
  sec: number;
};
export type ReaderResponse = {
  rid: string;
  industry: Industry;
  size: Size | "";
  worry: Worry | "";
  role: string;
  source: string;
  concern: string;
  reasons: (keyof typeof REASONS)[];
  opened: string[];
  answers: Record<string, Answer>;
};
export type StoredResponse = ReaderResponse & { updatedAt: string };

const isObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);
const text = (v: unknown) => (typeof v === "string" ? v.trim().slice(0, TEXT_MAX) : "");
const oneOf = (v: unknown, list: readonly string[]) =>
  typeof v === "string" && list.includes(v) ? v : "";
const keysIn = <K extends string>(v: unknown, map: Record<K, unknown>): K[] =>
  Array.isArray(v)
    ? (Object.keys(map) as K[]).filter((key) => v.includes(key))
    : [];

export const isRid = (v: unknown): v is string => typeof v === "string" && RID.test(v);

/** 受け取ったJSONを、知っている項目だけに絞る。会社のタイプも回答も無ければ null。 */
export function parseResponse(input: unknown): ReaderResponse | null {
  if (!isObject(input) || !isRid(input.rid)) return null;
  const given = isObject(input.answers) ? input.answers : {};
  const answers: Record<string, Answer> = {};
  for (const { id } of ARTICLES) {
    const a = Object.hasOwn(given, id) ? given[id] : null;
    if (!isObject(a)) continue;
    const answer: Answer = {
      fit: oneOf(a.fit, Object.keys(FITS)) as Answer["fit"],
      wants: keysIn(a.wants, WANTS),
      note: text(a.note),
      copied: a.copied === true,
      sec:
        typeof a.sec === "number" && Number.isFinite(a.sec)
          ? Math.min(600, Math.max(0, Math.round(a.sec)))
          : 0,
    };
    if (answer.fit || answer.wants.length || answer.note || answer.copied) answers[id] = answer;
  }
  const reasons = keysIn(input.reasons, REASONS);
  const concern = text(input.concern);
  const response: ReaderResponse = {
    rid: input.rid,
    industry: (oneOf(input.industry, Object.keys(INDUSTRIES)) || "all") as Industry,
    size: oneOf(input.size, Object.keys(SIZES)) as Size | "",
    worry: oneOf(input.worry, Object.keys(WORRIES)) as Worry | "",
    role: oneOf(input.role, ROLES),
    source:
      typeof input.source === "string" && /^[a-z0-9-]{1,20}$/.test(input.source)
        ? input.source
        : "",
    concern,
    reasons,
    opened: ARTICLES.map((a) => a.id).filter(
      (id) => Array.isArray(input.opened) && input.opened.includes(id),
    ),
    answers,
  };
  return hasAnswered(response) || !isBlank(response) ? response : null;
}

/** 会社のタイプを選んだだけでなく、質問に1つでも答えた人か。 */
export const hasAnswered = (r: ReaderResponse) =>
  Object.keys(r.answers).length > 0 || r.reasons.length > 0 || r.concern !== "";

export async function saveResponse(db: D1, r: ReaderResponse, now: Date): Promise<void> {
  const at = now.toISOString();
  await db
    .prepare(
      `INSERT INTO responses
         (rid, industry, size, worry, role, source, concern, reasons, opened, answers, created_at, updated_at)
       VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?11)
       ON CONFLICT (rid) DO UPDATE SET
         industry = excluded.industry, size = excluded.size, worry = excluded.worry,
         role = excluded.role,
         concern = excluded.concern, reasons = excluded.reasons, opened = excluded.opened,
         answers = excluded.answers, updated_at = excluded.updated_at`,
    )
    .bind(
      r.rid,
      r.industry,
      r.size,
      r.worry,
      r.role,
      r.source,
      r.concern,
      JSON.stringify(r.reasons),
      JSON.stringify(r.opened),
      JSON.stringify(r.answers),
      at,
    )
    .run();
}

export async function deleteResponse(db: D1, rid: string): Promise<void> {
  await db.prepare("DELETE FROM responses WHERE rid = ?1").bind(rid).run();
}

export async function deleteExpired(db: D1, now: Date): Promise<number> {
  const limit = new Date(now.getTime() - RETENTION_DAYS * 86_400_000).toISOString();
  const result = await db.prepare("DELETE FROM responses WHERE updated_at < ?1").bind(limit).run();
  return result.meta.changes;
}

type Row = Record<
  | "rid"
  | "industry"
  | "size"
  | "worry"
  | "role"
  | "source"
  | "concern"
  | "reasons"
  | "opened"
  | "answers"
  | "updated_at",
  string
>;

/** 集計に使う上限。新しい順に読む。 */
export const LIST_MAX = 5000;

export async function listResponses(db: D1): Promise<StoredResponse[]> {
  const { results } = await db
    .prepare(`SELECT * FROM responses ORDER BY updated_at DESC LIMIT ${LIST_MAX}`)
    .all<Row>();
  return results.map((row) => ({
    rid: row.rid,
    industry: row.industry as Industry,
    size: row.size as Size | "",
    worry: row.worry as Worry | "",
    role: row.role,
    source: row.source,
    concern: row.concern,
    reasons: JSON.parse(row.reasons),
    opened: JSON.parse(row.opened),
    answers: JSON.parse(row.answers),
    updatedAt: row.updated_at,
  }));
}

export const percent = (part: number, whole: number) =>
  whole ? Math.round((part / whole) * 100) : 0;

/** 質問に答えた人がこの人数そろうまで、仮説の判定はしない。 */
export const MIN_READERS = 15;

/** 市場調査で立てた5つの仮説を、いまの回答で答え合わせする。 */
export function summarize(all: readonly StoredResponse[]) {
  // 会社のタイプを選んだだけの人を分母に入れると、仮説の割合が低く出てしまう。
  const list = all.filter(hasAnswered);
  const people = list.length;
  const answers = list.flatMap((r) =>
    Object.entries(r.answers).map(([id, answer]) => ({ id, ...answer })),
  );
  const rated = answers.filter((a) => a.fit);
  const share = (test: (r: StoredResponse) => boolean) => percent(list.filter(test).length, people);
  const anyAnswer = (r: StoredResponse, test: (a: Answer) => boolean) =>
    Object.values(r.answers).some(test);
  const wanted = (key: keyof typeof WANTS) => (r: StoredResponse) =>
    anyAnswer(r, (a) => a.wants.includes(key));
  const go = percent(rated.filter((a) => a.fit === "go").length, rated.length);

  const overseas = new Set(ARTICLES.filter((a) => a.place).map((a) => a.id));
  const tally = (test: (a: { id: string }) => boolean) => {
    const mine = rated.filter(test);
    const count = (fit: Answer["fit"]) => mine.filter((a) => a.fit === fit).length;
    return { go: count("go"), mind: count("mind"), no: count("no"), total: mine.length };
  };

  const hypotheses = [
    ["自社への当てはめが一番の価値", "記事への評価のうち「動けそう」が40%以上", go, 40],
    [
      "今動くべきかの判断を求めている",
      "期待に「今動くべきか判断したい」を選んだ人が30%以上",
      share((r) => r.reasons.includes("judge")),
      30,
    ],
    ["足りないのは最初の一歩", "「最初の一歩」を選んだ人が50%以上", share(wanted("start")), 50],
    ["同業の事例があれば動く", "「同業の事例」を選んだ人が50%以上", share(wanted("case")), 50],
    [
      "会議で使える言葉がほしい",
      "「一言」をコピーした人が20%以上",
      share((r) => anyAnswer(r, (a) => a.copied)),
      20,
    ],
  ] as const;

  return {
    /** 会社のタイプを1つでも選んだ人。 */
    chose: all.filter((r) => !isBlank(r)).length,
    /** 質問に1つでも答えた人。 */
    people,
    rated: rated.length,
    go,
    hypotheses: hypotheses.map(([title, rule, value, target]) => ({
      title,
      rule,
      value,
      verdict: people < MIN_READERS ? "まだ判定しない" : value >= target ? "支持された" : "見直す",
    })),
    topics: ARTICLES.map((article) => ({
      title: article.title,
      ...tally((a) => a.id === article.id),
    })),
    regions: [
      { title: "国内の記事", ...tally((a) => !overseas.has(a.id)) },
      { title: "海外の記事", ...tally((a) => overseas.has(a.id)) },
    ],
    worries: (Object.keys(WORRIES) as Worry[])
      .map((key) => ({ label: WORRIES[key], count: all.filter((r) => r.worry === key).length }))
      .sort((a, b) => b.count - a.count),
    industries: (Object.keys(INDUSTRIES) as Industry[])
      .filter((key) => key !== "all")
      .map((key) => ({
        label: INDUSTRIES[key],
        count: all.filter((r) => r.industry === key).length,
      }))
      .sort((a, b) => b.count - a.count),
    sizes: (Object.keys(SIZES) as Size[]).map((key) => ({
      label: SIZES[key],
      count: all.filter((r) => r.size === key).length,
    })),
    wants: (Object.keys(WANTS) as (keyof typeof WANTS)[])
      .map((key) => ({ label: WANTS[key], count: list.filter(wanted(key)).length }))
      .sort((a, b) => b.count - a.count),
    reasons: (Object.keys(REASONS) as (keyof typeof REASONS)[])
      .map((key) => ({
        label: REASONS[key],
        count: list.filter((r) => r.reasons.includes(key)).length,
      }))
      .sort((a, b) => b.count - a.count),
  };
}

/** 表計算ソフトが式として実行しないよう、記号で始まる値は文字列にする。 */
function csvCell(value: unknown): string {
  const raw = String(value ?? "");
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function toCsv(list: readonly StoredResponse[]): string {
  const head = [
    "日時",
    "業種",
    "従業員数",
    "一番の悩み",
    "立場",
    "経路",
    "期待",
    "悩み（自由記入）",
    "国内・海外",
    "記事",
    "評価",
    "足りないもの",
    "もっと知りたいこと",
    "一言をコピー",
    "秒数",
  ];
  const rows = list.flatMap((r) => {
    const person = [
      r.updatedAt,
      INDUSTRIES[r.industry],
      r.size && SIZES[r.size],
      r.worry && WORRIES[r.worry],
      r.role,
      r.source,
      r.reasons.map((key) => REASONS[key]).join("・"),
      r.concern,
    ];
    const entries = Object.entries(r.answers);
    if (!entries.length) return [[...person, "", "", "", "", "", "", ""]];
    return entries.map(([id, a]) => {
      const article = ARTICLES.find((item) => item.id === id);
      return [
        ...person,
        article ? (article.place ? "海外" : "国内") : "",
        article?.title ?? id,
        a.fit ? FITS[a.fit] : "",
        a.wants.map((key) => WANTS[key]).join("・"),
        a.note,
        a.copied ? "はい" : "",
        a.sec,
      ];
    });
  });
  // 先頭のBOMは、Excel が UTF-8 と判定するために要る。
  return "\uFEFF" + [head, ...rows].map((row) => row.map(csvCell).join(",")).join("\r\n");
}
