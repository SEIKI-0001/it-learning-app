// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import OutOfScopeLessons from "@/components/learn/OutOfScopeLessons";
import { LessonPager, LessonPosition, OutOfScopeNotice } from "@/components/learn/LessonSchemeParts";
import { EXAM_FIELDS_2027 } from "@/data/ipaSyllabus2027";
import { generateTodayMenu } from "@/lib/aiPlanner";
import {
  getAllTopics,
  getRecommendedTopicsForUser,
  getReviewItemsForUser,
  getTopicsForExam,
  getTopicsForScheme,
} from "@/lib/content";
import { QUEST_DEFS } from "@/lib/dailyQuests";
import { category2027Of, examSchemeOf, isTopicInScheme } from "@/lib/examScheme";
import { generateFinalExam } from "@/lib/finalExam";
import { buildGrowthChallenge } from "@/lib/growthChallenge";
import {
  getAdjacentLessons,
  getAllThemes,
  getContinueLesson,
  getLessonsForTheme,
  getLessonsOutOf2027,
  getThemeProgress,
  getThemesForScheme,
} from "@/lib/learningCatalog";
import { buildMockExamInsights, generateMockExam, mockExamFieldScores, scoreMockExam } from "@/lib/mockExam";
import { computeProgressSummary } from "@/lib/progressSummary";
import { buildWeeklyPlan, generateLearningPlan, resolveWeeklyPlan, weekStartKey } from "@/lib/studyPlanner";
import { getAllFullTopics } from "@/lib/topicLibrary";
import type { AppState, ReviewItem } from "@/types";

const mocks = vi.hoisted(() => ({ state: undefined as unknown }));
vi.mock("@/lib/useAppState", () => ({ useAppState: () => [mocks.state, vi.fn()] }));

afterEach(cleanup);

const NOW = new Date("2027-01-20T03:00:00.000Z");
const outOfScope = getAllTopics().filter((t) => !isTopicInScheme(t.id, "2027")).map((t) => t.id);

function stateFor(examDate: string, progress: Partial<AppState["progress"]> = {}): AppState {
  return {
    profile: { examDate, dailyMinutes: 60, weakFields: [] } as unknown as AppState["profile"],
    progress: {
      level: 1,
      exp: 0,
      streakCount: 0,
      weakTags: [],
      completedTopics: [],
      topicMastery: {},
      reviewQueue: [],
      currentDay: 1,
      completedDays: [],
      ...progress,
    },
    answers: [],
  };
}

const CURRENT = "2027-03-15";
const NEW = "2027-04-15";
const review = (topicId: string): ReviewItem =>
  ({ topicId, reason: "確認", dueAt: "2027-01-01T00:00:00.000Z" }) as unknown as ReviewItem;

describe("受ける試験のテーマ", () => {
  it("試験日で範囲が決まり、同じ範囲なら同じ配列を返す", () => {
    expect(examSchemeOf({ examDate: CURRENT }, NOW)).toBe("current");
    expect(examSchemeOf({ examDate: NEW }, NOW)).toBe("2027");
    expect(getTopicsForExam({ examDate: NEW }, NOW)).toBe(getTopicsForScheme("2027"));
    expect(outOfScope).toHaveLength(12);
    expect(getTopicsForScheme("2027").map((t) => t.id)).toEqual(
      getAllTopics().map((t) => t.id).filter((id) => !outOfScope.includes(id)),
    );
  });

  it("現行試験の人には、新試験のために足したテーマだけを出さない", () => {
    expect(getTopicsForScheme("current").map((t) => t.id)).toEqual(
      getAllTopics().map((t) => t.id).filter((id) => !id.startsWith("ip27-")),
    );
  });
});

