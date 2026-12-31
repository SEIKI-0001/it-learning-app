import { describe, expect, it } from "vitest";
import type { AppState, QuestionExposureMap } from "@/types";
import { getAllFullTopics } from "@/lib/topicLibrary";
import { generateFinalExam, usesOfficialPastExam } from "@/lib/finalExam";
import { getQuestionForDelivery, questionRecordToCheckQuestion } from "@/lib/questionBank";
import { buildOfficialDrillIndex } from "@/lib/pastExam/officialIndex";
import { parseOfficialQuestionId } from "@/lib/pastExam/officialHistory";
import {
  buildOfficialFinalExamRequest,
  parseOfficialFinalExamRequest,
  selectOfficialFinalExamIds,
} from "@/lib/pastExam/finalExamSelection";
import { recordFinalExamAttempt } from "@/lib/checkpoints";

const cp1Topics = [
  "tech-binary-data",
  "tech-computer-core",
  "mgmt-development-process",
  "strat-enterprise-activities",
];

function state(completedTopics = cp1Topics): AppState {
  return {
    progress: {
      level: 1,
      exp: 0,
      streakCount: 0,
      weakTags: [],
      completedTopics,
      topicMastery: {},
      reviewQueue: [],
      currentDay: 1,
      completedDays: [],
    },
    answers: [],
  };
}

describe("roadmap final exams", () => {
  it("uses only completed, in-scope topics with deterministic duplicate-free selection", () => {
    const first = generateFinalExam(state(), "cp1", getAllFullTopics(), { attemptId: "attempt-1" });
    const second = generateFinalExam(state(), "cp1", getAllFullTopics(), { attemptId: "attempt-1" });

    expect(first.questions).toHaveLength(6);
    expect(new Set(first.questions.map((question) => question.id)).size).toBe(6);
    expect(first.questions.map((question) => question.id)).toEqual(
      second.questions.map((question) => question.id),
    );
    for (const topicId of Object.values(first.topicIdByQuestionId)) {
      expect(cp1Topics).toContain(topicId);
    }
  });

  it("excludes recent questions when its declared scope has enough alternatives", () => {
    const first = generateFinalExam(state(), "cp1", getAllFullTopics(), { attemptId: "attempt-1" });
    const retry = generateFinalExam(state(), "cp1", getAllFullTopics(), {
      attemptId: "attempt-2",
      recentQuestionIds: first.questions.map((question) => question.id),
    });

    expect(retry.reusedRecentQuestion).toBe(false);
    expect(retry.questions.some((question) => first.questions.some((old) => old.id === question.id))).toBe(false);
  });

  it("never fills a checkpoint exam with unlearned topics", () => {
    expect(() => generateFinalExam(state(["tech-binary-data"]), "cp1", getAllFullTopics())).toThrow(
      "scoped questions from completed topics",
    );
  });

  it("records answers as mastery evidence without changing the existing pass result", () => {
    const current = state();
    current.progress.topicMastery = { "tech-binary-data": 50 };
    const answers = [{
      questionId: "tech-binary-data-q1",
      selectedChoice: "B" as const,
      isCorrect: false,
      answeredAt: "2026-08-11T00:00:00.000Z",
      tag: "binary",
      topicId: "tech-binary-data",
    }];
    const exposures: QuestionExposureMap = {
      "tech-binary-data-q1": {
        questionId: "tech-binary-data-q1",
        state: "seen",
        attemptedBefore: true,
        firstAttemptAt: "2026-08-01T00:00:00.000Z",
        attemptCount: 2,
      },
    };
    const next = recordFinalExamAttempt(
      current,
      {
        checkpointId: "cp1",
        passed: false,
        correct: 0,
        total: 1,
        attemptedAt: "2026-08-11T00:00:00.000Z",
        wrongTopicIds: ["tech-binary-data"],
      },
      answers,
      exposures,
      undefined,
      new Date("2026-08-11T00:00:00.000Z"),
    );

    expect(next.progress.checkpointProgress?.clearedCheckpointIds).not.toContain("cp1");
    expect(next.progress.topicMastery["tech-binary-data"]).toBeLessThan(50);
    expect(next.progress.topicMasteryStats?.["tech-binary-data"].recentEvidence[0].kind).toBe("checkpoint");
    expect(next.progress.topicMasteryStats?.["tech-binary-data"].recentEvidence[0]).toEqual(
      expect.objectContaining({ exposureState: "seen", isFirstSeen: false }),
    );
    expect(next.answers).toHaveLength(1);
  });
});

