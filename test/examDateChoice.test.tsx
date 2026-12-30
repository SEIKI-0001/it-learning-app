// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, onTestFinished, vi } from "vitest";
import {
  examDateChoiceFromProfile,
  examDateIssue,
  monthsLater,
  resolveExamDateChoice,
} from "@/lib/examDateChoice";
import ExamDateField from "@/components/settings/ExamDateField";

// ペースメーカー: 試験日が未定でも、仮の試験日で今日の量を逆算できるようにする。

afterEach(cleanup);

const TODAY = new Date(2026, 9, 12, 9, 0, 0);

describe("monthsLater", () => {
  it("adds calendar months", () => {
    expect(monthsLater(TODAY, 1)).toBe("2026-11-12");
    expect(monthsLater(TODAY, 3)).toBe("2027-01-12");
  });

  it("clamps to the end of a shorter month", () => {
    expect(monthsLater(new Date(2027, 0, 31), 1)).toBe("2027-02-28");
  });
});

describe("resolveExamDateChoice", () => {
  it("turns a rough period into a decided date", () => {
    expect(resolveExamDateChoice({ kind: "months", months: 2 }, TODAY)).toEqual({
      examDate: "2026-12-12",
      examPlan: "decided",
    });
  });

  it("uses three months later as a provisional date when undecided", () => {
    expect(resolveExamDateChoice({ kind: "undecided" }, TODAY)).toEqual({
      examDate: "2027-01-12",
      examPlan: "provisional",
    });
  });

  it("keeps the provisional date inside the current scheme", () => {
    const undecided = (y: number, m: number, d: number) =>
      resolveExamDateChoice({ kind: "undecided" }, new Date(y, m - 1, d, 9)).examDate;
    expect(undecided(2026, 12, 31)).toBe("2027-03-31");
    expect(undecided(2027, 1, 1)).toBe("2027-03-31");
    expect(undecided(2027, 2, 28)).toBe("2027-03-31");
    // 3月末まで1か月を切ったら、短すぎる仮の日付にせず3か月後（新制度の注記が出る）。
    expect(undecided(2027, 3, 1)).toBe("2027-06-01");
    // 自分で選んだ「3か月後」は動かさない。
    expect(resolveExamDateChoice({ kind: "months", months: 3 }, new Date(2027, 0, 5)).examDate).toBe("2027-04-05");
  });

  it("replaces a provisional date that has already passed", () => {
    const past = { examDate: "2026-10-11", examPlan: "provisional" };
    expect(resolveExamDateChoice({ kind: "undecided" }, TODAY, past).examDate).toBe("2027-01-12");
    // 当日はまだ過ぎていない。
    const today = { examDate: "2026-10-12", examPlan: "provisional" };
    expect(resolveExamDateChoice({ kind: "undecided" }, TODAY, today)).toEqual(today);
  });

  it("does not push a saved provisional date forward on every save", () => {
    const current = { examDate: "2026-12-01", examPlan: "provisional" };
    expect(resolveExamDateChoice({ kind: "undecided" }, TODAY, current)).toEqual(current);
  });

  it("keeps a typed date as decided, and no date as before", () => {
    expect(resolveExamDateChoice({ kind: "date", date: "2026-11-30" }, TODAY).examPlan).toBe("decided");
    expect(resolveExamDateChoice(null, TODAY)).toEqual({ examDate: undefined, examPlan: "undecided" });
  });

  it("restores the on-screen choice from a saved profile", () => {
    expect(examDateChoiceFromProfile({ examDate: "2027-01-12", examPlan: "provisional" })).toEqual({ kind: "undecided" });
    expect(examDateChoiceFromProfile({ examDate: "2026-11-30", examPlan: "decided" })).toEqual({ kind: "date", date: "2026-11-30" });
    expect(examDateChoiceFromProfile({ examDate: undefined, examPlan: "undecided" })).toBeNull();
  });
});

