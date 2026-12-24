import { EXAM_READINESS_CONFIG } from "@/lib/examReadiness/config";
import { getTopic } from "@/lib/content";
import type {
  ConfidenceLevel,
  ExamReadinessResult,
  ReadinessBand,
  ReadinessConfidenceReason,
} from "@/types/examReadiness";

export function readinessBandLabel(band: ReadinessBand): string {
  switch (band) {
    case "measuring":
      return "測定中";
    case "needs_work":
      return "要強化";
    case "approaching":
      return "あと一歩";
    case "ready":
      return "準備良好";
    case "stable":
      return "安定";
  }
}

export function confidenceLevelLabel(level: ConfidenceLevel): string {
  switch (level) {
    case "low":
      return "低";
    case "medium":
      return "中";
    case "high":
      return "高";
  }
}

export function readinessScoreLabel(score: number | null): string {
  return score === null ? "測定中" : `${score}/100`;
}

export function readinessResultLabel(result: ExamReadinessResult): string {
  if (result.score === null) return "測定中";
  return `${readinessScoreLabel(result.score)}（${readinessBandLabel(result.band)}）`;
}

function configuredFieldLabel(fieldId: string | undefined): string {
  if (!fieldId) return "該当分野";
  return EXAM_READINESS_CONFIG.fields.find((field) => field.fieldId === fieldId)?.label
    ?? "該当分野";
}

export function readinessFieldLabel(
  fieldId: string | undefined,
  result?: ExamReadinessResult,
): string {
  return result?.fields.find((field) => field.fieldId === fieldId)?.label
    ?? configuredFieldLabel(fieldId);
}

function topicLabel(
  topicId: string | undefined,
  result: ExamReadinessResult,
): string | null {
  if (!topicId) return null;
  return result.weakTopics.find((topic) => topic.topicId === topicId)?.label
    ?? getTopic(topicId)?.title
    ?? null;
}

export function confidenceReasonLabel(reason: ReadinessConfidenceReason): string {
  switch (reason.code) {
    case "insufficient_evidence":
      return `回答の根拠がまだ不足しています（${reason.actual}/${reason.required}）`;
    case "insufficient_coverage":
      return `評価できた範囲がまだ不足しています（${reason.actual}/${reason.required}）`;
    case "insufficient_field_evidence":
      return `${configuredFieldLabel(reason.fieldId)}の根拠がまだ不足しています（${reason.actual}/${reason.required}）`;
    case "insufficient_summative_sessions":
      return `本番形式テストの完了回数がまだ不足しています（${reason.actual}/${reason.required}回）`;
  }
}

export function primaryImprovementLabel(
  improvement: ExamReadinessResult["primaryImprovement"],
  result: ExamReadinessResult,
): string | null {
  if (!improvement) return null;

  switch (improvement.code) {
    case "collect_more_evidence":
      return "問題に答えて、判定材料を増やしましょう";
    case "improve_field": {
      const label = readinessFieldLabel(improvement.fieldId, result);
      return `「${label}」の問題を優先しましょう`;
    }
    case "review_weak_topic": {
      const label = topicLabel(improvement.topicId, result) ?? "苦手トピック";
      return `「${label}」を復習しましょう`;
    }
    case "improve_retention": {
      const label = topicLabel(improvement.topicId, result);
      return label
        ? `「${label}」の期限の来た復習に取り組みましょう`
        : "期限の来た復習に取り組みましょう";
    }
    case "take_summative_assessment":
      return "本番形式テストを完了しましょう";
  }
}

/** 判定が固まるまでに足りない材料1つ。percent は必要量に対する到達度（0〜99）。 */
export type ReadinessShortage = {
  id: string;
  label: string;
  value: string;
  percent: number;
};

export type ReadinessOutlook = {
  /** unmeasured=点数なし / provisional=点数はあるが材料不足で仮 / judged=判定済み */
  state: "unmeasured" | "provisional" | "judged";
  /** 点数が次に動く条件。点数を上げれば段階が上がる、と誤解させないため上限を優先して伝える。 */
  note: string | null;
  /** 足りない材料（足りない順）。provisional のときだけ入る。 */
  shortages: ReadinessShortage[];
};

/** 段階の境界（calculator の readinessBand と同じ値）。 */
export const READINESS_BAND_STEPS = [
  { from: 60, band: "approaching" },
  { from: 75, band: "ready" },
  { from: 85, band: "stable" },
] as const satisfies readonly { from: number; band: ReadinessBand }[];

function shortageOf(reason: ReadinessConfidenceReason): ReadinessShortage {
  const percent = Math.max(0, Math.min(99, Math.floor((reason.actual / reason.required) * 100)));
  const base = { percent, value: `${percent}%` };
  switch (reason.code) {
    case "insufficient_evidence":
      return { ...base, id: reason.code, label: "解いた問題の量" };
    case "insufficient_coverage":
      return { ...base, id: reason.code, label: "出題範囲の広さ" };
    case "insufficient_field_evidence":
      return {
        ...base,
        id: `${reason.code}:${reason.fieldId ?? ""}`,
        label: `${configuredFieldLabel(reason.fieldId)}の問題`,
      };
    case "insufficient_summative_sessions":
      return {
        ...base,
        id: reason.code,
        label: "本番形式のテスト",
        value: `${reason.actual}/${reason.required}回`,
      };
  }
}

/** 点数を実際に抑えている上限。無ければ null。 */
function bindingCap(result: ExamReadinessResult) {
  const { preGateScore, appliedCaps } = result.calculation;
  if (result.score === null || preGateScore === null) return null;
  const lowest = [...appliedCaps].sort((a, b) => a.cap - b.cap)[0];
  return lowest && preGateScore > lowest.cap ? lowest : null;
}

function judgedNote(result: ExamReadinessResult, score: number): string | null {
  const cap = bindingCap(result);
  if (cap?.type === "field") {
    const names = result.fields
      .filter((field) => field.scoreGate.cap === cap.cap)
      .map((field) => field.label)
      .join("・");
    const line = cap.reasonCode === "field_score_below_40" ? 40 : 60;
    return `${names || readinessFieldLabel(cap.fieldId, result)}が${line}点に届くまで、全体は${cap.cap}点が上限です`;
  }
  const next = READINESS_BAND_STEPS.find((step) => step.from > score);
  if (next) return `「${readinessBandLabel(next.band)}」まであと${next.from - score}点`;
  return result.band === "stable"
    ? null
    : "点数は「安定」の水準です。判定材料がもう少し増えると「安定」になります";
}

/** 合格準備度の点数を、どう読めばよいかの形にする。判定そのものは calculator の結果に従う。 */
export function readinessOutlook(result: ExamReadinessResult | null): ReadinessOutlook {
  if (!result || result.score === null) {
    return { state: "unmeasured", note: null, shortages: [] };
  }
  if (result.band !== "measuring") {
    return { state: "judged", note: judgedNote(result, result.score), shortages: [] };
  }
  const cap = bindingCap(result);
  return {
    state: "provisional",
    note: cap
      ? `判定材料がそろうまで、点数は${cap.cap}点が上限です`
      : "判定材料がまだ少ないため、点数は大きく動くことがあります",
    shortages: result.confidence.reasons.map(shortageOf).sort((a, b) => a.percent - b.percent),
  };
}
