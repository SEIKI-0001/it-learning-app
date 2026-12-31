import { describe, expect, it } from "vitest";
import type { AppState } from "@/types";
import type { CheckpointId } from "@/types/checkpoint";
import type { TopicSummary, TopicField } from "@/types/content";
import { INITIAL_CHECKPOINT_PROGRESS } from "@/types/checkpoint";
import { getFullTopic } from "@/lib/topicLibrary";
import { getAllTopics } from "@/lib/content";
import { buildTodaysLearningQueue } from "@/lib/learningLoop";
import { buildCheckpointNeeds } from "@/lib/checkpointNeeds";
import { generateTodayMenu } from "@/lib/aiPlanner";
import { completeTopicStudy } from "@/lib/study";

const all = getAllTopics();
const byField = (field: TopicField) => all.filter((topic) => topic.field === field);
const tech = byField("technology");
const mgmt = byField("management");
const strat = byField("strategy");
const now = new Date("2026-09-23T09:00:00.000Z");

function state(checkpointId: CheckpointId, completed: TopicSummary[] = [], mastery: Record<string, number> = {}): AppState {
  return {
    progress: {
      level: 1, exp: 0, streakCount: 0, weakTags: [],
      completedTopics: completed.map((topic) => topic.id),
      topicMastery: mastery, topicMasteryStats: {}, reviewQueue: [],
      currentDay: 1, completedDays: [],
      checkpointProgress: { ...INITIAL_CHECKPOINT_PROGRESS, currentCheckpointId: checkpointId },
    },
    answers: [],
  };
}

function queue(appState: AppState, topics: TopicSummary[]) {
  return buildTodaysLearningQueue({ state: appState, progress: appState.progress, topics, now });
}

