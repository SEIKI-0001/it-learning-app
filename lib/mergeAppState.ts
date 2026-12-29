import { mergeMochitGrowthRecord } from "@/lib/mochitMilestones";
import { COSMETIC_TITLES } from "@/lib/rewardInventory";
import { calculateLevel } from "@/lib/game";
import type {
  AppState,
  ReviewItem,
  UserAnswer,
  UserProgress,
  WeeklyPlan,
  TopicMasteryStats,
} from "@/types";
import type {
  CheckpointId,
  CheckpointProgress,
  DailyQuestState,
  EarnedBadge,
  FinalExamAttempt,
  GamefulState,
  MochitName,
  ExamResult,
  PaceBudget,
  Pledge,
  QuestReroll,
  RewardState,
  StudyAmountChoice,
  StreakMeta,
} from "@/types/checkpoint";
import { INITIAL_CHECKPOINT_PROGRESS } from "@/types/checkpoint";
import type {
  ChapterReviewState,
  ThemeExamRecord,
  UnderstandingCheckRecord,
  UnderstandingSignal,
} from "@/types/chapterReview";
import { dedupeAnswers, sortAnswers } from "@/lib/answerHistory";
import { repairUnansweredMisses } from "@/lib/unansweredRepair";
import { dropResolvedWeakTags } from "@/lib/weakTags";

const CP_ORDER: CheckpointId[] = ["cp0", "cp1", "cp2", "cp3", "cp4", "cp5", "cp6"];

/**
 * ストリーク付随情報のマージ。
 * - 受領済みマイルストーンは和集合（同じ節目のXPを二重取りしない）。
 * - おまもりの付与/消費・自己ベストは単調増加カウンタなので max（消費が復活しない）。
 */
function mergeStreakMeta(
  a: StreakMeta | undefined,
  b: StreakMeta | undefined,
): StreakMeta | undefined {
  if (!a) return b;
  if (!b) return a;
  const lastShieldUsedAt =
    (a.lastShieldUsedAt ?? "") > (b.lastShieldUsedAt ?? "")
      ? a.lastShieldUsedAt
      : b.lastShieldUsedAt;
  return {
    claimedMilestones: [
      ...new Set([...a.claimedMilestones, ...b.claimedMilestones]),
    ].sort((x, y) => x - y),
    shieldsGranted: Math.max(a.shieldsGranted, b.shieldsGranted),
    shieldsUsed: Math.max(a.shieldsUsed, b.shieldsUsed),
    longestStreak: Math.max(a.longestStreak, b.longestStreak),
    ...(lastShieldUsedAt ? { lastShieldUsedAt } : {}),
  };
}

/**
 * 今日の3ミッションのマージ。
 * - 日付が違えば新しい日の方を採用（古い日のミッションに意味はない）。
 * - 同じ日なら quest ごとに progress の大きい方、claimed は OR
 *   （どちらかの端末で受け取り済みなら受け取り済み＝報酬の二重取りを防ぐ）。
 */
function mergeDailyQuests(
  a: DailyQuestState | undefined,
  b: DailyQuestState | undefined,
): DailyQuestState | undefined {
  if (!a) return b;
  if (!b) return a;
  if (a.date !== b.date) return a.date > b.date ? a : b;
  const progressOf = new Map(b.quests.map((q) => [q.id, q.progress]));
  return {
    date: a.date,
    quests: a.quests.map((q) => ({
      ...q,
      progress: Math.max(q.progress, progressOf.get(q.id) ?? 0),
    })),
    claimed: a.claimed || b.claimed,
  };
}

/**
 * ゲームフル機能の状態をマージする。
 * どのフィールドも「一度起きた事実」を単調に足すだけにして、何度マージしても
 * 増えも巻き戻りもしないようにする（成長確認をCPごとに1回に保つため）。
 *
 * GamefulState にフィールドを足したらここも必ず更新すること。
 */
