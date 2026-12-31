import { describe, expect, it } from "vitest";
import type { AppState, ReviewItem, TodayActivity, TodaysLearningQueueItem, UserAnswer } from "@/types";
import { INITIAL_CHECKPOINT_PROGRESS } from "@/types/checkpoint";
import { getAllFullTopics } from "@/lib/topicLibrary";
import { generateTodayMenu } from "@/lib/aiPlanner";
import { buildTodaysLearningQueue, REVIEW_TOPIC_MINUTES } from "@/lib/learningLoop";
import { buildQuestRoute, isTaskDoneToday } from "@/lib/questRoute";
import { completeTopicStudy } from "@/lib/study";
import { allocateToday, orderToday, spentToday } from "@/lib/todayAllocation";

const topics = getAllFullTopics();
const NOW = new Date(2026, 9, 6, 20); // 新規の日
const NEXT_DAY = new Date(2026, 9, 7, 20); // 過去問の日
const daysAgo = (n: number) => new Date(NOW.getTime() - n * 86_400_000).toISOString();

function item(id: string, kind: TodaysLearningQueueItem["kind"], minutes: number): TodaysLearningQueueItem {
  const exam = kind === "past_exam";
  return {
    id, kind, priority: 0, estimatedMinutes: minutes, reason: "",
    ...(exam ? { activity: { id, kind: "past_exam_drill", estimatedMinutes: minutes } as TodayActivity } : { topicId: id }),
  };
}
const many = (prefix: string, kind: TodaysLearningQueueItem["kind"], minutes: number, n: number) =>
  Array.from({ length: n }, (_, i) => item(`${prefix}${i}`, kind, minutes));
const chosenOf = (ranked: TodaysLearningQueueItem[], budget: number, now = NOW) =>
  [...allocateToday({ ranked, budget, now }).chosen];

const reviews = many("r", "overdue_review", 5, 30);
const news = many("n", "new_topic", 20, 10);
const exam = item("e", "past_exam", 18);

describe("allocateToday", () => {
  it("splits the day into new topics, past exams and reviews", () => {
    const { chosen, used } = allocateToday({ ranked: [...reviews, exam, ...news], budget: 100, now: NOW });
    const count = (p: string) => [...chosen].filter((id) => id.startsWith(p)).length;
    expect([count("n"), count("e"), count("r")]).toEqual([2, 1, 8]); // 40分・18分・40分
    expect(used).toBeLessThanOrEqual(100);
  });

  it("gives the leftover to the others when one kind runs out", () => {
    expect(chosenOf([...reviews], 60)).toHaveLength(12);
    expect(chosenOf([...news], 60)).toEqual(["n0", "n1", "n2"]);
  });

  it("alternates new topics and past exams when both do not fit", () => {
    const ranked = [...reviews, item("e", "past_exam", 6), ...news];
    expect(chosenOf(ranked, 20)).toEqual(["r0", "n0"]);
    const examDay = chosenOf(ranked, 20, NEXT_DAY);
    expect(examDay).toContain("e");
    expect(examDay.some((id) => id.startsWith("n"))).toBe(false);
  });

  it("keeps a 5-minute day to one review, or one new topic without reviews", () => {
    expect(chosenOf([...reviews, ...news], 5)).toEqual(["r0"]);
    expect(chosenOf([...news], 5)).toEqual(["n0"]);
  });
});

describe("orderToday", () => {
  const ids = (list: TodaysLearningQueueItem[]) => orderToday(list).map((c) => c.id);
  const vocab = (id: string, anchorTopicId?: string): TodaysLearningQueueItem => ({
    id, kind: "flashcard", priority: 0, estimatedMinutes: 2, reason: "",
    activity: { id, kind: "vocab", estimatedMinutes: 2, anchorTopicId } as TodayActivity,
  });

  it("takes turns: review, new topic, past exam", () => {
    const list = [...reviews.slice(0, 4), exam, ...news.slice(0, 2)];
    expect(ids(list)).toEqual(["r0", "n0", "e", "r1", "n1", "r2", "r3"]);
  });

  it("keeps the queue order within a kind and drops nothing", () => {
    expect(ids(reviews)).toEqual(reviews.map((r) => r.id));
    expect(ids([...news.slice(0, 2), exam])).toEqual(["n0", "e", "n1"]);
    expect(ids([])).toEqual([]);
  });

  it("puts related words right after their topic, and other words last", () => {
    const list = [vocab("v-any"), vocab("v-n0", "n0"), ...reviews.slice(0, 2), news[0], exam];
    expect(ids(list)).toEqual(["r0", "n0", "v-n0", "e", "r1", "v-any"]);
  });
});

