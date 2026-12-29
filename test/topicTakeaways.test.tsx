// @vitest-environment jsdom
import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { buildExplanationSlides } from "@/components/learn/TopicContent";
import { topics } from "@/data/topics";
import { STORY_RECAP_TOPIC_IDS, topicTakeaways } from "@/data/topics/takeaways";

vi.mock("next/image", () => ({ default: () => null }));

afterEach(cleanup);

const topicIds = new Set(topics.map((t) => t.id));

describe("試験ではここを見分ける", () => {
  it.each(topics.map((t) => [t.id, t] as const))("%s ends with exactly one takeaway slide", (id, topic) => {
    const slides = buildExplanationSlides(topic);
    const { container } = render(<>{slides.map((s) => <div key={s.id}>{s.content}</div>)}</>);
    const lists = container.querySelectorAll('[data-testid="points"]');
    if (STORY_RECAP_TOPIC_IDS.includes(id)) {
      expect(lists).toHaveLength(0);
      return;
    }
    expect(lists).toHaveLength(1);
    // 並び順の最後のスライドであること
    const panels = container.querySelectorAll("[data-experience-slide-id]");
    expect(panels[panels.length - 1].contains(lists[0])).toBe(true);
    // 決め手の語句が強調され、文全体は強調されていないこと
    for (const li of lists[0].querySelectorAll("li")) {
      const bold = [...li.querySelectorAll("b")].map((b) => b.textContent ?? "").join("");
      expect(bold.length, li.textContent ?? "").toBeLessThan((li.textContent ?? "").length);
    }
  });

  it.each(Object.entries(topicTakeaways))("%s has well-formed takeaway text", (id, { points, traps }) => {
    expect(topicIds.has(id)).toBe(true);
    expect(points.length).toBeGreaterThanOrEqual(3);
    expect(points.length).toBeLessThanOrEqual(5);
    expect(traps.length).toBeGreaterThanOrEqual(2);
    for (const line of [...points, ...traps.map(([, right]) => right)]) {
      const marks = line.split("**").length - 1;
      expect(marks % 2, line).toBe(0);
      expect(marks, line).toBeGreaterThan(0);
    }
  });
});
