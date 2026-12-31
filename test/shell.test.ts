import { describe, expect, it } from "vitest";
import { readFileSync, existsSync } from "node:fs";
import { resolveShellLocation, SHELL_SECTIONS } from "@/lib/shell/navigation";
import { buildShellNotifications, countTodayTodo } from "@/lib/shell/notifications";
import { normalizeSearchText, searchApp } from "@/lib/shell/searchIndex";
import { isPublicPath } from "@/lib/auth/publicRoutes";
import type { AppState } from "@/types";

describe("ナビの現在地", () => {
  const at = (path: string) => {
    const location = resolveShellLocation(path);
    return location && [location.section.id, location.link.href];
  };

  it("いちばん長く一致するリンクを現在地にする", () => {
    expect(at("/today")).toEqual(["today", "/today"]);
    expect(at("/learn/information-security/x/y")).toEqual(["learn", "/learn"]);
    expect(at("/glossary/list")).toEqual(["words", "/glossary/list"]);
    expect(at("/glossary/kpi")).toEqual(["words", "/glossary"]);
    expect(at("/settings/reference-book")).toEqual(["more", "/settings"]);
    expect(at("/journal/abc")).toEqual(["progress", "/journal"]);
  });

  it("子の画面では、親の画面を現在地にする", () => {
    expect(at("/badges")).toEqual(["progress", "/plan"]);
    expect(at("/checkpoint/cp1/final")).toEqual(["progress", "/plan"]);
    expect(at("/report")).toEqual(["progress", "/journal"]);
    expect(at("/glossary/quiz")).toEqual(["words", "/glossary"]);
    expect(at("/check-pack/tech-iot")).toEqual(["learn", "/learn"]);
    expect(at("/growth-check")).toEqual(["today", "/today"]);
  });

  it("アイコンを押すと、そのセクションの先頭の画面が開く", () => {
    for (const section of SHELL_SECTIONS) expect(section.links[0].href).toBe(section.href);
  });

  it("初回設定・公開ページ・管理画面には枠を出さない", () => {
    for (const path of ["/", "/onboarding", "/login", "/lp", "/kakomon", "/words", "/admin/opinions", "/netlab/quest", "/tutorial", "/learning"]) {
      expect(at(path)).toBeNull();
    }
  });

  it("リンク先の画面がすべて実在する", () => {
    for (const link of SHELL_SECTIONS.flatMap((section) => section.links)) {
      expect(existsSync(`app${link.href}/page.tsx`), link.href).toBe(true);
    }
  });

  it("「学ぶ」から公開の読みものへ行ける。行き先は実在し、ログインなしで読める", () => {
    const readings = SHELL_SECTIONS.find((section) => section.id === "learn")?.readings ?? [];
    expect(readings.map((link) => link.href)).toEqual(["/guide", "/kaisetsu", "/kakomon", "/words"]);
    for (const { href } of readings) {
      expect(existsSync(`app${href}/page.tsx`), href).toBe(true);
      expect(isPublicPath(href), href).toBe(true);
      expect(at(href)).toBeNull();
    }
  });

  it("共通の見出しを使う画面には、必ず枠が出る", () => {
    // 枠はパスの一覧で決めるので、新しい画面を足したときの登録漏れをここで見つける。
    const missing = ["badges", "plan", "review", "report", "avatar", "syllabus", "explain", "growth-check", "mock-exam", "past-exams", "theme-exam", "ai-grading", "journal"]
      .filter((dir) => !resolveShellLocation(`/${dir}`));
    expect(missing).toEqual([]);
  });
});

describe("今日のやることの残り", () => {
  const now = new Date("2026-12-30T12:00:00+09:00");
  const state = {
    profile: {},
    progress: {},
    answers: [],
  } as unknown as AppState;

  it("ルートがまだ無い日は件数を作らず、未確認として知らせる", () => {
    expect(countTodayTodo(state, null, new Set(), now)).toEqual({ status: "not_started" });
    expect(countTodayTodo(null, null, new Set(), now)).toBeNull();
  });

  it("用語・過去問は完了記録で、重複は1件として数える", () => {
    const route = ["act:vocab", "act:exam", "act:exam"];
    expect(countTodayTodo(state, route, new Set(["act:vocab"]), now)).toEqual({ status: "remaining", remaining: 1, total: 2 });
    expect(countTodayTodo(state, route, new Set(["act:vocab", "act:exam"]), now)).toEqual({ status: "done" });
  });
});

describe("バッジとお知らせ", () => {
  const weekly = { id: "r1", periodStart: "2026-12-21", periodEnd: "2026-12-27" };

  it("未読の週間レポートと残り件数を、それぞれのアイコンと一覧に出す", () => {
    const result = buildShellNotifications({ weekly, todo: { status: "remaining", remaining: 3, total: 4 } });
    expect(result.today).toMatchObject({ kind: "count", count: 3 });
    expect(result.report).toMatchObject({ kind: "dot" });
    expect(result.items.map((item) => item.href)).toEqual(["/journal/r1", "/today"]);
    expect(result.items[0].body).toContain("12/21〜12/27");
  });

  it("読み終え、やり終えたら何も出さない", () => {
    expect(buildShellNotifications({ weekly: null, todo: { status: "done" } })).toEqual({
      items: [], today: null, report: null,
    });
  });
});

describe("ヘッダーの検索", () => {
  it("全角・大文字・カタカナの違いを無視する", () => {
    expect(normalizeSearchText("ＢＣＰ　セキュリティ")).toBe("bcp せきゅりてぃ");
    expect(searchApp("ｂｃｐ")[0].title).toBe("BCP");
    expect(searchApp("せきゅりてぃ").length).toBeGreaterThan(0);
  });

  it("画面・レッスン・単語のどれも見つかり、空の入力では何も出さない", () => {
    expect(searchApp("週間レポート")[0]).toMatchObject({ kind: "画面", sub: "進捗 › 学習の記録", href: "/report" });
    expect(searchApp("学習ガイド")[0]).toMatchObject({ kind: "画面", sub: "学ぶ › 読みもの", href: "/guide" });
    expect(searchApp("サイバー攻撃")[0]).toMatchObject({ kind: "レッスン" });
    expect(searchApp("KPI")[0].href).toMatch(/^\/glossary\//);
    expect(searchApp("  ")).toEqual([]);
  });
});

it("公開ページに枠のコードを読み込ませない（必要な画面でだけ取りに行く）", () => {
  expect(readFileSync("components/shell/AppShellGate.tsx", "utf8")).toMatch(/dynamic\(\(\) => import\("\.\/AppShell"\)\)/);
});
