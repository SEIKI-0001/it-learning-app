// @vitest-environment jsdom

import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import CheckQuestionCard from "@/components/learn/CheckQuestionCard";
import TopicContent from "@/components/learn/TopicContent";
import { Exam2027Badge } from "@/components/ui/Exam2027";
import WordDetail from "@/components/wordlist/WordDetail";
import { getAllFullTopics } from "@/lib/topicLibrary";
import { getAllWords } from "@/lib/wordlist";

// 新試験のために追加した教材（ID が ip27- で始まる）が、利用者にも見分けられること。

const BADGE = "新試験で追加（2027年4月〜）";
const NOTICE = "2027年4月からの新試験で加わる内容です";
const currentTopic = getAllFullTopics().find((t) => !t.id.startsWith("ip27-"))!;
const currentWord = getAllWords().find((w) => !w.id.startsWith("ip27-"))!;

afterEach(cleanup);

describe("新試験で追加した教材の表示", () => {
  it("追加したものにだけ目印を出す", () => {
    const { rerender } = render(<Exam2027Badge id="ip27-mindset" />);
    expect(screen.getByText(BADGE)).toBeInTheDocument();
    rerender(<Exam2027Badge id={currentTopic.id} />);
    expect(screen.queryByText(BADGE)).toBeNull();
  });

  it("テーマを開くと、現行試験の範囲ではないことと、変更点への入口を出す", () => {
    const { rerender } = render(
      <TopicContent topic={{ ...currentTopic, id: "ip27-mindset" }} showCheckQuestions={false} />,
    );
    expect(screen.getByRole("note")).toHaveTextContent(NOTICE);
    expect(screen.getByRole("note")).toHaveTextContent("現行試験の範囲ではありません");
    expect(screen.getByRole("link", { name: "試験の変更点を見る" })).toHaveAttribute(
      "href",
      "/guide/exam-changes-2027",
    );
    rerender(<TopicContent topic={currentTopic} showCheckQuestions={false} />);
    expect(screen.queryByText(NOTICE)).toBeNull();
  });

  it("今あるテーマに足した確認問題にも目印を出す", () => {
    const q = currentTopic.checkQuestions[0];
    const { rerender } = render(<CheckQuestionCard q={{ ...q, id: "ip27-added-q1" }} number={1} />);
    expect(screen.getByText(BADGE)).toBeInTheDocument();
    rerender(<CheckQuestionCard q={q} number={1} />);
    expect(screen.queryByText(BADGE)).toBeNull();
  });

  it("用語を開いたときも説明を出す", () => {
    const { rerender } = render(<WordDetail entry={{ ...currentWord, id: "ip27-word" }} />);
    expect(screen.getByText(NOTICE)).toBeInTheDocument();
    rerender(<WordDetail entry={currentWord} />);
    expect(screen.queryByText(NOTICE)).toBeNull();
  });
});
