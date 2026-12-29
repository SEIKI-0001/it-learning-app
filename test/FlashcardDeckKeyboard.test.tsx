// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import FlashcardDeck from "@/components/wordlist/FlashcardDeck";

const mocks = vi.hoisted(() => ({ recordSelfRating: vi.fn() }));

vi.mock("@/lib/wordlistProgress", () => ({
  getWordProgressMap: () => ({}),
  getWeakIds: () => [],
  getDueIds: () => [],
  recordSelfRating: mocks.recordSelfRating,
  syncWordProgressFromDb: async () => false,
}));
vi.mock("@/lib/wordStudySession", () => ({ completeWordStudySession: vi.fn() }));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("FlashcardDeck の操作", () => {
  it("自己評価を画面下のバーに出し、評価したら次のカードの「答えを見る」を選ぶ", async () => {
    render(<FlashcardDeck mode="all" />);
    fireEvent.click(await screen.findByRole("button", { name: "答えを見る" }));

    // 記録に残る評価が Enter だけで決まらないよう、個々のボタンは選ばない。
    const rating = screen.getByRole("group", { name: "自己評価" });
    expect(rating).toHaveFocus();
    expect(rating.closest(".paging-bar")).not.toBeNull();
    expect(mocks.recordSelfRating).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "覚えた" }));
    expect(mocks.recordSelfRating).toHaveBeenCalledTimes(1);
    expect(screen.getByText("2 / 8")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "答えを見る" })).toHaveFocus();
  });
});
