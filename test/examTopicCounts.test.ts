import { describe, expect, it } from "vitest";
import { EXAM_TOPIC_COUNTS, examFrequencyScore } from "@/data/examTopicCounts";
import { buildOfficialDrillIndex } from "@/lib/pastExam/officialIndex";

describe("examTopicCounts", () => {
  it("問題バンクの公式過去問と、テーマごとの出題数が一致する", () => {
    const actual: Record<string, number> = {};
    for (const { topicId } of buildOfficialDrillIndex()) {
      if (topicId) actual[topicId] = (actual[topicId] ?? 0) + 1;
    }
    expect(EXAM_TOPIC_COUNTS).toEqual(actual);
  });

  it("学習時間1分あたりの出題数が多いほど大きく、1未満に収まる", () => {
    const score = (id: string, estimatedMinutes: number) => examFrequencyScore({ id, estimatedMinutes });
    expect(score("mgmt-pdca", 5)).toBe(0);
    expect(score("tech-ai-ml", 7)).toBeGreaterThan(score("tech-isms-risk", 15)); // 19問/7分 > 31問/15分
    expect(score("tech-isms-risk", 1)).toBeLessThan(1);
  });
});