function mergeGamefulState(
  a: GamefulState | undefined,
  b: GamefulState | undefined,
): GamefulState | undefined {
  if (!a) return b;
  if (!b) return a;

  const shownCheckpointIds = [
    ...new Set([
      ...(a.growthCheck?.shownCheckpointIds ?? []),
      ...(b.growthCheck?.shownCheckpointIds ?? []),
    ]),
  ];
  const rewards = mergeRewardState(a.rewards, b.rewards);
  const questReroll = mergeQuestReroll(a.questReroll, b.questReroll);
  const pledge = mergePledge(a.pledge, b.pledge);
  const mochitName = mergeMochitName(a.mochitName, b.mochitName);
  const studyAmount = mergeStudyAmount(a.studyAmount, b.studyAmount);
  const paceBudget = mergePaceBudget(a.paceBudget, b.paceBudget);
  const examResult = mergeExamResult(a.examResult, b.examResult);

  return {
    ...(shownCheckpointIds.length > 0 ? { growthCheck: { shownCheckpointIds } } : {}),
    ...(rewards ? { rewards } : {}),
    ...(questReroll ? { questReroll } : {}),
    ...(pledge ? { pledge } : {}),
    ...(mochitName ? { mochitName } : {}),
    ...(studyAmount ? { studyAmount } : {}),
    ...(paceBudget ? { paceBudget } : {}),
    ...(examResult ? { examResult } : {}),
  };
}

/** 試験結果のマージ。新しい試験日への回答を残し、同じ試験日なら先に答えた方を採る。 */
function mergeExamResult(
  a: ExamResult | undefined,
  b: ExamResult | undefined,
): ExamResult | undefined {
  if (!a) return b;
  if (!b) return a;
  if (a.examDate !== b.examDate) return a.examDate > b.examDate ? a : b;
  return a.date <= b.date ? a : b;
}

/**
 * 逆算ペースの固定値のマージ。新しい日を採用する。
 * 同じ日・同じ前提なら多い方（学習が進んでから別端末で計算した少ない値に寄せない）。
 * 同じ日で前提が違えば、後から計算した方（＝新しい設定）を採る。
 */
function mergePaceBudget(
  a: PaceBudget | undefined,
  b: PaceBudget | undefined,
): PaceBudget | undefined {
  if (!a) return b;
  if (!b) return a;
  if (a.date !== b.date) return a.date > b.date ? a : b;
  if (a.basis === b.basis) return a.minutes >= b.minutes ? a : b;
  return a.computedAt >= b.computedAt ? a : b;
}

/**
 * 学習量の選択のマージ。新しい日を採用し、同じ日なら多い方を採る。
 * 少ない方に寄せると、片方の端末で増やした分の学習候補が消えてしまうため。
 */
function mergeStudyAmount(
  a: StudyAmountChoice | undefined,
  b: StudyAmountChoice | undefined,
): StudyAmountChoice | undefined {
  if (!a) return b;
  if (!b) return a;
  if (a.date !== b.date) return a.date > b.date ? a : b;
  return a.minutes >= b.minutes ? a : b;
}

/**
 * ミッション差し替えのマージ。
 * 新しい日を採用し、同じ日なら片方に決める（差し替えは1日1回なので、
 * どちらを採っても「2回目のリロール」にはならない）。
 */
function mergeQuestReroll(
  a: QuestReroll | undefined,
  b: QuestReroll | undefined,
): QuestReroll | undefined {
  if (!a) return b;
  if (!b) return a;
  if (a.date !== b.date) return a.date > b.date ? a : b;
  // 同じ日に別々の端末で差し替えた場合は、結果IDで決定的に1つへ寄せる。
  return a.newQuestId <= b.newQuestId ? a : b;
}

/**
 * 合格宣言のマージ。より新しい宣言を採る。
 * 片方で解除しても、もう片方に残っていれば復活しうるが、宣言は報酬も
 * 不利益も伴わない表示専用の記録なので、ユーザーはいつでも再解除できる。
 */
function mergePledge(a: Pledge | undefined, b: Pledge | undefined): Pledge | undefined {
  if (!a) return b;
  if (!b) return a;
  return a.pledgedAt >= b.pledgedAt ? a : b;
}

