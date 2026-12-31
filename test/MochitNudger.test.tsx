// @vitest-environment jsdom

import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/mochitAi/client", () => ({ trackMochitEvent: vi.fn(), requestMochitChat: vi.fn() }));

import FloatingMochit from "@/components/mochit/FloatingMochit";
import MochitNudger from "@/components/mochit/MochitNudger";
import { saveFloatingMochitPreferences } from "@/components/mochit/floatingMochitPreferences";
import {
  getMochitConsultSnapshot,
  publishMochitQuestion,
  publishMochitToday,
  resetMochitConsultStoreForTest,
} from "@/components/mochit/mochitConsultStore";
import { emitMochitEvent } from "@/components/mochit/mochitEventBus";
import { resetMochitNudgesForTest } from "@/components/mochit/mochitNudges";

const LESSON = "/learn/network/basics/tech-net-ip";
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
  Object.defineProperty(window, "matchMedia", {
    configurable: true,
    value: () => ({ matches: false, addEventListener: () => {}, removeEventListener: () => {} }),
  });
});

beforeEach(() => vi.useFakeTimers());

afterEach(() => {
  cleanup();
  resetMochitConsultStoreForTest();
  resetMochitNudgesForTest();
  storage.clear();
  vi.useRealTimers();
});

const renderAt = (pathname: string) =>
  render(<><FloatingMochit reducedMotion /><MochitNudger pathname={pathname} /></>);
const wait = (ms: number) => act(() => vi.advanceTimersByTime(ms));
const nudge = () => screen.queryByRole("group", { name: "モチットからの声かけ" });
const publishTask = () =>
  publishMochitToday({ date: "2026-12-31", tasks: [{ title: "DNS", kind: "new", minutes: 10, state: "now" }] });
const publishAnswered = () =>
  publishMochitQuestion("quiz", {
    questionId: "q1", prompt: "問い", correctLabel: "A", selectedLabel: "B",
    choices: [{ label: "A", text: "a" }, { label: "B", text: "b" }],
  });

describe("モチットからの声かけ", () => {
  it("今日のページで話しかけ、返事を押すとその発話で相談が始まる", () => {
    publishTask();
    renderAt("/today");
    expect(nudge()).toBeNull();
    wait(3_000);
    expect(nudge()).toHaveTextContent("まずは「DNS」からいこうか。");
    fireEvent.click(screen.getByRole("button", { name: "どうしてそれから？" }));
    expect(getMochitConsultSnapshot()).toMatchObject({
      open: true,
      openedFrom: "nudge",
      pending: { kind: "send", intent: "today" },
    });
    expect(nudge()).toBeNull();
  });

  it("返事が無ければ引っ込み、同じ日にもう一度は言わない", () => {
    publishTask();
    const first = renderAt("/today");
    wait(3_000);
    expect(nudge()).not.toBeNull();
    wait(18_000);
    expect(nudge()).toBeNull();
    first.unmount();
    renderAt("/today");
    wait(200_000);
    expect(nudge()).toBeNull();
  });

  it("リアクションレベルが低の人には話しかけない", () => {
    saveFloatingMochitPreferences({ visible: true, reactionLevel: "low", position: null });
    publishTask();
    renderAt("/today");
    wait(60_000);
    expect(nudge()).toBeNull();
  });

  it("レッスンで2問続けてまちがえたら声をかけ、次の問題へ進んだら引っ込める", () => {
    renderAt(LESSON);
    act(() => { publishAnswered(); emitMochitEvent("incorrect"); });
    wait(3_000);
    expect(nudge()).toBeNull();
    act(() => { emitMochitEvent("incorrect"); });
    wait(2_000);
    expect(nudge()).toHaveTextContent("まぎらわしいよね");
    act(() => publishMochitQuestion("quiz", null));
    expect(nudge()).toBeNull();
  });

  it("試験の画面では、続けてまちがえても話しかけない", () => {
    renderAt("/mock-exam");
    act(() => { publishAnswered(); emitMochitEvent("incorrect"); emitMochitEvent("incorrect"); });
    wait(60_000);
    expect(nudge()).toBeNull();
  });

  it("レッスンを終えたら、教えてほしいと頼む", () => {
    renderAt(LESSON);
    act(() => { emitMochitEvent("taskComplete"); });
    wait(4_000);
    fireEvent.click(screen.getByRole("button", { name: "教えてあげる" }));
    expect(getMochitConsultSnapshot().talk).toMatchObject({ intent: "teach", topicId: "tech-net-ip" });
  });
});
