import "server-only";
import { themeExams } from "@/data/themeExams";
import { getTopic } from "@/lib/content";
import { getQuestionForDelivery } from "@/lib/questionBank/loader";
import type { ThemeExam, ThemeExamQuestionView, ThemeExamSummary } from "@/types/themeExam";

// テーマ別試験の出題を統一問題バンクから引く（サーバー専用）。
// 問題バンクはJSON一式で約2MBあるため、クライアントのバンドルに入れない。

/**
 * 出題する問題を表示用の形で解決する。
 *
 * 解決できないID・retired の問題は黙って除外する（画面を止めないため）。
 * 参照切れは npm run validate:questions が検出して CI で落とすので、
 * 画面側で気づけないぶんは検証側で必ず気づけるようにしてある。
 * questionNumber は除外後に振り直すので、表示上は常に 1..n が連番になる。
 */
export function resolveThemeExamQuestions(exam: ThemeExam): ThemeExamQuestionView[] {
  return exam.questionIds
    .map((id) => getQuestionForDelivery(id, "theme_exam"))
    .filter((q) => q !== undefined)
    .map((q, index) => ({
      id: q.id,
      questionNumber: index + 1,
      prompt: q.prompt,
      choices: q.choices,
      correctChoice: q.correctChoice,
      explanation: q.explanation,
      choiceExplanations: q.choiceExplanations,
      difficulty: q.estimatedDifficulty,
      topicId: q.primaryTopicId,
      topicTitle: getTopic(q.primaryTopicId)?.title ?? q.primaryTopicId,
      tags: q.tags ?? [],
    }));
}

/**
 * 一覧表示用の見出し情報だけを、章の順に返す。
 *
 * 学ぶ画面（クライアント）へは、サーバコンポーネントで解決してから必ずこの形で渡す。
 */
export function getThemeExamSummaries(): ThemeExamSummary[] {
  return themeExams.map((exam) => ({
    themeSlug: exam.themeSlug,
    questionCount: resolveThemeExamQuestions(exam).length,
    passRate: exam.passRate,
  }));
}
