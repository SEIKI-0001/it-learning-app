// @vitest-environment jsdom

import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  pathname: "/today",
  requestMochitChat: vi.fn(),
  trackMochitEvent: vi.fn(),
}));

vi.mock("next/navigation", () => ({ usePathname: () => mocks.pathname }));
vi.mock("@/lib/mochitAi/client", () => ({
  requestMochitChat: mocks.requestMochitChat,
  trackMochitEvent: mocks.trackMochitEvent,
}));

import MochitTalkCard from "@/components/mochit/MochitTalkCard";
import MochitConsultSheet from "@/components/mochit/MochitConsultSheet";
import {
  closeMochitConsult,
  getMochitConsultSnapshot,
  offerMochitReflection,
  openMochitConsult,
  publishMochitQuestion,
  publishMochitToday,
  resetMochitConsultStoreForTest,
} from "@/components/mochit/mochitConsultStore";
import { recallTalk } from "@/lib/mochitAi/talk";
import type { MochitQuestionContext } from "@/lib/mochitAi/types";

const storage = new Map<string, string>();

beforeAll(() => {
  Object.defineProperty(window, "localStorage", {
    configurable: true,
    value: {
      getItem: (k: string) => storage.get(k) ?? null,
      setItem: (k: string, v: string) => void storage.set(k, String(v)),
      removeItem: (k: string) => void storage.delete(k),
      clear: () => storage.clear(),
    },
  });
  Element.prototype.scrollTo = () => {};
});

beforeEach(() => {
  mocks.pathname = "/today";
  mocks.requestMochitChat.mockResolvedValue({ ok: true, reply: "今日はあと2つだよ。", intent: "today" });
});

afterEach(() => {
  cleanup();
  resetMochitConsultStoreForTest();
  storage.clear();
  vi.clearAllMocks();
});

const question: MochitQuestionContext = {
  questionId: "q1",
  topicId: "t1",
  prompt: "IPアドレスの役割はどれか。",
  choices: [
    { label: "A", text: "住所" },
    { label: "B", text: "名前" },
  ],
  correctLabel: "A",
  selectedLabel: "B",
  explanation: "解説",
};

function renderSheet() {
  return render(<MochitConsultSheet displayName="モチット" />);
}

