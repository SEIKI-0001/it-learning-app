import { describe, expect, it, vi } from "vitest";
import { saveSharedProgress } from "@/lib/auth/sharedProgress";
import { progressToRow } from "@/lib/dbMappers";
import { applyLearningEvidence, updateLearningLoopProgress } from "@/lib/learningLoop";
import { mergeAppState } from "@/lib/mergeAppState";
import { hasUnansweredMisses, repairUnansweredMisses } from "@/lib/unansweredRepair";
import type { AppState, LearningEvidence, UserAnswer, UserProgress } from "@/types";

const GRADED_AT = "2026-12-25T09:00:00.123Z";

const empty: UserProgress = {
  currentDay: 1, completedDays: [], level: 1, exp: 0, streakCount: 0, weakTags: [],
  completedTopics: [], topicMastery: {}, topicMasteryStats: {}, reviewQueue: [],
};

function evidence(
  topicId: string, kind: LearningEvidence["kind"], results: boolean[], answeredAt: string,
): LearningEvidence[] {
  return results.map((isCorrect, i) => ({
    topicId, questionId: `${topicId}-${kind}-${i}`, kind, isCorrect, exposureState: "seen", answeredAt,
  }));
}

function quiz(topicId: string, results: boolean[], answeredAt: string): UserAnswer[] {
  return results.map((isCorrect, i) => ({
    questionId: `${topicId}-q${i}`, selectedChoice: "A", isCorrect, answeredAt, tag: topicId, topicId,
  }));
}

/** 途中で採点し、未回答がまとめて誤答になった状態を作る。 */
function pollute(state: AppState, misses: Record<string, number>): AppState {
  const items = Object.entries(misses).flatMap(([topicId, count]) =>
    evidence(topicId, "past_exam", Array(count).fill(false), GRADED_AT));
  return {
    ...state,
    answers: [
      ...state.answers,
      ...items.map((e) => ({
        questionId: e.questionId, isCorrect: false, answeredAt: GRADED_AT, tag: e.topicId, topicId: e.topicId,
      })),
    ],
    progress: {
      ...updateLearningLoopProgress(state.progress, items, new Date(GRADED_AT)),
      weakTags: Object.keys(misses),
    },
  };
}

function learnedState(): AppState {
  let progress: UserProgress = {
    ...empty, completedTopics: ["mastered", "legacy", "floored"],
    // 学習ループ導入前からある習熟度（根拠の記録なし）。4問中3問正解で54。
    topicMastery: { legacy: 100, floored: 54 },
  };
  progress = updateLearningLoopProgress(
    progress, evidence("mastered", "confirmation", [true, true, true, true], "2026-12-01T00:00:00.000Z"),
    new Date("2026-12-01T00:00:00.000Z"));
  progress = updateLearningLoopProgress(
    progress, evidence("mastered", "review", [true, true, true, true], "2026-12-06T00:00:00.000Z"),
    new Date("2026-12-06T00:00:00.000Z"));
  return {
    progress,
    answers: [
      ...quiz("floored", [true, true, true, false], "2026-07-01T00:00:00.000Z"),
      ...quiz("mastered", [true, true, true, true], "2026-12-01T00:00:00.000Z"),
      ...quiz("mastered", [true, true, true, true], "2026-12-06T00:00:00.000Z"),
    ],
  };
}

const MISSES = { mastered: 2, legacy: 1, floored: 4, untouched: 3 };

