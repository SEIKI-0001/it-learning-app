import { expect, it } from "vitest";
import type { AppState, QuestionExposureMap } from "@/types";
import type { PastExamResult } from "@/types/pastExam";
import { gradePastExam, recordPastExamLearningResult } from "@/lib/pastExam/scoring";
import { buildOfficialDrillIndex } from "@/lib/pastExam/officialIndex";
import { summarizeOfficialHistory } from "@/lib/pastExam/officialHistory";
import { getWeakTopics } from "@/lib/learningLoop";

it("records official past-exam misses as distinct evidence and next-day review", () => {
  const state: AppState = {
    progress: {
      level: 1, exp: 0, streakCount: 0, weakTags: [], completedTopics: [],
      topicMastery: { "tech-binary-data": 50 }, topicMasteryStats: {}, reviewQueue: [],
      currentDay: 1, completedDays: [],
    },
    answers: [],
  };
  const result: PastExamResult = {
    sessionId: "s1", year: 2026, mode: "exam", total: 1, correct: 0, unanswered: 0, rate: 0,
    byField: [{ field: "technology", total: 1, correct: 0, rate: 0 }],
    byTopic: [{ topicId: "tech-binary-data", total: 1, correct: 0, rate: 0 }],
    questions: [{
      questionId: "ipa-q1", questionNumber: 1, examField: "technology", selected: "B",
      correctChoice: "A", isCorrect: false, isUnanswered: false, topicId: "tech-binary-data",
    }],
  };

  const exposures: QuestionExposureMap = {
    "ipa-q1": {
      questionId: "ipa-q1", state: "seen", attemptedBefore: true,
      firstAttemptAt: "2026-08-01T00:00:00.000Z", attemptCount: 1,
    },
  };
  const next = recordPastExamLearningResult(state, result, {
    1: { selected: "B", answeredAt: "2026-08-11T00:00:00.000Z", timeSpentSeconds: 10 },
  }, exposures, new Date("2026-08-11T00:00:00.000Z"));

  expect(next.progress.topicMastery["tech-binary-data"]).toBeLessThan(50);
  expect(next.progress.topicMasteryStats?.["tech-binary-data"].recentEvidence[0].kind).toBe("past_exam");
  expect(getWeakTopics(next.progress.topicMasteryStats ?? {})[0].reason).toBe("summary_exam_miss");
  expect(next.progress.reviewQueue[0].dueAt).toBe("2026-08-12T00:00:00.000Z");
});

it("unknownの公式過去問回答には初見加点を付けない", () => {
  const state: AppState = {
    progress: {
      level: 1, exp: 0, streakCount: 0, weakTags: [], completedTopics: [],
      topicMastery: { "tech-binary-data": 50 }, topicMasteryStats: {}, reviewQueue: [],
      currentDay: 1, completedDays: [],
    },
    answers: [],
  };
  const result: PastExamResult = {
    sessionId: "s1", year: 2026, mode: "practice", total: 1, correct: 1,
    unanswered: 0, rate: 100,
    byField: [{ field: "technology", total: 1, correct: 1, rate: 100 }],
    byTopic: [{ topicId: "tech-binary-data", total: 1, correct: 1, rate: 100 }],
    questions: [{
      questionId: "ipa-q1", questionNumber: 1, examField: "technology", selected: "A",
      correctChoice: "A", isCorrect: true, isUnanswered: false, topicId: "tech-binary-data",
    }],
  };
  const answer = {
    1: { selected: "A" as const, answeredAt: "2026-08-11T00:00:00.000Z", timeSpentSeconds: 10 },
  };
  const unknown = recordPastExamLearningResult(
    state,
    result,
    answer,
    {},
    new Date("2026-08-11T00:00:00.000Z"),
  );
  const first = recordPastExamLearningResult(
    state,
    result,
    answer,
    {
      "ipa-q1": {
        questionId: "ipa-q1", state: "first", attemptedBefore: false,
        firstAttemptAt: "2026-08-11T00:00:00.000Z", attemptCount: 1,
      },
    },
    new Date("2026-08-11T00:00:00.000Z"),
  );
  const seen = recordPastExamLearningResult(
    state,
    result,
    answer,
    {
      "ipa-q1": {
        questionId: "ipa-q1", state: "seen", attemptedBefore: true,
        firstAttemptAt: "2026-08-01T00:00:00.000Z", attemptCount: 2,
      },
    },
    new Date("2026-08-11T00:00:00.000Z"),
  );

  expect(unknown.progress.topicMastery["tech-binary-data"])
    .toBe(seen.progress.topicMastery["tech-binary-data"]);
  expect(first.progress.topicMastery["tech-binary-data"])
    .toBeGreaterThan(unknown.progress.topicMastery["tech-binary-data"]);
});

it("scores unanswered questions as wrong but keeps them out of the learning record", () => {
  const now = new Date("2026-08-11T00:00:00.000Z");
  const questions = buildOfficialDrillIndex().filter((q) => q.topicId).slice(0, 100)
    .map((q, i) => ({ id: q.id, questionNumber: i + 1, examField: q.field, correctChoice: "A" as const, topicId: q.topicId! }));
  const topicIds = [...new Set(questions.map((q) => q.topicId))];
  const state: AppState = {
    progress: {
      level: 1, exp: 0, streakCount: 0, weakTags: [], completedTopics: topicIds,
      topicMastery: Object.fromEntries(topicIds.map((id) => [id, 80])), topicMasteryStats: {},
      reviewQueue: [], currentDay: 1, completedDays: [],
    },
    answers: [],
  };
  const answers = { 1: { selected: "B" as const, answeredAt: now.toISOString(), timeSpentSeconds: 10 } };
  const graded = gradePastExam({ sessionId: "s", year: 2026, mode: "practice", questions, answers });
  expect(graded).toMatchObject({ total: 100, correct: 0, unanswered: 99, rate: 0 });

  const next = recordPastExamLearningResult(state, graded, answers, {}, now);
  expect(next.answers.map((a) => a.questionId)).toEqual([questions[0].id]);
  expect(topicIds.filter((id) => next.progress.topicMastery[id] !== 80)).toEqual([questions[0].topicId]);
  expect(next.progress.reviewQueue.map((r) => r.topicId)).toEqual([questions[0].topicId]);
});

it("ignores unanswered questions that older versions saved as misses", () => {
  const [skipped, missed] = buildOfficialDrillIndex();
  const base = { isCorrect: false, answeredAt: "2026-08-10T00:00:00.000Z", tag: "x" };
  const history = summarizeOfficialHistory([
    { ...base, questionId: skipped.id },
    { ...base, questionId: missed.id, selectedChoice: "B" },
  ], new Date("2026-08-11T12:00:00.000Z"));
  expect([...history.answeredIds]).toEqual([missed.id]);
  expect(history.pendingWrongIds).toEqual([missed.id]);
});
