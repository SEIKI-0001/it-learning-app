// @vitest-environment jsdom
// アプリ内の過去問演習に出す、くわしい解説（公開過去問ページと同じデータ）のテスト。
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import PastExamQuestionCard from "@/components/pastExam/PastExamQuestionCard";
import { toPastExamQuestionView, toPracticeQuestionView } from "@/lib/pastExam/viewModel";
import {
  getKakomonChoiceNotes,
  getKakomonDetailedExplanation,
} from "@/lib/publicPages/kakomonEnrich";
import { getPublishedOfficialQuestionsByYear } from "@/lib/questionBank";

const view = (year: number, no: number) =>
  toPracticeQuestionView(
    getPublishedOfficialQuestionsByYear(year).find((q) => q.official?.questionNumber === no)!,
  );

function card(question: ReturnType<typeof view>, revealAnswer: boolean) {
  return (
    <PastExamQuestionCard
      question={question}
      index={0}
      total={100}
      selected={revealAnswer ? "A" : null}
      onSelect={() => {}}
      revealAnswer={revealAnswer}
    />
  );
}

afterEach(cleanup);

describe("アプリ内の過去問演習のくわしい解説", () => {
  it("令和8年度の100問すべてに、公開ページと同じ解説が付く", () => {
    const records = getPublishedOfficialQuestionsByYear(2026);
    expect(records).toHaveLength(100);
    for (const record of records) {
      const { extraExplanation, questionNumber, correctChoice } = toPracticeQuestionView(record);
      const detailed = getKakomonDetailedExplanation(2026, questionNumber);
      expect(extraExplanation, `問${questionNumber}`).toEqual(
        detailed
          ? { kind: "detailed", detailed }
          : { kind: "notes", notes: getKakomonChoiceNotes(2026, questionNumber, correctChoice) },
      );
    }
  });

  it("用意していない年度と、公開ページ用の形には付かない", () => {
    expect(view(2025, 1).extraExplanation).toBeUndefined();
    const record = getPublishedOfficialQuestionsByYear(2026)[0];
    expect(toPastExamQuestionView(record).extraExplanation).toBeUndefined();
  });

  it("回答前は出さず、回答後に閉じた状態で出す", () => {
    const question = view(2026, 13);
    const { rerender } = render(card(question, false));
    expect(screen.queryByText("詳しい解説を見る")).toBeNull();

    rerender(card(question, true));
    const details = screen.getByText("詳しい解説を見る").closest("details")!;
    expect(details.open).toBe(false);
    expect(details.textContent).toContain("試験でのポイント");
    // 従来の1段落の解説も残す。
    expect(screen.getByText(question.explanation)).toBeTruthy();
  });

  it("選択肢ごとの解説では、正解の選択肢にだけ印を付ける", () => {
    render(card(view(2026, 2), true));
    const list = screen.getByRole("list", { name: "選択肢ごとの解説", hidden: true });
    expect(list.querySelectorAll("li")).toHaveLength(4);
    expect(list.textContent!.match(/正解/g)).toHaveLength(1);
    expect(list.querySelector("li")!.textContent).toContain("正解");
  });

  it("組合せ問題では記述ごとの解説を出す", () => {
    render(card(view(2026, 9), true));
    expect(screen.getByText("記述ごとの解説を見る")).toBeTruthy();
  });

  it("次の問題へ進むと閉じた状態に戻る", () => {
    const { rerender } = render(card(view(2026, 2), true));
    screen.getByText("選択肢ごとの解説を見る").closest("details")!.open = true;
    rerender(card(view(2026, 3), true));
    expect(screen.getByText(/ごとの解説を見る/).closest("details")!.open).toBe(false);
  });
});
