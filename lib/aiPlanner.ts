import type { TopicSummary, TopicField } from "@/types/content";
import { FIELD_LABELS } from "@/types/content";
import type {
  ReviewItem,
  StudyPlan,
  TodayActivity,
  TodayMenu,
  TodayMenuEntry,
  TodayMenuItem,
  TodaysLearningQueueItem,
  UserAnswer,
  UserProfile,
  UserProgress,
} from "@/types";
import {
  getRecommendedTopicsForUser,
  getTopic,
  getTopicsForExam,
} from "@/lib/content";
import { examSchemeOf } from "@/lib/examScheme";
import { buildTodaysLearningQueue } from "@/lib/learningLoop";
import type { BookQueueOptions } from "@/lib/bookStudyPlan";
import { allocateToday, orderToday, spentToday } from "@/lib/todayAllocation";
import { daysUntilExamDate } from "@/lib/planningInputs";
import { declaredDailyMinutes } from "@/lib/dailyMinutes";

// ============================================================================
// AIプランナー抽象層
// ----------------------------------------------------------------------------
// 役割: ユーザーのプロフィール・進捗・解答履歴から「全体プラン」と「今日のメニュー」
//       を生成する。今は **ルールベースの仮実装**。
//
// 重要(設計上の約束):
//   - 7日固定ロジックにしない。学習はトピック単位で、試験日から逆算する。
//   - 入出力(UserProfile / UserProgress / StudyPlan / TodayMenu)は素直なJSON的構造。
//     → 将来 generateStudyPlan / generateTodayMenu の中身を OpenAI / Claude などの
//       LLM 呼び出しに差し替えても、呼び出し側(Web/LINE)は変更不要にする。
//   - 例(将来): const res = await llm.complete({ system, input: { profile, progress } })
//               return parseStudyPlan(res)
// ============================================================================

const ALL_FIELDS: TopicField[] = ["technology", "management", "strategy"];

/** 試験日までの残り日数(未設定なら null)。 */
export function daysUntilExam(
  profile?: UserProfile,
  now: Date = new Date(),
): number | null {
  return daysUntilExamDate(profile?.examDate, now);
}

/** 分野ごとの重み(合計1)。苦手分野を厚くする。 */
function computeFieldFocus(
  profile?: UserProfile,
): { field: TopicField; weight: number }[] {
  const weak = new Set(profile?.weakFields ?? []);
  const raw = ALL_FIELDS.map((field) => ({
    field,
    base: 1 + (weak.has(field) ? 1 : 0),
  }));
  const total = raw.reduce((s, r) => s + r.base, 0);
  return raw.map((r) => ({ field: r.field, weight: r.base / total }));
}

/**
 * 全体学習プランを生成する(ルールベース仮実装)。
 * 試験日から逆算し、学習可能時間・3分野バランス・苦手分野を考慮する。
 */
export function generateStudyPlan(
  profile: UserProfile | undefined,
  progress: UserProgress,
  topics: TopicSummary[] = getTopicsForExam(profile),
): StudyPlan {
  const remaining = daysUntilExam(profile);
  const dailyMinutesTarget = declaredDailyMinutes(profile);
  const fieldFocus = computeFieldFocus(profile);

  const recommended = getRecommendedTopicsForUser({
    progress,
    weakFields: profile?.weakFields,
    scheme: examSchemeOf(profile),
  }).filter((t) => topics.includes(t));

  let message: string;
  if (remaining === null) {
    message =
      "まずは試験予定日を設定しましょう。決まると、残り日数から逆算して毎日の分量を調整します。";
  } else if (remaining <= 0) {
    message = "試験当日ですね。これまで間違えた問題の見直しに集中しましょう。";
  } else {
    const weakLabels = (profile?.weakFields ?? [])
      .map((f) => FIELD_LABELS[f])
      .join("・");
    const focus = weakLabels ? `${weakLabels}を中心に、` : "";
    message = `試験まであと${remaining}日。1日あたり約${dailyMinutesTarget}分、${focus}3分野をバランスよく進めましょう。`;
  }

  return {
    daysUntilExam: remaining,
    dailyMinutesTarget,
    fieldFocus,
    recommendedTopicIds: recommended.map((t) => t.id),
    message,
  };
}

/**
 * 今日の学習メニューを生成する(ルールベース仮実装)。
 * 試験日・学習可能時間・進捗・重要度・苦手分野・復習対象から、
 * 「新規学習トピック + 復習」を時間予算に収まる範囲で組み立てる。
 */
