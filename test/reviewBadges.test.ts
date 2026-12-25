import { describe, expect, it } from "vitest";
import type { AppState, TopicMasteryStats } from "@/types";
import { INITIAL_CHECKPOINT_PROGRESS } from "@/types/checkpoint";
import { getAllTopics } from "@/lib/content";
import { evaluateBadgeAwards, isBadgeConditionMet } from "@/lib/badges";

// CP4・CP6 の復習バッジは、残り件数ではなく「復習で身につけたトピック数」で決まる。

const topics = getAllTopics();
const CP4 = "b-cp4-review-light";
const CP6 = "b-cp6-review-clean";

function state(learned: number, reviewed: number, due: number, correct = 3): AppState {
  const stats = (i: number): TopicMasteryStats => ({
    topicId: topics[i].id, masteryScore: 70, lastEvaluatedAt: "2026-10-01T00:00:00.000Z",
    correctCount: 5, incorrectCount: 0, reviewSuccessCount: i < reviewed ? correct : 0, recentEvidence: [],
  });
  return {
    answers: [],
    progress: {
      level: 1, exp: 0, streakCount: 0, weakTags: [], currentDay: 1, completedDays: [], topicMastery: {},
      completedTopics: topics.slice(0, learned).map((t) => t.id),
      topicMasteryStats: Object.fromEntries(topics.slice(0, learned).map((t, i) => [t.id, stats(i)])),
      reviewQueue: topics.slice(0, due).map((t) => ({ topicId: t.id, dueAt: "2026-10-01T00:00:00.000Z", reason: "復習" })),
      checkpointProgress: { ...INITIAL_CHECKPOINT_PROGRESS, currentCheckpointId: "cp4" },
    },
  };
}

describe("review badges", () => {
  it("are not given just because no review is due yet", () => {
    const s = state(40, 0, 0);
    expect(isBadgeConditionMet(CP4, s)).toBe(false);
    expect(isBadgeConditionMet(CP6, s)).toBe(false);
  });

  it("are given for reviewed topics however many reviews are waiting", () => {
    expect(isBadgeConditionMet(CP4, state(98, 19, 80))).toBe(false);
    expect(isBadgeConditionMet(CP4, state(98, 20, 80))).toBe(true);
    expect(isBadgeConditionMet(CP6, state(98, 49, 80))).toBe(false);
    expect(isBadgeConditionMet(CP6, state(98, 50, 80))).toBe(true);
  });

  it("need three correct answers in reviews of the topic", () => {
    expect(isBadgeConditionMet(CP4, state(98, 98, 0, 2))).toBe(false);
  });

  it("stay with learners who already earned them", () => {
    const s = state(40, 0, 40);
    const earned = { badgeId: CP6, earnedAt: "2026-10-01T00:00:00.000Z" };
    s.progress.checkpointProgress!.earnedBadges = [earned];
    expect(evaluateBadgeAwards(s).earnedBadges).toContainEqual(earned);
  });

  it("work for older data without mastery stats", () => {
    const s = state(40, 0, 0);
    delete s.progress.topicMasteryStats;
    expect(isBadgeConditionMet(CP4, s)).toBe(false);
  });
});
