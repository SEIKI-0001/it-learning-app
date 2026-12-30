// 「気になるニュースを1分解説」の Worker。資格学習アプリのコード・DB・ドメインには依存しない。
//
// このファイルは default export だけを持つ。workerd はエントリモジュールに
// ハンドラー以外の名前付きエクスポートがあると起動しない。

import { isLive, type Env } from "./config";
import { INDUSTRIES, type Industry } from "./content";
import {
  adminPage,
  articlePage,
  homePage,
  notFoundPage,
  privacyPage,
  visibleArticles,
  type PageContext,
} from "./pages";
import { parseProfile } from "./match";
import {
  deleteExpired,
  deleteResponse,
  isRid,
  listResponses,
  parseResponse,
  saveResponse,
  toCsv,
} from "./responses";

const BODY_MAX = 24_000;

const SECURITY_HEADERS = {
  "content-security-policy":
    "default-src 'none'; script-src 'self'; style-src 'self' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; img-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
  "referrer-policy": "strict-origin-when-cross-origin",
  "strict-transport-security": "max-age=31536000",
  "x-content-type-options": "nosniff",
};

function respond(body: string | null, type: string, cache: string, init: ResponseInit = {}) {
  return new Response(body, {
    ...init,
    headers: { ...SECURITY_HEADERS, "content-type": type, "cache-control": cache, ...init.headers },
  });
}
const HTML = "text/html; charset=utf-8";
const PUBLIC = "public, max-age=300";
const json = (value: unknown, status = 200) =>
  respond(JSON.stringify(value), "application/json", "no-store", { status });

const isIndustry = (v: string | null): v is Industry => v !== null && Object.hasOwn(INDUSTRIES, v);

async function sameSecret(given: string, expected: string): Promise<boolean> {
  const digest = async (v: string) =>
    new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(v)));
  const [a, b] = await Promise.all([digest(given), digest(expected)]);
  return a.reduce((diff, byte, i) => diff | (byte ^ b[i]), 0) === 0;
}

async function isAdmin(request: Request, env: Env): Promise<boolean> {
  if (!env.ADMIN_PASSWORD) return false;
  const header = request.headers.get("authorization") ?? "";
  if (!header.startsWith("Basic ")) return false;
  try {
    const bytes = Uint8Array.from(atob(header.slice(6)), (c) => c.charCodeAt(0));
    const pair = new TextDecoder().decode(bytes);
    return await sameSecret(pair.slice(pair.indexOf(":") + 1), env.ADMIN_PASSWORD);
  } catch {
    return false;
  }
}

/** 大きすぎる本文は、読み切る前にやめる。 */
async function readJson(request: Request): Promise<unknown> {
  if (!request.body) return null;
  const reader = request.body.getReader();
  const decoder = new TextDecoder();
  let size = 0;
  let body = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > BODY_MAX) {
      await reader.cancel();
      return null;
    }
    body += decoder.decode(value, { stream: true });
  }
  try {
    return JSON.parse(body + decoder.decode());
  } catch {
    return null;
  }
}

async function handleApi(request: Request, env: Env, url: URL, allowed: () => Promise<boolean>) {
  if (request.method !== "POST" && request.method !== "DELETE") {
    return json({ error: "method_not_allowed" }, 405);
  }
  // 他のサイトのページから、読者のブラウザを使って送らせない。
  if (request.headers.get("origin") !== url.origin) return json({ error: "forbidden" }, 403);
  if (!(await allowed())) return json({ error: "too_many_requests" }, 429);

  const input = await readJson(request);
  if (request.method === "DELETE") {
    const rid = (input as { rid?: unknown } | null)?.rid;
    if (!isRid(rid)) return json({ error: "invalid" }, 400);
    await deleteResponse(env.DB, rid);
    return json({ ok: true });
  }
  const response = parseResponse(input);
  if (!response) return json({ error: "invalid" }, 400);
  await saveResponse(env.DB, response, new Date());
  return json({ ok: true });
}

