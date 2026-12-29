import { describe, expect, it } from "vitest";
import { dedupeAnswers } from "@/lib/answerHistory";
import { mergeAppState } from "@/lib/mergeAppState";
import { normalizeAppState } from "@/lib/storage";
import { recentAccuracy } from "@/lib/study";
import type { AppState, UserAnswer } from "@/types";

/** 古い10問は正解、新しい10問は不正解。端末の書き方（Z）。 */
const device: UserAnswer[] = Array.from({ length: 20 }, (_, i) => ({
  questionId: `q${i}`, selectedChoice: "B", isCorrect: i < 10, tag: "t", topicId: "x",
  answeredAt: `2026-12-01T00:${String(i).padStart(2, "0")}:00.000Z`, timeSpentSeconds: 12,
}));
/** 同じ回答を DB から読んだもの（+00:00・ミリ秒なし・解答時間なし）。 */
const server: UserAnswer[] = device.map((answer) => ({
  ...answer, timeSpentSeconds: undefined, answeredAt: answer.answeredAt.replace(".000Z", "+00:00"),
}));

function state(answers: UserAnswer[]): AppState {
  return {
    answers,
    progress: {
      currentDay: 1, completedDays: [], level: 1, exp: 0, streakCount: 0, weakTags: [],
      completedTopics: [], topicMastery: {}, topicMasteryStats: {}, reviewQueue: [],
    },
  };
}

describe("回答履歴の重複", () => {
  it("同期しても増えず、端末の記録（解答時間つき）を残す", () => {
    expect(mergeAppState(state(device), state(server)).answers).toEqual(device);
    expect(mergeAppState(state(server), state(device)).answers).toEqual(device);
  });

  it("すでに2件になっている履歴は、読み込むときに1件へまとめる", () => {
    const doubled = [...device, ...server].sort((a, b) => a.answeredAt.localeCompare(b.answeredAt));
    const accuracy = (answers: UserAnswer[]) => recentAccuracy(answers, 20);
    expect(accuracy(doubled)).toEqual(accuracy(device.slice(10))); // 実際は10問分だけで計算していた

    const loaded = normalizeAppState(state(doubled)).answers;
    expect(loaded).toEqual(device);
    expect(accuracy(loaded)).toEqual(accuracy(device));
    expect(accuracy(loaded)).not.toEqual(accuracy(doubled));
  });

  it("時刻が違えば、同じ問題でも別の回答として残す", () => {
    const again = { ...device[0], answeredAt: "2026-12-05T00:00:00.000Z" };
    expect(mergeAppState(state(device), state([again])).answers).toHaveLength(21);
  });

  it("直すところが無ければ同じ参照を返し、読めない時刻でも止まらない", () => {
    expect(dedupeAnswers(device)).toBe(device);
    const broken = [{ ...device[0], answeredAt: "" }];
    expect(dedupeAnswers(broken)).toBe(broken);
  });
});