/** モチットの名前のマージ。後から改名した方を採る。 */
function mergeMochitName(
  a: MochitName | undefined,
  b: MochitName | undefined,
): MochitName | undefined {
  if (!a) return b;
  if (!b) return a;
  return a.updatedAt >= b.updatedAt ? a : b;
}

/**
 * 追加報酬の状態をマージする。
 * - 解決済みの 3択 id は max（単調増加）。受け取り済みの報酬が復活しない。
 * - 未選択の3択は「解決済み id より新しい」ものだけを残す。片方の端末で
 *   選択済みなら、もう片方に残っていても再提示しない（二重付与の防止）。
 * - 装飾は和集合。装備中の称号は、より新しい側（id が大きい方）を採る。
 */
function mergeRewardState(
  a: RewardState | undefined,
  b: RewardState | undefined,
): RewardState | undefined {
  if (!a) return b;
  if (!b) return a;

  const lastResolvedChoiceId =
    (a.lastResolvedChoiceId ?? "") > (b.lastResolvedChoiceId ?? "")
      ? a.lastResolvedChoiceId
      : b.lastResolvedChoiceId;

  const candidates = [a.pendingChoice, b.pendingChoice].filter(
    (choice): choice is NonNullable<RewardState["pendingChoice"]> => Boolean(choice),
  );
  const newest = candidates.sort((x, y) => x.id.localeCompare(y.id)).pop();
  const pendingChoice =
    newest && (!lastResolvedChoiceId || newest.id > lastResolvedChoiceId) ? newest : undefined;

  const unlockedCosmetics = [
    ...new Set([...(a.unlockedCosmetics ?? []), ...(b.unlockedCosmetics ?? [])]),
  ];

  const equippedTitleId =
    (a.equippedTitleId ?? "") > (b.equippedTitleId ?? "")
      ? a.equippedTitleId
      : b.equippedTitleId;

  return {
    ...(pendingChoice ? { pendingChoice } : {}),
    ...(lastResolvedChoiceId ? { lastResolvedChoiceId } : {}),
    ...(unlockedCosmetics.length > 0 ? { unlockedCosmetics } : {}),
    ...(equippedTitleId ? { equippedTitleId } : {}),
  };
}

/**
 * チェックポイント進行をマージする（端末間の同期・巻き戻し防止）。
 * - 現在地は「先に進んでいる方」を採用する。
 * - 獲得バッジ・クリア済みCP・最終問題履歴は取りこぼさない和集合。
 * - 欠片・天井カウンタは大きい方（何度マージしても増えない冪等な扱い）。
 */
