import { describe, expect, it } from "vitest";
import { selectNextAction } from "@/lib/progressNextAction";
import { getCheckpoint } from "@/lib/checkpoints";
import { makeExamReadinessResult } from "@/test/fixtures/examReadiness/result";
import type { CheckpointGate } from "@/types/checkpoint";

const gate = (overrides: Partial<CheckpointGate> = {}): CheckpointGate => ({
  checkpoint: getCheckpoint("cp3"),
  earnedRequiredCount: 0,
  totalRequiredCount: 4,
  requiredBadgeCount: 4,
  missingBadges: [],
  fieldCoverageMet: true,
  accuracyMet: true,
  finalExamUnlocked: false,
  finalExamPassed: false,
  canAdvance: false,
  ...overrides,
});
const missingCondition = { label: "確認問題を20トピックでクリア", href: "/today" };
const base = { gate: gate(), readiness: null, kakomonUnlocked: false, missingCondition };

describe("次にやること", () => {
  it("突破試験に挑戦できるなら最優先", () => {
    const action = selectNextAction({
      ...base,
      gate: gate({ finalExamUnlocked: true }),
      readiness: makeExamReadinessResult(),
    });
    expect(action.href).toBe("/checkpoint/cp3/final");
  });

  it("弱い分野は、過去問が解放済みのときだけ分野別ドリルへつなぐ", () => {
    const readiness = makeExamReadinessResult({
      primaryImprovement: { code: "improve_field", fieldId: "technology" },
    });
    expect(selectNextAction({ ...base, readiness, kakomonUnlocked: true })).toMatchObject({
      label: "テクノロジの過去問を12問解く",
      href: "/past-exams/drill?stage=field-drill&field=technology&count=12",
    });
    expect(selectNextAction({ ...base, readiness }).href).toBe("/learn");
  });

  it("材料不足なら、いちばん材料の少ない分野へ。未解放なら今日の学習へ", () => {
    const readiness = makeExamReadinessResult({
      primaryImprovement: { code: "collect_more_evidence" },
      confidence: {
        score: 40,
        level: "low",
        reasons: [
          { code: "insufficient_field_evidence", fieldId: "strategy", actual: 50, required: 60 },
          { code: "insufficient_field_evidence", fieldId: "management", actual: 20, required: 60 },
        ],
      },
    });
    expect(selectNextAction({ ...base, readiness, kakomonUnlocked: true }).href).toContain("field=management");
    expect(selectNextAction({ ...base, readiness }).href).toBe("/today");
  });

  it("判定が無ければ未達のCP条件、それも無ければ今日の学習", () => {
    expect(selectNextAction(base)).toEqual({ ...missingCondition, sub: "CP3の突破に必要です" });
    expect(selectNextAction({ ...base, missingCondition: null }).href).toBe("/today");
  });
});
