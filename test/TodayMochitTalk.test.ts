import { describe, expect, it } from "vitest";
import { pickRecallTopicId } from "@/components/today/TodayMochitTalk";

describe("pickRecallTopicId", () => {
  it("同じ日は同じ問い、日が変われば別の問いを選ぶ", () => {
    const done = ["a", "b", "c"];
    const first = pickRecallTopicId("2026-12-31", done, []);
    expect(pickRecallTopicId("2026-12-31", done, [])).toBe(first);
    expect(pickRecallTopicId("2027-01-01", done, [])).not.toBe(first);
  });

  it("今日のメニューにあるものは聞かず、候補が無ければ出さない", () => {
    expect(pickRecallTopicId("2026-12-31", ["a", "b"], ["a"])).toBe("b");
    expect(pickRecallTopicId("2026-12-31", ["a"], ["a"])).toBeNull();
    expect(pickRecallTopicId("2026-12-31", [], [])).toBeNull();
  });
});
