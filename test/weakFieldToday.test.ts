import { describe, expect, it } from "vitest";
import type { AppState } from "@/types";
import type { CheckpointId } from "@/types/checkpoint";
import type { TopicSummary, TopicField } from "@/types/content";
import { INITIAL_CHECKPOINT_PROGRESS } from "@/types/checkpoint";
import { getAllTopics, getTopic } from "@/lib/content";
import { buildTodaysLearningQueue, TODAY_ACTIVITY_PRIORITY } from "@/lib/learningLoop";
import { generateTodayMenu } from "@/lib/aiPlanner";

// 初回設定で選んだ苦手分野が、今日の新規トピックの順に効くこと。

const all = getAllTopics();
const FIELDS: TopicField[] = ["technology", "management", "strategy"];
const NOW = new Date("2026-10-05T03:00:00.000Z");
const of = (field: TopicField, n: number) => all.filter((t) => t.field === field).slice(0, n);

function state(checkpointId: CheckpointId, weakFields: TopicField[], completed: TopicSummary[] = []): AppState {
  return {
    profile: {
      itExperience: "", dailyMinutes: "30", examPlan: "decided", confidence: 2,
      weekdayMinutes: 30, weakFields,
    },
    answers: [],
    progress: {
      level: 1, exp: 0, streakCount: 0, weakTags: [], completedTopics: completed.map((t) => t.id),
      topicMastery: {}, topicMasteryStats: {}, reviewQueue: [], currentDay: 1, completedDays: [],
      checkpointProgress: { ...INITIAL_CHECKPOINT_PROGRESS, currentCheckpointId: checkpointId },
    },
  };
}

const queue = (s: AppState) =>
  buildTodaysLearningQueue({ state: s, progress: s.progress, topics: all, now: NOW });

describe("weak fields in Today", () => {
  it.each(FIELDS)("starts the first day with %s when it is chosen", (field) => {
    const s = state("cp1", [field]);
    const menu = generateTodayMenu(s.profile, s.progress, all, [], NOW);
    expect(menu.items[0].field).toBe(field);
  });

  it("does not override the field the checkpoint needs next", () => {
    const s = state("cp1", ["technology"], of("technology", 1));
    expect(getTopic(queue(s)[0].topicId!)!.field).not.toBe("technology");
  });

  it("changes nothing when no field, or every field, is chosen", () => {
    const ids = (s: AppState) => queue(s).map((item) => item.topicId);
    expect(ids(state("cp1", FIELDS))).toEqual(ids(state("cp1", [])));
  });

  it("stays below late vocabulary review when the checkpoint has no needs", () => {
    const s = state("cp1", ["technology"], FIELDS.flatMap((f) => of(f, 1)));
    const fresh = queue(s).filter((item) => item.kind === "new_topic");
    expect(getTopic(fresh[0].topicId!)!.field).toBe("technology");
    expect(fresh[0].priority).toBeLessThan(TODAY_ACTIVITY_PRIORITY.wordsReviewLate);
  });
});
