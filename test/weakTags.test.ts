import { describe, expect, it } from "vitest";
import type { AppState, UserAnswer } from "@/types";
import { getAllTopics } from "@/lib/content";
import { mergeAppState } from "@/lib/mergeAppState";
import { recordCheckpointExamResult } from "@/lib/checkpointExam";
import { recordFinalExamAttempt } from "@/lib/checkpoints";
import { recordPastExamLearningResult } from "@/lib/pastExam/scoring";
import { unresolvedWeakTags } from "@/lib/weakTags";

// 克服した苦手タグが、試験の記録や端末間の同期で戻らないこと。

const [topicA, topicB] = getAllTopics();
const NOW = new Date("2026-11-10T03:00:00.000Z");

function answer(tag: string, isCorrect: boolean, day: number, topicId = topicA.id): UserAnswer {
  return {
    questionId: `${tag}-${day}`, isCorrect, tag, topicId,
    answeredAt: `2026-11-0${day}T03:00:00.000Z`,
  };
}

function state(answers: UserAnswer[], weakTags: string[]): AppState {
  return {
    answers,
    progress: {
      level: 1, exp: 0, streakCount: 0, weakTags, completedTopics: [], topicMastery: {},
      topicMasteryStats: {}, reviewQueue: [], currentDay: 1, completedDays: [],
    },
  };
}

const resolved = [answer("solved", false, 1), answer("solved", true, 2), answer("open", false, 3)];

describe("weakTags", () => {
  it("keeps only tags whose latest answer is wrong", () => {
    expect(unresolvedWeakTags(resolved)).toEqual(["open"]);
  });

  it("does not bring a resolved tag back after an exam", () => {
    const before = state(resolved, ["open"]);
    const correct = answer("other", true, 9, topicB.id);
    const attempt = {
      checkpointId: "cp1" as const, passed: true, correct: 1, total: 1,
      attemptedAt: NOW.toISOString(), wrongTopicIds: [],
    };
    const past = recordPastExamLearningResult(
      before,
      { questions: [{ questionId: "q", questionNumber: 1, topicId: topicB.id, isCorrect: true }] } as never,
      {}, {}, NOW,
    );
    for (const after of [
      recordCheckpointExamResult(before, [correct], {}, NOW),
      recordFinalExamAttempt(before, attempt, [correct], {}, undefined, NOW),
      past,
    ]) {
      expect(after.progress.weakTags).toEqual(["open"]);
    }
  });

  it("drops a tag solved on the other device, and keeps tags without answers", () => {
    const local = state(resolved.slice(0, 1), ["solved", "legacy"]);
    const server = state(resolved, ["open"]);
    expect(mergeAppState(local, server).progress.weakTags.sort()).toEqual(["legacy", "open"]);
  });
});