describe("repairUnansweredMisses", () => {
  it("対象が無ければ同じ参照を返す", () => {
    const state = learnedState();
    expect(repairUnansweredMisses(state)).toBe(state);
  });

  it("本当に間違えた過去問（1問ごとに時刻が違う）は消さない", () => {
    const state = learnedState();
    const real = [
      ...evidence("mastered", "past_exam", [false], "2026-12-20T00:00:01.000Z"),
      ...evidence("legacy", "past_exam", [false], "2026-12-20T00:00:02.000Z"),
    ];
    const next = { ...state, progress: updateLearningLoopProgress(state.progress, real, new Date("2026-12-20T00:00:03.000Z")) };
    expect(repairUnansweredMisses(next)).toBe(next);
  });

  it("習熟度・件数・復習・回答履歴を、採点前に戻す", () => {
    const before = learnedState();
    const broken = pollute(before, MISSES);
    expect(broken.progress.topicMastery).toMatchObject({ legacy: 80, floored: 0, untouched: 0 });

    const fixed = repairUnansweredMisses(broken);

    expect(fixed.progress.topicMastery).toEqual(before.progress.topicMastery);
    expect(fixed.progress.topicMasteryStats).toEqual(before.progress.topicMasteryStats);
    expect(fixed.answers).toEqual(before.answers);
    expect(fixed.progress.weakTags).toEqual(["floored"]);
    const review = (id: string) => fixed.progress.reviewQueue.find((r) => r.topicId === id);
    expect(review("mastered")).toEqual(before.progress.reviewQueue.find((r) => r.topicId === "mastered"));
    expect(review("floored")).toMatchObject({ reviewStage: 1, reasonCode: "scheduled" });
    expect(review("untouched")).toBeUndefined();
    expect(repairUnansweredMisses(fixed)).toBe(fixed);
  });

  it("採点の後に学習していれば、その分は残す", () => {
    const later = "2026-12-27T00:00:00.000Z";
    const after = evidence("floored", "review", [true, true, true, true], later);
    const broken = pollute(learnedState(), MISSES);
    const progress = updateLearningLoopProgress(broken.progress, after, new Date(later));
    const fixed = repairUnansweredMisses({ ...broken, progress });

    expect(fixed.progress.topicMastery.floored).toBe(100); // 54 + 14×4 → 上限
    expect(fixed.progress.reviewQueue.find((r) => r.topicId === "floored"))
      .toEqual(progress.reviewQueue.find((r) => r.topicId === "floored"));
  });

  it("根拠が20件で切れていても、戻す点数と件数がずれない", () => {
    let stats = applyLearningEvidence(undefined, evidence("mastered", "confirmation", [true], "2026-10-01T00:00:00.000Z")[0]);
    for (let day = 1; day <= 24; day += 1) {
      const at = `2026-11-${String(day).padStart(2, "0")}T00:00:00.000Z`;
      stats = applyLearningEvidence(stats, evidence("mastered", "confirmation", [day % 3 !== 0], at)[0]);
    }
    const progress = { ...empty, topicMastery: { mastered: stats.masteryScore }, topicMasteryStats: { mastered: stats } };
    const fixed = repairUnansweredMisses(pollute({ progress, answers: [] }, { mastered: 2 }));
    expect(fixed.progress.topicMastery.mastered).toBe(stats.masteryScore);
    expect(fixed.progress.topicMasteryStats?.mastered).toMatchObject({
      correctCount: stats.correctCount, incorrectCount: stats.incorrectCount,
    });
  });
});

describe("同期しても元に戻らない", () => {
  const before = learnedState();
  const broken = pollute(before, MISSES);
  // DB には未回答の回答は入らず、時刻の書式も違う。
  const server: AppState = {
    progress: broken.progress,
    answers: before.answers.map((a) => ({ ...a, answeredAt: a.answeredAt.replace("Z", "+00:00") })),
  };

  it.each([
    ["両方に残っている", broken, server],
    ["端末だけ直っている", repairUnansweredMisses(broken), server],
  ])("%s", (_name, local, remote) => {
    const merged = mergeAppState(local, remote);
    expect(hasUnansweredMisses(merged.progress)).toBe(false);
    expect(merged.progress.topicMastery).toEqual(before.progress.topicMastery);
  });

  it.each([["直した端末", repairUnansweredMisses(broken).progress], ["古い画面", broken.progress]])(
    "サーバー保存: %sから届いても、直した記録で保存する",
    async (_name, incoming) => {
      const rpc = vi.fn().mockResolvedValue({ data: { trigger_registered: false }, error: null });
      const rows = before.answers.map((a) => ({
        question_id: a.questionId, selected_choice: "A", is_correct: a.isCorrect,
        answered_at: a.answeredAt, tag: a.tag, topic_id: a.topicId,
      }));
      const from = (table: string) => ({ select: () => ({ eq: () => table === "user_answers"
        ? { order: async () => ({ data: rows, error: null }) }
        : { maybeSingle: async () => ({ data: progressToRow("u", broken.progress), error: null }) } }) });
      await saveSharedProgress({ from, rpc } as never, "u", incoming);
      const saved = rpc.mock.calls[0][1].p_merged;
      expect(saved.topic_mastery).toEqual(before.progress.topicMastery);
      expect(saved.topic_mastery_stats).toEqual(before.progress.topicMasteryStats);
    },
  );
});
