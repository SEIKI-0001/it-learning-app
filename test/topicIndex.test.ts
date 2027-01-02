import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { buildTopicIndex } from "@/lib/topicLibrary";

describe("topic index", () => {
  // 失敗したら data/topics の変更が一覧データに未反映。`npm run generate:topics` で更新する。
  it("matches the full topic library", async () => {
    await expect(`${JSON.stringify(buildTopicIndex(), null, 2)}\n`).toMatchFileSnapshot(
      "../data/topicIndex.json",
    );
  });

  // どちらもほぼ全ページのブラウザ用JSに入る。ここから本文や問題バンクを import すると、
  // 全ページに数百KB〜2MBが戻ってしまう。
  it.each(["lib/content.ts", "lib/themeExam.ts"])("%s does not pull the full data in", (file) => {
    const imports = readFileSync(file, "utf8").match(/from "[^"]+"/g) ?? [];
    expect(imports.filter((i) => /data\/(topics|glossary|question-bank)|questionBank/.test(i))).toEqual([]);
  });
});
