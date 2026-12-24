// アプリで使う Google Fonts（いずれも SIL OFL 1.1）を取得してリポジトリに置く。
// next/font/google はビルドのたびに Google へ取りに行き、失敗すると本番ビルドごと落ちるため使わない。
// 使い方: node scripts/vendor-fonts.mjs （書体を更新するときだけ。生成物はコミットする）
// LP の3案の書体は scripts/build-lp-fonts.mjs。
import { mkdir, writeFile } from "node:fs/promises";

const ROOT = new URL("../", import.meta.url);
// woff2 を返してもらうための、一般的なブラウザの User-Agent。
const UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Safari/537.36";

async function get(url) {
  for (let attempt = 1; ; attempt += 1) {
    const res = await fetch(url, { headers: { "user-agent": UA } }).catch(() => null);
    if (res?.ok) return res;
    if (attempt === 4) throw new Error(`取得できません: ${url}`);
    await new Promise((r) => setTimeout(r, attempt * 500));
  }
}

async function faces(family) {
  const css = await (await get(`https://fonts.googleapis.com/css2?family=${family}&display=swap`)).text();
  return [...css.matchAll(/(?:\/\* (.+?) \*\/\s*)?@font-face \{([^}]+)\}/g)].map(([, subset, body]) => ({
    subset,
    weight: body.match(/font-weight: (\d+)/)[1],
    url: body.match(/url\(([^)]+)\)/)[1],
    range: body.match(/unicode-range: ([^;]+)/)?.[1],
  }));
}

async function save(url, dest) {
  const bytes = Buffer.from(await (await get(url)).arrayBuffer());
  if (bytes.subarray(0, 4).toString() !== "wOF2") throw new Error(`woff2 ではありません: ${url}`);
  await writeFile(dest, bytes);
  return bytes.length;
}

// Geist / Geist Mono: 英数字だけに使うので latin のみ（可変フォント1ファイルで全太さ）。
const uiDir = new URL("lib/fonts/", ROOT);
await mkdir(uiDir, { recursive: true });
for (const [file, family] of [
  ["geist-latin", "Geist:wght@400..600"],
  ["geist-mono-latin", "Geist+Mono:wght@400..500"],
]) {
  const latin = (await faces(family)).filter((f) => f.subset === "latin");
  if (latin.length !== 1) throw new Error(`${family}: latin が${latin.length}件あります`);
  console.log(file, await save(latin[0].url, new URL(`${file}.woff2`, uiDir)));
}

// Klee One: 週間レポートの本文は人によって変わるので全文字。unicode-range で分け、使う分だけ読ませる。
const kleeDir = new URL("app/report/klee/", ROOT);
await mkdir(kleeDir, { recursive: true });
const klee = await faces("Klee+One:wght@400;600");
const count = {};
const jobs = klee.map((f) => {
  count[f.weight] = (count[f.weight] ?? 0) + 1;
  return { ...f, file: `${f.weight}-${String(count[f.weight]).padStart(3, "0")}.woff2` };
});
let total = 0;
for (let i = 0; i < jobs.length; i += 12) {
  const sizes = await Promise.all(jobs.slice(i, i + 12).map((f) => save(f.url, new URL(f.file, kleeDir))));
  total += sizes.reduce((a, b) => a + b, 0);
}
const css = jobs
  .map(
    (f) =>
      `@font-face{font-family:"Klee One";font-style:normal;font-weight:${f.weight};font-display:swap;src:url("./${f.file}") format("woff2");unicode-range:${f.range}}`,
  )
  .join("\n");
await writeFile(new URL("klee.css", kleeDir), `/* scripts/vendor-fonts.mjs が生成。手で直さない */\n${css}\n`);
console.log("klee-one", jobs.length, total);
