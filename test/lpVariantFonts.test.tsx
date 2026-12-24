// @vitest-environment jsdom

import { existsSync } from "node:fs";
import path from "node:path";
import { cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import chars from "@/app/lp/v/fonts/chars.json";
import { LP_FONT_TARGETS, type LpFontKey } from "@/app/lp/v/fonts/targets";

vi.mock("next/font/local", () => ({ default: () => ({ variable: "font" }) }));

import A from "@/app/lp/v/a/page";
import B from "@/app/lp/v/b/page";
import C from "@/app/lp/v/c/page";

const PAGES = { a: A, b: B, c: C };
const DIR = path.resolve(__dirname, "../app/lp/v/fonts");

afterEach(cleanup);

/** 操作で変わる文言も含めて、その書体で描く文字を集める。 */
function usedChars(key: LpFontKey): Set<string> {
  const { variant, selector } = LP_FONT_TARGETS[key];
  const Page = PAGES[variant];
  const { container } = render(<Page />);
  container.querySelectorAll("script").forEach((s) => s.remove());
  const used = new Set<string>("0123456789");
  const collect = () => {
    for (const el of container.querySelectorAll(selector)) for (const c of el.textContent ?? "") if (c.trim()) used.add(c);
  };
  collect();
  for (const button of container.querySelectorAll("button")) {
    fireEvent.click(button);
    collect();
  }
  const slider = container.querySelector('input[aria-label="売れた数"]')!;
  for (const value of ["10", "50", "90"]) {
    fireEvent.change(slider, { target: { value } });
    collect();
  }
  return used;
}

it.each(Object.keys(LP_FONT_TARGETS) as LpFontKey[])("%s の書体に、画面で使う文字が揃っている", (key) => {
  const have = new Set((chars as Record<LpFontKey, string>)[key]);
  const missing = [...usedChars(key)].filter((c) => !have.has(c));
  expect(missing.join(""), "chars.json に足して node scripts/build-lp-fonts.mjs を実行してください").toBe("");
  expect(existsSync(path.join(DIR, `${key}.woff2`))).toBe(true);
});
