// 今日の学習量の配分（純粋関数）。
//
// 1日の量を「新規 40%・公式過去問 25%・残りを復習」に分ける。優先度の高い順に詰めるだけだと、
// 期限切れの復習だけで1日が埋まり、新規と過去問が何週間も止まるため（test/planSimulation.test.ts）。
//   - 何を選ぶかは学習キュー（lib/learningLoop）の優先度のまま。並べるときは復習・新規・過去問を
//     1件ずつ交互にする（orderToday）。途中で切り上げても、どれかが止まらないようにするため
//   - アプリ順・参考書順で同じ配分を使う。新規は並びを飛ばさず、入らなければそこで止める
//   - 今日すでに終えた分は差し引く（終えるたびに次が足されて、1日が終わらなくなるのを防ぐ）

import type { TodaysLearningQueueItem, UserAnswer, UserProgress } from "@/types";
import type { TopicSummary } from "@/types/content";
import { BOOK_NEW_SHARE } from "@/lib/bookStudyPlan";
import { REVIEW_TOPIC_MINUTES } from "@/lib/learningLoop";
import { isOfficialQuestionId } from "@/lib/pastExam/officialHistory";
import { EXAM_SHARE, MINUTES_PER_QUESTION } from "@/lib/pastExam/kakomonRules";

/** 新規に残す割合。参考書順の予定日の計算（lib/bookStudyPlan）と同じ値。 */
export const NEW_SHARE = BOOK_NEW_SHARE;
/** 公式過去問は1セット単位なので、枠をこの倍率まで超えてよい。 */
const EXAM_SHARE_TOLERANCE = 1.25;
/** 新規1件＋過去問1件＋復習1件が1日の量のこの倍率を超える日は、新規の日と過去問の日を交互にする。 */
const TIGHT_DAY_RATIO = 1.25;
/** これ未満の量（「5分」を選んだ日）は、期限切れの復習があれば復習だけにする。 */
const REVIEW_ONLY_BELOW_MINUTES = 10;

/** 今日これだけ解答していれば、そのトピックの復習を1件終えたとみなす。 */
const REVIEW_MIN_ANSWERS = 3;

export type SpentToday = { learn: number; review: number; exam: number };

const NOTHING_SPENT: SpentToday = { learn: 0, review: 0, exam: 0 };

function dayStart(now: Date): Date {
  return new Date(now.getFullYear(), now.getMonth(), now.getDate());
}

/** そのトピックを今日より前から学んでいるか（今日の取り組みが新規か復習かの判定）。 */
export function learnedBeforeToday(
  topicId: string,
  completedTopics: string[],
  answers: UserAnswer[],
  now: Date,
): boolean {
  if (!completedTopics.includes(topicId)) return false;
  const start = dayStart(now).getTime();
  const own = answers.filter((a) => a.topicId === topicId && !isOfficialQuestionId(a.questionId));
  return own.length === 0 || own.some((a) => Date.parse(a.answeredAt) < start);
}

/** 今日すでに終えた分（分）。回答履歴から見積もる。 */
export function spentToday(
  progress: UserProgress,
  answers: UserAnswer[],
  topics: TopicSummary[],
  now: Date,
): SpentToday {
  const start = dayStart(now).getTime();
  const today = answers.filter((a) => {
    const at = Date.parse(a.answeredAt);
    return at >= start && at <= now.getTime();
  });
  if (today.length === 0) return NOTHING_SPENT;
  const minutesById = new Map(topics.map((topic) => [topic.id, topic.estimatedMinutes]));
  const countByTopic = new Map<string, number>();
  let examQuestions = 0;
  for (const answer of today) {
    if (isOfficialQuestionId(answer.questionId)) examQuestions += 1;
    else if (answer.topicId) countByTopic.set(answer.topicId, (countByTopic.get(answer.topicId) ?? 0) + 1);
  }
  let learn = 0;
  let review = 0;
  for (const [topicId, count] of countByTopic) {
    const learnedToday = progress.completedTopics.includes(topicId)
      && !learnedBeforeToday(topicId, progress.completedTopics, answers, now);
    if (learnedToday) learn += minutesById.get(topicId) ?? 0;
    // 総まとめ試験などで1〜2問触れただけのトピックを、まるごと1件の復習に数えない。
    else review += count >= REVIEW_MIN_ANSWERS ? REVIEW_TOPIC_MINUTES : count;
  }
  return { learn, review, exam: Math.round(examQuestions * MINUTES_PER_QUESTION) };
}

/** 新規の日と過去問の日を交互にするための、ローカル日付の偶奇。 */
function isExamDay(now: Date): boolean {
  return Math.floor(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 86_400_000) % 2 === 1;
}

