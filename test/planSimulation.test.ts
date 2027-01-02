import { describe, expect, it } from "vitest";
import type { AppState } from "@/types";
import type { ReferenceBook } from "@/types/referenceBook";
import { INITIAL_CHECKPOINT_PROGRESS } from "@/types/checkpoint";
import { getFullTopic } from "@/lib/topicLibrary";
import { getAllTopics } from "@/lib/content";
import { buildBookStudyOrder } from "@/lib/bookStudyOrder";
import {
  applyBadgeProgress,
  buildCheckpointGate,
  getCheckpointProgress,
  recordFinalExamAttempt,
} from "@/lib/checkpoints";
import { buildOfficialDrillIndex } from "@/lib/pastExam/officialIndex";
import { summarizeOfficialHistory } from "@/lib/pastExam/officialHistory";
import { recordPastExamLearningResult } from "@/lib/pastExam/scoring";
import { MINUTES_PER_QUESTION } from "@/lib/pastExam/kakomonRules";
import { completeTopicStudy } from "@/lib/study";
import { generateLearningPlan } from "@/lib/studyPlanner";
import { resolveTodayPace } from "@/lib/studyPace";
import { buildTodayActivities } from "@/lib/todayActivities";

// 計画どおりに毎日学ぶ人を、試験前日まで動かす。新規・過去問・復習のどれかが
// 止まる変更（優先度や見積もりの変更）を、ここで見つける。
// 想定正答率は忘却を仮定した簡単なモデルで、合格率の予測ではない（配分を比べるための値）。

const topics = getAllTopics();
const questions = buildOfficialDrillIndex();
const questionById = new Map(questions.map((q) => [q.id, q]));
const START = new Date(2026, 9, 5, 20);
const DAY_MS = 86_400_000;
const GUESS = 0.35;
const BEST = 0.95;

const bookOrder = buildBookStudyOrder({
  id: "b", title: "b", active: true, updatedAt: "2026-10-01T00:00:00Z",
  chapters: ["strategy", "management", "technology"].map((field, i) => ({
    id: field, title: field, order: i + 1,
    topicIds: topics.filter((t) => t.field === field).map((t) => t.id),
  })),
} as unknown as ReferenceBook, topics)!;

function random(seed: number) {
  let value = seed * 7919;
  return () => {
    value = (value * 1664525 + 1013904223) >>> 0;
    return value / 4294967296;
  };
}

type Options = {
  days: number;
  weekday: number;
  holiday: number;
  seed?: number;
  book?: boolean;
  /** 自動で増やした量を使わず、申告した時間だけ学ぶ。 */
  declaredOnly?: boolean;
  /** 計画の量は増えたまま、申告した時間になったら並び順の途中で切り上げる。 */
  stopsEarly?: boolean;
};

