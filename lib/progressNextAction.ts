// /progress の「次にやること」を1つに決める純粋関数。
// 順番: 突破試験に挑戦できる → 合格準備度がいちばん伸びること → 未達のCP達成条件 → 今日の学習。
// 判定は examReadiness の primaryImprovement と CP ゲートに従い、ここでは文言と行き先だけを決める。

import { primaryImprovementLabel, readinessFieldLabel } from "@/lib/examReadiness/presentation";
import { getLessonHref } from "@/lib/learningCatalog";
import { isOfficialExamField } from "@/lib/questionBank/officialExamField";
import type { CheckpointGate } from "@/types/checkpoint";
import type { ExamReadinessResult } from "@/types/examReadiness";

export type NextAction = { label: string; sub: string | null; href: string };

const FIELD_DRILL_COUNT = 12;

function fieldDrill(
  fieldId: string | undefined,
  readiness: ExamReadinessResult,
  sub: string,
): NextAction | null {
  if (!isOfficialExamField(fieldId)) return null;
  return {
    label: `${readinessFieldLabel(fieldId, readiness)}の過去問を${FIELD_DRILL_COUNT}問解く`,
    sub,
    href: `/past-exams/drill?stage=field-drill&field=${fieldId}&count=${FIELD_DRILL_COUNT}`,
  };
}

function improvementAction(
  readiness: ExamReadinessResult,
  kakomonUnlocked: boolean,
): NextAction | null {
  const improvement = readiness.primaryImprovement;
  if (!improvement) return null;
  const label = primaryImprovementLabel(improvement, readiness) ?? "";

  switch (improvement.code) {
    case "collect_more_evidence": {
      const shortest = readiness.confidence.reasons
        .filter((reason) => reason.code === "insufficient_field_evidence")
        .sort((a, b) => a.actual - b.actual)[0];
      const drill = kakomonUnlocked && shortest
        ? fieldDrill(shortest.fieldId, readiness, "判定材料がいちばん少ない分野です")
        : null;
      return drill ?? {
        label: "今日の学習を進める",
        sub: "問題に答えるほど、判定材料が増えます",
        href: "/today",
      };
    }
    case "improve_field": {
      const drill = kakomonUnlocked
        ? fieldDrill(improvement.fieldId, readiness, "合格準備度がいちばん伸びる分野です")
        : null;
      return drill ?? { label, sub: "合格準備度がいちばん伸びる分野です", href: "/learn" };
    }
    case "take_summative_assessment":
      return {
        label: "100問模試を最後まで解く",
        sub: "本番形式の結果で、判定がより確かになります",
        href: "/mock-exam",
      };
    case "review_weak_topic":
    case "improve_retention":
      return {
        label,
        sub: "合格準備度がいちばん伸びるところです",
        href: improvement.topicId
          ? getLessonHref(improvement.topicId, {
              from: "progress",
              activity: "review",
              anchor: "lesson-quiz",
            })
          : "/review",
      };
  }
}

export function selectNextAction(input: {
  gate: CheckpointGate;
  readiness: ExamReadinessResult | null;
  /** 公式過去問を始めてよいか（lib/kakomonAccess の判定） */
  kakomonUnlocked: boolean;
  /** 未達のCP達成条件のうち先頭の1つ */
  missingCondition: { label: string; href: string } | null;
}): NextAction {
  const { gate, readiness, kakomonUnlocked, missingCondition } = input;
  const { checkpoint } = gate;

  if (gate.finalExamUnlocked && !gate.finalExamPassed) {
    return {
      label: `CP${checkpoint.order}の突破試験に挑戦する`,
      sub: checkpoint.finalExam
        ? `${checkpoint.finalExam.questionCount}問中${checkpoint.finalExam.passThreshold}問以上で合格`
        : null,
      href: `/checkpoint/${checkpoint.id}/final`,
    };
  }
  return (
    (readiness && improvementAction(readiness, kakomonUnlocked)) ??
    (missingCondition && { ...missingCondition, sub: `CP${checkpoint.order}の突破に必要です` }) ?? {
      label: "今日の学習を進める",
      sub: null,
      href: "/today",
    }
  );
}
