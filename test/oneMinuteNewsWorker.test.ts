import { existsSync, readFileSync } from "node:fs";
// @ts-expect-error -- Node 22 にはあるが、@types/node 20 に型定義が無い。
import { DatabaseSync } from "node:sqlite";
import { beforeEach, describe, expect, it, vi } from "vitest";
import worker from "@/workers/one-minute-news/src/index";
import type { D1, D1Statement, Env } from "@/workers/one-minute-news/src/config";
import { ARTICLES, INDUSTRIES, WORRIES } from "@/workers/one-minute-news/src/content";
import { advise, parseProfile, rank } from "@/workers/one-minute-news/src/match";
import { MIN_READERS, summarize, type StoredResponse } from "@/workers/one-minute-news/src/responses";

// 「気になるニュースを1分解説」の Worker。
// D1 の代わりに、本物のマイグレーションを流した SQLite を使う。

const SITE = "https://news.example.com";
const PASSWORD = "テスト用password";
const RID = "3f2b8c1e-5a4d-4c6b-9e7f-0a1b2c3d4e5f";

function database(): D1 {
  const db = new DatabaseSync(":memory:");
  db.exec(readFileSync("workers/one-minute-news/migrations/0001_responses.sql", "utf8"));
  // `?1` 形式の引数は名前付きで渡す。並び順で渡すと Node 22.18（CI）では失敗する。
  const statement = (sql: string, values: Record<string, unknown> = {}): D1Statement => ({
    bind: (...next) =>
      statement(sql, Object.fromEntries(next.map((value, i) => [`?${i + 1}`, value]))),
    run: async () => ({ meta: { changes: Number(db.prepare(sql).run(values).changes) } }),
    all: async <T>() => ({ results: db.prepare(sql).all(values) as T[] }),
  });
  return { prepare: (sql) => statement(sql) };
}

let env: Env;
beforeEach(() => {
  env = {
    DB: database(),
    LIMITER: { limit: vi.fn(async () => ({ success: true })) },
    SITE_URL: SITE,
    OPERATOR_NAME: "テスト運営",
    CONTACT_URL: "mailto:test@example.com",
    ADMIN_PASSWORD: PASSWORD,
  };
});

const get = (path: string, headers: Record<string, string> = {}) =>
  worker.fetch(new Request(SITE + path, { headers }), env);
const send = (method: string, body: unknown, origin = SITE) =>
  worker.fetch(
    new Request(`${SITE}/api/responses`, {
      method,
      headers: { origin },
      body: typeof body === "string" ? body : JSON.stringify(body),
    }),
    env,
  );
const basic = (password: string) => ({
  authorization: `Basic ${Buffer.from(`admin:${password}`).toString("base64")}`,
});
const answer = (extra: object = {}) => ({
  rid: RID,
  industry: "mfg",
  size: "20",
  worry: "people",
  answers: { scs: { fit: "go", wants: ["start"], note: "費用は？", copied: true, sec: 42 } },
  ...extra,
});