function mergeCheckpointProgress(
  a: CheckpointProgress | undefined,
  b: CheckpointProgress | undefined,
): CheckpointProgress {
  if (!a) return b ?? { ...INITIAL_CHECKPOINT_PROGRESS };
  if (!b) return a;

  const badgeMap = new Map<string, EarnedBadge>();
  for (const e of [...a.earnedBadges, ...b.earnedBadges]) {
    const prev = badgeMap.get(e.badgeId);
    // 先に獲得した方（earnedAt が早い方）を残す。ドロップ由来かどうかも保つ。
    if (!prev || e.earnedAt < prev.earnedAt) badgeMap.set(e.badgeId, e);
  }

  const attemptMap = new Map<string, FinalExamAttempt>();
  for (const at of [...a.finalExamAttempts, ...b.finalExamAttempts]) {
    attemptMap.set(`${at.checkpointId}@${at.attemptedAt}`, at);
  }

  // Compare lifetime earned amounts, then subtract the union of purchases.
  // Comparing remaining balances alone would restore spent fragments on sync.
  const ownedA = new Set(a.gameful?.rewards?.unlockedCosmetics ?? []);
  const ownedB = new Set(b.gameful?.rewards?.unlockedCosmetics ?? []);
  const owned = new Set([...ownedA, ...ownedB]);
  const spent = (ids: Set<string>, fragmentId: string) => COSMETIC_TITLES
    .filter(t => ids.has(t.id) && t.cost?.fragmentId === fragmentId)
    .reduce((sum, t) => sum + (t.cost?.count ?? 0), 0);
  const fragmentIds = new Set([...a.badgeFragments, ...b.badgeFragments].map(f => f.fragmentId));
  const fragMap = new Map<string, number>();
  for (const id of fragmentIds) {
    const earnedA = (a.badgeFragments.find(f => f.fragmentId === id)?.count ?? 0) + spent(ownedA, id);
    const earnedB = (b.badgeFragments.find(f => f.fragmentId === id)?.count ?? 0) + spent(ownedB, id);
    const remaining = Math.max(0, Math.max(earnedA, earnedB) - spent(owned, id));
    if (remaining > 0) fragMap.set(id, remaining);
  }

  const currentIdx = Math.max(
    CP_ORDER.indexOf(a.currentCheckpointId),
    CP_ORDER.indexOf(b.currentCheckpointId),
  );

  return {
    currentCheckpointId: CP_ORDER[currentIdx] ?? "cp0",
    clearedCheckpointIds: [
      ...new Set([...a.clearedCheckpointIds, ...b.clearedCheckpointIds]),
    ],
    earnedBadges: [...badgeMap.values()],
    badgeFragments: [...fragMap.entries()].map(([fragmentId, count]) => ({
      fragmentId,
      count,
    })),
    finalExamAttempts: [...attemptMap.values()].sort((x, y) =>
      x.attemptedAt.localeCompare(y.attemptedAt),
    ),
    rarePityCount: Math.max(a.rarePityCount, b.rarePityCount),
    streakMeta: mergeStreakMeta(a.streakMeta, b.streakMeta),
    dailyQuests: mergeDailyQuests(a.dailyQuests, b.dailyQuests),
    gameful: mergeGamefulState(a.gameful, b.gameful),
    chapterReview: mergeChapterReview(a.chapterReview, b.chapterReview),
    // モチットの成長アルバム。消えると思い出が戻らないので必ず残す。
    ...(a.mochitGrowth || b.mochitGrowth
      ? { mochitGrowth: mergeMochitGrowthRecord(a.mochitGrowth, b.mochitGrowth) }
      : {}),
    // 学習モードの写し。読み込み時に resolveStudyContext で上書きされるので、どちらかが book なら book。
    ...(a.studyMode === "book" || b.studyMode === "book" ? { studyMode: "book" as const } : {}),
    // 参考書順で解放した最終問題は閉じない（和集合）。
    ...(a.bookUnlockedFinalExamIds || b.bookUnlockedFinalExamIds
      ? {
          bookUnlockedFinalExamIds: [
            ...new Set([...(a.bookUnlockedFinalExamIds ?? []), ...(b.bookUnlockedFinalExamIds ?? [])]),
          ],
        }
      : {}),
  };
}

/**
 * 章の仕上げ記録のマージ。
 * - 総まとめ試験: 合格は一度でも合格なら残す（OR）、最高は max、最新は受験日時が新しい方。
 * - AI理解チェック: トピックごと（signals）・問題ごと（checks）に確認日時が新しい方。
 *
 * ChapterReviewState にフィールドを足したらここも必ず更新すること。
 */
function mergeChapterReview(
  a: ChapterReviewState | undefined,
  b: ChapterReviewState | undefined,
): ChapterReviewState | undefined {
  if (!a) return b;
  if (!b) return a;

  const themeExams = mergeRecordBy(a.themeExams, b.themeExams, mergeThemeExamRecord);
  const understandingSignals = mergeRecordBy(
    a.understandingSignals,
    b.understandingSignals,
    (x: UnderstandingSignal, y: UnderstandingSignal) => (x.checkedAt >= y.checkedAt ? x : y),
  );
  const understandingChecks = mergeRecordBy(
    a.understandingChecks,
    b.understandingChecks,
    (x: UnderstandingCheckRecord, y: UnderstandingCheckRecord) => (x.checkedAt >= y.checkedAt ? x : y),
  );
  return {
    ...(themeExams ? { themeExams } : {}),
    ...(understandingSignals ? { understandingSignals } : {}),
    ...(understandingChecks ? { understandingChecks } : {}),
  };
}

