import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { expect, it } from "vitest";

const root = path.resolve(__dirname, "..");

it("ビルド時に Google から書体を取りに行かない（取得に失敗すると本番ビルドごと落ちる）", () => {
  const files = execFileSync("git", ["ls-files", "-co", "--exclude-standard", "app", "components", "lib"], { cwd: root, encoding: "utf8" })
    .split("\n")
    .filter((f) => /\.(tsx?|css)$/.test(f) && existsSync(path.join(root, f)));
  expect(files.length).toBeGreaterThan(100);
  const offenders = files.filter((f) => /next\/font\/google|fonts\.(googleapis|gstatic)\.com/.test(readFileSync(path.join(root, f), "utf8")));
  expect(offenders).toEqual([]);
});