describe("学習計画と復習", () => {
  it("新試験の人のおすすめと復習に、対象外のテーマを出さない", () => {
    const inScope = getTopicsForScheme("2027")[0].id;
    const { progress } = stateFor(NEW, { reviewQueue: [review(outOfScope[0]), review(inScope)] });
    expect(getRecommendedTopicsForUser({ progress, scheme: "2027" }).map((t) => t.id))
      .not.toContain(outOfScope[0]);
    const ids = (scheme: "current" | "2027") =>
      getReviewItemsForUser({ progress, scheme }, NOW).map((item) => item.topicId);
    expect(ids("2027")).toEqual([inScope]);
    expect(ids("current")).toContain(outOfScope[0]);
  });

  it("今日・週の計画のどちらにも、対象外のテーマが入らない", () => {
    // 対象外以外をほぼ学び終えた人。以前は残った対象外のテーマが並んだ。
    const done = getTopicsForScheme("2027").map((t) => t.id).slice(3);
    const state = stateFor(NEW, { completedTopics: done, reviewQueue: outOfScope.map(review) });
    const menu = generateTodayMenu(state.profile, state.progress, undefined, [], NOW);
    const weekly = buildWeeklyPlan(state, undefined, NOW);
    const ids = [...menu.items.map((i) => i.topicId), ...weekly.topicIds, ...weekly.reviewIds];
    expect(ids.length).toBeGreaterThan(0);
    expect(ids.filter((id) => outOfScope.includes(id))).toEqual([]);

    // 同じ学習状況でも、現行試験の人には残りのテーマとして出る。
    const inScope = getTopicsForScheme("2027").map((t) => t.id);
    const before = buildWeeklyPlan(stateFor(CURRENT, { completedTopics: inScope }), undefined, NOW);
    expect(before.topicIds.some((id) => outOfScope.includes(id))).toBe(true);
  });

  it("保存済みの今週の計画に対象外のテーマが残っていれば作り直す", () => {
    const weeklyPlan = {
      ...buildWeeklyPlan(stateFor(NEW), undefined, NOW),
      weekStartDate: weekStartKey(NOW),
      topicIds: [outOfScope[0]],
    };
    const rebuilt = resolveWeeklyPlan(stateFor(NEW, { weeklyPlan }), undefined, NOW);
    expect(rebuilt.topicIds).not.toContain(outOfScope[0]);
    expect(rebuilt.revisedAt).toBe(NOW.toISOString());
    // 現行試験の人の計画は、これまでどおりそのまま使う。
    expect(resolveWeeklyPlan(stateFor(CURRENT, { weeklyPlan }), undefined, NOW)).toBe(weeklyPlan);
  });

  it("対象外のテーマを学習済みでも、進捗は100%を超えない", () => {
    const all = getAllTopics().map((t) => t.id);
    const { progress } = stateFor(NEW, { completedTopics: all });
    expect(computeProgressSummary(getTopicsForScheme("2027"), progress).completedRatio).toBe(1);
    const plan = generateLearningPlan(stateFor(NEW, { completedTopics: outOfScope }), undefined, NOW);
    expect(plan.completedTopicCount).toBe(0);
    expect(plan.totalTopicCount).toBe(86);
  });

  it("対象外の復習だけが残っている日は、消化できない復習ミッションを出さない", () => {
    const quest = QUEST_DEFS.find((q) => q.id === "review_one")!;
    const reviewQueue = [review(outOfScope[0])];
    expect(quest.isAvailable!(stateFor(NEW, { reviewQueue }), {})).toBe(false);
    expect(quest.isAvailable!(stateFor(CURRENT, { reviewQueue }), {})).toBe(true);
  });
});

describe("100問模試", () => {
  it.each(["a", "b", "c"])("新試験の人には45/25/30で、対象外のテーマを出さない（%s）", (seed) => {
    const exam = generateMockExam(stateFor(NEW), getAllFullTopics(), seed);
    expect(new Set(exam.questions.map((q) => q.id)).size).toBe(100);
    const topicIds = Object.values(exam.topicIdByQuestionId);
    expect(topicIds.filter((id) => outOfScope.includes(id))).toEqual([]);
    for (const [field, { questionCount }] of Object.entries(EXAM_FIELDS_2027)) {
      expect(topicIds.filter((id) => category2027Of(id)?.field === field)).toHaveLength(questionCount);
    }
  });

  it("結果も新試験の分野で出し、履歴のキーは今の3分野のまま残す", () => {
    const exam = generateMockExam(stateFor(NEW), getAllFullTopics(), "score");
    const result = scoreMockExam(exam, exam.questions.map((q) => ({
      questionId: q.id,
      isCorrect: category2027Of(exam.topicIdByQuestionId[q.id])?.field === "business",
      answeredAt: NOW.toISOString(),
      tag: q.id,
      topicId: exam.topicIdByQuestionId[q.id],
    })));
    expect(mockExamFieldScores(result).map((s) => [s.label, s.correct, s.total])).toEqual([
      ["ビジネス系", 45, 45],
      ["テクノロジ系", 0, 25],
      ["セキュリティ・倫理系", 0, 30],
    ]);
    expect(Object.values(result.fieldScores).reduce((sum, s) => sum + s.total, 0)).toBe(100);
    for (const q of exam.questions) {
      const topic = getAllTopics().find((t) => t.id === exam.topicIdByQuestionId[q.id]);
      expect(exam.fieldByQuestionId[q.id]).toBe(topic?.field);
    }
    expect(buildMockExamInsights(result).message).toMatch(/^(テクノロジ系|セキュリティ・倫理系)の/);
  });

  it("現行試験の人は35/20/45のままで、保存する形も変えない", () => {
    const exam = generateMockExam(stateFor(CURRENT), getAllFullTopics(), "same");
    const result = scoreMockExam(exam, []);
    expect(exam).not.toHaveProperty("scheme");
    expect(result).not.toHaveProperty("fieldScores2027");
    expect(mockExamFieldScores(result).map((s) => s.total)).toEqual([35, 20, 45]);
  });
});

