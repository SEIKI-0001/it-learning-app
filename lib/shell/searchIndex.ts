// ヘッダーの検索。レッスン・単語・画面の名前を、まとめて部分一致で探す。
// 教材データを含むので、検索を開いたときにだけ読み込む（components/shell/ShellSearch.tsx）。

import type { IconName } from "@/components/ui/Icon";
import { getAllTopics } from "@/lib/content";
import { getLessonHref, getLessonLocation } from "@/lib/learningCatalog";
import { getAllWords } from "@/lib/wordlist";
import { SHELL_SECTIONS } from "@/lib/shell/navigation";

export type SearchResult = {
  id: string;
  kind: "画面" | "レッスン" | "単語";
  title: string;
  sub: string;
  href: string;
  icon: IconName;
};

type Entry = SearchResult & { titleKey: string; key: string };

/** 全角・半角、大文字・小文字、カタカナ・ひらがなの違いを無視して比べる。 */
export function normalizeSearchText(text: string): string {
  return text
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[\u30a1-\u30f6]/g, (char) => String.fromCharCode(char.charCodeAt(0) - 0x60))
    .replace(/\s+/g, " ")
    .trim();
}

let entries: Entry[] | null = null;

function buildEntries(): Entry[] {
  const pages: SearchResult[] = SHELL_SECTIONS.flatMap((section) =>
    section.links.flatMap((link) =>
      [link, ...(link.children ?? [])].flatMap(({ href, label }) =>
        label
          ? [{
              id: `page:${href}`,
              kind: "画面" as const,
              title: label,
              sub: href === link.href ? section.label : `${section.label} › ${link.label}`,
              href,
              icon: link.icon,
            }]
          : [],
      ),
    ),
  );
  const readings: SearchResult[] = SHELL_SECTIONS.flatMap((section) =>
    (section.readings ?? []).map(({ href, label, icon }) => ({
      id: `page:${href}`,
      kind: "画面" as const,
      title: label,
      sub: `${section.label} › 読みもの`,
      href,
      icon,
    })),
  );
  const lessons = getAllTopics().flatMap((topic) => {
    const location = getLessonLocation(topic.id);
    if (!location) return [];
    return [{
      result: {
        id: `lesson:${topic.id}`,
        kind: "レッスン" as const,
        title: topic.title,
        sub: location.theme.title,
        href: getLessonHref(topic.id, { from: "learn", activity: "learn", anchor: "lesson-content" }),
        icon: "library" as const,
      },
      extra: topic.tags.join(" "),
    }];
  });
  const words = getAllWords().map((word) => ({
    result: {
      id: `word:${word.id}`,
      kind: "単語" as const,
      title: word.acronym,
      sub: word.japanese,
      href: `/glossary/${word.id}`,
      icon: "bookmark" as const,
    },
    extra: word.fullName,
  }));
  return [...[...pages, ...readings].map((result) => ({ result, extra: "" })), ...lessons, ...words].map(
    ({ result, extra }) => ({
      ...result,
      titleKey: normalizeSearchText(result.title),
      key: normalizeSearchText(`${result.title} ${result.sub} ${extra}`),
    }),
  );
}

/** 空白で区切った語をすべて含むものを、題名の一致（完全→前方→部分）を優先して返す。 */
export function searchApp(query: string, limit = 8): SearchResult[] {
  const normalized = normalizeSearchText(query);
  if (!normalized) return [];
  entries ??= buildEntries();
  const terms = normalized.split(" ");
  const rank = (entry: Entry) =>
    entry.titleKey === normalized ? 0
      : entry.titleKey.startsWith(normalized) ? 1
        : entry.titleKey.includes(normalized) ? 2
          : 3;
  return entries
    .filter((entry) => terms.every((term) => entry.key.includes(term)))
    .map((entry, index) => ({ entry, index, rank: rank(entry) }))
    .sort((a, b) => a.rank - b.rank || a.index - b.index)
    .slice(0, limit)
    .map(({ entry }) => ({
      id: entry.id, kind: entry.kind, title: entry.title, sub: entry.sub, href: entry.href, icon: entry.icon,
    }));
}