describe("examDateIssue", () => {
  const typed = (date: string, confirmedToday?: boolean) => ({ kind: "date" as const, date, confirmedToday });

  it("rejects a past date and asks about today", () => {
    expect(examDateIssue(typed("2026-10-11"), TODAY)).toBe("past");
    expect(examDateIssue(typed("2026-10-12"), TODAY)).toBe("confirm-today");
    expect(examDateIssue(typed("2026-10-12", true), TODAY)).toBeNull();
    expect(examDateIssue(typed("2026-10-13"), TODAY)).toBeNull();
    // 確認した翌日まで画面を開いたままなら、もう過ぎた日付。
    expect(examDateIssue(typed("2026-10-12", true), new Date(2026, 9, 13))).toBe("past");
  });

  it("does not question rough periods or no date", () => {
    expect(examDateIssue({ kind: "months", months: 1 }, TODAY)).toBeNull();
    expect(examDateIssue({ kind: "undecided" }, TODAY)).toBeNull();
    expect(examDateIssue(null, TODAY)).toBeNull();
  });

  it("lets someone past their saved exam date save other settings", () => {
    expect(examDateIssue(typed("2026-10-01"), TODAY, { examDate: "2026-10-01" })).toBeNull();
    expect(examDateIssue(typed("2026-10-02"), TODAY, { examDate: "2026-10-01" })).toBe("past");
  });
});

describe("ExamDateField", () => {
  it("explains a past date and only offers dates from today", () => {
    vi.useFakeTimers({ now: TODAY, toFake: ["Date"] });
    onTestFinished(() => void vi.useRealTimers());
    render(<ExamDateField choice={{ kind: "date", date: "2026-10-01" }} onChange={vi.fn()} />);
    expect(screen.getByText(/過ぎた日付です/)).toBeTruthy();
    expect(screen.getByLabelText("日付で指定する").getAttribute("min")).toBe("2026-10-12");
  });

  it("asks once whether the exam is really today", () => {
    vi.useFakeTimers({ now: TODAY, toFake: ["Date"] });
    onTestFinished(() => void vi.useRealTimers());
    const onChange = vi.fn();
    const { rerender } = render(<ExamDateField choice={{ kind: "date", date: "2026-10-12" }} onChange={onChange} />);
    fireEvent.click(screen.getByRole("button", { name: "はい、今日が試験日です" }));
    const confirmed = { kind: "date", date: "2026-10-12", confirmedToday: true } as const;
    expect(onChange).toHaveBeenCalledWith(confirmed);
    rerender(<ExamDateField choice={confirmed} onChange={onChange} />);
    expect(screen.queryByText(/試験は今日ですか/)).toBeNull();
  });

  it("explains the capped provisional date", () => {
    vi.useFakeTimers({ now: new Date(2027, 0, 5, 9), toFake: ["Date"] });
    try {
      render(<ExamDateField choice={{ kind: "undecided" }} onChange={vi.fn()} />);
      expect(screen.getByText(/2027年3月末を仮の試験日にして逆算します/)).toBeTruthy();
      expect(screen.queryByText(/新制度の出題になる予定です/)).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });

  it("offers rough periods and passes the chosen one up", () => {
    vi.useFakeTimers({ now: TODAY, toFake: ["Date"] });
    onTestFinished(() => void vi.useRealTimers());
    const onChange = vi.fn();
    render(<ExamDateField choice={{ kind: "undecided" }} onChange={onChange} />);

    expect(screen.getByRole("button", { name: "未定" }).getAttribute("aria-pressed")).toBe("true");
    expect(screen.getByText(/3か月後を仮の試験日にして逆算します/)).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "2か月後" }));
    expect(onChange).toHaveBeenCalledWith({ kind: "months", months: 2 });
  });

  it("treats a typed date as an exact date", () => {
    const onChange = vi.fn();
    render(<ExamDateField choice={null} onChange={onChange} />);

    fireEvent.change(screen.getByLabelText("日付で指定する"), { target: { value: "2026-11-30" } });
    expect(onChange).toHaveBeenCalledWith({ kind: "date", date: "2026-11-30" });
  });

  it("notes that April 2027 or later is the new scheme, linking out in a new tab", () => {
    render(<ExamDateField choice={{ kind: "date", date: "2027-04-01" }} onChange={vi.fn()} />);

    expect(screen.getByText(/4月以降の試験は新制度の出題になる予定です/)).toBeTruthy();
    const link = screen.getByRole("link", { name: /試験の変更点/ });
    expect(link.getAttribute("href")).toBe("/guide/exam-changes-2027");
    expect(link.getAttribute("target")).toBe("_blank");
  });

  it("notes the planned pause", () => {
    render(<ExamDateField choice={{ kind: "date", date: "2027-01-05" }} onChange={vi.fn()} />);

    expect(screen.getByText(/試験が休止される予定です/)).toBeTruthy();
  });

  it("adds no note for a date under the current scheme", () => {
    render(<ExamDateField choice={{ kind: "date", date: "2027-03-31" }} onChange={vi.fn()} />);

    expect(screen.queryByRole("link")).toBeNull();
  });
});
