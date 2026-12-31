import type {
  AppState,
  QuestionExposureMap,
  UserAnswer,
  WeakTopic,
} from "@/types";
import { FIELD_LABELS, type CheckQuestion, type ExamTopic, type TopicField, type TopicSummary } from "@/types/content";
import { EXAM_FIELDS_2027, type ExamField2027 } from "@/data/ipaSyllabus2027";
import { getAllTopics, getTopic } from "@/lib/content";
import { category2027Of, examSchemeOf, isTopicInScheme, type ExamScheme } from "@/lib/examScheme";
import { updateLearningLoopProgress } from "@/lib/learningLoop";
import { exposureStateFor } from "@/lib/questionExposure";
import { unresolvedWeakTags } from "@/lib/weakTags";

export const MOCK_EXAM_RULE = {
  questionCount: 100,
  timeLimitSeconds: 120 * 60,
  fieldQuestionCounts: {
    strategy: 35,
    management: 20,
    technology: 45,
  } satisfies Record<TopicField, number>,
} as const;

/** 新試験の分野の並び順（試験要綱の順）。 */
const FIELDS_2027 = Object.keys(EXAM_FIELDS_2027) as ExamField2027[];

export type MockExam = {
  /** 新試験の配分で作った模試にだけ付ける。無ければ現行試験の配分。 */
  scheme?: "2027";
  questions: CheckQuestion[];
  topicIdByQuestionId: Record<string, string>;
  /** 学習履歴のキーになる今の3分野。新試験の配分で作ったときも、この分類で持つ。 */
  fieldByQuestionId: Record<string, TopicField>;
};

export type MockExamResult = {
  correct: number;
  total: number;
  fieldScores: Record<TopicField, { correct: number; total: number }>;
  /** 新試験の配分で作った模試の、新試験の分野ごとの点。 */
  fieldScores2027?: Record<ExamField2027, { correct: number; total: number }>;
  topicScores: { topicId: string; correct: number; total: number; rate: number }[];
  weakTopics: WeakTopic[];
  wrongTopicIds: string[];
};

type QuestionSource = {
  question: CheckQuestion;
  topicId: string;
  field: TopicField;
};

/** 文字列から再現可能な疑似乱数を作る。模試の途中で設問順が変わらない。 */
function seedNumber(seed: string): number {
  let value = 2166136261;
  for (let index = 0; index < seed.length; index += 1) {
    value ^= seed.charCodeAt(index);
    value = Math.imul(value, 16777619);
  }
  return value >>> 0;
}

function shuffled<T>(items: T[], seed: string): T[] {
  let value = seedNumber(seed) || 1;
  const random = () => {
    value = (value * 1664525 + 1013904223) >>> 0;
    return value / 0x1_0000_0000;
  };
  const copy = [...items];
  for (let index = copy.length - 1; index > 0; index -= 1) {
    const target = Math.floor(random() * (index + 1));
    [copy[index], copy[target]] = [copy[target], copy[index]];
  }
  return copy;
}

function selectFromField(
  pool: QuestionSource[],
  count: number,
  usedQuestionIds: Set<string>,
  recentQuestionIds: Set<string>,
  seed: string,
): QuestionSource[] {
  const randomized = shuffled(pool, seed);
  const selected: QuestionSource[] = [];
  // 直近に解いた設問を避け、同一トピックの連続出題も抑える。
  for (const skipRecent of [true, false]) {
    const lastTopicIds = new Set<string>();
    for (const item of randomized) {
      if (selected.length >= count) break;
      if (usedQuestionIds.has(item.question.id)) continue;
      if (skipRecent && recentQuestionIds.has(item.question.id)) continue;
      if (lastTopicIds.has(item.topicId) && selected.length < Math.min(count, 8)) continue;
      selected.push(item);
      usedQuestionIds.add(item.question.id);
      lastTopicIds.add(item.topicId);
    }
  }
  return selected;
}

export type MockExamField = { id: string; label: string; questionCount: number };