function mergeThemeExamRecord(a: ThemeExamRecord, b: ThemeExamRecord): ThemeExamRecord {
  const latest = a.lastAttemptAt >= b.lastAttemptAt ? a : b;
  const passedAts = [a.firstPassedAt, b.firstPassedAt].filter(
    (value): value is string => value !== undefined,
  );
  const firstPassedAt = passedAts.sort()[0];
  return {
    latestRate: latest.latestRate,
    latestCorrect: latest.latestCorrect,
    latestTotal: latest.latestTotal,
    bestRate: Math.max(a.bestRate, b.bestRate),
    passed: a.passed || b.passed,
    ...(firstPassedAt ? { firstPassedAt } : {}),
    lastAttemptAt: latest.lastAttemptAt,
  };
}

/** キーごとに pick で1件に決める。片側にしか無いキーはそのまま残す。 */
function mergeRecordBy<T>(
  a: Record<string, T> | undefined,
  b: Record<string, T> | undefined,
  pick: (x: T, y: T) => T,
): Record<string, T> | undefined {
  if (!a) return b;
  if (!b) return a;
  const merged: Record<string, T> = { ...a };
  for (const [key, value] of Object.entries(b)) {
    merged[key] = key in merged ? pick(merged[key], value) : value;
  }
  return merged;
}

// ============================================================================
// AppState のマージ（複数端末の同期用・純粋関数）
// ----------------------------------------------------------------------------
// 背景:
//   進捗の保存は user_progress 行の丸ごと UPSERT のため、古い localStorage を
//   持つ端末がそのまま保存すると、他端末で進めた進捗を巻き戻してしまう。
//   セッション復元時にサーバー状態をローカルへ取り込む際、このマージを通して
//   「両方の進捗の和」を作り、巻き戻しを防ぐ。
//
// 方針:
//   - 進捗は「多く進んでいる方」を採用する（完了・習熟度・XPは失われない値）。
//   - プロフィールは設定画面で保存時に即DBへ書くため、サーバー側を正とする
//     （試験日変更などを他端末へ伝播させる）。サーバーに無ければローカルを使う。
//   - 回答履歴は questionId + answeredAt で重複排除した和集合。
// ============================================================================

/** 復習キューを topicId でマージする。同じトピックは期限が早い方を残す。 */
function mergeReviewQueue(a: ReviewItem[], b: ReviewItem[]): ReviewItem[] {
  const byTopic = new Map<string, ReviewItem>();
  for (const item of [...a, ...b]) {
    const prev = byTopic.get(item.topicId);
    const itemReviewed = item.lastReviewedAt ?? "";
    const prevReviewed = prev?.lastReviewedAt ?? "";
    if (
      !prev ||
      itemReviewed > prevReviewed ||
      (itemReviewed === prevReviewed && item.dueAt < prev.dueAt)
    ) {
      byTopic.set(item.topicId, item);
    }
  }
  return [...byTopic.values()];
}

function mergeTopicMasteryStats(
  a: Record<string, TopicMasteryStats> | undefined,
  b: Record<string, TopicMasteryStats> | undefined,
): Record<string, TopicMasteryStats> {
  const merged = { ...(a ?? {}) };
  for (const [topicId, candidate] of Object.entries(b ?? {})) {
    const current = merged[topicId];
    if (
      !current ||
      candidate.lastEvaluatedAt > current.lastEvaluatedAt ||
      (candidate.lastEvaluatedAt === current.lastEvaluatedAt &&
        candidate.correctCount + candidate.incorrectCount >
          current.correctCount + current.incorrectCount)
    ) {
      merged[topicId] = candidate;
    }
  }
  return merged;
}

/**
 * 今週のタスクリストをマージする。
 * より新しい週（weekStartDate が後）を採用し、同じ週なら topicIds/reviewIds を
 * 和集合にする（両端末で別々に確定したリストを取りこぼさない）。
 */