export function generateTodayMenu(
  profile: UserProfile | undefined,
  progress: UserProgress,
  topics: TopicSummary[] = getTopicsForExam(profile),
  answers: UserAnswer[] = [],
  now: Date = new Date(),
  /**
   * 当日の学習量の上書き（GF-P1-001）。省略時はプロフィールの予算をそのまま使い、
   * 従来と完全に同じメニューになる。上書きするのは「どれだけ」だけで、
   * 「何を」の優先順位（復習期限 > 弱点 > 新規）は変えない。
   */
  dailyMinutesOverride?: number,
  /**
   * トピック学習以外のタスク（関連用語・公式過去問。lib/todayActivities が作る）。
   * 渡したときだけ同じ優先度キューに並べ、時間予算の中で sequence に入れる。
   * 省略時は従来と完全に同じメニューになる。
   */
  activities?: TodayActivity[],
  /**
   * 参考書順（Book mode）。渡したときだけ新規トピックを本の順に並べる。
   * 新規・過去問・復習の配分はアプリ順と同じ（lib/todayAllocation）。
   */
  options?: {
    book?: BookQueueOptions | null;
    focusTopicIds?: string[];
    /** 今日すでに Today に出したトピック（日内で差し替えないため）。 */
    offeredTopicIds?: string[];
  },
): TodayMenu {
  const book = options?.book ?? null;
  const budget =
    typeof dailyMinutesOverride === "number" && dailyMinutesOverride > 0
      ? dailyMinutesOverride
      : declaredDailyMinutes(profile, now);
  const remaining = daysUntilExam(profile, now);

  const ranked = buildTodaysLearningQueue({
    state: { profile, progress, answers }, progress, topics, now, activities,
    ...(book ? { book } : {}),
    ...(options?.focusTopicIds?.length ? { focusTopicIds: options.focusTopicIds } : {}),
  });
  // 新規・公式過去問・復習の枠に分けて選ぶ。今日すでに終えた分は差し引く。
  const spent = spentToday(progress, answers, topics, now);
  const { items, sequence, used: filled } = assembleMenu(
    ranked,
    allocateToday({ ranked, budget, now, spent, offeredTopicIds: options?.offeredTopicIds }),
  );
  // 復習は「今日やる分」だけを返す（期限切れの総数は出さない）。
  const queueByTopic = new Map(ranked.flatMap((c) => (c.topicId ? [[c.topicId, c] as const] : [])));
  const reviewItems = items
    .filter((item) => item.kind === "review")
    .map((item): ReviewItem => {
      const queued = queueByTopic.get(item.topicId);
      return progress.reviewQueue.find((review) => review.topicId === item.topicId) ?? {
        topicId: item.topicId,
        dueAt: now.toISOString(),
        reason: queued?.reason ?? "",
        reasonCode: queued?.kind === "summary_weak" ? "summary_exam_miss" : "low_mastery",
      };
    });
  let used = filled;
  // 「今日のトピックの関連語」は、そのトピックが今日のメニューに入ったときだけ出す。
  const menuTopicIds = new Set(items.map((item) => item.topicId));
  const finalSequence = sequence.filter((entry) => {
    if (entry.type !== "activity" || !entry.activity.anchorTopicId) return true;
    if (menuTopicIds.has(entry.activity.anchorTopicId)) return true;
    used -= entry.activity.estimatedMinutes;
    return false;
  });

  const finishedToday = finalSequence.length === 0 && spent.learn + spent.review + spent.exam > 0;
  const primary = items[0] ? getTopic(items[0].topicId) : undefined;
  const theme = primary
    ? `${FIELD_LABELS[primary.field]}：${primary.title}`
    : finishedToday
      ? "今日のぶんは終わりました"
      : finalSequence.length > 0
        ? "今日は過去問で実戦練習"
        : "学習トピックを追加しましょう";

  let message: string;
  if (finishedToday) {
    message = "今日のぶんは終わりました。続けたいときは、復習やテーマ一覧から選べます。";
  } else if (finalSequence.length === 0) {
    message =
      "学べるトピックがまだありません。トピック一覧から興味のある分野を見てみましょう。";
  } else if (remaining !== null && remaining <= 3) {
    message = "試験直前です。新しい暗記より、間違えた問題の見直しを優先しましょう。";
  } else {
    message = "今日のぶんを終えたら『完了』を押して、ストリークを伸ばしましょう。";
  }

  const firstLearn = items.find((item) => item.kind === "learn");
  const firstLearnUnit = firstLearn
    ? ranked.find((c) => c.kind === "new_topic" && c.topicId === firstLearn.topicId)?.bookUnitId
    : undefined;
  const bookUnitLabel = book && firstLearnUnit
    ? book.order.units.find((unit) => unit.unitId === firstLearnUnit)?.label
    : undefined;

  return {
    theme,
    totalMinutes: used,
    items,
    reviewItems,
    message,
    ...(activities ? { sequence: finalSequence } : {}),
    ...(bookUnitLabel ? { bookUnitLabel } : {}),
  };
}

type MenuFill = { items: TodayMenuItem[]; sequence: TodayMenuEntry[]; used: number };

function menuItemFor(candidate: TodaysLearningQueueItem): TodayMenuItem | null {
  const t = candidate.topicId ? getTopic(candidate.topicId) : undefined;
  if (!t) return null;
  return {
    topicId: t.id,
    title: t.title,
    field: t.field,
    estimatedMinutes: candidate.estimatedMinutes,
    kind: candidate.kind === "new_topic" ? "learn" : "review",
  };
}

/** 配分（lib/todayAllocation）で選んだ候補を、復習・新規・過去問が交互になる順に並べる。 */
function assembleMenu(
  ranked: TodaysLearningQueueItem[],
  { chosen, used }: { chosen: Set<string>; used: number },
): MenuFill {
  const items: TodayMenuItem[] = [];
  const sequence: TodayMenuEntry[] = [];
  for (const candidate of orderToday(ranked.filter((c) => chosen.has(c.id)))) {
    if (candidate.activity) {
      sequence.push({ type: "activity", activity: candidate.activity });
      continue;
    }
    const item = menuItemFor(candidate);
    if (!item) continue;
    items.push(item);
    sequence.push({ type: "topic", item });
  }
  return { items, sequence, used };
}
