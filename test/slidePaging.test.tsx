// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ExperienceSlideDeck, Panel } from "@/components/experiences/ui";
import ExplanationSlides from "@/components/learn/ExplanationSlides";
import TopicQuiz from "@/components/learn/TopicQuiz";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const panels = (
  <>
    <Panel>
      <input type="range" aria-label="再生位置" />
      <div data-testid="stage" style={{ touchAction: "pan-y" }}>図</div>
      <p>本文1</p>
    </Panel>
    <Panel>本文2</Panel>
  </>
);

function swipe(el: Element, dx: number, dy = 0) {
  fireEvent.touchStart(el, { touches: [{ clientX: 200, clientY: 200 }] });
  fireEvent.touchEnd(el, { changedTouches: [{ clientX: 200 + dx, clientY: 200 + dy }] });
}

/** 切り替え対象の先頭が、画面上端から top px の位置にある状態にする。 */
function placeTopAt(top: number) {
  vi.spyOn(Element.prototype, "getBoundingClientRect").mockReturnValue({ top } as DOMRect);
  return vi.spyOn(window, "scrollTo").mockImplementation(() => {});
}

describe("解説スライドのページ送り", () => {
  it("本文の横スワイプで進み、スライダーや図の操作・縦スクロールでは進まない", () => {
    render(<ExperienceSlideDeck>{panels}</ExperienceSlideDeck>);

    swipe(screen.getByRole("slider"), -150);
    swipe(screen.getByTestId("stage"), -150);
    swipe(screen.getByText("本文1"), -80, 200);
    expect(screen.getByText("1 / 2")).toBeInTheDocument();

    swipe(screen.getByText("本文1"), -150);
    expect(screen.getByText("2 / 2")).toBeInTheDocument();
  });

  it("先頭が画面の上に隠れているときだけ、切り替え後に先頭へ戻す", () => {
    const scrollTo = placeTopAt(-300);
    render(<ExperienceSlideDeck>{panels}</ExperienceSlideDeck>);
    expect(scrollTo).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "次の解説へ" }));
    expect(scrollTo).toHaveBeenCalledWith({ top: -312, behavior: "instant" });

    cleanup();
    vi.restoreAllMocks();
    const visible = placeTopAt(100);
    render(<ExperienceSlideDeck>{panels}</ExperienceSlideDeck>);
    fireEvent.click(screen.getByRole("button", { name: "次の解説へ" }));
    expect(visible).not.toHaveBeenCalled();
  });

  it("最後の1枚で確認問題へ案内する", () => {
    render(
      <ExplanationSlides
        quizHref="#lesson-quiz"
        slides={[
          { id: "a", label: "A", content: "A" },
          { id: "b", label: "B", content: "B" },
        ]}
      />,
    );
    expect(screen.queryByRole("link", { name: "確認問題へ" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "次の解説へ" }));
    expect(screen.getByRole("link", { name: "確認問題へ" })).toHaveAttribute("href", "#lesson-quiz");
  });
});

describe("確認問題の「次へ」", () => {
  it("解説がバーに隠れるときだけ、問題文を残せる範囲で送る", () => {
    const scrollBy = vi.spyOn(window, "scrollBy").mockImplementation(() => {});
    let feedbackBottom = 800;
    vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (this: Element) {
      if (this.matches("[data-quiz-feedback]")) return { bottom: feedbackBottom } as DOMRect;
      if (this.matches(".paging-bar")) return { top: 700 } as DOMRect;
      return { top: 90 } as DOMRect;
    });
    const question = {
      id: "q",
      prompt: "問題",
      choices: (["A", "B", "C", "D"] as const).map((key) => ({ key, text: `答え${key}` })),
      correctChoice: "A" as const,
      explanation: "解説",
      difficulty: 1 as const,
    };
    const { unmount } = render(<TopicQuiz topicId="t" questions={[question]} onComplete={vi.fn()} />);
    fireEvent.click(screen.getByText("答えA").closest("button")!);
    expect(scrollBy).toHaveBeenCalledWith(expect.objectContaining({ top: 78 }));

    unmount();
    scrollBy.mockClear();
    feedbackBottom = 600;
    render(<TopicQuiz topicId="t" questions={[question]} onComplete={vi.fn()} />);
    fireEvent.click(screen.getByText("答えA").closest("button")!);
    expect(scrollBy).not.toHaveBeenCalled();
  });

  it("画面下に留まるバーに出し、押すと次の問題の先頭へ戻す", () => {
    const scrollTo = placeTopAt(-200);
    const question = (id: string) => ({
      id,
      prompt: `問題${id}`,
      choices: (["A", "B", "C", "D"] as const).map((key) => ({ key, text: `${id}の${key}` })),
      correctChoice: "A" as const,
      explanation: "解説",
      difficulty: 1 as const,
    });
    render(<TopicQuiz topicId="t" questions={[question("一"), question("二")]} onComplete={vi.fn()} />);

    fireEvent.click(screen.getByText("一のA").closest("button")!);
    expect(scrollTo).not.toHaveBeenCalled();
    const next = screen.getByRole("button", { name: "次へ" });
    // 回答後はそのまま Enter で進める。押しっぱなしの連続入力では進めない。
    expect(next).toHaveFocus();
    expect(fireEvent.keyDown(next, { key: "Enter", repeat: true })).toBe(false);
    expect(fireEvent.keyDown(next, { key: "Enter" })).toBe(true);
    expect(next.closest(".paging-bar")).not.toBeNull();
    fireEvent.click(next);
    expect(screen.getByText(/問題二/)).toBeInTheDocument();
    expect(scrollTo).toHaveBeenCalledTimes(1);
  });
});