describe("Today follows the current checkpoint", () => {
  it("CP1 recommends an untouched field before more technology", () => {
    const s = state("cp1", [tech[0]]);
    const selected = queue(s, [tech[1], mgmt[0], strat[0]]);
    expect(selected[0].topicId).not.toBe(tech[1].id);
    expect([mgmt[0].id, strat[0].id]).toContain(selected[0].topicId);
    expect(selected[0].reason).toContain("CP1");
  });

  it("CP2 recommends management even when an unrelated technology topic is more important", () => {
    const s = state("cp2", [...tech.slice(0, 6), mgmt[0], ...strat.slice(0, 4)]);
    const selected = queue(s, [
      { ...tech[6], importance: 3 },
      { ...mgmt[1], importance: 1 },
      strat[4],
    ]);
    expect(selected[0].topicId).toBe(mgmt[1].id);
    expect(selected[0].reason).toContain("マネジメント");
    const menu = generateTodayMenu(
      { itExperience: "", dailyMinutes: "5", examPlan: "", confidence: 0, weekdayMinutes: 5 },
      s.progress, all, s.answers, now,
    );
    expect(menu.items[0].field).toBe("management");
  });

  it("CP2 values a field badge one step away above a general total step", () => {
    const s = state("cp2", [...tech.slice(0, 5), mgmt[0], ...strat.slice(0, 4)]);
    const selected = queue(s, [tech[5], mgmt[1], strat[4]]);
    expect(selected[0].topicId).toBe(tech[5].id);
    expect(selected[0].reason).toContain("テクノロジ基礎");
  });

  it("CP3 recommends an uncleared management quiz before an already covered field", () => {
    const completed = [...tech.slice(0, 9), ...mgmt.slice(0, 4), ...strat.slice(0, 5)];
    const mastery = Object.fromEntries([
      ...tech.slice(0, 8), ...mgmt.slice(0, 3), ...strat.slice(0, 5),
    ].map((topic) => [topic.id, 60]));
    const s = state("cp3", completed, mastery);
    const selected = queue(s, [tech[8], mgmt[3]]);
    expect(selected[0].topicId).toBe(mgmt[3].id);
    expect(selected[0].reason).toContain("確認問題");
  });

  it("CP4 still puts an overdue review first while reviewed topics are needed", () => {
    const s = state("cp4", [...tech.slice(0, 10)]);
    s.progress.reviewQueue = tech.slice(0, 5).map((topic, index) => ({
      topicId: topic.id,
      dueAt: index === 0 ? "2020-01-01T00:00:00.000Z" : "2020-01-02T00:00:00.000Z",
      reason: "復習",
    }));
    const selected = queue(s, [tech[0], mgmt[0]]);
    expect(selected[0]).toEqual(expect.objectContaining({ topicId: tech[0].id, kind: "overdue_review" }));
    expect(selected[0].reason).toContain("復習");
  });

  it("CP4 can recommend a completed topic near mastery when no review is due", () => {
    const completed = [...tech.slice(0, 13), ...mgmt.slice(0, 7)];
    const mastery = Object.fromEntries(completed.slice(0, 19).map((topic) => [topic.id, 75]));
    mastery[completed[19].id] = 70;
    const s = state("cp4", completed, mastery);
    const selected = queue(s, [completed[19], strat[0]]);
    expect(selected[0].topicId).toBe(completed[19].id);
    expect(selected[0].reason).toContain("習熟度");
  });

  it("CP4 review shortfall counts topics answered correctly in due reviews", () => {
    const s = state("cp4", tech.slice(0, 10));
    s.progress.reviewQueue = [{ topicId: tech[0].id, dueAt: "2020-01-01T00:00:00.000Z", reason: "復習" }];
    const shortfall = (next: AppState) => buildCheckpointNeeds(next).badges
      .find((need) => need.badge.id === "b-cp4-review-light")?.paths[0][0];
    const review = (next: AppState) => completeTopicStudy(next, tech[0].id, getFullTopic(tech[0].id)!.checkQuestions.map((q) => ({
      questionId: q.id, isCorrect: true, answeredAt: new Date().toISOString(), tag: "x", topicId: tech[0].id,
    })), {});
    const target = { metric: "reviewedCount", target: 20 };
    expect(shortfall(s)).toEqual({ ...target, current: 0 });
    const once = review(s);
    expect(shortfall(once)).toEqual({ ...target, current: 1 });
    // 期限前に解き直しても、同じトピックを重ねても増えない。
    expect(shortfall(review(once))).toEqual({ ...target, current: 1 });
  });

  it("CP4 weak-tag shortfall can fall after a correct retry of that tag", () => {
    const topic = tech[0];
    const tag = topic.tags[0];
    const s = state("cp4", tech.slice(0, 10));
    s.progress.weakTags = [tag, "other-a", "other-b"];
    s.answers = [tag, "other-a", "other-b"].map((answerTag, index) => ({
      questionId: `old-${index}`, selectedChoice: "B" as const, isCorrect: false,
      answeredAt: "2020-01-01T00:00:00.000Z", tag: answerTag, topicId: topic.id,
    }));
    const next = completeTopicStudy(s, topic.id, [{
      questionId: "retry", selectedChoice: "A", isCorrect: true,
      answeredAt: now.toISOString(), tag, topicId: topic.id,
    }], { retry: { questionId: "retry", state: "seen", attemptedBefore: true, firstAttemptAt: null, attemptCount: 2 } }, now);
    expect(next.progress.weakTags).not.toContain(tag);
    expect(next.progress.weakTags).toEqual(["other-a", "other-b"]);
  });

  it("CP5 recommends a nearly mastered topic for the mastered count", () => {
    const completed = [...tech.slice(0, 16), ...mgmt.slice(0, 9), ...strat.slice(0, 5)];
    const mastery = Object.fromEntries(completed.slice(0, 29).map((topic) => [topic.id, 75]));
    mastery[completed[29].id] = 70;
    const s = state("cp5", completed, mastery);
    const selected = queue(s, [completed[29], tech[25]]);
    expect(selected[0].topicId).toBe(completed[29].id);
    expect(selected[0].reason).toContain("CP5");
  });

  it("CP5 favors practice in the field below its mastery requirement", () => {
    const mastery = Object.fromEntries(all.map((topic) => [
      topic.id, topic.field === "management" ? 49 : 75,
    ]));
    const s = state("cp5", all, mastery);
    const selected = queue(s, [tech[0], mgmt[0]]);
    expect(selected[0].topicId).toBe(mgmt[0].id);
    expect(selected[0].reason).toContain("マネジメント");
  });

  it("CP6 recommends a nearly mastered topic without predicting readiness", () => {
    const completed = [...tech.slice(0, 21), ...mgmt.slice(0, 12), ...strat.slice(0, 7)];
    const mastery = Object.fromEntries(completed.slice(0, 39).map((topic) => [topic.id, 75]));
    mastery[completed[39].id] = 70;
    const s = state("cp6", completed, mastery);
    const selected = queue(s, [completed[39], tech[33]]);
    expect(selected[0].topicId).toBe(completed[39].id);
    expect(selected[0].reason).not.toMatch(/準備度.*(上がる|達成)/);
  });

  it("reports numeric shortfalls from the same required badge rules used by the gate", () => {
    const s = state("cp2", [...tech.slice(0, 5), mgmt[0], ...strat.slice(0, 4)]);
    const needs = buildCheckpointNeeds(s);
    expect(needs.badges.find((need) => need.badge.id === "b-cp2-basics-tech")?.paths).toEqual([[
      { metric: "completedByField", field: "technology", current: 5, target: 6 },
    ]]);
    expect(needs.badges.find((need) => need.badge.id === "b-cp2-basics-mgmt")?.paths).toEqual([[
      { metric: "completedByField", field: "management", current: 1, target: 3 },
    ]]);
  });
});
