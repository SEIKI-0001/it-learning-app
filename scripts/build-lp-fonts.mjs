// LP 3案の書体を、使う文字だけに絞って取得する（Google Fonts の text= 指定。いずれも SIL OFL 1.1）。
// 和文を next/font/google で読むと、@font-face が数百件 HTML に埋め込まれて約5倍の重さになるため。
// 使い方: node scripts/build-lp-fonts.mjs （文字の一覧は app/lp/v/fonts/chars.json）
import { readFile, writeFile } from "node:fs/promises";

const DIR = new URL("../app/lp/v/fonts/", import.meta.url);
const FAMILIES = {
  "a-head": "Shippori+Mincho+B1:wght@800",
  "a-hand": "Klee+One:wght@600",
  "b-body": "Zen+Maru+Gothic:wght@500",
  "b-head": "Zen+Maru+Gothic:wght@900",
  "c-head": "BIZ+UDPGothic:wght@700",
  "c-num": "Barlow+Semi+Condensed:wght@700",
};
// woff2 を返してもらうための、一般的なブラウザの User-Agent。
const UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Safari/537.36";

async function get(url) {
  const res = await fetch(url, { headers: { "user-agent": UA } });
  if (!res.ok) throw new Error(`${res.status} ${url.slice(0, 80)}`);
  return res;
}

const chars = JSON.parse(await readFile(new URL("chars.json", DIR), "utf8"));
for (const [key, family] of Object.entries(FAMILIES)) {
  const css = await (await get(`https://fonts.googleapis.com/css2?family=${family}&text=${encodeURIComponent(chars[key])}`)).text();
  const urls = [...css.matchAll(/url\((https:\/\/fonts\.gstatic\.com\/[^)]+)\)/g)].map((m) => m[1]);
  if (urls.length !== 1) throw new Error(`${key}: フォントが${urls.length}件に分かれています`);
  const bytes = Buffer.from(await (await get(urls[0])).arrayBuffer());
  if (bytes.subarray(0, 4).toString() !== "wOF2") throw new Error(`${key}: woff2 ではありません`);
  await writeFile(new URL(`${key}.woff2`, DIR), bytes);
  console.log(`${key}: ${[...chars[key]].length}字 ${(bytes.length / 1024).toFixed(0)}KB`);
}
