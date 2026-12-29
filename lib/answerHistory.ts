// 回答履歴の重複を取り除く（純関数・依存なし）。
//
// 同じ回答でも、端末は「…000Z」、DB は「…+00:00」と時刻の書き方が違う。文字のまま比べると
// 別の回答として2件残り、直近の正答率や回答数が狂うため、書き方をそろえてから比べる。

import type { UserAnswer } from "@/types";

/** 時刻を端末と同じ書き方（UTC・ミリ秒・Z）にそろえる。読めない値はそのまま返す。 */
export function normalizeAnsweredAt(value: string): string {
  const time = Date.parse(value);
  return Number.isFinite(time) ? new Date(time).toISOString() : value;
}

/**
 * 同じ問題・同じ時刻の回答を1件にまとめ、回答日時順に並べる。
 * 重なったときは端末で記録した方（解答時間などを持つ）を残す。
 * 直すところが無ければ同じ参照を返す。
 */
export function dedupeAnswers(answers: UserAnswer[]): UserAnswer[] {
  const seen = new Map<string, { answer: UserAnswer; fromDevice: boolean }>();
  let changed = false;
  for (const answer of answers) {
    const answeredAt = normalizeAnsweredAt(answer.answeredAt);
    const fromDevice = answeredAt === answer.answeredAt;
    const key = `${answer.questionId}@${answeredAt}`;
    const kept = seen.get(key);
    if (!fromDevice || kept) changed = true;
    if (kept && (kept.fromDevice || !fromDevice)) continue;
    seen.set(key, { answer: fromDevice ? answer : { ...answer, answeredAt }, fromDevice });
  }
  if (!changed) return answers;
  return sortAnswers([...seen.values()].map(({ answer }) => answer));
}

export function sortAnswers(answers: UserAnswer[]): UserAnswer[] {
  return [...answers].sort((a, b) => a.answeredAt.localeCompare(b.answeredAt));
}
