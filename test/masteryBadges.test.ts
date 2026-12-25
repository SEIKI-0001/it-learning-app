import { describe, expect, it } from "vitest";
import type { AppState } from "@/types";
import { INITIAL_CHECKPOINT_PROGRESS } from "@/types/checkpoint";
import { getAllTopics } from "@/lib/content";
import { getBadge, getRequiredBadgeGaps, isBadgeConditionMet } from "@/lib/badges";

// CP3〜6 の習熟度の条件。条件文の数字と、実際の判定が食い違わないことを確かめる。

const topics = getAllTopics();

function state(mastery: Record<string, number>): AppState {
  return {
    answers: [],
    progress: {
      level: 1, exp: 0, streakCount: 0, weakTags: [], currentDay: 1, completedDays: [],
      completedTopics: Object.keys(mastery), topicMastery: mastery, topicMasteryStats: {}, reviewQueue: [],
      checkpointProgress: { ...INITIAL_CHECKPOINT_PROGRESS, currentCheckpointId: "cp4" },
    },
  };
}
const withCount = (count: number, score: number) =>
  state(Object.fromEntries(topics.slice(0, count).map((t) => [t.id, score])));

describe("mastery badges", () => {
  it.each([
    ["b-cp3-quiz-20", 20, 60],
    ["b-cp4-mastered-30", 20, 75],
    ["b-cp5-mastered-45", 30, 75],
    ["b-cp6-mastered-60", 40, 75],
  ])("%s needs %i topics at %i or more, as its text says", (id, count, score) => {
    expect(isBadgeConditionMet(id, withCount(count, score))).toBe(true);
    expect(isBadgeConditionMet(id, withCount(count - 1, score))).toBe(false);
    expect(isBadgeConditionMet(id, withCount(topics.length, score - 1))).toBe(false);
    expect(getBadge(id)!.conditionLabel).toBe(`習熟度${score}%以上のトピックを${count}個にする`);
  });

  it.each([
    ["b-cp4-mastered-30", "定着20テーマ"],
    ["b-cp5-mastered-45", "定着30テーマ"],
    ["b-cp6-mastered-60", "定着40テーマ"],
  ])("%s is named after its current target", (id, label) => {
    expect(getBadge(id)!.label).toBe(label);
  });

  it.each([
    ["b-cp3-quiz-tech", "テクノロジ"],
    ["b-cp3-quiz-mgmt", "マネジメント"],
    ["b-cp3-quiz-strat", "ストラテジ"],
  ])("%s states the count it checks", (id, field) => {
    const { target } = getRequiredBadgeGaps(id, state({}))[0][0];
    expect(getBadge(id)!.conditionLabel).toBe(`習熟度60%以上の${field}系トピックを${target}個にする`);
  });

  it("asks for an average of 50 in every field", () => {
    const by = (management: number) => state(Object.fromEntries(
      topics.map((t) => [t.id, t.field === "management" ? management : 50]),
    ));
    expect(isBadgeConditionMet("b-cp5-fields-solid", by(50))).toBe(true);
    expect(isBadgeConditionMet("b-cp5-fields-solid", by(49))).toBe(false);
    expect(getBadge("b-cp5-fields-solid")!.conditionLabel).toBe("3分野すべてで平均習熟度50%以上にする");
  });
});