describe("記事", () => {
  it.each(ARTICLES.map((a) => [a.id, a] as const))("%s は1分で読める長さで、照合済み", (_, a) => {
    for (const industry of Object.keys(INDUSTRIES) as (keyof typeof INDUSTRIES)[]) {
      expect((a.fact + a.why + a.use[industry][1]).length).toBeLessThanOrEqual(300);
    }
    // 会社のタイプに合わせた文がすべて付いても、1分（約400字）を超えない。
    for (const industry of Object.keys(INDUSTRIES) as (keyof typeof INDUSTRIES)[]) {
      for (const size of ["20", "100"] as const) {
        for (const worry of Object.keys(WORRIES) as (keyof typeof WORRIES)[]) {
          const { lines } = advise(a, { industry, size, worry });
          expect((a.fact + a.why + lines.map((line) => line.text).join("")).length).toBeLessThanOrEqual(400);
        }
      }
    }
    expect(a.checked).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(a.sources.length).toBeGreaterThan(0);
    for (const s of a.sources) expect(s.url).toMatch(/^https:\/\//);
  });
});

describe("公開ページ", () => {
  it("業種を選ぶと、同じ記事の見立てが変わる", async () => {
    const shop = await (await get("/news/scs?i=shop")).text();
    const mfg = await (await get("/news/scs?i=mfg")).text();
    expect(shop).toContain("小売業なら様子見");
    expect(mfg).toContain("製造業なら今動く");
    // 業種違いのURLは、検索エンジンには1ページとして伝える。
    expect(shop).toContain(`<link rel="canonical" href="${SITE}/news/scs">`);
  });

  it("業種・従業員数・悩みに合わせた答えを出し、次のページへ引き継ぐ", async () => {
    const page = await (await get("/news/cobot?i=mfg&s=20&w=cost")).text();
    expect(page).toContain("製造業・従業員20〜49人・悩みはコスト高の会社へ");
    const cobot = ARTICLES.find((a) => a.id === "cobot")!;
    for (const line of [cobot.use.mfg[1], cobot.bySize.small, cobot.byWorry.cost]) {
      expect(page).toContain(line);
    }
    expect(page).not.toContain(cobot.bySize.large);
    expect(page).toMatch(/class="next" href="\/news\/[a-z]+\?i=mfg&amp;s=20&amp;w=cost"/);
    expect(page).toContain("海外・米国");
  });

  it("悩みに効く記事と、業種も規模も近い会社の例を先に出す", () => {
    const first = (query: string) =>
      rank(ARTICLES, parseProfile(new URLSearchParams(query)))[0].id;
    expect(first("i=mfg&s=20&w=people")).toBe("cobot");
    expect(first("i=shop&w=sales")).toBe("call");
    expect(first("i=mfg&w=guard")).toBe("scs");
    expect(first("i=care&w=guard")).toBe("nec");
  });

  it("様子見の記事には、進め方も「悩みに関係」の印も付けない", async () => {
    const page = await (await get("/news/cobot?i=food&s=50&w=people")).text();
    const cobot = ARTICLES.find((a) => a.id === "cobot")!;
    expect(page).toContain(cobot.use.food[1]);
    expect(page).not.toContain(cobot.bySize.large);
    expect(page).not.toContain(cobot.byWorry.people);
    const home = await (await get("/?i=food&s=50&w=people")).text();
    expect(home.match(/「人手不足」に関係/g)).toHaveLength(3);
  });

  it("画面の明るさを選べて、本文の前に反映する", async () => {
    const page = await (await get("/")).text();
    expect(page).toContain('<button type="button" id="theme">');
    expect(page.indexOf('<script src="/theme.js">')).toBeGreaterThan(0);
    expect(page.indexOf('<script src="/theme.js">')).toBeLessThan(page.indexOf('href="/style.css"'));
    expect(existsSync("workers/one-minute-news/public/theme.js")).toBe(true);
  });

  it("選択を1つずつ外せて、外した後は前の選択に戻らない", async () => {
    const page = await (await get("/?i=mfg")).text();
    expect(page).toMatch(/href="\/\?i=all#pick" aria-label="製造業を外して選び直す"/);
    expect(page).toContain('href="/?i=mfg&amp;s=20#pick"');
  });

  it("まだ答えていない質問を1つだけ出し、答え終わったら消す", async () => {
    const asks = async (query: string) =>
      [...(await (await get(`/?${query}`)).text()).matchAll(/<p class="q">([^<]+？)<small>\d/g)].map(
        (m) => m[1],
      );
    expect(await asks("i=all")).toEqual(["御社の業種は？"]);
    expect(await asks("i=mfg")).toEqual(["従業員数は？"]);
    expect(await asks("i=mfg&w=cost")).toEqual(["従業員数は？"]);
    expect(await asks("i=mfg&s=20")).toEqual(["いま一番の悩みは？"]);
    expect(await asks("i=mfg&s=20&w=cost")).toEqual([]);
  });

  it("公開先のアドレスが、サイトの設定と揃っている", () => {
    const config = readFileSync("workers/one-minute-news/wrangler.jsonc", "utf8");
    const host = config.match(/"SITE_URL": "https:\/\/([^"/]+)"/)?.[1];
    expect(config).toContain(`{ "pattern": "${host}", "custom_domain": true }`);
  });

  it("どの記事にも写真か図と、その説明・提供元がある", async () => {
    for (const a of ARTICLES) {
      for (const file of [`${a.id}.webp`, `${a.id}-s.webp`])
        expect(existsSync(`workers/one-minute-news/public/img/${file}`), file).toBe(true);
      expect(a.picture.about).not.toBe("");
      expect(a.picture.credit).toMatch(/^(写真|提供|図)：./);
      // 図は自分で作ったもの。借りた写真には、元のページを必ず残す。
      if (!a.picture.credit.startsWith("図：")) expect(a.picture.url, a.id).toMatch(/^https:/);
      expect(await (await get(`/news/${a.id}`)).text()).toContain(a.picture.credit);
    }
  });

  it("トップページに、すべての記事が1回ずつ載る", async () => {
    const page = await (await get("/?i=mfg&s=20&w=people")).text();
    for (const a of ARTICLES) expect(page.split(`/news/${a.id}?`).length - 1, a.id).toBe(1);
  });

  it("一覧は「今動く・備える・様子見」の順にまとまる", () => {
    for (const query of ["i=all", "i=mfg&s=20&w=people", "i=food&w=ai"]) {
      const profile = parseProfile(new URLSearchParams(query));
      const order = rank(ARTICLES, profile).map((a) =>
        ["now", "prep", "wait"].indexOf(a.use[profile.industry][0]),
      );
      expect(order).toEqual([...order].sort());
    }
  });

  it("知らない選択・存在しない記事を安全に扱う", async () => {
    const page = await get("/?i=constructor&s=toString&w=%3Cscript%3E");
    expect(page.status).toBe(200);
    expect(await page.text()).toContain("どの会社にも共通する見立て");
    expect((await get("/news/none")).status).toBe(404);
  });

  it("公開中は全記事をサイトマップに載せ、集計画面は載せない", async () => {
    const xml = await (await get("/sitemap.xml")).text();
    for (const a of ARTICLES) expect(xml).toContain(`${SITE}/news/${a.id}<`);
    expect(xml).not.toContain("/admin");
  });

  it.each(["SITE_URL", "OPERATOR_NAME", "CONTACT_URL"] as const)(
    "%s が空なら準備中になり、検索エンジンに載せない",
    async (key) => {
      env[key] = "";
      const page = await (await get("/")).text();
      expect(page).toContain('<meta name="robots" content="noindex">');
      expect(page).toContain("準備中のページです");
      expect(await (await get("/robots.txt")).text()).toContain("Disallow: /\n");
      expect((await get("/sitemap.xml")).status).toBe(404);
    },
  );

  it("別のホスト名で開かれたら、正式なURLへ移す", async () => {
    const response = await worker.fetch(new Request("https://www.example.com/news/scs?i=mfg"), env);
    expect(response.status).toBe(301);
    expect(response.headers.get("location")).toBe(`${SITE}/news/scs?i=mfg`);
  });
});

