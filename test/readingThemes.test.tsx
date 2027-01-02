// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import TopicContent from "@/components/learn/TopicContent";
import ThemePicker from "@/components/theme/ThemePicker";
import { getFullTopic } from "@/lib/topicLibrary";
import { documentThemeFor, readThemePreference, THEME_OPTIONS, themeBootScript, THEME_STORAGE_KEY } from "@/lib/theme";

const LEGACY_KEY = "fequest:colorScheme";

function boot(pathname: string, stored: Record<string, string>): string | null {
  const root = document.createElement("html");
  new Function("document", "location", "localStorage", themeBootScript())(
    { documentElement: root },
    { pathname },
    { getItem: (key: string) => stored[key] ?? null },
  );
  return root.getAttribute("data-theme");
}

// Node の組み込み localStorage が jsdom の実装を隠すため、Map ベースのスタブを入れる（既存テストと同じ方式）。
const storageValues = new Map<string, string>();
const localStorageStub: Storage = {
  get length() {
    return storageValues.size;
  },
  clear() {
    storageValues.clear();
  },
  getItem(key) {
    return storageValues.get(key) ?? null;
  },
  key(index) {
    return [...storageValues.keys()][index] ?? null;
  },
  removeItem(key) {
    storageValues.delete(key);
  },
  setItem(key, value) {
    storageValues.set(key, String(value));
  },
};

beforeAll(() => {
  Object.defineProperty(window, "localStorage", {
    configurable: true,
    value: localStorageStub,
  });
});

beforeEach(() => window.localStorage.clear());
afterEach(cleanup);

describe("画面の見た目（4テーマ）", () => {
  it("選べるのは4つで、名前で違いが分かる", () => {
    expect(THEME_OPTIONS.map((o) => [o.value, o.label])).toEqual([
      ["ice", "スタンダード"],
      ["mochit", "ポップ"],
      ["calm", "目にやさしい"],
      ["dark", "ダーク"],
    ]);
  });

  it("どのテーマも、最初の描画前の判定と描画後の判定が一致し、公開ページには付かない", () => {
    for (const { value } of THEME_OPTIONS) {
      expect(boot("/learn", { [THEME_STORAGE_KEY]: value })).toBe(value);
      expect(documentThemeFor(value, "/learn")).toBe(value);
      expect(boot("/lp", { [THEME_STORAGE_KEY]: value })).toBe("classic");
      expect(documentThemeFor(value, "/lp")).toBe("classic");
    }
  });

  it("以前のクラシックはスタンダードとして開き、旧版のダークは引き継ぐ", () => {
    const cases: [Record<string, string>, string][] = [
      [{}, "ice"],
      [{ [THEME_STORAGE_KEY]: "classic" }, "ice"],
      [{ [THEME_STORAGE_KEY]: "classic", [LEGACY_KEY]: "dark" }, "ice"],
      [{ [LEGACY_KEY]: "dark" }, "dark"],
    ];
    for (const [stored, expected] of cases) {
      window.localStorage.clear();
      for (const [key, value] of Object.entries(stored)) window.localStorage.setItem(key, value);
      expect(boot("/today", stored)).toBe(expected);
      expect(readThemePreference()).toBe(expected);
    }
  });

  it("選ぶと端末に保存され、選択中の表示が移る", () => {
    render(<ThemePicker />);
    expect(screen.getAllByRole("radio")).toHaveLength(4);
    expect(screen.getByRole("radio", { name: /スタンダード/ }).getAttribute("aria-checked")).toBe("true");
    fireEvent.click(screen.getByRole("radio", { name: /目にやさしい/ }));
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe("calm");
    expect(screen.getByRole("radio", { name: /目にやさしい/ }).getAttribute("aria-checked")).toBe("true");
    expect(screen.getByRole("radio", { name: /スタンダード/ }).getAttribute("aria-checked")).toBe("false");
  });

  it("どのレッスンも、解説全体を明るい紙面に戻さずテーマに従わせる", () => {
    for (const id of ["tech-binary-data", "tech-logic-operations"]) {
      render(<TopicContent topic={getFullTopic(id)!} showCheckQuestions={false} />);
      const viewport = screen.getByTestId("experience-slides-viewport");
      expect(viewport.closest("[data-light-island]")).toBeNull();
      cleanup();
    }
  });
});