export function simulate({ days, weekday, holiday, seed = 1, book, declaredOnly, stopsEarly }: Options) {
  const next = random(seed);
  const exam = new Date(START.getFullYear(), START.getMonth(), START.getDate() + days);
  const pad = (n: number) => String(n).padStart(2, "0");
  let state: AppState = {
    profile: {
      itExperience: "", dailyMinutes: String(weekday), examPlan: "decided", confidence: 2,
      weekdayMinutes: weekday, holidayMinutes: holiday,
      examDate: `${exam.getFullYear()}-${pad(exam.getMonth() + 1)}-${pad(exam.getDate())}`,
    },
    answers: [],
    progress: {
      level: 1, exp: 0, streakCount: 0, weakTags: [], completedTopics: [], topicMastery: {},
      topicMasteryStats: {}, reviewQueue: [], currentDay: 1, completedDays: [],
      checkpointProgress: { ...INITIAL_CHECKPOINT_PROGRESS, currentCheckpointId: "cp1" },
    },
  };
  // 記憶: 半減期 half（日）と、最後に思い出した日 at
  const memory = new Map<string, { half: number; at: number }>();
  const recall = (id: string, day: number) => {
    const m = memory.get(id);
    return m ? 2 ** (-(day - m.at) / m.half) : 0;
  };
  const chance = (id: string, day: number) => GUESS + (BEST - GUESS) * recall(id, day);
  let pastQuestions = 0;
  let maxOverrun = 0;
  let declaredTotal = 0;
  let studied = 0;
  let planned = 0;
  let budgetTotal = 0;

  for (let day = 0; day < days; day += 1) {
    const now = new Date(START.getTime() + day * DAY_MS);
    const pace = resolveTodayPace(state, topics, now).pace!;
    const isWeekend = [0, 6].includes(now.getDay());
    const budget = declaredOnly ? (isWeekend ? holiday : weekday) : pace.minutes;
    const activities = buildTodayActivities({
      state, topics, now, budgetMinutes: budget, wordProgress: {}, topicStages: {},
      upcomingTopicIds: [], log: { offered: {}, done: {} },
    }).active;
    const { todayMenu } = generateLearningPlan(
      state, topics, now, budget, activities, book ? { book: { order: bookOrder }, orderKey: "b" } : undefined,
    );
    planned += todayMenu.totalMinutes;
    budgetTotal += budget;
    maxOverrun = Math.max(maxOverrun, todayMenu.totalMinutes - budget);
    declaredTotal += isWeekend ? holiday : weekday;
    for (const entry of todayMenu.sequence!) {
      // 長い教材で超えた分は、次の日に差し引く。
      if (stopsEarly && studied >= declaredTotal) break;
      studied += entry.type === "activity" ? entry.activity.estimatedMinutes : entry.item.estimatedMinutes;
      if (entry.type === "activity") {
        const { spec } = entry.activity;
        if (spec.kind === "vocab") continue;
        const { answeredIds } = summarizeOfficialHistory(state.answers, now);
        const count = spec.kind === "past_exam_drill" ? spec.count : 100;
        const field = spec.kind === "past_exam_drill" ? spec.field : undefined;
        const ids = spec.kind === "past_exam_retry"
          ? spec.questionIds
          : questions
            .filter((q) => !answeredIds.has(q.id) && (!field || q.field === field))
            .map((q) => ({ id: q.id, key: next() }))
            .sort((a, b) => a.key - b.key)
            .slice(0, count)
            .map((q) => q.id);
        pastQuestions += ids.length;
        const results = ids.map((questionId, i) => {
          const topicId = questionById.get(questionId)?.topicId ?? "";
          return { questionId, questionNumber: i + 1, topicId, selected: "A", isCorrect: next() < chance(topicId, day) - 0.05 };
        });
        for (const { topicId } of results) {
          const m = memory.get(topicId);
          if (!m) continue;
          m.half *= 1 + 0.6 * (1 - recall(topicId, day));
          m.at = day - (day - m.at) * 0.5;
        }
        state = recordPastExamLearningResult(state, { questions: results } as never, {}, {}, now);
        continue;
      }
      const { topicId } = entry.item;
      const topic = getFullTopic(topicId)!;
      const m = memory.get(topicId);
      const p = m ? chance(topicId, day) : 0.82;
      if (m) {
        m.half = Math.min(120, m.half * (1 + 1.5 * (1 - recall(topicId, day))));
        m.at = day;
      } else {
        memory.set(topicId, { half: 5, at: day });
      }
      state = completeTopicStudy(state, topicId, topic.checkQuestions.map((q) => ({
        questionId: q.id, isCorrect: next() < p, answeredAt: now.toISOString(),
        tag: topic.tags[0] ?? topic.field, topicId,
      })), {}, now);
    }
    state = applyBadgeProgress(state, undefined, now).state;
    const checkpointId = getCheckpointProgress(state).currentCheckpointId;
    const gate = buildCheckpointGate(state, checkpointId);
    if (gate.finalExamUnlocked && gate.checkpoint.finalExam && !gate.finalExamPassed) {
      state = recordFinalExamAttempt(state, {
        checkpointId, passed: true, correct: 1, total: 1, attemptedAt: now.toISOString(), wrongTopicIds: [],
      }, [], {}, undefined, now);
    }
  }

  const asked = questions.filter((q) => q.topicId);
  const score = asked.reduce((sum, q) => sum + chance(q.topicId!, days), 0) / asked.length;
  return {
    learned: state.progress.completedTopics.length,
    pastQuestions,
    score: Math.round(score * 100),
    maxOverrun,
    usage: Math.round((planned / budgetTotal) * 100) / 100,
    checkpoint: getCheckpointProgress(state).currentCheckpointId,
    due: state.progress.reviewQueue.filter((r) => Date.parse(r.dueAt) <= START.getTime() + days * DAY_MS).length,
  };
}

const longestTopic = Math.max(...topics.map((t) => t.estimatedMinutes));

describe("plan followed to the exam", () => {
  it.each([
    ["30 days", { days: 30, weekday: 20, holiday: 60 }, 150, 80],
    ["60 days", { days: 60, weekday: 20, holiday: 60 }, 300, 85],
    ["60 days in book order", { days: 60, weekday: 20, holiday: 60, book: true }, 250, 85],
  ])("covers everything and keeps past exams moving: %s", (_, options, minQuestions, minScore) => {
    const result = simulate(options);
    expect(result.learned).toBe(topics.length);
    expect(result.pastQuestions).toBeGreaterThanOrEqual(minQuestions);
    expect(result.score).toBeGreaterThanOrEqual(minScore);
  }, 30_000);

  it("does not stall when only the declared time is used, and stays near it", () => {
    const result = simulate({ days: 60, weekday: 20, holiday: 60, declaredOnly: true });
    expect(result.learned).toBeGreaterThanOrEqual(70);
    expect(result.pastQuestions).toBeGreaterThanOrEqual(100);
    // 1日の超過は、教材1件＋復習・過去問が枠より長い日の分まで。
    expect(result.maxOverrun).toBeLessThanOrEqual(longestTopic + 5 + 5 * MINUTES_PER_QUESTION);
    expect(result.usage).toBeLessThanOrEqual(1.25);
  }, 30_000);

  it("keeps new topics and past exams moving for someone who stops partway every day", () => {
    // 復習を先に固めて並べると、90日で22テーマ・想定48%で止まる。
    const result = simulate({ days: 90, weekday: 20, holiday: 30, stopsEarly: true });
    expect(result.learned).toBeGreaterThanOrEqual(90);
    expect(result.pastQuestions).toBeGreaterThanOrEqual(250);
    expect(result.score).toBeGreaterThanOrEqual(70);
  }, 30_000);
});
