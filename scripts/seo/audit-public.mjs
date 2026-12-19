#!/usr/bin/env node
// 公開ページの技術SEO検査（docs/operations/seo-regression.md）。
//
//   node scripts/seo/audit-public.mjs --base <URL> [--all] [--out <dir>] [--bot-ua googlebot|crawler]
//
// - 既定（代表URL）: ページ種別ごとの代表URLと robots.txt・sitemap.xml を見る。CI で使う。
// - --all: sitemap の全URLと、そこから張られた内部リンクまで見る。定期実行（本番）で使う。
//
// 各ページを Googlebot（スマホ）と通常の Chrome の UA で取り、次を確かめる:
//   200（リダイレクトしない）/ <head> 内に title・description・robots・canonical がちょうど1つずつ /
//   body 側に同じタグが重ねて出ていない / canonical＝正規ドメイン＋そのパス / noindex でない /
//   favicon が 200 で、パス入りの不正な icon キーが無い / 本文が取れる / 2つの UA で中身が同じ。
//
// --bot-ua crawler: Googlebot を名乗らず、検査用ボットを名乗る UA で取る。GitHub Actions など
// Google 以外の IP から Googlebot を名乗ると Cloudflare に偽 Googlebot として 403 で弾かれるため、
// 定期実行はこちらを使う。next.config の htmlLimitedBots は全 UA を対象にしているので、
// メタデータの出方は Googlebot と同じになる（既定の googlebot はローカル・手元の確認用）。
// 依存パッケージは使わない（Node 22 の fetch だけ）。結果は --out に JSON と Markdown で残す。

import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";

const SITE = "https://shikaku-mochit.com";
const BOT_UAS = {
  googlebot:
    "Mozilla/5.0 (Linux; Android 6.0.1; Nexus 5X Build/MMB29P) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Mobile Safari/537.36 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)",
  crawler: "Mozilla/5.0 (compatible; mochit-seo-audit/1.0; +https://shikaku-mochit.com/lp)",
};
const CHROME_UA =
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Safari/537.36";
// parseArgs で --bot-ua に応じて googlebot の中身を決める（表示名は googlebot のまま）。
const UAS = { googlebot: BOT_UAS.googlebot, chrome: CHROME_UA };
// --bot-ua crawler のとき true。データセンターの IP から Chrome を名乗ると Cloudflare が
// JS チャレンジ（cf-mitigated: challenge）を返す。実ブラウザは通れるのでサイトの欠陥ではなく、
// Chrome 側は「未検査」として数えるだけにする（落ちたページはボット側で同じ URL を見ている）。
let skipChallengedChrome = false;
// ページ種別ごとの代表（CI 用）。種別を足したらここにも1つ足す。
const SAMPLE_PATHS = [
  "/lp",
  "/guide",
  "/guide/study-time",
  "/kakomon",
  "/kakomon/2026",
  "/kakomon/2026/27",
  "/kaisetsu",
  "/kaisetsu/tech-keys",
  "/words",
  "/words/waf",
  "/legal/tokusho",
  "/privacy",
  "/terms",
];
// 検索に出してはいけない（ログイン必須・内部用）パス。
const PRIVATE_PATH = /^\/(login|auth|api|admin|netlab|today|progress|plan|learn|settings|onboarding)(\/|$)/;
// robots.txt の User-agent: * で塞いではいけない公開パス。
const PUBLIC_PREFIXES = ["/lp", "/guide", "/kakomon", "/kaisetsu", "/words"];
const MIN_BODY_CHARS = 150;
const CONCURRENCY = 8;

function parseArgs(argv) {
  const args = { base: null, all: false, out: null, botUa: "googlebot" };
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === "--base") args.base = argv[++i];
    else if (a === "--all") args.all = true;
    else if (a === "--out") args.out = argv[++i];
    else if (a === "--bot-ua") args.botUa = argv[++i];
    else throw new Error(`unknown argument: ${a}`);
  }
  if (!args.base) throw new Error("--base <URL> is required");
  if (!BOT_UAS[args.botUa]) throw new Error(`--bot-ua must be one of: ${Object.keys(BOT_UAS).join(", ")}`);
  args.base = args.base.replace(/\/$/, "");
  return args;
}

async function get(base, p, ua) {
  const res = await fetch(base + p, { headers: { "User-Agent": ua }, redirect: "manual" });
  const body = await res.text();
  return { status: res.status, headers: res.headers, body };
}

// 4xx・5xx の指摘に、Cloudflare が遮断した印（cf-mitigated）を添える。
function statusNote(res) {
  const mitigated = res.headers.get("cf-mitigated");
  return mitigated ? `HTTP ${res.status}（Cloudflare が遮断: cf-mitigated=${mitigated}）` : `HTTP ${res.status}`;
}