/** 模試の分野の名前と出題数。受ける試験によって分野そのものが変わる。 */
export function mockExamFields(scheme: ExamScheme): MockExamField[] {
  if (scheme === "2027") return FIELDS_2027.map((id) => ({ id, ...EXAM_FIELDS_2027[id] }));
  return (Object.keys(MOCK_EXAM_RULE.fieldQuestionCounts) as TopicField[]).map((id) => ({
    id,
    label: FIELD_LABELS[id],
    questionCount: MOCK_EXAM_RULE.fieldQuestionCounts[id],
  }));
}

/** 結果画面に出す分野ごとの点。どちらの配分で作った模試かは、結果そのものから決まる。 */
export function mockExamFieldScores(
  result: MockExamResult,
): (MockExamField & { correct: number; total: number })[] {
  const scores: Record<string, { correct: number; total: number }> =
    result.fieldScores2027 ?? result.fieldScores;
  return mockExamFields(result.fieldScores2027 ? "2027" : "current").map((field) => ({
    ...field,
    ...scores[field.id],
  }));
}

/**
 * 受ける試験の分野の配分で、重複のない100問を生成する。
 * topics は loadExamTopics() で読み込んだもの（範囲の絞り込みはここで行う）。
 */
export function generateMockExam(
  state: AppState,
  topics: ExamTopic[],
  seed = "mock-exam",
): MockExam {
  const recentQuestionIds = new Set(state.answers.slice(-40).map((answer) => answer.questionId));
  const scheme = examSchemeOf(state.profile);
  const byField = new Map<string, QuestionSource[]>();

  for (const topic of topics) {
    if (!isTopicInScheme(topic.id, scheme)) continue;
    const field = scheme === "2027" ? category2027Of(topic.id)?.field : topic.field;
    if (!field) continue;
    const pool = byField.get(field) ?? [];
    for (const question of topic.checkQuestions) {
      pool.push({ question, topicId: topic.id, field: topic.field });
    }
    byField.set(field, pool);
  }

  const usedQuestionIds = new Set<string>();
  const selected = mockExamFields(scheme).flatMap((field) =>
    selectFromField(
      byField.get(field.id) ?? [],
      field.questionCount,
      usedQuestionIds,
      recentQuestionIds,
      `${seed}:${field.id}`,
    ),
  );

  if (selected.length !== MOCK_EXAM_RULE.questionCount) {
    throw new Error("100問模試に必要な重複なしの問題数が不足しています。");
  }

  const questions = shuffled(selected, `${seed}:order`);
  return {
    ...(scheme === "2027" ? { scheme } : {}),
    questions: questions.map((item) => item.question),
    topicIdByQuestionId: Object.fromEntries(
      questions.map((item) => [item.question.id, item.topicId]),
    ),
    fieldByQuestionId: Object.fromEntries(
      questions.map((item) => [item.question.id, item.field]),
    ),
  };
}

export function scoreMockExam(exam: MockExam, answers: UserAnswer[]): MockExamResult {
  const fieldScores: MockExamResult["fieldScores"] = {
    strategy: { correct: 0, total: 0 },
    management: { correct: 0, total: 0 },
    technology: { correct: 0, total: 0 },
  };
  const fieldScores2027: MockExamResult["fieldScores2027"] =
    exam.scheme === "2027"
      ? {
          business: { correct: 0, total: 0 },
          technology: { correct: 0, total: 0 },
          "security-ethics": { correct: 0, total: 0 },
        }
      : undefined;
  const wrongTopicIds = new Set<string>();
  const topicScores = new Map<string, { correct: number; total: number }>();
  let correct = 0;

  for (const question of exam.questions) {
    const field = exam.fieldByQuestionId[question.id];
    fieldScores[field].total += 1;
    const answer = answers.find((item) => item.questionId === question.id);
    const topicId = exam.topicIdByQuestionId[question.id];
    const topicScore = topicScores.get(topicId) ?? { correct: 0, total: 0 };
    topicScore.total += 1;
    const field2027 = category2027Of(topicId)?.field;
    if (fieldScores2027 && field2027) {
      fieldScores2027[field2027].total += 1;
      if (answer?.isCorrect) fieldScores2027[field2027].correct += 1;
    }
    if (answer?.isCorrect) {
      correct += 1;
      fieldScores[field].correct += 1;
      topicScore.correct += 1;
    } else {
      if (topicId) wrongTopicIds.add(topicId);
    }
    if (topicId) topicScores.set(topicId, topicScore);
  }

  const normalizedTopicScores = [...topicScores.entries()]
    .map(([topicId, score]) => ({
      topicId,
      ...score,
      rate: score.total === 0 ? 0 : Math.round((score.correct / score.total) * 100),
    }))
    .sort((a, b) => a.rate - b.rate || b.total - a.total || a.topicId.localeCompare(b.topicId));
  const weakTopics: WeakTopic[] = normalizedTopicScores
    .filter((score) => score.correct < score.total)
    .map((score) => ({
      topicId: score.topicId,
      severity: Math.min(100, 80 + Math.ceil((100 - score.rate) / 5)),
      reason: "summary_exam_miss",
    }));

  return {
    correct,
    total: exam.questions.length,
    fieldScores,
    ...(fieldScores2027 ? { fieldScores2027 } : {}),
    topicScores: normalizedTopicScores,
    weakTopics,
    wrongTopicIds: [...wrongTopicIds],
  };
}

