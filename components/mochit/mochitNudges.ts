// モチットからの声かけ（返事ができる吹き出し）。
//
// 正誤への一言リアクション（floatingMochitMessages）と違い、返事のボタンが付き、押すと会話が始まる。
// ここは「いつ・何を言うか」「言いすぎないための記録」だけを持つ。描画は FloatingMochit、
// きっかけの監視は MochitNudger が受け持つ。
//   - セリフは定型文。LLM は返事が来てから初めて呼ぶ。
//   - 同じ話は1日1回。閉じられたら控える（NUDGE_LIMITS）。
//   - 事実（タスク名）は画面が公開したものだけを使い、推測では話さない。

import type { MochitIntent, MochitTalk, MochitTodaySnapshot } from "@/lib/mochitAi/types";
import { teachTalk } from "@/lib/mochitAi/talk";

export type MochitNudgeKind = "today" | "progress" | "lesson" | "stuck" | "teach";

export type MochitNudgeReply = { label: string } & (
  | { send: { message: string; intent: MochitIntent }; talk?: undefined }
  | { talk: MochitTalk; send?: undefined }
);

export type MochitNudge = {
  kind: MochitNudgeKind;
  /** 1日1回の判定に使う。レッスン関連はトピックごとに分ける。 */
  key: string;
  text: string;
  replies: readonly MochitNudgeReply[];
};

export const NUDGE_LIMITS = {
  perDay: 8,
  /** この回数だけ閉じられたら、その日はもう声をかけない。 */
  closesPerDay: 2,
  /** 画面を開いたことへの声かけは、前の声かけからこれだけ空ける。 */
  arrivalGapMs: 120_000,
} as const;

function greeting(hour: number): string {
  if (hour >= 4 && hour < 11) return "おはよう！";
  if (hour >= 11 && hour < 18) return "こんにちは！";
  return "こんばんは！";
}

/** 今日のページ。次にやるものが無ければ（終わっていれば）声をかけない。完了後は振り返りの誘いがある。 */
export function todayNudge(today: MochitTodaySnapshot | null, hour: number): MochitNudge | null {
  const next = today?.tasks.find((task) => task.state === "now");
  if (!next) return null;
  return {
    kind: "today",
    key: "today",
    text: `${greeting(hour)}まずは「${next.title}」からいこうか。`,
    replies: [
      { label: "どうしてそれから？", send: { message: "今日はどうしてそれから始めるといいの？", intent: "today" } },
      { label: "今日は疲れてる…", send: { message: "今日はちょっと疲れてる。どうしたらいい？", intent: "today" } },
    ],
  };
}

export function progressNudge(): MochitNudge {
  return {
    kind: "progress",
    key: "progress",
    text: "数字がいっぱいだよね。いっしょに見てみる？",
    replies: [
      { label: "ざっくり教えて", send: { message: "今の実力をざっくり教えて", intent: "status" } },
      { label: "次は何を伸ばす？", send: { message: "次に伸ばすといいところを教えて", intent: "status" } },
    ],
  };
}

export function lessonNudge(topicId: string): MochitNudge {
  return {
    kind: "lesson",
    key: `lesson:${topicId}`,
    text: "ここまでで、もやっとしたところはある？",
    replies: [
      { label: "たとえ話で教えて", send: { message: "身近なものにたとえて説明して", intent: "learn" } },
      { label: "もっと簡単に", send: { message: "この内容をもっと簡単に説明して", intent: "learn" } },
    ],
  };
}

/** 続けてまちがえたとき。表示中の（回答済みの）問題について話す。 */
export function stuckNudge(topicId: string): MochitNudge {
  return {
    kind: "stuck",
    key: `stuck:${topicId}`,
    text: "ここ、まぎらわしいよね。どこで迷ったか、いっしょに見てみない？",
    replies: [
      { label: "いっしょに見る", send: { message: "この問題は、どこで迷いやすいの？", intent: "question" } },
      { label: "簡単に説明して", send: { message: "もっと簡単に説明して", intent: "question" } },
    ],
  };
}

export function teachNudge(topicId: string): MochitNudge {
  return {
    kind: "teach",
    key: `teach:${topicId}`,
    text: "おつかれさま！いま覚えたこと、ぼくにも教えてくれる？",
    replies: [{ label: "教えてあげる", talk: teachTalk(topicId) }],
  };
}

// ---------------------------------------------------------------------------
// 言いすぎないための記録（端末ごと・その日の分だけ）
// ---------------------------------------------------------------------------

export type MochitNudgeRecord = { date: string; keys: string[]; closes: number; lastAt: number };

const STORAGE_KEY = "fequest:mochitNudges:v1";

const emptyRecord = (date: string): MochitNudgeRecord => ({ date, keys: [], closes: 0, lastAt: 0 });
// 保存が使えない環境でも、開いている間は言いすぎないように覚えておく
let volatileRecord: MochitNudgeRecord | null = null;

export function canNudge(record: MochitNudgeRecord, nudge: MochitNudge, now: number): boolean {
  if (record.closes >= NUDGE_LIMITS.closesPerDay) return false;
  if (record.keys.length >= NUDGE_LIMITS.perDay || record.keys.includes(nudge.key)) return false;
  // 続けてまちがえた・学び終えたは、その場で言わないと意味がないので間隔を空けない
  if (nudge.kind === "stuck" || nudge.kind === "teach") return true;
  return now - record.lastAt >= NUDGE_LIMITS.arrivalGapMs;
}

export function loadNudgeRecord(date: string): MochitNudgeRecord {
  try {
    const parsed = JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? "null") as Partial<MochitNudgeRecord> | null;
    if (parsed?.date === date && Array.isArray(parsed.keys)) {
      return {
        date,
        keys: parsed.keys.filter((key): key is string => typeof key === "string"),
        closes: Number(parsed.closes) || 0,
        lastAt: Number(parsed.lastAt) || 0,
      };
    }
  } catch {
    // 壊れた記録は無かったものとして扱う
  }
  return volatileRecord?.date === date ? volatileRecord : emptyRecord(date);
}

function saveNudgeRecord(record: MochitNudgeRecord) {
  volatileRecord = record;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(record));
  } catch {
    // volatileRecord で足りる
  }
}

export function recordNudgeShown(date: string, key: string, now: number) {
  const record = loadNudgeRecord(date);
  saveNudgeRecord({ ...record, keys: [...record.keys, key], lastAt: now });
}

export function recordNudgeClosed(date: string) {
  const record = loadNudgeRecord(date);
  saveNudgeRecord({ ...record, closes: record.closes + 1 });
}

// ---------------------------------------------------------------------------
// いま出している声かけ（MochitNudger → FloatingMochit）
// ---------------------------------------------------------------------------

let current: MochitNudge | null = null;
const listeners = new Set<() => void>();

export function subscribeMochitNudge(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getMochitNudge(): MochitNudge | null {
  return current;
}

export function setMochitNudge(nudge: MochitNudge | null) {
  if (current === nudge) return;
  current = nudge;
  for (const listener of listeners) listener();
}

export function resetMochitNudgesForTest() {
  volatileRecord = null;
  setMochitNudge(null);
}
