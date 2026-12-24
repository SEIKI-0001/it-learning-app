import { describe, expect, it } from "vitest";
import { examDateNotice } from "@/lib/examReform";

describe("examDateNotice", () => {
  it.each([
    ["2026-12-27", null],
    ["2026-12-28", "paused"],
    ["2027-01-18", "paused"],
    ["2027-01-19", null],
    ["2027-03-31", null],
    ["2027-04-01", "new-scheme"],
    [undefined, null],
  ])("%s → %s", (examDate, expected) => {
    expect(examDateNotice(examDate)).toBe(expected);
  });
});