function mergeWeeklyPlan(
  a: WeeklyPlan | null | undefined,
  b: WeeklyPlan | null | undefined,
): WeeklyPlan | null {
  if (!a) return b ?? null;
  if (!b) return a;
  if (a.weekStartDate === b.weekStartDate) {
    // 設定変更で作り直した計画は、同じ週の旧条件の計画と混ぜない（新しい方を採用）。
    if ((a.revisedAt ?? "") !== (b.revisedAt ?? "")) {
      return (a.revisedAt ?? "") > (b.revisedAt ?? "") ? a : b;
    }
    return {
      weekStartDate: a.weekStartDate,
      topicIds: [...new Set([...a.topicIds, ...b.topicIds])],
      reviewIds: [...new Set([...a.reviewIds, ...b.reviewIds])],
      ...(a.revisedAt ? { revisedAt: a.revisedAt } : {}),
      ...(a.orderKey && a.orderKey === b.orderKey ? { orderKey: a.orderKey } : {}),
    };
  }
  return a.weekStartDate > b.weekStartDate ? a : b;
}

/** 2つの進捗をマージする（どちらの端末で進めた分も失わない）。 */
export function mergeProgress(a: UserProgress, b: UserProgress): UserProgress {
  // 連続日数と最終学習日は対で意味を持つため、最後に学習した側を採用する。
  const aTime = a.lastPlayedAt ? Date.parse(a.lastPlayedAt) : 0;
  const bTime = b.lastPlayedAt ? Date.parse(b.lastPlayedAt) : 0;
  const latest = bTime > aTime ? b : a;

  const topicMasteryStats = mergeTopicMasteryStats(
    a.topicMasteryStats,
    b.topicMasteryStats,
  );
  const topicMastery: Record<string, number> = { ...a.topicMastery };
  for (const [topicId, value] of Object.entries(b.topicMastery)) {
    topicMastery[topicId] = Math.max(topicMastery[topicId] ?? 0, value);
  }
  for (const [topicId, detail] of Object.entries(topicMasteryStats)) {
    topicMastery[topicId] = detail.masteryScore;
  }

  return {
    level: calculateLevel(Math.max(a.exp, b.exp)),
    exp: Math.max(a.exp, b.exp),
    streakCount: latest.streakCount,
    weakTags: [...new Set([...a.weakTags, ...b.weakTags])],
    lastPlayedAt: latest.lastPlayedAt ?? (bTime > aTime ? a : b).lastPlayedAt,
    completedTopics: [...new Set([...a.completedTopics, ...b.completedTopics])],
    topicMastery,
    topicMasteryStats,
    reviewQueue: mergeReviewQueue(a.reviewQueue, b.reviewQueue),
    weeklyPlan: mergeWeeklyPlan(a.weeklyPlan, b.weeklyPlan),
    checkpointProgress: mergeCheckpointProgress(
      a.checkpointProgress,
      b.checkpointProgress,
    ),
    // 旧版互換フィールドも「進んでいる方」を残す。
    currentDay: Math.max(a.currentDay ?? 1, b.currentDay ?? 1),
    completedDays: [...new Set([...(a.completedDays ?? []), ...(b.completedDays ?? [])])].sort(
      (x, y) => x - y,
    ),
  };
}

/** 回答履歴の和集合（同じ問題・同じ時刻は1件、回答日時順）。重なったら a を残す。 */
export function mergeAnswers(a: UserAnswer[], b: UserAnswer[]): UserAnswer[] {
  return sortAnswers(dedupeAnswers([...a, ...b]));
}

/**
 * ローカルの AppState にサーバーの AppState を取り込む。
 * local: この端末の localStorage / server: DB から復元した状態。
 */
export function mergeAppState(local: AppState, server: AppState): AppState {
  const allAnswers = mergeAnswers(local.answers, server.answers);
  // 未回答による誤答の記録は、合わせる前に両方から除く（片方に残ると、そちらが勝って戻る）。
  const fixedLocal = repairUnansweredMisses({ progress: local.progress, answers: allAnswers });
  const fixedServer = repairUnansweredMisses({ progress: server.progress, answers: fixedLocal.answers });
  const answers = fixedServer.answers;
  const progress = mergeProgress(fixedLocal.progress, fixedServer.progress);
  return {
    profile: server.profile ?? local.profile,
    // 苦手タグは和集合なので、片方の端末で克服したものを合わせた回答履歴で外す。
    progress: { ...progress, weakTags: dropResolvedWeakTags(progress.weakTags, answers) },
    answers,
  };
}
