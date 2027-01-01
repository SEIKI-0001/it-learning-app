import { describe, expect, it } from "vitest";
import { pickRecallTopicId } from "@/components/today/TodayMochitTalk";
import { getTopicsForScheme } from "@/lib/content";

describe("pickRecallTopicId", () => {
  it("同じ日は同じ問い、日が変われば別の問いを選ぶ", () => {
    const done = ["a", "b", "c"];
    const first = pickRecallTopicId("2026-12-31", done, [], "current");
    expect(pickRecallTopicId("2026-12-31", done, [], "current")).toBe(first);
    expect(pickRecallTopicId("2027-01-01", done, [], "current")).not.toBe(first);
  });

  it("今日のメニューにあるものは聞かず、候補が無ければ出さない", () => {
    expect(pickRecallTopicId("2026-12-31", ["a", "b"], ["a"], "current")).toBe("b");
    expect(pickRecallTopicId("2026-12-31", ["a"], ["a"], "current")).toBeNull();
    expect(pickRecallTopicId("2026-12-31", [], [], "current")).toBeNull();
  });

  it("新試験を受ける人には、新試験で出題されないテーマを聞かない", () => {
    const inNew = new Set(getTopicsForScheme("2027").map((topic) => topic.id));
    const dropped = getTopicsForScheme("current").find((topic) => !inNew.has(topic.id))!.id;
    expect(pickRecallTopicId("2026-12-31", [dropped], [], "current")).toBe(dropped);
    expect(pickRecallTopicId("2026-12-31", [dropped], [], "2027")).toBeNull();
  });
});