async function handleAdmin(
  request: Request,
  ctx: PageContext,
  url: URL,
  allowed: () => Promise<boolean>,
) {
  if (request.method !== "GET" && request.method !== "HEAD") {
    return json({ error: "method_not_allowed" }, 405);
  }
  if (!(await allowed())) return json({ error: "too_many_requests" }, 429);
  if (!(await isAdmin(request, ctx.env))) {
    return respond("運営者のパスワードが必要です。", "text/plain; charset=utf-8", "no-store", {
      status: 401,
      headers: { "www-authenticate": 'Basic realm="admin", charset="UTF-8"' },
    });
  }
  const list = await listResponses(ctx.env.DB);
  if (url.pathname === "/admin/responses.csv") {
    return respond(toCsv(list), "text/csv; charset=utf-8", "no-store", {
      headers: { "content-disposition": 'attachment; filename="responses.csv"' },
    });
  }
  const filter = url.searchParams.get("i");
  return respond(adminPage(ctx, list, isIndustry(filter) ? filter : ""), HTML, "no-store", {
    // 棒グラフの幅だけは style 属性で指定するため、この画面に限って許す。
    headers: {
      "content-security-policy": SECURITY_HEADERS["content-security-policy"].replace(
        "style-src 'self'",
        "style-src 'self' 'unsafe-inline'",
      ),
    },
  });
}

async function handle(request: Request, env: Env): Promise<Response> {
  const url = new URL(request.url);
  const live = isLive(env);
  if (live && url.origin !== env.SITE_URL) {
    return Response.redirect(env.SITE_URL + url.pathname + url.search, 301);
  }
  const ctx: PageContext = { env, origin: url.origin, profile: parseProfile(url.searchParams) };
  const ip = request.headers.get("cf-connecting-ip") ?? "unknown";
  const allowed = (scope: string) => async () =>
    (await env.LIMITER.limit({ key: `${scope}:${ip}` })).success;

  if (url.pathname === "/api/responses") {
    return handleApi(request, env, url, allowed("api"));
  }
  if (url.pathname === "/admin" || url.pathname === "/admin/responses.csv") {
    return handleAdmin(request, ctx, url, allowed("admin"));
  }
  if (request.method !== "GET" && request.method !== "HEAD") {
    return json({ error: "method_not_allowed" }, 405);
  }

  const articles = visibleArticles(env);
  if (url.pathname === "/") return respond(homePage(ctx), HTML, PUBLIC);
  if (url.pathname === "/privacy") return respond(privacyPage(ctx), HTML, PUBLIC);
  if (url.pathname === "/robots.txt") {
    const rules = live
      ? `User-agent: *\nDisallow: /admin\nDisallow: /api/\nSitemap: ${url.origin}/sitemap.xml\n`
      : "User-agent: *\nDisallow: /\n";
    return respond(rules, "text/plain; charset=utf-8", PUBLIC);
  }
  if (url.pathname === "/sitemap.xml" && live) {
    const newest = articles.map((a) => a.published).sort().at(-1);
    const entry = (path: string, date?: string) =>
      `<url><loc>${url.origin}${path}</loc>${date ? `<lastmod>${date}</lastmod>` : ""}</url>`;
    const urls = [
      entry("/", newest),
      ...articles.map((a) => entry(`/news/${a.id}`, a.published)),
      entry("/privacy"),
    ].join("");
    return respond(
      `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls}</urlset>`,
      "application/xml; charset=utf-8",
      PUBLIC,
    );
  }
  const article = articles.find((a) => url.pathname === `/news/${a.id}`);
  if (article) return respond(articlePage(ctx, article), HTML, PUBLIC);
  return respond(notFoundPage(ctx), HTML, "no-store", { status: 404 });
}

const worker = {
  async fetch(request: Request, env: Env): Promise<Response> {
    try {
      return await handle(request, env);
    } catch (error) {
      console.error(
        JSON.stringify({
          event: "request_failed",
          method: request.method,
          path: new URL(request.url).pathname,
          message: error instanceof Error ? error.message : String(error),
        }),
      );
      return json({ error: "internal" }, 500);
    }
  },
  async scheduled(_controller: unknown, env: Env): Promise<void> {
    const deleted = await deleteExpired(env.DB, new Date());
    console.log(JSON.stringify({ event: "expired_responses_deleted", deleted }));
  },
};

export default worker;
