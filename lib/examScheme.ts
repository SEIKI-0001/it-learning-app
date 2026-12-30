// 試験日から、現行試験と新試験（2027年4月から）のどちらに向けて学ぶかを決める（純関数）。
// 画面と学習計画では、まだ使っていない。新試験の教材がそろってから切り替える。

import { ipaCategories2027, isAddedFor2027, type IpaCategory2027 } from "@/data/ipaSyllabus2027";
import { EXAM_REFORM } from "@/lib/examReform";

export type ExamScheme = "current" | "2027";

/**
 * どちらの試験に向けた学習か。日付はローカル日付 "YYYY-MM-DD"。
 * 試験日が無い人は、今日受けるとしたらどちらかで決める。
 */
export function examSchemeFor(examDate: string | null | undefined, today: string): ExamScheme {
  return (examDate || today) >= EXAM_REFORM.newSchemeStart ? "2027" : "current";
}

const CATEGORY_BY_TOPIC = new Map<string, IpaCategory2027>(
  ipaCategories2027.flatMap((category) => category.topicIds.map((id) => [id, category] as const)),
);

/** そのテーマが主に対応する、新試験の中分類。対応を決めていないテーマは undefined。 */
export function category2027Of(topicId: string): IpaCategory2027 | undefined {
  return CATEGORY_BY_TOPIC.get(topicId);
}

/**
 * そのテーマが試験の出題範囲に入るか。
 * 現行試験では、新試験のために追加したテーマだけを外す。
 * 新試験では、対応を決めていないテーマも外さない（黙って計画から消えないように）。
 */
export function isTopicInScheme(topicId: string, scheme: ExamScheme): boolean {
  if (scheme === "current") return !isAddedFor2027(topicId);
  return category2027Of(topicId)?.coverage !== "out-of-scope";
}
