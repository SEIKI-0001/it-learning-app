// アプリの枠（components/shell）のナビゲーション定義。
//   1列目（アイコン）= SHELL_SECTIONS / 2列目・スマホのタブ = 各セクションの links
// ここに載っている画面だけに枠を出す。初回設定・公開ページ・管理画面・全画面の試作には出さない。
// サーバーでも読むので React に依存させない。

import type { IconName } from "@/components/ui/Icon";

export type ShellSectionId = "today" | "learn" | "practice" | "progress" | "words" | "more";

export type ShellLink = {
  href: string;
  label: string;
  /** href の下にあって、このリンクの現在地として扱わない画面は別のリンクが受け持つ（長い一致を優先） */
  icon: IconName;
};

export type ShellSection = {
  id: ShellSectionId;
  /** アイコンの下に出す短い名前 */
  label: string;
  icon: IconName;
  href: string;
  links: readonly ShellLink[];
  /** リンクには出さないが、このセクションに属する画面 */
  related?: readonly string[];
};

export const SHELL_SECTIONS: readonly ShellSection[] = [
  {
    id: "today",
    label: "今日",
    icon: "home",
    href: "/today",
    links: [
      { href: "/today", label: "今日の学習", icon: "home" },
      { href: "/plan", label: "学習計画", icon: "map" },
      { href: "/badges", label: "CP達成条件", icon: "circle-check" },
    ],
    related: ["/growth-check", "/checkpoint"],
  },
  {
    id: "learn",
    label: "学ぶ",
    icon: "grid",
    href: "/learn",
    links: [
      { href: "/learn", label: "教材一覧", icon: "library" },
      { href: "/ai-grading", label: "AI採点", icon: "pen" },
      { href: "/explain", label: "3D模型で解説", icon: "layers" },
      { href: "/syllabus", label: "シラバス対応表", icon: "list" },
    ],
    related: ["/topics", "/check-pack"],
  },
  {
    id: "practice",
    label: "演習",
    icon: "clipboard",
    href: "/review",
    links: [
      { href: "/review", label: "復習", icon: "rotate" },
      { href: "/past-exams", label: "公式過去問", icon: "file-text" },
      { href: "/theme-exam", label: "総まとめ試験", icon: "check-double" },
      { href: "/mock-exam", label: "100問模試", icon: "flask" },
    ],
  },
  {
    id: "progress",
    label: "進捗",
    icon: "chart",
    href: "/progress",
    links: [
      { href: "/progress", label: "進捗のまとめ", icon: "chart" },
      { href: "/report", label: "週間レポート", icon: "calendar" },
      { href: "/journal", label: "学習の記録", icon: "book-open" },
    ],
  },
  {
    id: "words",
    label: "単語帳",
    icon: "bookmark",
    href: "/glossary",
    links: [
      { href: "/glossary", label: "単語帳", icon: "bookmark" },
      { href: "/glossary/quiz", label: "4択で確認", icon: "circle-check" },
      { href: "/glossary/list", label: "単語一覧", icon: "list" },
      { href: "/glossary/collection", label: "図鑑", icon: "layers" },
    ],
  },
  {
    id: "more",
    label: "その他",
    icon: "ellipsis",
    href: "/more",
    links: [
      { href: "/more", label: "すべての機能", icon: "ellipsis" },
      { href: "/avatar", label: "プロフィール", icon: "sprout" },
      { href: "/settings", label: "設定", icon: "settings" },
      { href: "/settings/reference-book", label: "使用参考書", icon: "book-open" },
    ],
  },
];

function isWithin(pathname: string, prefix: string): boolean {
  return pathname === prefix || pathname.startsWith(`${prefix}/`);
}

export type ShellLocation = {
  section: ShellSection;
  /** 現在地のリンク。どのリンクにも当たらない画面（突破試験など）では null */
  link: ShellLink | null;
};

/** パスから現在地を決める。枠を出さない画面では null。 */
export function resolveShellLocation(pathname: string | null): ShellLocation | null {
  if (!pathname) return null;
  let best: ShellLocation | null = null;
  let bestLength = 0;
  for (const section of SHELL_SECTIONS) {
    for (const link of section.links) {
      if (link.href.length > bestLength && isWithin(pathname, link.href)) {
        best = { section, link };
        bestLength = link.href.length;
      }
    }
    if (section.related?.some((path) => isWithin(pathname, path)) && bestLength === 0) {
      best = { section, link: null };
    }
  }
  return best;
}
