// アプリの枠（components/shell）のナビゲーション定義。
//   1列目（アイコン）= SHELL_SECTIONS / 2列目・スマホのタブ = 各セクションの links
// links に並べるのは「そのセクションの中にある場所」だけ。数をそろえるために別の用事を入れない（1つだけでもよい）。
// ある画面の続きや内訳として開く画面は、その画面の children に置き、そこから入ってもらう。
// ここに載っている画面だけに枠を出す。初回設定・公開ページ・管理画面・全画面の試作には出さない。
// サーバーでも読むので React に依存させない。

import type { IconName } from "@/components/ui/Icon";

export type ShellSectionId = "today" | "learn" | "practice" | "progress" | "words" | "more";

export type ShellLink = {
  href: string;
  label: string;
  icon: IconName;
  /** この画面から入る子の画面。現在地は親のまま。名前を付けたものは検索に出す（href の下にある画面は書かなくてよい） */
  children?: readonly { href: string; label?: string }[];
};

/** 枠の外（公開ページ）にある読みもの。開くと枠が消えるので、現在地の判定には使わない */
export type ShellReading = { href: string; label: string; icon: IconName };

export type ShellSection = {
  id: ShellSectionId;
  /** アイコンの下に出す短い名前 */
  label: string;
  icon: IconName;
  href: string;
  links: readonly ShellLink[];
  /** リンクの下に「読みもの」として分けて出す */
  readings?: readonly ShellReading[];
};

/** 学習ガイドなどの公開ページ。「学ぶ」のメニューと画面の両方から開ける */
export const READING_LINKS: readonly ShellReading[] = [
  { href: "/guide", label: "学習ガイド", icon: "compass" },
  { href: "/kaisetsu", label: "テーマ別解説", icon: "book-open" },
  { href: "/kakomon", label: "過去問解説", icon: "file-text" },
  { href: "/words", label: "英略語の解説", icon: "tag" },
];

export const SHELL_SECTIONS: readonly ShellSection[] = [
  {
    id: "today",
    label: "今日",
    icon: "home",
    href: "/today",
    links: [
      { href: "/today", label: "今日の学習", icon: "home", children: [{ href: "/growth-check" }] },
    ],
  },
  {
    id: "learn",
    label: "学ぶ",
    icon: "grid",
    href: "/learn",
    links: [
      {
        href: "/learn",
        label: "教材一覧",
        icon: "library",
        children: [{ href: "/topics" }, { href: "/check-pack" }],
      },
      { href: "/syllabus", label: "シラバス対応表", icon: "list" },
      { href: "/explain", label: "3D模型で解説", icon: "layers" },
    ],
    readings: READING_LINKS,
  },
  {
    id: "practice",
    label: "演習",
    icon: "clipboard",
    href: "/review",
    links: [
      { href: "/review", label: "復習", icon: "rotate" },
      { href: "/ai-grading", label: "AI採点", icon: "pen" },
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
      {
        href: "/plan",
        label: "学習計画",
        icon: "map",
        children: [{ href: "/badges", label: "CP達成条件" }, { href: "/checkpoint" }],
      },
      {
        href: "/journal",
        label: "学習の記録",
        icon: "book-open",
        children: [{ href: "/report", label: "週間レポート" }],
      },
    ],
  },
  {
    id: "words",
    label: "単語帳",
    icon: "bookmark",
    href: "/glossary",
    links: [
      { href: "/glossary", label: "単語帳", icon: "bookmark" },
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
      { href: "/more", label: "使い方・プラン", icon: "lightbulb" },
      { href: "/avatar", label: "プロフィール", icon: "sprout" },
      {
        href: "/settings",
        label: "設定",
        icon: "settings",
        children: [{ href: "/settings/reference-book", label: "使用参考書" }],
      },
    ],
  },
];

function isWithin(pathname: string, prefix: string): boolean {
  return pathname === prefix || pathname.startsWith(`${prefix}/`);
}

export type ShellLocation = {
  section: ShellSection;
  /** 現在地のリンク。子の画面では親のリンク */
  link: ShellLink;
};

/** パスから現在地を決める。枠を出さない画面では null。 */
export function resolveShellLocation(pathname: string | null): ShellLocation | null {
  if (!pathname) return null;
  let best: ShellLocation | null = null;
  let bestLength = 0;
  for (const section of SHELL_SECTIONS) {
    for (const link of section.links) {
      for (const { href } of [link, ...(link.children ?? [])]) {
        if (href.length > bestLength && isWithin(pathname, href)) {
          best = { section, link };
          bestLength = href.length;
        }
      }
    }
  }
  return best;
}