/** キューから今日の分を選ぶ。返すのは選んだ候補の id と、その合計（分）。 */
export function allocateToday(input: {
  /** 優先度順の学習キュー。 */
  ranked: TodaysLearningQueueItem[];
  budget: number;
  now: Date;
  spent?: SpentToday;
  /**
   * 今日すでに Today に出したトピック。1件終えると優先度が動き、残りが別のトピックに
   * 差し替わって1日の量が膨らむため、出したものを先に選ぶ。
   */
  offeredTopicIds?: string[];
}): { chosen: Set<string>; used: number } {
  const { ranked, budget, now } = input;
  const spent = input.spent ?? NOTHING_SPENT;
  const spentTotal = spent.learn + spent.review + spent.exam;
  const offered = new Set(input.offeredTopicIds ?? []);
  const offeredFirst = (list: TodaysLearningQueueItem[]) => [
    ...list.filter((c) => offered.has(c.topicId!)),
    ...list.filter((c) => !offered.has(c.topicId!)),
  ];
  const news = offeredFirst(ranked.filter((c) => c.topicId && c.kind === "new_topic"));
  const reviews = offeredFirst(
    ranked.filter((c) => c.topicId && !c.activity && c.kind !== "new_topic"),
  );
  const exams = ranked.filter((c) => c.activity && c.activity.kind !== "vocab");
  const vocab = ranked.filter((c) => c.activity?.kind === "vocab");

  const chosen = new Set<string>();
  let used = 0;
  const take = (candidate: TodaysLearningQueueItem) => {
    chosen.add(candidate.id);
    used += candidate.estimatedMinutes;
  };
  const room = () => budget - spentTotal - used;
  const fits = (candidate: TodaysLearningQueueItem) => candidate.estimatedMinutes <= room();
  if (room() <= 0) return { chosen, used };

  // 1) 期限切れの復習は、量が少ない日でも最低1件
  if (reviews[0] && spent.review === 0) take(reviews[0]);
  const reviewOnly = budget < REVIEW_ONLY_BELOW_MINUTES && (chosen.size > 0 || spent.review > 0);

  const newNeed = spent.learn || (news[0]?.estimatedMinutes ?? 0);
  const examNeed = spent.exam || (exams[0]?.estimatedMinutes ?? 0);
  const tight = newNeed > 0 && examNeed > 0
    && newNeed + examNeed + REVIEW_TOPIC_MINUTES > budget * TIGHT_DAY_RATIO;

  // 2) 新規。1件目は枠を超えても入れる（1日の量が少ないと、教材1件が枠より長いため）
  if (!reviewOnly && !(tight && isExamDay(now))) {
    let minutes = spent.learn;
    for (const candidate of news) {
      if (minutes > 0 && minutes + candidate.estimatedMinutes > budget * NEW_SHARE) break;
      take(candidate);
      minutes += candidate.estimatedMinutes;
    }
  }
  // 3) 公式過去問（誤答の解き直し → 演習）
  if (!reviewOnly && !(tight && !isExamDay(now))) {
    let minutes = spent.exam;
    for (const candidate of exams) {
      if (minutes > 0
        && minutes + candidate.estimatedMinutes > budget * EXAM_SHARE * EXAM_SHARE_TOLERANCE) break;
      take(candidate);
      minutes += candidate.estimatedMinutes;
    }
  }
  // 4) 短い用語タスク → 残りは復習 → まだ余れば新規を進める
  for (const candidate of vocab) if (chosen.size === 0 || fits(candidate)) take(candidate);
  for (const candidate of reviews) if (!chosen.has(candidate.id) && fits(candidate)) take(candidate);
  for (const candidate of news) {
    if (chosen.has(candidate.id)) continue;
    if (!fits(candidate)) break;
    take(candidate);
  }
  return { chosen, used };
}

/**
 * 選んだ候補を、画面に並べる順にする。復習 → 新規 → 公式過去問を1件ずつ繰り返す。
 *
 * 優先度の順のままだと期限切れの復習が先に固まる。1日の量は試験日から逆算して増えるので、
 * 申告した時間で切り上げる人は毎日復習だけで終わり、新規と過去問が進まない（test/planSimulation.test.ts）。
 * 全部終える人には、同じ日に同じ内容を学ぶので影響しない。
 *   - 同じ種類の中はキューの順のまま（期限の古い順・アプリ順／参考書順）
 *   - 関連用語はそのトピックの直後、ほかの単語学習は最後
 */
export function orderToday(chosen: TodaysLearningQueueItem[]): TodaysLearningQueueItem[] {
  const vocab = chosen.filter((c) => c.activity?.kind === "vocab");
  const exams = chosen.filter((c) => c.activity && c.activity.kind !== "vocab");
  const news = chosen.filter((c) => !c.activity && c.kind === "new_topic");
  const reviews = chosen.filter((c) => !c.activity && c.kind !== "new_topic");

  const mixed: TodaysLearningQueueItem[] = [];
  for (let i = 0; i < Math.max(reviews.length, news.length, exams.length); i += 1) {
    for (const group of [reviews, news, exams]) if (group[i]) mixed.push(group[i]);
  }
  const placed = new Set<string>();
  const ordered = mixed.flatMap((item) => {
    const related = vocab.filter((v) => item.topicId && v.activity?.anchorTopicId === item.topicId);
    for (const v of related) placed.add(v.id);
    return [item, ...related];
  });
  return [...ordered, ...vocab.filter((v) => !placed.has(v.id))];
}