describe("CP5 final exam from official past exams", () => {
  const index = buildOfficialDrillIndex();
  const toQuestions = (ids: string[]) =>
    ids.map((id) => {
      const record = getQuestionForDelivery(id, "official_past_exam")!;
      return { question: questionRecordToCheckQuestion(record), topicId: record.primaryTopicId };
    });

  it("is the only checkpoint that uses official past exams", () => {
    expect(usesOfficialPastExam("cp5")).toBe(true);
    for (const id of ["cp1", "cp2", "cp3", "cp4", "cp6"] as const) {
      expect(usesOfficialPastExam(id)).toBe(false);
    }
  });

  it("selects 15 official questions in the real exam field ratio", () => {
    const ids = selectOfficialFinalExamIds(
      index,
      buildOfficialFinalExamRequest(state(), 15, "attempt-1"),
    );
    expect(ids).toHaveLength(15);
    expect(new Set(ids).size).toBe(15);
    const byField = { strategy: 0, management: 0, technology: 0 };
    for (const id of ids) byField[parseOfficialQuestionId(id)!.field] += 1;
    expect(byField).toEqual({ strategy: 5, management: 3, technology: 7 });
  });

  it("prefers official questions the user has not answered yet", () => {
    const answered = index.slice(0, 400).map((entry) => entry.id);
    const current = state();
    current.answers = answered.map((questionId) => ({
      questionId,
      selectedChoice: "A" as const,
      isCorrect: true,
      answeredAt: "2026-10-01T00:00:00.000Z",
      tag: "official",
    }));
    const ids = selectOfficialFinalExamIds(
      index,
      buildOfficialFinalExamRequest(current, 15, "attempt-2"),
    );
    expect(ids.some((id) => answered.includes(id))).toBe(false);
  });

  it("builds the exam from the given official questions instead of check questions", () => {
    const ids = selectOfficialFinalExamIds(index, buildOfficialFinalExamRequest(state(), 15, "a"));
    const exam = generateFinalExam(state(), "cp5", getAllFullTopics(), {
      attemptId: "a",
      officialQuestions: toQuestions(ids),
    });
    expect(exam.questions.map((question) => question.id)).toEqual(ids);
    expect(exam.questions.every((question) => question.origin === "official_past")).toBe(true);
    expect(exam.questions.every((question) => question.shuffleChoices === false)).toBe(true);
    for (const question of exam.questions) {
      expect(exam.topicIdByQuestionId[question.id]).toBe(
        getQuestionForDelivery(question.id, "official_past_exam")!.primaryTopicId,
      );
    }
  });

  it("does not fall back to check questions when official questions are missing", () => {
    expect(() => generateFinalExam(state(), "cp5", getAllFullTopics(), { officialQuestions: [] })).toThrow(
      "official past exam questions",
    );
  });

  it("rejects malformed selection requests", () => {
    expect(parseOfficialFinalExamRequest({ count: 15 })).toBeNull();
    expect(parseOfficialFinalExamRequest({
      count: 500, answeredIds: [], wrongIds: [], weakTopicIds: [], seed: "s",
    })).toBeNull();
    expect(parseOfficialFinalExamRequest({
      count: 15, answeredIds: [], wrongIds: [], weakTopicIds: [], seed: "s",
    })).not.toBeNull();
  });
});
