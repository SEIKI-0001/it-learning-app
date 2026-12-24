// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import MochitWorryPicker from "@/components/mochit/MochitWorryPicker";
import { documentThemeFor, themeBootScript, THEME_STORAGE_KEY } from "@/lib/theme";

function bootTheme(stored: string | null, pathname: string): string | null {
  const root = document.createElement("html");
  const run = new Function("document", "location", "localStorage", themeBootScript());
  run(
    { documentElement: root },
    { pathname },
    { getItem: (key: string) => (key === THEME_STORAGE_KEY ? stored : null) },
  );
  return root.getAttribute("data-theme");
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("モチット配色", () => {
  it("選んだ人のアプリ画面にだけ付き、最初の描画前の判定も同じになる", () => {
    for (const path of ["/today", "/lp"]) {
      expect(bootTheme("mochit", path)).toBe(documentThemeFor("mochit", path));
    }
    expect(bootTheme("mochit", "/today")).toBe("mochit");
    expect(bootTheme("mochit", "/lp")).toBe("classic");
    expect(bootTheme(null, "/today")).toBe("ice");
  });

  it("困りごとを選ぶと、答えと行き先を1つ出す", () => {
    render(<MochitWorryPicker />);
    expect(screen.queryByRole("link")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "受かるか自信がない" }));
    expect(screen.getByRole("link", { name: "100問模試へ" }).getAttribute("href")).toBe("/mock-exam");
    fireEvent.click(screen.getByRole("button", { name: "用語が覚えられない" }));
    expect(screen.getAllByRole("link")).toHaveLength(1);
    expect(screen.getByRole("link", { name: "単語帳を開く" }).getAttribute("href")).toBe("/glossary");
  });
});
