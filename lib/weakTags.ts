// 苦手タグ（weakTags）の計算（純関数・依存なし）。
//
// 「過去に一度でも間違えたタグ」ではなく「いちばん新しい回答が不正解のタグ」を苦手とする。
// 学習完了・総まとめ・模試・公式過去問・突破試験のすべてがこの1つの定義を使う
// （以前は試験系だけが前者で、克服した苦手が試験を受けるたびに戻っていた）。

import type { UserAnswer } from "@/types";

function latestResultByTag(answers: UserAnswer[]): Map<string, boolean> {
  const latest = new Map<string, boolean>();
  for (const answer of answers) latest.set(answer.tag, answer.isCorrect);
  return latest;
}

/** 回答履歴（古い順）から、まだ解消していない苦手タグを求める。 */
export function unresolvedWeakTags(answers: UserAnswer[]): string[] {
  return [...latestResultByTag(answers)].filter(([, correct]) => !correct).map(([tag]) => tag);
}

/** 保存済みの苦手タグから、最新の回答が正解になったものを外す（回答履歴が無いタグは残す）。 */
export function dropResolvedWeakTags(tags: string[], answers: UserAnswer[]): string[] {
  const latest = latestResultByTag(answers);
  return tags.filter((tag) => latest.get(tag) !== true);
}