function learnedState(count: number): AppState {
  const learned = topics.slice(0, count);
  const answers: UserAnswer[] = learned.map((t) => ({
    questionId: t.checkQuestions[0].id, isCorrect: true, answeredAt: daysAgo(20), tag: "x", topicId: t.id,
  }));
  const reviewQueue: ReviewItem[] = learned.map((t, i) => ({ topicId: t.id, dueAt: daysAgo(1 + i), reason: "復習" }));
  return {
    profile: { itExperience: "", dailyMinutes: "30", examPlan: "", confidence: 0, weekdayMinutes: 30 },
    answers,
    progress: {
      level: 1, exp: 0, streakCount: 0, weakTags: [], completedTopics: learned.map((t) => t.id),
      topicMastery: {}, topicMasteryStats: {}, reviewQueue, currentDay: 1, completedDays: [],
      checkpointProgress: { ...INITIAL_CHECKPOINT_PROGRESS, currentCheckpointId: "cp2" },
    },
  };
}
const menuOf = (s: AppState, offeredTopicIds?: string[]) =>
  generateTodayMenu(s.profile, s.progress, topics, s.answers, NOW, 60, undefined, { offeredTopicIds });

describe("today's menu", () => {
  it("counts a review as a short quiz and starts from the oldest due date", () => {
    const menu = menuOf(learnedState(20));
    const review = menu.items.filter((i) => i.kind === "review");
    expect(review.every((i) => i.estimatedMinutes <= REVIEW_TOPIC_MINUTES)).toBe(true);
    expect(review[0].topicId).toBe(topics[19].id);
    expect(menu.items.some((i) => i.kind === "learn")).toBe(true);
    expect(menu.reviewItems.map((r) => r.topicId)).toEqual(review.map((i) => i.topicId));
  });

  it("offers a missed topic that was never studied as a new one", () => {
    const missed = topics[50];
    const s = learnedState(0);
    s.progress.reviewQueue = [{ topicId: missed.id, dueAt: daysAgo(1), reason: "公式過去問の誤答" }];
    const queued = buildTodaysLearningQueue({ state: s, progress: s.progress, topics, now: NOW })
      .find((i) => i.topicId === missed.id)!;
    expect(queued).toMatchObject({ kind: "new_topic", estimatedMinutes: missed.estimatedMinutes });
  });

  it("ends the day: finishing tasks does not keep adding more", () => {
    let s = learnedState(30);
    const first = menuOf(s);
    const seen = new Set(first.items.map((i) => i.topicId));
    let stored = first.items.map((i) => i.topicId);
    for (let step = 0; step < 40; step += 1) {
      const menu = menuOf(s, stored);
      if (menu.items.length === 0) break;
      const { topicId } = menu.items[0];
      seen.add(topicId);
      const topic = topics.find((t) => t.id === topicId)!;
      s = completeTopicStudy(s, topicId, topic.checkQuestions.map((q) => ({
        questionId: q.id, isCorrect: true, answeredAt: NOW.toISOString(), tag: "x", topicId,
      })), {}, NOW);
      stored = buildQuestRoute(s, menuOf(s, stored).items.map((i) => ({
        topicId: i.topicId, title: i.title, estimatedMinutes: i.estimatedMinutes,
        activity: i.kind === "learn" ? "learn" as const : "review" as const,
      })), stored, NOW).map((n) => n.topicId);
    }
    const done = menuOf(s, stored);
    expect(done.items).toEqual([]);
    expect(done.theme).toBe("今日のぶんは終わりました");
    expect(seen.size).toBe(first.items.length);
    // 終えた行は、復習は復習の時間のまま残る（教材の時間に戻らない）。
    const route = buildQuestRoute(s, [], stored, NOW);
    expect(route.every((n) => n.state === "done")).toBe(true);
    const total = route.reduce((sum, n) => sum + n.estimatedMinutes, 0);
    expect(total).toBeLessThanOrEqual(65);
  });
});

describe("spentToday", () => {
  it("separates new topics, reviews and past exam questions", () => {
    const s = learnedState(1);
    const at = NOW.toISOString();
    const fresh = topics[5];
    s.progress.completedTopics.push(fresh.id);
    s.answers.push(
      ...topics[0].checkQuestions.slice(0, 5).map((q) => ({ questionId: q.id, isCorrect: true, answeredAt: at, tag: "x", topicId: topics[0].id })),
      { questionId: fresh.checkQuestions[0].id, isCorrect: true, answeredAt: at, tag: "x", topicId: fresh.id },
      ...[1, 2, 3, 4, 5].map((n) => ({ questionId: `ipa-it-passport-2026-q00${n}`, isCorrect: true, answeredAt: at, tag: "x", topicId: topics[9].id })),
    );
    expect(spentToday(s.progress, s.answers, topics, NOW)).toEqual({
      learn: fresh.estimatedMinutes,
      review: REVIEW_TOPIC_MINUTES,
      exam: 6,
    });
    // 過去問でテーマに触れただけでは、そのレッスンを済みにしない。
    expect(isTaskDoneToday(s, topics[9].id, NOW)).toBe(false);
  });
});