describe("回答の受け取り", () => {
  const stored = async () => (await env.DB.prepare("SELECT * FROM responses").all<Record<string, string>>()).results;

  it("同じ人の回答は1行にまとまり、消せる", async () => {
    expect((await send("POST", answer())).status).toBe(200);
    expect((await send("POST", answer({ concern: "採用" }))).status).toBe(200);
    const rows = await stored();
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      rid: RID,
      industry: "mfg",
      size: "20",
      worry: "people",
      concern: "採用",
    });
    expect(JSON.parse(rows[0].answers).scs.sec).toBe(42);
    expect((await send("DELETE", { rid: RID })).status).toBe(200);
    expect(await stored()).toHaveLength(0);
  });

  it("会社のタイプを選んだだけでも記録し、仮説の人数には数えない", async () => {
    const picked = { rid: RID, industry: "care", size: "50", worry: "people", answers: {} };
    expect((await send("POST", picked)).status).toBe(200);
    expect(await stored()).toHaveLength(1);
    await send("POST", answer({ rid: RID.replace("3f2b", "aaaa") }));
    const page = await (await get("/admin", basic(PASSWORD))).text();
    expect(page).toContain('<span class="fig">2</span>会社のタイプを選んだ人');
    expect(page).toContain('<span class="fig">1</span>質問に答えた人');
    expect(page).toContain("（いま1人）");
    const care = await (await get("/admin?i=care", basic(PASSWORD))).text();
    expect(care).toContain("<span>人手不足</span><span>1人</span>");
  });

  it("選ぶ場所のそばで、匿名で集計に使うことを知らせる", async () => {
    for (const path of ["/", "/news/scs"]) {
      expect(await (await get(path)).text()).toContain("選んだ内容は、匿名で集計に使います。");
    }
  });

  it("知らない項目は捨て、長すぎる文章は切る", async () => {
    await send(
      "POST",
      answer({
        industry: "x",
        size: "<b>",
        worry: "x",
        email: "a@example.com",
        concern: "あ".repeat(900),
        answers: { scs: { fit: "evil", wants: ["start", "x"], sec: -5 }, none: { fit: "go" } },
      }),
    );
    const [row] = await stored();
    expect(row).toMatchObject({ industry: "all", size: "", worry: "" });
    expect(row.concern).toHaveLength(500);
    expect(JSON.parse(row.answers)).toEqual({
      scs: { fit: "", wants: ["start"], note: "", copied: false, sec: 0 },
    });
    expect(JSON.stringify(row)).not.toContain("example.com");
  });

  it.each([
    ["JSONでない", "{"],
    ["番号の形が違う", answer({ rid: "1" })],
    ["選択も回答も空", { rid: RID, industry: "all", answers: {} }],
    ["大きすぎる", answer({ pad: "x".repeat(30_000) })],
  ])("%s ものは保存しない", async (_, body) => {
    expect((await send("POST", body)).status).toBe(400);
    expect(await stored()).toHaveLength(0);
  });

  it("他のサイトからの送信と、連続した送信を断る", async () => {
    expect((await send("POST", answer(), "https://evil.example")).status).toBe(403);
    env.LIMITER.limit = async () => ({ success: false });
    expect((await send("POST", answer())).status).toBe(429);
    expect(await stored()).toHaveLength(0);
  });

  it("365日を過ぎた回答だけを消す", async () => {
    await send("POST", answer());
    await send("POST", answer({ rid: RID.replace("3f2b", "aaaa") }));
    await env.DB.prepare("UPDATE responses SET updated_at = ?1 WHERE rid = ?2")
      .bind(new Date(Date.now() - 366 * 86_400_000).toISOString(), RID)
      .run();
    const log = vi.spyOn(console, "log").mockImplementation(() => {});
    await worker.scheduled(null, env);
    log.mockRestore();
    expect((await stored()).map((r) => r.rid)).toEqual([RID.replace("3f2b", "aaaa")]);
  });
});

