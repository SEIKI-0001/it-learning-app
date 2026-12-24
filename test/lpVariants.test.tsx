// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FAQS, N, STRUCTURED_DATA } from "@/app/lp/content";

vi.mock("next/font/local", () => ({ default: () => ({ variable: "font" }) }));
const send = vi.hoisted(() => vi.fn());
vi.mock("@/lib/growth/funnelClient", () => ({ sendFunnelEvent: send }));

import A, { metadata as metaA } from "@/app/lp/v/a/page";
import B, { metadata as metaB } from "@/app/lp/v/b/page";
import C, { metadata as metaC } from "@/app/lp/v/c/page";

afterEach(cleanup);

describe.each([
  ["a", A, metaA],
  ["b", B, metaB],
  ["c", C, metaC],
] as const)("LP 案%s", (_, Page, metadata) => {
  beforeEach(() => {
    window.history.replaceState(null, "", "/lp/v/x");
    send.mockClear();
  });

  it("検索の設定は /lp と同じ（正規URLは /lp）", () => {
    expect(metadata.alternates?.canonical).toBe("/lp");
    expect(metadata.robots).toEqual({ index: true, follow: true });
  });

  it("h1・構造化データ・FAQ・料金・法務リンク・公開解説への道が揃っている", () => {
    const { container } = render(<Page />);
    expect(container.querySelectorAll("h1")).toHaveLength(1);
    expect(container.querySelector("#price")).not.toBeNull();
    expect(JSON.parse(container.querySelector('script[type="application/ld+json"]')!.innerHTML)).toEqual(
      JSON.parse(JSON.stringify(STRUCTURED_DATA)),
    );
    for (const { q, a } of FAQS) {
      expect(container).toHaveTextContent(q.replaceAll("|", ""));
      expect(container).toHaveTextContent(a.join(""));
    }
    expect(container).toHaveTextContent("¥3,480");
    expect(container).toHaveTextContent(`全${N.topics}トピック`);
    const hrefs = [...container.querySelectorAll("a")].map((e) => e.getAttribute("href"));
    for (const h of ["/login", "/lp/try", "/legal/tokusho", "/privacy", "/guide", "/kaisetsu", "/kakomon", "/words"]) {
      expect(hrefs).toContain(h);
    }
  });

  it("ミニ教材は、50個で損益がゼロになる", () => {
    render(<Page />);
    const slider = screen.getByRole("slider", { name: "売れた数" });
    fireEvent.change(slider, { target: { value: "50" } });
    expect(screen.getByText(/ここが損益分岐点。/)).toBeInTheDocument();
    fireEvent.change(slider, { target: { value: "60" } });
    expect(screen.getByText("+2,000円")).toBeInTheDocument();
  });

  it("案を直接開いたときは、振り分けとして数えない", () => {
    render(<Page />);
    expect(send).not.toHaveBeenCalled();
  });
});

it("/lp で見たときは、案を1回だけ送る", () => {
  send.mockClear();
  window.history.replaceState(null, "", "/lp");
  render(<A />);
  cleanup();
  render(<A />);
  expect(send).toHaveBeenCalledTimes(1);
  expect(send).toHaveBeenCalledWith("view", { placement: "lp_ab_a", refPath: "/lp" });
});

it("案B：困りごとを選ぶと、モチットの返事が変わる", () => {
  render(<B />);
  fireEvent.click(screen.getByRole("button", { name: "受かるか自信がない" }));
  expect(screen.getByText(/合格準備度を100点満点で出すよ/)).toBeInTheDocument();
});

it("案C：試験までの日数で、配分が変わる", () => {
  const { container } = render(<C />);
  fireEvent.change(screen.getByRole("slider", { name: /試験まであと何日/ }), { target: { value: "30" } });
  expect(container.querySelector(".line")).toHaveTextContent("9日間・1日 約56問");
});
