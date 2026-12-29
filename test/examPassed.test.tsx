// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { AppState } from "@/types";
import ExamPassedCard from "@/components/today/ExamPassedCard";
import { examPassedNotice, isExamDatePassed, recordExamPass } from "@/lib/examPassed";

afterEach(cleanup);

function stateWith(examDate: string | undefined, examPlan = "decided"): AppState {
  return {
    profile: { itExperience: "", dailyMinutes: "20", examPlan, confidence: 2, examDate },
    progress: {
      level: 1, exp: 0, streakCount: 0, weakTags: [], completedTopics: ["t1"], topicMastery: {},
      reviewQueue: [], currentDay: 1, completedDays: [],
    },
    answers: [],
  } as unknown as AppState;
}

describe("isExamDatePassed", () => {
  it("当日と未設定は、過ぎたとみなさない", () => {
    expect(isExamDatePassed("2026-10-17", "2026-10-18")).toBe(true);
    expect(isExamDatePassed("2026-10-17", "2026-10-17")).toBe(false);
    expect(isExamDatePassed(undefined, "2026-10-17")).toBe(false);
  });
});

describe("examPassedNotice", () => {
  it("試験日の翌日から、答えるまでたずねる", () => {
    const state = stateWith("2026-10-17");
    expect(examPassedNotice(state, "2026-10-17")).toBeNull();
    expect(examPassedNotice(state, "2026-10-18")).toEqual({
      kind: "ask", examDate: "2026-10-17", provisional: false,
    });
    expect(examPassedNotice(state, "2026-12-29")?.kind).toBe("ask");
    expect(examPassedNotice(stateWith(undefined), "2026-12-29")).toBeNull();
  });

  it("合格と答えた日だけ祝い、翌日からは出さない", () => {
    const before = stateWith("2026-10-17");
    const after = recordExamPass(before, "2026-10-20");
    expect(examPassedNotice(after, "2026-10-20")?.kind).toBe("congrats");
    expect(examPassedNotice(after, "2026-10-21")).toBeNull();
    // 学習の記録は動かさない。
    expect(after.progress.completedTopics).toEqual(before.progress.completedTopics);
    expect(after.answers).toBe(before.answers);
  });

  it("次の試験日を決めた後、その日を過ぎたらまたたずねる", () => {
    const passed = recordExamPass(stateWith("2026-10-17"), "2026-10-20");
    const next = { ...passed, profile: { ...passed.profile!, examDate: "2026-12-01" } };
    expect(examPassedNotice(next, "2026-11-01")).toBeNull();
    expect(examPassedNotice(next, "2026-12-02")?.kind).toBe("ask");
  });
});

describe("ExamPassedCard", () => {
  it("合格・もう一度受ける・日程が変わった、から選べる", () => {
    const onPassed = vi.fn();
    render(
      <ExamPassedCard
        notice={{ kind: "ask", examDate: "2026-10-17", provisional: false }}
        onPassed={onPassed}
      />,
    );
    expect(screen.getByText(/10月17日の試験はいかがでしたか/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "合格した" }));
    expect(onPassed).toHaveBeenCalledTimes(1);
    for (const name of ["もう一度受ける", "日程が変わった"]) {
      expect(screen.getByRole("link", { name }).getAttribute("href")).toBe("/settings");
    }
  });

  it("仮の試験日なら、結果はたずねずに試験日を決めてもらう", () => {
    render(
      <ExamPassedCard
        notice={{ kind: "ask", examDate: "2026-10-17", provisional: true }}
        onPassed={() => {}}
      />,
    );
    expect(screen.queryByRole("button")).toBeNull();
    expect(screen.getByRole("link", { name: "試験日を決める" })).toBeTruthy();
  });
});