describe("MochitConsultSheet", () => {
  it("閉じている間は何も出さず、開くとページに合った候補を出す", async () => {
    renderSheet();
    expect(screen.queryByTestId("mochit-consult-sheet")).toBeNull();
    act(() => openMochitConsult());
    expect(await screen.findByRole("dialog", { name: "モチットに相談する" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "今日あと何をすればいい？" })).toBeInTheDocument();
    expect(screen.getByLabelText("モチットに聞く")).toBeInTheDocument();
    expect(mocks.trackMochitEvent).toHaveBeenCalledWith("mochit_open", { page: "today", source: "pet" });
  });

  it("候補を押すと意図つきで送り、今日のルートも一緒に渡す", async () => {
    publishMochitToday({ date: "2026-09-26", tasks: [{ title: "IP", kind: "new", minutes: 10, state: "now" }] });
    renderSheet();
    act(() => openMochitConsult());
    fireEvent.click(await screen.findByRole("button", { name: "今日あと何をすればいい？" }));
    expect(await screen.findByText("今日はあと2つだよ。")).toBeInTheDocument();
    expect(mocks.requestMochitChat).toHaveBeenCalledWith(
      expect.objectContaining({
        message: "今日あと何をすればいい？",
        intent: "today",
        source: "quick_action",
        page: "today",
        today: expect.objectContaining({ date: "2026-09-26" }),
        history: [],
      }),
    );
  });

  it("自由入力は Enter で送り、会話を履歴として次へ渡す", async () => {
    renderSheet();
    act(() => openMochitConsult());
    const input = await screen.findByLabelText("モチットに聞く");
    fireEvent.change(input, { target: { value: "こんにちは" } });
    fireEvent.keyDown(input, { key: "Enter" });
    await screen.findByText("今日はあと2つだよ。");
    fireEvent.change(input, { target: { value: "ありがとう" } });
    fireEvent.keyDown(input, { key: "Enter" });
    await waitFor(() => expect(mocks.requestMochitChat).toHaveBeenCalledTimes(2));
    expect(mocks.requestMochitChat.mock.calls[1][0].history).toEqual([
      { role: "user", text: "こんにちは" },
      { role: "mochit", text: "今日はあと2つだよ。" },
    ]);
    expect(mocks.requestMochitChat.mock.calls[1][0].source).toBe("free_input");
  });

  it("AI が失敗しても定型文と再試行を出し、再試行で同じ相談を送り直す", async () => {
    mocks.requestMochitChat.mockResolvedValueOnce({
      ok: false,
      reason: "failed",
      error: "モチットが今うまく答えられないみたい。学習はそのまま続けられるよ。",
    });
    renderSheet();
    act(() => openMochitConsult());
    fireEvent.click(await screen.findByRole("button", { name: "今の学習状況を見る" }));
    expect(await screen.findByText(/学習はそのまま続けられるよ/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "もう一度聞く" }));
    expect(await screen.findByText("今日はあと2つだよ。")).toBeInTheDocument();
    expect(mocks.requestMochitChat.mock.calls[1][0].message).toBe("今の学習状況を教えて");
  });

  it("「モチットに聞く」から開くと、その問題を理解した状態で問題向けの候補を出す", async () => {
    mocks.pathname = "/review";
    renderSheet();
    act(() => openMochitConsult({ from: "question_button", question }));
    expect(await screen.findByText(/表示中の問題：IPアドレスの役割/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "なぜ自分の回答ではダメ？" }));
    await screen.findByText("今日はあと2つだよ。");
    expect(mocks.requestMochitChat).toHaveBeenCalledWith(
      expect.objectContaining({ page: "question", question, intent: "question" }),
    );
    expect(mocks.trackMochitEvent).toHaveBeenCalledWith("mochit_question_help_opened", expect.anything());
  });

  it("ページが公開した回答済みの問題は、ペットのタップでも問題として扱う", async () => {
    renderSheet();
    act(() => publishMochitQuestion("quiz", question));
    act(() => openMochitConsult());
    expect(await screen.findByRole("button", { name: "この問題を説明して" })).toBeInTheDocument();
  });

  it("振り返り：差し出されたら選べて、「今日は終わる」で閉じてその日は出さない", async () => {
    renderSheet();
    act(() => {
      offerMochitReflection("2026-09-26");
      openMochitConsult();
    });
    fireEvent.click(await screen.findByRole("button", { name: "今日は終わる" }));
    expect(getMochitConsultSnapshot().open).toBe(false);
    expect(getMochitConsultSnapshot().reflection.status).toBe("dismissed");
    expect(offerMochitReflection("2026-09-26")).toBe(false);
  });

  it("振り返り：30秒だけ振り返る → 返答 → 「特になし」で完了できる", async () => {
    mocks.requestMochitChat.mockResolvedValue({ ok: true, reply: "今日は8問解いたね。", intent: "reflection" });
    renderSheet();
    act(() => {
      offerMochitReflection("2026-09-26");
      openMochitConsult();
    });
    fireEvent.click(await screen.findByRole("button", { name: "30秒だけ振り返る" }));
    expect(await screen.findByText("今日は8問解いたね。")).toBeInTheDocument();
    expect(mocks.requestMochitChat).toHaveBeenCalledWith(
      expect.objectContaining({ intent: "reflection", source: "reflection" }),
    );
    fireEvent.click(screen.getByRole("button", { name: "特になし（終わる）" }));
    expect(getMochitConsultSnapshot().reflection.status).toBe("completed");
    expect(mocks.trackMochitEvent).toHaveBeenCalledWith("mochit_reflection_completed", expect.anything());
  });

  it("バブルから振り返りとして開くと、そのまま振り返りを始める", async () => {
    renderSheet();
    act(() => {
      offerMochitReflection("2026-09-26");
      openMochitConsult({ reflection: true });
    });
    await waitFor(() =>
      expect(mocks.requestMochitChat).toHaveBeenCalledWith(expect.objectContaining({ intent: "reflection" })),
    );
  });

  it("Escape で閉じる。返答を見てから閉じたら「学習に戻った」を記録する", async () => {
    renderSheet();
    act(() => openMochitConsult());
    fireEvent.click(await screen.findByRole("button", { name: "今の学習状況を見る" }));
    await screen.findByText("今日はあと2つだよ。");
    fireEvent.keyDown(document, { key: "Escape" });
    expect(getMochitConsultSnapshot().open).toBe(false);
    expect(mocks.trackMochitEvent).toHaveBeenCalledWith("mochit_return_to_learning", expect.anything());
  });

  it("返答が画面に出た瞬間に Escape で閉じても「学習に戻った」を記録する", async () => {
    renderSheet();
    act(() => openMochitConsult());
    const action = await screen.findByRole("button", { name: "今の学習状況を見る" });
    // 描画の直後（useEffect が動く前）に押す
    const observer = new MutationObserver(() => {
      if (!screen.queryByText("今日はあと2つだよ。")) return;
      observer.disconnect();
      document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    });
    observer.observe(document.body, { childList: true, subtree: true, characterData: true });
    fireEvent.click(action);
    await waitFor(() => expect(getMochitConsultSnapshot().open).toBe(false));
    expect(mocks.trackMochitEvent).toHaveBeenCalledWith("mochit_return_to_learning", expect.anything());
  });
});

