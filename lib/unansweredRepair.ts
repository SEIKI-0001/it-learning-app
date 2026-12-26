// 未回答を誤答として記録していた不具合の後始末（純関数）。
//
// 公式過去問を途中で採点すると、未回答の問題まで誤答として習熟度・復習に入っていた
// （記録する側は lib/pastExam/scoring.ts で修正済み）。その記録を取り除き、
// 受けなかった場合の習熟度と復習の予定へ計算し直す。
//
// 端末と DB の両方に同じ記録があり、合わせるときは日付の新しい方が残る。
// 片方だけ直しても戻ってしまうため、読み込み・同期・サーバー保存のすべてで通す。
// 対象の記録が無ければ何もせず、同じ参照を返す。

import type {
  LearningEvidence,
  ReviewItem,
  TopicMasteryEvidence,
  TopicMasteryStats,
  UserAnswer,
  UserProgress,
} from "@/types";
import {
  LEARNING_LOOP_CONFIG,
  applyLearningEvidence,
  scheduleTopicReview,
  updateLearningLoopProgress,
} from "@/lib/learningLoop";
import { calculateTopicMastery } from "@/lib/mastery";
import { unresolvedWeakTags } from "@/lib/weakTags";

/** 同じ種類の回答がこの時間内に続いていれば、1回の学習とみなす。 */
const SESSION_GAP_MS = 10 * 60 * 1000;

type StatsByTopic = NonNullable<UserProgress["topicMasteryStats"]>;

/**
 * 未回答だった記録の採点時刻を集める。
 * 答えた問題には1問ごとの回答時刻が残るが、未回答にはまとめて採点時刻が入っていた。
 * よって「同じ時刻の過去問の誤答が2問以上」なら未回答と分かる。
 */
function unansweredTimes(stats: StatsByTopic | undefined): Set<string> {
  const questionsByTime = new Map<string, Set<string>>();
  for (const topic of Object.values(stats ?? {})) {
    for (const item of topic.recentEvidence ?? []) {
      if (item.kind !== "past_exam" || item.isCorrect) continue;
      const questions = questionsByTime.get(item.answeredAt) ?? new Set<string>();
      questions.add(item.questionId);
      questionsByTime.set(item.answeredAt, questions);
    }
  }
  return new Set(
    [...questionsByTime].filter(([, questions]) => questions.size >= 2).map(([time]) => time),
  );
}

export function hasUnansweredMisses(progress: UserProgress): boolean {
  return unansweredTimes(progress.topicMasteryStats).size > 0;
}

function toEvidence(topicId: string, item: TopicMasteryEvidence): LearningEvidence {
  return {
    topicId,
    questionId: item.questionId,
    kind: item.kind,
    isCorrect: item.isCorrect,
    exposureState: item.exposureState ?? (item.isFirstSeen ? "first" : "unknown"),
    answeredAt: item.answeredAt,
  };
}

function scoreFrom(base: number, topicId: string, evidence: LearningEvidence[]): number {
  let stats: TopicMasteryStats = {
    topicId,
    masteryScore: base,
    lastEvaluatedAt: "",
    correctCount: 0,
    incorrectCount: 0,
    reviewSuccessCount: 0,
    recentEvidence: [],
  };
  for (const item of evidence) stats = applyLearningEvidence(stats, item);
  return stats.masteryScore;
}

/**
 * 残っている根拠より前の習熟度を求める。いまの点数を再現できる値のうち、
 * 回答履歴からの見積もりにいちばん近いもの。0点まで下がったトピックは
 * 再現できる値が複数あるため、見積もりで決まる。
 */
function baseScore(stats: TopicMasteryStats, evidence: LearningEvidence[], estimate: number): number {
  const { minMasteryScore, maxMasteryScore } = LEARNING_LOOP_CONFIG;
  let best = { base: estimate, gap: Infinity, distance: Infinity };
  for (let base = minMasteryScore; base <= maxMasteryScore; base += 1) {
    const gap = Math.abs(scoreFrom(base, stats.topicId, evidence) - stats.masteryScore);
    const distance = Math.abs(base - estimate);
    if (gap < best.gap || (gap === best.gap && distance < best.distance)) {
      best = { base, gap, distance };
    }
  }
  return best.base;
}

/** 端末と DB で時刻の書式が違い、同じ回答が2件並ぶことがあるため、重ねて数えない。 */
function answersBefore(answers: UserAnswer[], topicId: string, before: number): UserAnswer[] {
  const seen = new Map<string, UserAnswer>();
  for (const answer of answers) {
    const at = Date.parse(answer.answeredAt);
    if (answer.topicId === topicId && at < before) seen.set(`${answer.questionId}@${at}`, answer);
  }
  return [...seen.values()];
}