export type MockExamInsights = {
  topics: { topicId: string; title: string; field: TopicField; rate: number }[];
  primaryTopicId: string | null;
  message: string;
};

/** 模試結果だけから、結果画面の強化Topicと次アクション文を決定的に作る。 */
export function buildMockExamInsights(
  result: MockExamResult,
  topics: TopicSummary[] = getAllTopics(),
): MockExamInsights {
  const topicById = new Map(topics.map((topic) => [topic.id, topic]));
  const scoreById = new Map(result.topicScores.map((score) => [score.topicId, score]));
  const strengthening = result.weakTopics
    .map((weak) => {
      const topic = topicById.get(weak.topicId);
      const score = scoreById.get(weak.topicId);
      return topic && score
        ? { topicId: topic.id, title: topic.title, field: topic.field, rate: score.rate }
        : null;
    })
    .filter((item): item is NonNullable<typeof item> => item !== null)
    .slice(0, 3);

  if (strengthening.length === 0) {
    return {
      topics: [],
      primaryTopicId: null,
      message: "大きな弱点は見つかりませんでした。期限が来た復習を続けましょう。",
    };
  }
  const primary = strengthening[0];
  const field2027 = result.fieldScores2027 && category2027Of(primary.topicId)?.field;
  const fieldLabel = field2027 ? EXAM_FIELDS_2027[field2027].label : FIELD_LABELS[primary.field];
  return {
    topics: strengthening,
    primaryTopicId: primary.topicId,
    message: `${fieldLabel}の理解が不安定です。次回は${strengthening
      .map((topic) => topic.title)
      .join("、")}の復習を優先します。`,
  };
}

/** 100問模試の回答を共通学習ループへ反映する。 */
export function recordMockExamResult(
  state: AppState,
  answers: UserAnswer[],
  _result: MockExamResult,
  exposures: QuestionExposureMap,
  now: Date = new Date(),
): AppState {
  // 時間切れの未回答は点数では不正解だが、解いていないので学習の記録には入れない。
  const validAnswers = answers.filter(
    (answer) =>
      answer.topicId && getTopic(answer.topicId)
      && (answer.isCorrect || answer.selectedChoice !== undefined),
  );
  const allAnswers = [...state.answers, ...validAnswers];
  const weakTags = unresolvedWeakTags(allAnswers);
  const progress = updateLearningLoopProgress(
    {
      ...state.progress,
      weakTags,
      lastPlayedAt: now.toISOString(),
    },
    validAnswers.map((answer) => ({
      topicId: answer.topicId!,
      questionId: answer.questionId,
      kind: "mock_exam" as const,
      isCorrect: answer.isCorrect,
      exposureState: exposureStateFor(exposures, answer.questionId),
      answeredAt: answer.answeredAt,
    })),
    now,
  );
  return { ...state, answers: allAnswers, progress };
}