describe("チェックポイントの最終試験", () => {
  it("学んだ範囲内の問題で足りるときは、対象外のテーマから出さない", () => {
    const completedTopics = getAllTopics().map((t) => t.id);
    const exam = generateFinalExam(stateFor(NEW, { completedTopics }), "cp1", getAllFullTopics(), { attemptId: "t" });
    expect(Object.values(exam.topicIdByQuestionId).filter((id) => outOfScope.includes(id))).toEqual([]);
  });

  it("対象外のテーマしか学んでいない人でも、試験は組める", () => {
    expect(() =>
      generateFinalExam(stateFor(NEW, { completedTopics: outOfScope }), "cp1", getAllFullTopics(), { attemptId: "t" }),
    ).not.toThrow();
  });
});

describe("「学ぶ」の一覧", () => {
  it("新試験の一覧は86レッスンで、残りの12は範囲外としてまとめる", () => {
    const inList = getThemesForScheme("2027").flatMap(getLessonsForTheme).map((t) => t.id);
    expect(inList).toHaveLength(86);
    expect([...inList, ...getLessonsOutOf2027().map((t) => t.id)].sort())
      .toEqual(getAllTopics().map((t) => t.id).sort());
    expect(getThemesForScheme("2027").every((t) => t.sections.every((s) => s.lessonIds.length > 0))).toBe(true);
    expect(getThemesForScheme("current")).toEqual(getAllThemes());
  });

  it("対象外を学習済みでも、章の進捗に数えない", () => {
    const { progress } = stateFor(NEW, { completedTopics: outOfScope });
    const done = getThemesForScheme("2027").map((t) => getThemeProgress(t, progress).completedLessons);
    expect(done.every((count) => count === 0)).toBe(true);
  });

  it("続きと前後のレッスンは、対象外を飛ばす", () => {
    for (const topic of getAllTopics()) {
      const { previous, next } = getAdjacentLessons(topic.id, "2027");
      for (const lesson of [previous, next]) {
        if (lesson) expect(outOfScope).not.toContain(lesson.id);
      }
      const { progress } = stateFor(NEW, { completedTopics: [topic.id] });
      expect(outOfScope).not.toContain(getContinueLesson(progress, "2027")?.id);
    }
  });

  it("範囲外のレッスンへは、一覧の最後から開ける", () => {
    render(<OutOfScopeLessons progress={undefined} />);
    expect(screen.getByText("新試験では出題されないレッスン（12）")).toBeInTheDocument();
    expect(screen.getAllByRole("link", { hidden: true })).toHaveLength(12);
  });
});

describe("レッスン画面", () => {
  const links = {
    current: { next: { title: "現行の次", href: "/a" } },
    "2027": { next: { title: "新試験の次", href: "/b" } },
  };
  const positions = { current: { number: 2, total: 5 }, "2027": { number: 0, total: 2 } };
  const show = () =>
    render(
      <>
        <LessonPager links={links} themeHref="/t" />
        <LessonPosition positions={positions} />
        <OutOfScopeNotice />
      </>,
    );

  it("新試験の人には範囲外の説明と、範囲内の次のレッスンを出す", () => {
    mocks.state = stateFor(NEW);
    show();
    expect(screen.getByRole("note")).toHaveTextContent("新試験では出題されない内容です");
    expect(screen.getByText("新試験の次")).toBeInTheDocument();
    expect(screen.queryByText("2/5")).toBeNull();
  });

  it.each([["現行試験の人", stateFor(CURRENT)], ["読み込み中", undefined]])("%sには今までどおり出す", (_, state) => {
    mocks.state = state;
    show();
    expect(screen.queryByRole("note")).toBeNull();
    expect(screen.getByText("現行の次")).toBeInTheDocument();
    expect(screen.getByText("2/5")).toBeInTheDocument();
  });
});

describe("成長の確認の出題", () => {
  it("新試験を受ける人には、範囲外になったテーマの問題を出さない", () => {
    const question = getAllFullTopics().find((t) => t.id === outOfScope[0])!.checkQuestions[0];
    const answers = [
      {
        questionId: question.id,
        topicId: outOfScope[0],
        tag: "tag",
        selectedChoice: "A" as const,
        isCorrect: false,
        answeredAt: "2026-12-01T00:00:00.000Z",
      },
    ];
    const idsFor = (examDate: string) =>
      buildGrowthChallenge({
        state: { ...stateFor(examDate), answers },
        topics: getAllFullTopics(),
        now: NOW,
      }).map((item) => item.question.id);

    expect(idsFor(CURRENT)).toEqual([question.id]);
    expect(idsFor(NEW)).toEqual([]);
  });
});
