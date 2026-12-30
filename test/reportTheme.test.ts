import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const read = (file: string) => readFileSync(path.resolve(__dirname, "..", file), "utf8");

describe("週間レポートと学習の記録は、選んだ4テーマに従う", () => {
  it("専用の CSS に色・書体・影を直書きしない（テーマの変数だけを使う）", () => {
    for (const file of ["components/report/weeklyReport.module.css", "components/journal/journal.module.css"]) {
      const css = read(file).replace(/\/\*[\s\S]*?\*\//g, "");
      // #fff は主ボタンの色（--cta）に載せる文字にだけ使う
      const colors = css.match(/#[0-9a-f]{3,8}\b|\b(?:rgb|hsl|oklch)a?\(/gi) ?? [];
      expect(colors.filter((c) => c.toLowerCase() !== "#fff"), file).toEqual([]);
      expect(css, file).not.toMatch(/font-family:(?!\s*var\()/);
      expect(css, file).not.toMatch(/box-shadow/);
    }
  });

  it("色の変数を配る2つのクラスを、使う画面すべての main に付ける", () => {
    for (const file of ["app/report/page.tsx", "app/journal/page.tsx", "app/journal/[recordId]/page.tsx"]) {
      expect(read(file), file).toContain("<main className={`${t.view} ${c.theme}`}>");
    }
  });
});