function groupBySession(evidence: LearningEvidence[]): LearningEvidence[][] {
  const groups: LearningEvidence[][] = [];
  for (const item of evidence) {
    const last = groups.at(-1)?.at(-1);
    if (
      last && last.kind === item.kind
      && Math.abs(Date.parse(item.answeredAt) - Date.parse(last.answeredAt)) <= SESSION_GAP_MS
    ) {
      groups.at(-1)!.push(item);
    } else {
      groups.push([item]);
    }
  }
  return groups;
}

export function repairUnansweredMisses<T extends { progress: UserProgress; answers: UserAnswer[] }>(
  state: T,
): T {
  const { progress } = state;
  const times = unansweredTimes(progress.topicMasteryStats);
  if (times.size === 0) return state;

  const isBad = (item: TopicMasteryEvidence) =>
    item.kind === "past_exam" && !item.isCorrect && times.has(item.answeredAt);
  const badKeys = new Set<string>();
  const statsByTopic: StatsByTopic = { ...progress.topicMasteryStats };
  const mastery = { ...progress.topicMastery };
  const reviews = new Map(progress.reviewQueue.map((item) => [item.topicId, item]));
  const learned = new Set(progress.completedTopics);

  for (const [topicId, stats] of Object.entries(progress.topicMasteryStats ?? {})) {
    const removed = stats.recentEvidence.filter(isBad);
    if (removed.length === 0) continue;
    for (const item of removed) badKeys.add(`${item.questionId}@${Date.parse(item.answeredAt)}`);

    const all = stats.recentEvidence.map((item) => toEvidence(topicId, item));
    const kept = stats.recentEvidence.filter((item) => !isBad(item))
      .map((item) => toEvidence(topicId, item));
    const earlier = answersBefore(state.answers, topicId, Date.parse(all[0].answeredAt));
    const lastEarlierAt = earlier.length > 0
      ? new Date(Math.max(...earlier.map((answer) => Date.parse(answer.answeredAt))))
      : null;
    const base = baseScore(
      stats, all, lastEarlierAt ? calculateTopicMastery(earlier, lastEarlierAt) : 0,
    );

    // 残った回答だけを、いつもの学習ループへ古い順に流し直す。
    let replay: UserProgress = {
      ...progress,
      topicMastery: { [topicId]: base },
      topicMasteryStats: {},
      reviewQueue: lastEarlierAt
        ? [scheduleTopicReview(topicId, true, undefined, lastEarlierAt)]
        : [],
    };
    for (const group of groupBySession(kept)) {
      replay = updateLearningLoopProgress(replay, group, new Date(group.at(-1)!.answeredAt));
    }

    const next = replay.topicMasteryStats?.[topicId];
    if (next) {
      // 古い根拠は20件までしか残らないので、件数は元の値から引いて求める。
      statsByTopic[topicId] = {
        ...next,
        correctCount: stats.correctCount,
        incorrectCount: Math.max(0, stats.incorrectCount - removed.length),
        reviewSuccessCount: stats.reviewSuccessCount,
      };
    } else {
      delete statsByTopic[topicId];
    }
    if (next || base > 0 || learned.has(topicId)) mastery[topicId] = next?.masteryScore ?? base;
    else delete mastery[topicId];

    // 採点の後に復習し直していれば、その予定を優先して触らない。
    const review = reviews.get(topicId);
    if (review?.lastReviewedAt && times.has(review.lastReviewedAt)) {
      const restored: ReviewItem | undefined = replay.reviewQueue[0]
        ?? (learned.has(topicId)
          ? scheduleTopicReview(topicId, true, undefined, new Date(review.lastReviewedAt))
          : undefined);
      if (restored) reviews.set(topicId, restored);
      else reviews.delete(topicId);
    }
  }

  const answers = state.answers.filter((answer) =>
    answer.isCorrect || answer.selectedChoice !== undefined
    || !badKeys.has(`${answer.questionId}@${Date.parse(answer.answeredAt)}`));
  return {
    ...state,
    answers,
    progress: {
      ...progress,
      weakTags: answers.length > 0 ? unresolvedWeakTags(answers) : progress.weakTags,
      topicMastery: mastery,
      topicMasteryStats: statsByTopic,
      reviewQueue: [...reviews.values()],
    },
  };
}