describe("mochitConsultStore", () => {
  it("問題の取り下げは公開した本人のものだけを消す", () => {
    publishMochitQuestion("a", question);
    publishMochitQuestion("b", null);
    expect(getMochitConsultSnapshot().question?.owner).toBe("a");
    publishMochitQuestion("a", null);
    expect(getMochitConsultSnapshot().question).toBeNull();
  });

  it("振り返りは同じ日に一度だけ差し出す", () => {
    expect(offerMochitReflection("2026-09-26")).toBe(true);
    expect(offerMochitReflection("2026-09-26")).toBe(false);
    closeMochitConsult();
  });

  describe("モチットから始める会話", () => {
    const talk = recallTalk("tech-net-ip", "IPアドレスは何のためにある？");

    it("モチットの問いから始まり、返事を「問いへの答え」として送る", async () => {
      mocks.requestMochitChat.mockResolvedValue({ ok: true, reply: "住所の役割、言えてるね。", intent: "recall" });
      renderSheet();
      act(() => openMochitConsult({ from: "talk", talk }));
      expect(await screen.findByText(/IPアドレスは何のためにある？/)).toBeInTheDocument();
      expect(mocks.requestMochitChat).not.toHaveBeenCalled();

      const input = screen.getByLabelText("モチットに聞く");
      fireEvent.change(input, { target: { value: "住所みたいなもの" } });
      fireEvent.keyDown(input, { key: "Enter" });
      await screen.findByText("住所の役割、言えてるね。");
      expect(mocks.requestMochitChat).toHaveBeenCalledWith(
        expect.objectContaining({
          message: "住所みたいなもの",
          intent: "recall",
          source: "talk",
          learn: { topicId: "tech-net-ip" },
          question: null,
          history: [{ role: "mochit", text: talk.opening }],
        }),
      );
      expect(screen.getByRole("button", { name: "たとえ話で" })).toBeInTheDocument();
    });

    it("ヒントをもらったあとは「教えて」だけを残し、答えを聞いたら次の候補へ進む", async () => {
      mocks.requestMochitChat.mockResolvedValue({ ok: true, reply: "郵便を思い出して。", intent: "recall" });
      renderSheet();
      act(() => openMochitConsult({ from: "talk", talk }));
      fireEvent.click(await screen.findByRole("button", { name: "ヒントがほしい" }));
      fireEvent.click(await screen.findByRole("button", { name: "わからない、教えて" }));
      await waitFor(() => expect(mocks.requestMochitChat).toHaveBeenCalledTimes(2));
      expect(await screen.findByRole("button", { name: "学習にもどる" })).toBeInTheDocument();
      expect(screen.queryByRole("button", { name: "ヒントがほしい" })).toBeNull();
    });

    it("相談の途中で立場を入れ替えて、モチットに説明する側になれる", async () => {
      mocks.pathname = "/learn/network/basics/tech-net-ip";
      mocks.requestMochitChat.mockResolvedValue({ ok: true, reply: "住所みたいなものだよ。", intent: "learn" });
      renderSheet();
      act(() => openMochitConsult());
      fireEvent.click(await screen.findByRole("button", { name: "たとえ話で教えて" }));
      fireEvent.click(await screen.findByRole("button", { name: "自分の言葉で説明してみる" }));
      expect(screen.getByText(/ぼくにも教えて！/)).toBeInTheDocument();
      expect(screen.getByText("住所みたいなものだよ。")).toBeInTheDocument();
      const input = screen.getByLabelText("モチットに聞く");
      fireEvent.change(input, { target: { value: "通信の宛先" } });
      fireEvent.keyDown(input, { key: "Enter" });
      await waitFor(() => expect(mocks.requestMochitChat).toHaveBeenCalledTimes(2));
      expect(mocks.requestMochitChat.mock.calls[1][0]).toMatchObject({ intent: "teach", source: "talk" });
    });

    it("閉じて開き直すと続きから、問題に答えたあとならその問題の相談になる", async () => {
      renderSheet();
      act(() => openMochitConsult({ from: "talk", talk }));
      await screen.findByText(/IPアドレスは何のためにある？/);
      act(() => closeMochitConsult());
      act(() => openMochitConsult());
      expect(await screen.findAllByText(/IPアドレスは何のためにある？/)).toHaveLength(1);
      act(() => closeMochitConsult());
      act(() => publishMochitQuestion("quiz", question));
      act(() => openMochitConsult());
      expect(await screen.findByText(/表示中の問題：IPアドレスの役割/)).toBeInTheDocument();
    });

    it("声かけへの返事は、開くと同時に送られる", async () => {
      renderSheet();
      act(() => openMochitConsult({ from: "nudge", send: { message: "疲れてる", intent: "today" } }));
      await screen.findByText("今日はあと2つだよ。");
      expect(mocks.requestMochitChat).toHaveBeenCalledWith(
        expect.objectContaining({ message: "疲れてる", intent: "today", source: "nudge" }),
      );
    });
  });

  it("画面の中の会話ボタンは、相談シートがある画面でだけ出て、押すと会話が始まる", async () => {
    const card = (
      <MochitTalkCard label="話してみよう" actions={[{ label: "答えてみる", talk: recallTalk("t1", "覚えてる？") }]}>
        ひとつ聞いてもいい？
      </MochitTalkCard>
    );
    const alone = render(card);
    expect(screen.queryByText("ひとつ聞いてもいい？")).toBeNull();
    alone.unmount();
    render(<>{card}<MochitConsultSheet displayName="モチット" /></>);
    fireEvent.click(await screen.findByRole("button", { name: "答えてみる" }));
    expect(await screen.findByText(/うろ覚えでもいいよ/)).toBeInTheDocument();
  });
});
