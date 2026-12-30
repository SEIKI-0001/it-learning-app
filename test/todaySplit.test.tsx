// @vitest-environment jsdom

import { createRef } from "react";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import TodayCueSheet from "@/components/today/TodayCueSheet";
import TodayHero from "@/components/today/TodayHero";
import { splitTodaySlots, type TodaySlot } from "@/components/today/todaySlots";
import type { PaceBudget, StudyPaceStatus } from "@/types/checkpoint";

// 試験日から逆算して申告した時間より多く出す日は、申告した時間までを「今日の分」、
// その先を「余裕があれば」に分けて見せる。並びと中身は変えない。

vi.mock("@/components/mochit/Mochit", () => ({ default: () => null }));
afterEach(cleanup);

function slotsOf(minutes: number[], done = 0): TodaySlot[] {
  let start = 0;
  return minutes.map((m, i) => {
    const slot: TodaySlot = {
      id: `t${i}`, topicId: `t${i}`, title: `テーマ${i}`, field: "", kind: "new", activity: "learn",
      minutes: m, start, state: i < done ? "done" : i === done ? "now" : "next",
    };
    start += m;
    return slot;
  });
}

const sizes = (minutes: number[], declared: number | null) => {
  const { core, extra } = splitTodaySlots(slotsOf(minutes), declared);
  return [core.length, extra.length];
};

describe("splitTodaySlots", () => {
  it("申告した時間にいちばん近い行の切れ目で分ける", () => {
    expect(sizes([8, 8, 8, 8], 20)).toEqual([2, 2]);
    expect(sizes([8, 8, 5, 8], 20)).toEqual([3, 1]);
    expect(sizes([5, 14, 8, 8], 20)).toEqual([2, 2]);
  });

  it("1件目が申告した時間より長くても、今日の分は最低1件にする", () => {
    expect(sizes([30, 8], 10)).toEqual([1, 1]);
  });

  it("申告した時間に収まる日と、分けない日は、全部を今日の分にする", () => {
    expect(sizes([8, 8], 20)).toEqual([2, 0]);
    expect(sizes([8, 8, 8, 8], null)).toEqual([4, 0]);
    expect(sizes([], 20)).toEqual([0, 0]);
  });
});

function renderToday(done: number, status: StudyPaceStatus = "over_cap", selected: number | null = null) {
  const { core, extra } = splitTodaySlots(slotsOf([8, 8, 5, 8, 8], done), selected === null ? 20 : null);
  const pace: PaceBudget = {
    date: "2026-12-30", basis: "", minutes: 120, status, daysRemaining: 6, computedAt: "2026-12-30T00:00:00.000Z",
  };
  render(
    <>
      <TodayHero
        slots={core}
        extraSlots={extra}
        selectedMinutes={selected}
        defaultMinutes={120}
        declaredMinutes={selected === null ? 20 : null}
        onSelectMinutes={() => {}}
        onClearMinutes={() => {}}
        pace={pace}
        provisionalExam={false}
      />
      <TodayCueSheet
        slots={core}
        extraSlots={extra}
        primary={null}
        hrefFor={(s) => `/learn/${s.topicId}`}
        aiGradingHrefFor={() => null}
        startRef={createRef<HTMLAnchorElement>()}
      />
    </>,
  );
  const [hero, sheet] = [...document.querySelectorAll("section")].map((el) => el.textContent ?? "");
  return { hero, sheet };
}

describe("今日の分と余裕があれば", () => {
  it("見出しは今日の分だけを数え、一覧には全件を区切りつきで出す", () => {
    const { hero, sheet } = renderToday(0);
    expect(hero).toContain("あと21分で、今日のぶんが終わります。");
    expect(hero).toContain("3件のうち0件完了");
    expect(hero).toContain("余裕があれば、あと16分");
    expect(hero).toContain("おまかせ 20〜120分");
    expect(sheet).toMatch(/テーマ2.*今日のぶんは、ここまで.*余裕があれば（2件・16分）.*テーマ3/);
    expect(screen.getByRole("link", { name: "テーマ4" })).toBeTruthy();
  });

  it("今日の分を終えたら完了と伝え、残りは続けられる", () => {
    const { hero, sheet } = renderToday(3);
    expect(hero).toContain("今日のぶんは終わりました。続きは、余裕があれば。");
    expect(hero).toContain("予定 37分");
    expect(sheet).toContain("今日のぶん、完了");
    expect(sheet).toContain("おわり");
  });

  it("多く出す理由は、余裕分があることと合わせて伝える", () => {
    expect(renderToday(0, "raised").hero).toContain("間に合わせるため、「余裕があれば」の分も用意しています。");
  });

  it("量を自分で選んだ日は分けない", () => {
    const { hero, sheet } = renderToday(0, "over_cap", 30);
    expect(hero).toContain("5件のうち0件完了");
    expect(sheet).not.toContain("余裕があれば");
  });
});