describe("集計画面", () => {
  it.each(["/admin", "/admin/responses.csv"])("%s はパスワードなしでは開かない", async (path) => {
    expect((await get(path)).status).toBe(401);
    expect((await get(path, basic("ちがう"))).status).toBe(401);
    expect((await get(path, basic(PASSWORD))).status).toBe(200);
    env.ADMIN_PASSWORD = undefined;
    expect((await get(path, basic(""))).status).toBe(401);
  });

  it("読者の入力をタグや式として実行させない", async () => {
    await send("POST", answer({ concern: "<script>alert(1)</script>" }));
    const page = await (await get("/admin", basic(PASSWORD))).text();
    expect(page).toContain("&lt;script&gt;alert(1)");
    expect(page).not.toContain("<script>alert");
    await send("POST", answer({ concern: '=HYPERLINK("x")' }));
    const csv = await (await get("/admin/responses.csv", basic(PASSWORD))).text();
    expect(csv).toContain(`"'=HYPERLINK(""x"")"`);
  });

  it("国内と海外の「動けそう」を分けて数える", async () => {
    const rate = (fit: string) => ({ fit, wants: [], note: "", copied: false, sec: 1 });
    await send(
      "POST",
      answer({ answers: { scs: rate("go"), cobot: rate("go"), usai: rate("no") } }),
    );
    const page = await (await get("/admin", basic(PASSWORD))).text();
    expect(page).toContain("動けそう 100%（評価1件）");
    expect(page).toContain("動けそう 50%（評価2件）");
    const csv = await (await get("/admin/responses.csv", basic(PASSWORD))).text();
    expect(csv).toContain('"製造業","20〜49人","人手不足"');
    expect(csv).toContain('"海外"');
  });

  it("答えた人がそろうまで仮説を判定しない", () => {
    const one = {
      rid: RID,
      industry: "mfg",
      size: "",
      worry: "",
      role: "",
      source: "",
      concern: "",
      reasons: ["judge"],
      opened: ["scs"],
      answers: { scs: { fit: "go", wants: ["start"], note: "", copied: false, sec: 1 } },
      updatedAt: "2026-12-30T00:00:00.000Z",
    } satisfies StoredResponse;
    const verdicts = (n: number) =>
      summarize(Array.from({ length: n }, () => one)).hypotheses.map((h) => h.verdict);
    const chooser = { ...one, reasons: [], answers: {} } satisfies StoredResponse;
    const mixed = [...Array.from({ length: MIN_READERS - 1 }, () => one), chooser, chooser];
    expect(summarize(mixed).hypotheses[0].verdict).toBe("まだ判定しない");
    expect(new Set(verdicts(MIN_READERS - 1))).toEqual(new Set(["まだ判定しない"]));
    expect(verdicts(MIN_READERS)).toEqual(["支持された", "支持された", "支持された", "見直す", "見直す"]);
  });
});