async function mapLimit(items, limit, fn) {
  const out = new Array(items.length);
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(limit, items.length) }, async () => {
      while (next < items.length) {
        const i = next++;
        out[i] = await fn(items[i], i);
      }
    }),
  );
  return out;
}

const decode = (s) =>
  s
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#x27;|&#39;/g, "'");

function attr(tag, name) {
  const m = tag.match(new RegExp(`\\s${name}="([^"]*)"`, "i"));
  return m ? decode(m[1]) : null;
}

function tagsIn(html, re) {
  return [...html.matchAll(re)].map((m) => m[0]);
}

const TITLE_RE = /<title[^>]*>([\s\S]*?)<\/title>/gi;
const META_RE = /<meta\s[^>]*>/gi;
const LINK_RE = /<link\s[^>]*>/gi;

/** HTML から head/body に分けて SEO に関わるタグを取り出す。 */
function inspectHtml(html) {
  const headEnd = html.search(/<\/head>/i);
  const head = headEnd >= 0 ? html.slice(0, headEnd) : "";
  const body = headEnd >= 0 ? html.slice(headEnd) : html;
  const pick = (part) => {
    const titles = [...part.matchAll(TITLE_RE)].map((m) => decode(m[1]).trim());
    const metas = tagsIn(part, META_RE);
    const links = tagsIn(part, LINK_RE);
    const metaNamed = (n) => metas.filter((t) => (attr(t, "name") ?? "").toLowerCase() === n).map((t) => attr(t, "content") ?? "");
    const linkRel = (r) => links.filter((t) => (attr(t, "rel") ?? "").toLowerCase().split(/\s+/).includes(r));
    return {
      titles,
      descriptions: metaNamed("description"),
      robots: metaNamed("robots"),
      canonicals: linkRel("canonical").map((t) => attr(t, "href") ?? ""),
      icons: [...linkRel("icon"), ...linkRel("apple-touch-icon")].map((t) => attr(t, "href") ?? ""),
    };
  };
  const main = body.match(/<main[\s\S]*?<\/main>/i)?.[0] ?? body;
  const text = main
    .replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<template[\s\S]*?<\/template>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  const links = [...body.matchAll(/<a\s[^>]*href="([^"]*)"/gi)].map((m) => decode(m[1]));
  return {
    hasHead: headEnd >= 0,
    head: pick(head),
    body: pick(body),
    badIconKeys: (html.match(/data-vinext-streamed-icon="\/[^"]*"/g) ?? []).length,
    bodyChars: decode(text).length,
    links,
  };
}

const expectedCanonical = (p) => SITE + (p === "/" ? "/" : p.replace(/\/$/, ""));

async function auditPage(base, p, iconCache) {
  const problems = [];
  const views = {};
  for (const [name, ua] of Object.entries(UAS)) {
    const res = await get(base, p, ua);
    const v = { status: res.status, statusNote: statusNote(res), xRobots: res.headers.get("x-robots-tag") };
    if (name === "chrome" && skipChallengedChrome && res.headers.get("cf-mitigated") === "challenge") v.skipped = true;
    if (res.status === 200) Object.assign(v, inspectHtml(res.body));
    views[name] = v;
  }
  for (const [name, v] of Object.entries(views)) {
    const at = (msg) => problems.push(`[${name}] ${msg}`);
    if (v.skipped) continue;
    if (v.status !== 200) {
      at(v.statusNote);
      continue;
    }
    if (!v.hasHead) at("</head> が無い");
    const h = v.head;
    if (h.titles.length !== 1 || !h.titles[0]) at(`<head> の title が ${h.titles.length} 個`);
    if (h.descriptions.length !== 1 || !h.descriptions[0]) at(`<head> の description が ${h.descriptions.length} 個`);
    if (h.canonicals.length !== 1) at(`<head> の canonical が ${h.canonicals.length} 個`);
    else if (h.canonicals[0] !== expectedCanonical(p)) at(`canonical が ${h.canonicals[0]}（期待 ${expectedCanonical(p)}）`);
    if (h.robots.some((r) => /noindex/i.test(r))) at(`meta robots が ${h.robots.join(",")}`);
    if (v.xRobots && /noindex/i.test(v.xRobots)) at(`X-Robots-Tag が ${v.xRobots}`);
    const b = v.body;
    if (b.titles.length + b.descriptions.length + b.robots.length + b.canonicals.length > 0) {
      at("title/description/robots/canonical が body 側にも出ている");
    }
    if (v.badIconKeys > 0) at(`パス入りの icon キー（data-vinext-streamed-icon="/…"）が ${v.badIconKeys} 個`);
    if (v.bodyChars < MIN_BODY_CHARS) at(`本文が ${v.bodyChars} 字しか取れない`);
    const icons = [...h.icons, ...b.icons];
    if (icons.length === 0) at("favicon の <link> が無い");
    for (const href of icons) {
      const u = new URL(href, base + p);
      const key = u.pathname + u.search;
      if (!iconCache.has(key)) iconCache.set(key, get(base, key, UAS.googlebot).then((r) => r.status));
      const status = await iconCache.get(key);
      if (status !== 200) at(`favicon ${key} が HTTP ${status}`);
    }
  }
  const g = views.googlebot;
  const c = views.chrome;
  if (c.skipped) {
    // Chrome 側はチャレンジで未検査。比べない。
  } else if (g.status === 200 && c.status === 200) {
    for (const k of ["titles", "descriptions", "robots", "canonicals"]) {
      if (JSON.stringify(g.head[k]) !== JSON.stringify(c.head[k])) problems.push(`Googlebot と Chrome で ${k} が違う`);
    }
  } else if (g.status !== c.status) {
    problems.push(`Googlebot と Chrome で status が違う（${g.status} / ${c.status}）`);
  }
  return {
    path: p,
    status: g.status,
    title: g.head?.titles[0] ?? null,
    description: g.head?.descriptions[0] ?? null,
    canonical: g.head?.canonicals[0] ?? null,
    robots: g.head?.robots[0] ?? null,
    xRobotsTag: g.xRobots,
    bodyChars: g.bodyChars ?? 0,
    links: g.links ?? [],
    chromeSkipped: Boolean(c.skipped),
    problems,
  };
}

async function auditSite(base) {
  const problems = [];
  const robots = await get(base, "/robots.txt", UAS.googlebot);
  if (robots.status !== 200) problems.push(`robots.txt が ${statusNote(robots)}`);
  else {
    if (!robots.body.includes(`Sitemap: ${SITE}/sitemap.xml`)) problems.push("robots.txt に Sitemap 行が無い");
    const groups = robots.body.split(/\n(?=User-agent:)/i);
    const star = groups.find((g) => /^User-agent:\s*\*\s*$/im.test(g)) ?? "";
    for (const line of star.split("\n")) {
      const m = line.match(/^Disallow:\s*(\S+)/i);
      if (!m) continue;
      for (const pub of PUBLIC_PREFIXES) {
        if (pub.startsWith(m[1]) || m[1] === "/") problems.push(`robots.txt が ${pub} を塞いでいる（Disallow: ${m[1]}）`);
      }
    }
  }
  const sm = await get(base, "/sitemap.xml", UAS.googlebot);
  const entries = [];
  if (sm.status !== 200) problems.push(`sitemap.xml が ${statusNote(sm)}`);
  else {
    for (const m of sm.body.matchAll(/<url>([\s\S]*?)<\/url>/g)) {
      const loc = m[1].match(/<loc>([^<]*)<\/loc>/)?.[1]?.trim() ?? "";
      const lastmod = m[1].match(/<lastmod>([^<]*)<\/lastmod>/)?.[1]?.trim() ?? null;
      entries.push({ loc: decode(loc), lastmod });
    }
    if (entries.length === 0) problems.push("sitemap.xml に URL が無い");
    const seen = new Set();
    const today = new Date(Date.now() + 9 * 3600_000).toISOString().slice(0, 10);
    for (const e of entries) {
      if (!e.loc.startsWith(`${SITE}/`)) problems.push(`sitemap に正規ドメイン外の URL: ${e.loc}`);
      if (/[?#]/.test(e.loc)) problems.push(`sitemap にクエリ付き URL: ${e.loc}`);
      if (seen.has(e.loc)) problems.push(`sitemap に重複: ${e.loc}`);
      seen.add(e.loc);
      const p = e.loc.slice(SITE.length);
      if (PRIVATE_PATH.test(p)) problems.push(`sitemap にログイン必須/内部用の URL: ${e.loc}`);
      if (e.lastmod && !/^\d{4}-\d{2}-\d{2}/.test(e.lastmod)) problems.push(`lastmod の形式が不正: ${e.loc} ${e.lastmod}`);
      if (e.lastmod && e.lastmod.slice(0, 10) > today) problems.push(`lastmod が未来: ${e.loc} ${e.lastmod}`);
    }
  }
  return { problems, sitemap: entries };
}

/** 全ページで同じ title / description が重なっていないか。 */
function duplicates(pages, key) {
  const by = new Map();
  for (const p of pages) {
    const v = p[key];
    if (!v) continue;
    if (!by.has(v)) by.set(v, []);
    by.get(v).push(p.path);
  }
  return [...by.entries()].filter(([, paths]) => paths.length > 1).map(([value, paths]) => ({ value, paths }));
}

async function auditInternalLinks(base, pages) {
  const checked = new Set(pages.map((p) => p.path));
  const targets = new Set();
  for (const p of pages) {
    for (const href of p.links) {
      if (!href.startsWith("/") || href.startsWith("//")) continue;
      const u = new URL(href, SITE);
      if (u.pathname.startsWith("/_next/")) continue;
      if (!checked.has(u.pathname)) targets.add(u.pathname);
    }
  }
  const list = [...targets].sort();
  const results = await mapLimit(list, CONCURRENCY, async (p) => {
    const r = await get(base, p, UAS.googlebot);
    return { path: p, status: r.status, location: r.headers.get("location") };
  });
  return results;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  UAS.googlebot = BOT_UAS[args.botUa];
  skipChallengedChrome = args.botUa === "crawler";
  const started = new Date().toISOString();
  const site = await auditSite(args.base);
  const paths = args.all
    ? [...new Set(site.sitemap.map((e) => e.loc.slice(SITE.length)).filter(Boolean))]
    : SAMPLE_PATHS;
  const sitemapPaths = new Set(site.sitemap.map((e) => e.loc.slice(SITE.length)));
  const problems = [...site.problems];
  if (!args.all) {
    for (const p of SAMPLE_PATHS) if (!sitemapPaths.has(p)) problems.push(`代表URL ${p} が sitemap に無い`);
  }
  const iconCache = new Map();
  const pages = await mapLimit(paths, CONCURRENCY, (p) => auditPage(args.base, p, iconCache));
  for (const p of pages) for (const msg of p.problems) problems.push(`${p.path}: ${msg}`);
  const dupTitles = duplicates(pages, "title");
  const dupDescriptions = duplicates(pages, "description");
  for (const d of dupTitles) problems.push(`title の重複（${d.paths.length}件）: ${d.value} → ${d.paths.slice(0, 5).join(", ")}`);
  for (const d of dupDescriptions) problems.push(`description の重複（${d.paths.length}件）: ${d.paths.slice(0, 5).join(", ")}`);
  let links = [];
  if (args.all) {
    links = await auditInternalLinks(args.base, pages);
    for (const l of links) {
      if (l.status >= 400) problems.push(`内部リンク切れ: ${l.path} → HTTP ${l.status}`);
    }
  }
  const report = {
    base: args.base,
    mode: args.all ? "all" : "sample",
    botUa: args.botUa,
    started,
    finished: new Date().toISOString(),
    pages: pages.length,
    chromeSkipped: pages.filter((p) => p.chromeSkipped).length,
    sitemapUrls: site.sitemap.length,
    problems,
    internalLinks: links,
    // 内部リンクの一覧は大きいので、ページごとの結果には残さない。
    results: pages.map((p) => Object.fromEntries(Object.entries(p).filter(([k]) => k !== "links"))),
  };
  const summary = [
    `# 公開ページの技術SEO検査`,
    ``,
    `- 対象: ${report.base}（${report.mode === "all" ? "sitemap 全URL＋内部リンク" : "代表URL"}）`,
    `- ボット側の UA: ${report.botUa}`,
    `- 実行: ${report.started}`,
    `- ページ: ${report.pages} / sitemap: ${report.sitemapUrls} URL`,
    report.chromeSkipped > 0 ? `- Chrome 側の未検査: ${report.chromeSkipped} ページ（Cloudflare の JS チャレンジ。実ブラウザは通れる）` : null,
    args.all ? `- 内部リンク（sitemap 外）: ${links.length} 件（3xx ${links.filter((l) => l.status >= 300 && l.status < 400).length} / 4xx・5xx ${links.filter((l) => l.status >= 400).length}）` : null,
    `- 問題: ${problems.length} 件`,
    ``,
    ...problems.slice(0, 200).map((p) => `- ${p}`),
    problems.length > 200 ? `- …ほか ${problems.length - 200} 件（JSON を参照）` : null,
  ]
    .filter((l) => l !== null)
    .join("\n");
  if (args.out) {
    mkdirSync(args.out, { recursive: true });
    writeFileSync(path.join(args.out, "seo-audit.json"), `${JSON.stringify(report, null, 2)}\n`);
    writeFileSync(path.join(args.out, "seo-audit.md"), `${summary}\n`);
  }
  console.log(summary);
  process.exitCode = problems.length > 0 ? 1 : 0;
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 2;
});
