// 公開ページと集計画面の見た目。すべてサーバーで組み立て、JavaScript が無くても読める。

import {
  ARTICLES,
  FITS,
  INDUSTRIES,
  REASONS,
  ROLES,
  SIZES,
  VERDICTS,
  WANTS,
  WORRIES,
  type Article,
  type Industry,
  type Verdict,
} from "./content";
import { isLive, type Env } from "./config";
import { html, raw, type Html } from "./html";
import { advise, describe, fitsWorry, isBlank, isPeer, rank, withProfile, type Profile } from "./match";
import { hasAnswered, LIST_MAX, MIN_READERS, percent, RETENTION_DAYS, summarize, type StoredResponse } from "./responses";

export const SITE_NAME = "気になるニュースを1分解説";
const LEAD =
  "従業員20〜300人の会社の経営者へ。最新技術のニュースの要点と、御社なら「今動く・備える・様子見」のどれかが、1分でわかります。";

export type PageContext = { env: Env; origin: string; profile: Profile };

/** 本番に出す記事。出典と照合していない記事は、準備中の間だけ見える。 */
export const visibleArticles = (env: Env) =>
  ARTICLES.filter((a) => a.checked !== null || !isLive(env));

const dateText = (iso: string) => {
  const [y, m, d] = iso.split("-").map(Number);
  return `${y}年${m}月${d}日`;
};

type LayoutOptions = {
  title: string;
  description: string;
  path: string;
  body: Html;
  noindex?: boolean;
  jsonLd?: unknown;
};

export function layout({ env, origin }: PageContext, o: LayoutOptions): string {
  const url = origin + o.path;
  const live = isLive(env);
  return html`<!DOCTYPE html>
<html lang="ja"><head><meta charset="utf-8">
<title>${o.title}</title>
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="description" content="${o.description}">
${!live || o.noindex ? html`<meta name="robots" content="noindex">` : html`<link rel="canonical" href="${url}">`}
<meta property="og:type" content="${o.jsonLd ? "article" : "website"}">
<meta property="og:site_name" content="${SITE_NAME}">
<meta property="og:title" content="${o.title}">
<meta property="og:description" content="${o.description}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${origin}/og.png">
<meta property="og:locale" content="ja_JP">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="/icon.svg" type="image/svg+xml">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=BIZ+UDPGothic:wght@400;700&amp;display=swap">
<link rel="stylesheet" href="/style.css">
<script src="/app.js" defer></script>
${o.jsonLd ? html`<script type="application/ld+json">${raw(JSON.stringify(o.jsonLd).replace(/</g, "\\u003c"))}</script>` : null}
</head><body>
<a class="skip" href="#main">本文へ移動</a>
${live ? null : html`<p class="draft">準備中のページです。検索エンジンには載りません。</p>`}
<header><div class="in"><a href="/">${SITE_NAME}</a><nav><a href="/#you">声を届ける</a></nav></div></header>
<main id="main">${o.body}</main>
<footer><div class="in"><p>記事は、企業や官公庁の発表と報道で確かめた事実をもとに、当サイトの言葉で書いています。「今動く・備える・様子見」と会社のタイプ別の進め方は、当サイトの見立てです。</p>
<p>${env.OPERATOR_NAME ? html`運営：${env.OPERATOR_NAME}　` : null}<a href="/privacy">回答とプライバシーについて</a></p></div></footer>
</body></html>`.value;
}

/**
 * 会社のタイプを選ぶ3問。まだ答えていない質問を1つだけ出し、答えたものは外せる札にする。
 * すべてリンクなので JavaScript が無くても動く。
 */
const profilePicker = (path: string, p: Profile) => {
  const questions = [
    { key: "industry", ask: "御社の業種は？", options: INDUSTRIES, blank: "all" },
    { key: "size", ask: "従業員数は？", options: SIZES, blank: "" },
    { key: "worry", ask: "いま一番の悩みは？", options: WORRIES, blank: "" },
  ] as const;
  const choose = (key: keyof Profile, value: string) => {
    const next = { ...p, [key]: value } as Profile;
    // すべて外したときも i=all を付け、端末に残った前の選択より優先させる。
    return `${isBlank(next) ? `${path}?i=all` : withProfile(path, next)}#pick`;
  };
  const answered = questions.filter((q) => p[q.key] !== q.blank);
  const open = questions.find((q) => p[q.key] === q.blank);
  const label = (options: Record<string, string>, key: string) => options[key];
  return html`<div class="picker" id="pick">${
    answered.length
      ? html`<p class="chips">${answered.map((q) => {
          const name = label(q.options, p[q.key]);
          return html`<a class="chip on" rel="nofollow" href="${choose(q.key, q.blank)}" aria-label="${name}を外して選び直す">${name}<span aria-hidden="true">×</span></a>`;
        })}</p>`
      : null
  }${
    open
      ? html`<p class="q">${open.ask}<small>${answered.length + 1}／${questions.length}問目</small></p><div class="chips" role="group" aria-label="${open.ask}">${Object.entries(
          open.options,
        )
          .filter(([value]) => value !== open.blank)
          .map(
            ([value, name]) =>
              html`<a class="chip" rel="nofollow" href="${choose(open.key, value)}">${name}</a>`,
          )}</div><p class="hint">答えなくても読めます。選んだ内容は、匿名で集計に使います。<a href="/privacy">送られる内容</a></p>`
      : null
  }</div>`;
};

/** 端末側の JavaScript に、サーバーが読み取った選択を伝える。 */
const profileData = (p: Profile) =>
  html`<div hidden data-profile data-i="${p.industry}" data-s="${p.size}" data-w="${p.worry}"></div>`;

/** 長い段落にせず、1文ずつ区切って見せる。 */
const sentences = (text: string) =>
  html`<ul class="lines">${text.split(/(?<=。)(?!」)/).map((line) => html`<li>${line}</li>`)}</ul>`;

/** 見立ての意味。一覧の見出しに添える。 */
const VERDICT_NOTES: Record<Verdict, string> = {
  now: "今月のうちに手をつけたい話",
  prep: "まだ買わず、調べる・測る話",
  wait: "知っておけば十分な話",
};

const buttons = (group: string, options: Record<string, string>) =>
  html`<div class="chips">${Object.entries(options).map(
    ([key, label]) =>
      html`<button class="chip" type="button" data-group="${group}" data-key="${key}" aria-pressed="false">${label}</button>`,
  )}</div>`;

const select = (id: string, label: string, options: readonly string[]) =>
  html`<label for="${id}">${label}<select id="${id}"><option value="">選ばない</option>${options.map((o) => html`<option>${o}</option>`)}</select></label>`;

/** 円を3等分した扇形。0が右上、1が下、2が左上。 */
function sector(center: number, radius: number, index: number): string {
  const point = (degree: number) => {
    const angle = ((degree - 90) * Math.PI) / 180;
    return `${(center + radius * Math.cos(angle)).toFixed(1)} ${(center + radius * Math.sin(angle)).toFixed(1)}`;
  };
  return `M${center} ${center}L${point(index * 120)}A${radius} ${radius} 0 0 1 ${point(index * 120 + 120)}Z`;
}

const dial = () => {
  const ticks = Array.from({ length: 60 }, (_, i) =>
    i % 5
      ? `<rect x="298.5" y="14" width="3" height="14" transform="rotate(${i * 6} 300 300)"/>`
      : `<rect x="297" y="14" width="6" height="28" transform="rotate(${i * 6} 300 300)"/>`,
  ).join("");
  return html`<svg class="dial" viewBox="0 0 600 600" role="img" aria-label="60秒の内訳。何が起きたか20秒、なぜ大事か20秒、御社ならどうするか20秒">
<path d="${sector(300, 296, 0)}" fill="#ff4a1c"/><path d="${sector(300, 296, 1)}" fill="#d9380d"/><path d="${sector(300, 296, 2)}" fill="#0d0b0a" stroke="#ff4a1c" stroke-width="2"/><g fill="#fff">${raw(ticks)}</g>
<g text-anchor="middle"><g fill="#0d0b0a"><text x="428" y="205">何が起きたか</text><text class="big" x="428" y="258">20秒</text></g><g fill="#fff"><text x="300" y="440">なぜ大事か</text><text class="big" x="300" y="493">20秒</text><text x="168" y="188">御社なら</text><text x="168" y="221">どうする？</text><text class="big" x="168" y="274">20秒</text></g></g><circle cx="300" cy="300" r="15" fill="#fff"/></svg>`;
};

const miniDial = (index: number) =>
  html`<svg viewBox="0 0 52 52" aria-hidden="true"><circle class="base" cx="26" cy="26" r="25"/><path d="${sector(26, 25, index)}" fill="#ff4a1c"/></svg>`;

export function homePage(ctx: PageContext): string {
  const { profile, env } = ctx;
  const { industry, worry } = profile;
  const articles = rank(visibleArticles(env), profile);
  const row = (a: Article) => {
    const notes = [
      worry && fitsWorry(a, profile) && `「${WORRIES[worry]}」に関係`,
      isPeer(a, profile) && "業種も規模も近い会社の例",
      a.place && `海外・${a.place}`,
    ].filter(Boolean);
    return html`<li><a class="row" href="${withProfile(`/news/${a.id}`, profile)}"><p class="fig"><b>${a.figure}</b><small>${a.caption}</small></p><div><h3>${a.title}</h3><p>${a.use[industry][1]}</p>${notes.length ? html`<p class="notes">${notes.map((note) => html`<span>${note}</span>`)}</p>` : null}</div></a></li>`;
  };
  return layout(ctx, {
    title: SITE_NAME,
    description: LEAD,
    path: "/",
    body: html`<section class="hero"><div class="in"><div><h1>${SITE_NAME}</h1><p class="lead">${LEAD}</p>
${profileData(profile)}${profilePicker("/", profile)}</div>${dial()}</div></section>
<div class="in list"><p class="whose">${isBlank(profile) ? "どの会社にも共通する見立て" : `${describe(profile)}の会社への見立て`}</p>
${(Object.keys(VERDICTS) as Verdict[]).map((verdict) => {
  const group = articles.filter((a) => a.use[industry][0] === verdict);
  return group.length
    ? html`<section><h2><span class="v ${verdict}">${VERDICTS[verdict]}</span><small>${VERDICT_NOTES[verdict]}</small></h2><ul>${group.map(row)}</ul></section>`
    : null;
})}</div>
<section class="voice" id="you" data-form><div class="in"><h2>次に何を解説するか、教えてください</h2>
<div class="cols"><div><p class="q">このサイトに期待することは？<small>いくつでも</small></p>${buttons("reason", REASONS)}</div>
<div><label class="q" for="concern">悩みを一言で書くと？<small>任意</small></label><textarea id="concern" maxlength="500" placeholder="例：採用しても現場に人が残らない"></textarea>
<p class="hint">会社名や氏名は書かないでください。<a href="/privacy">送られる内容</a></p>${select("role", "御社での立場", ROLES)}<p class="st" data-status role="status"></p></div></div></div></section>`,
  });
}

export function articlePage(ctx: PageContext, article: Article): string {
  const { profile, env, origin } = ctx;
  const { industry } = profile;
  const { verdict, lines } = advise(article, profile);
  const list = rank(visibleArticles(env), profile);
  const next = list[(list.indexOf(article) + 1) % list.length];
  const path = `/news/${article.id}`;
  return layout(ctx, {
    title: `${article.title}｜${SITE_NAME}`,
    description: `${article.fact.slice(0, 90)}…`,
    path,
    jsonLd: {
      "@context": "https://schema.org",
      "@type": "NewsArticle",
      headline: article.title,
      datePublished: `${article.published}T00:00:00+09:00`,
      image: [`${origin}/og.png`],
      mainEntityOfPage: origin + path,
      publisher: { "@type": "Organization", name: SITE_NAME, url: origin },
    },
    body: html`<article data-article="${article.id}">${profileData(profile)}<div class="top"><div class="in"><p class="v ${verdict}">${industry === "all" ? null : `${INDUSTRIES[industry]}なら`}${VERDICTS[verdict]}</p>${article.place ? html`<span class="place">海外・${article.place}</span>` : null}<h1>${article.title}</h1><p class="fig"><b>${article.figure}</b><small>${article.caption}</small></p></div></div>
<div class="in art"><div><section class="sec"><h2>${miniDial(0)}何が起きたか</h2>${sentences(article.fact)}</section>
<section class="sec"><h2>${miniDial(1)}なぜ大事か</h2>${sentences(article.why)}</section>
<section class="sec you"><h2>${miniDial(2)}御社ならどうする？</h2>${isBlank(profile) ? null : html`<p class="for">${describe(profile)}の会社へ</p>`}<dl>${lines.map((line) => html`<div><dt>${line.label}</dt><dd>${line.text}</dd></div>`)}</dl>
${profilePicker(path, profile)}</section>
<div class="say"><p>明日の会議で使える一言</p><p class="line">「<span id="line">${article.question}</span>」</p><button class="btn" type="button" id="copy">コピーする</button></div>
<div class="src"><p>${dateText(article.published)}公開${article.checked ? `・${dateText(article.checked)}に出典と照合` : "・出典と照合していません"}</p><p>出典</p><ul>${article.sources.map((s) => html`<li><a href="${s.url}" rel="noopener">${s.label}</a></li>`)}</ul></div></div>
<aside class="ask" data-form><h2>読み終えたら、教えてください</h2><div><p class="q">自社で動けそうですか？</p>${buttons("fit", FITS)}</div>
<div><p class="q">動くために足りないものは？<small>いくつでも</small></p>${buttons("want", WANTS)}</div>
<div><label class="q" for="note">もっと知りたいこと<small>任意</small></label><textarea id="note" maxlength="500"></textarea><p class="hint">会社名や氏名は書かないでください。<a href="/privacy">送られる内容</a></p><p class="st" data-status role="status"></p></div></aside></div>
${next !== article ? html`<div class="in"><a class="next" href="${withProfile(`/news/${next.id}`, profile)}"><small>次の1分</small>${next.title}</a></div>` : null}</article>`,
  });
}

export function privacyPage(ctx: PageContext): string {
  const { env } = ctx;
  return layout(ctx, {
    title: `回答とプライバシーについて｜${SITE_NAME}`,
    description: "会社のタイプを選んだとき、質問に答えたときに送られる内容、使いみち、保存期間、消し方の説明です。",
    path: "/privacy",
    body: html`<div class="in doc"><h1>回答とプライバシーについて</h1>
<h2>読むだけなら、内容は記録しません</h2><p>業種・従業員数・悩みを選んだときと、記事の下やトップページの質問に答えたときだけ、次の内容が運営者に届きます。</p>
<ul><li>選んだ業種・従業員数・悩み</li><li>選んだ立場、サイトへの期待</li><li>記事への評価、足りないもの、自由に書いた文章、「一言」をコピーしたかどうか</li><li>開いた記事と、答えるまでの秒数</li><li>どの案内から来たか（案内のリンクに印がある場合）</li><li>同じ方の選択と回答をまとめるための、でたらめな文字列の番号</li></ul>
<p>氏名、会社名、メールアドレスは尋ねません。回答とIPアドレスを結びつけて保存することもありません。</p>
<p>業種・従業員数・悩みを選ぶと、表示を変えるためにページのURLにも付きます。選択をすべて外し、回答も取り消すと、届いた内容は消えます。</p>
<h2>使いみち</h2><p>経営者の関心を知り、取り上げる話題と記事の書き方を決めるために使います。個人を特定できない集計の形で、公表することがあります。</p>
<h2>保存期間</h2><p>最後に選んだ日、または答えた日から${RETENTION_DAYS}日で、自動的に消します。</p>
<h2>選んだ内容と回答を消す</h2><p>選んだときや答えたときと同じ端末・同じブラウザで、次のボタンを押してください。届いた内容と、この端末に残った控えの両方を消します。</p>
<p><button class="btn" type="button" id="erase">自分の記録を消す</button></p><p class="st" data-status role="status"></p>
<h2>外部のサービス</h2><p>サイトの配信、回答の保存、大量アクセスの防止にCloudflareを、文字の表示にGoogle Fontsを使っています。表示に必要な範囲で、IPアドレスなどが両社に送られます。広告や、他のサイトをまたいで行動を追うしくみは使っていません。</p>
<h2>運営者と問い合わせ先</h2><p>${env.OPERATOR_NAME || "準備中"}${env.CONTACT_URL ? html`　<a href="${env.CONTACT_URL}">問い合わせる</a>` : null}</p></div>`,
  });
}

export function notFoundPage(ctx: PageContext): string {
  return layout(ctx, {
    title: `ページが見つかりません｜${SITE_NAME}`,
    description: "お探しのページはありません。",
    path: "/",
    noindex: true,
    body: html`<div class="in doc"><h1>ページが見つかりません</h1><p>記事が移動したか、URLが違うようです。</p><p><a href="/">記事の一覧を見る</a></p></div>`,
  });
}

const bar = (label: string, note: string, parts: readonly [string, number][]) =>
  html`<div class="b"><div><span>${label}</span><span>${note}</span></div><div class="bar">${parts.map(([name, width]) => html`<i class="${name}" style="width:${width}%"></i>`)}</div></div>`;

export function adminPage(
  ctx: PageContext,
  all: readonly StoredResponse[],
  filter: Industry | "",
): string {
  const list = filter ? all.filter((r) => r.industry === filter) : all;
  const s = summarize(list);
  const sources = Object.entries(
    list.reduce<Record<string, number>>((counts, r) => {
      const key = r.source || "印なし";
      counts[key] = (counts[key] ?? 0) + 1;
      return counts;
    }, {}),
  );
  return layout(ctx, {
    title: `ニーズ集計｜${SITE_NAME}`,
    description: "運営者用の集計画面です。",
    path: "/admin",
    noindex: true,
    body: html`<div class="in need"><h1>ニーズ集計</h1>
<div class="tools"><button class="btn" type="button" id="handover">次の方に渡す（この端末の選択と回答を白紙に戻す）</button><a class="btn" href="/admin/responses.csv">CSVで保存</a></div><p class="st" data-status role="status"></p>
<div class="chips"><a class="chip" href="/admin"${filter ? null : raw(' aria-current="true"')}>すべて</a>${(Object.keys(INDUSTRIES) as Industry[]).map((key) => html`<a class="chip" href="/admin?i=${key}"${key === filter ? raw(' aria-current="true"') : null}>${INDUSTRIES[key]}</a>`)}</div>
${all.length >= LIST_MAX ? html`<p>新しい${LIST_MAX}人分だけを集計しています。</p>` : null}
<div class="kp"><p><span class="fig">${s.chose}</span>会社のタイプを選んだ人</p><p><span class="fig">${s.people}</span>質問に答えた人</p><p><span class="fig">${s.rated}</span>記事への評価</p><p><span class="fig">${s.go}%</span>「動けそう」の割合</p></div>
${
  list.length === 0
    ? html`<h2>まだ記録がありません</h2><p>経営者の方に会社のタイプを選んでもらい、記事を1本読み終えたら、質問への回答をお願いしてください。</p>`
    : html`<h2>どんな会社が、何に悩んでいるか</h2><p>会社のタイプを選んだ人の集計です。上の業種を押すと、その業種の悩みだけを見られます。</p>
<div class="g2"><div><h2>いま一番の悩み</h2>${s.worries.map((w) => bar(w.label, `${w.count}人`, [["", percent(w.count, s.chose)]]))}</div><div><h2>従業員数</h2>${s.sizes.map((w) => bar(w.label, `${w.count}人`, [["", percent(w.count, s.chose)]]))}</div>
${filter ? null : html`<div><h2>業種</h2>${s.industries.map((w) => bar(w.label, `${w.count}人`, [["", percent(w.count, s.chose)]]))}</div>`}</div>
<h2>仮説の答え合わせ</h2><p>基準は運営側で置いた目安です。質問に答えた人が${MIN_READERS}人そろうまでは判定しません（いま${s.people}人）。</p>
${s.hypotheses.map((h) => html`<div class="hy"><div><h3>${h.title}</h3><p>${h.rule}</p></div><div class="s"><span class="fig">${h.value}%</span><br>${h.verdict}</div></div>`)}
<h2>どの話題なら動くか</h2><p>朱色は動けそう、濃い色は気にはなる、薄い色は関係ない</p>
${s.topics.map((t) => bar(t.title, `${t.go}・${t.mind}・${t.no}`, [["", percent(t.go, t.total)], ["m", percent(t.mind, t.total)], ["n", percent(t.no, t.total)]]))}
<h2>国内と海外、どちらなら動くか</h2><p>海外の記事を増やすかどうかの目安です。評価がそれぞれ${MIN_READERS}件そろうまでは参考値です。</p>
${s.regions.map((t) => bar(t.title, `動けそう ${percent(t.go, t.total)}%（評価${t.total}件）`, [["", percent(t.go, t.total)], ["m", percent(t.mind, t.total)], ["n", percent(t.no, t.total)]]))}
<div class="g2"><div><h2>動くために足りないもの</h2>${s.wants.map((w) => bar(w.label, `${w.count}人`, [["", percent(w.count, s.people)]]))}</div><div><h2>サイトへの期待</h2>${s.reasons.map((w) => bar(w.label, `${w.count}人`, [["", percent(w.count, s.people)]]))}</div></div>
<h2>どこから来たか</h2><p>${sources.map(([name, count]) => `${name} ${count}人`).join("、")}</p>
<h2>答えた人と、その言葉</h2>${list.filter(hasAnswered).slice(0, 200).map((r) => {
        const words = [
          r.concern && `悩み：${r.concern}`,
          ...ARTICLES.map((a) => r.answers[a.id]?.note && `${a.title}：${r.answers[a.id].note}`),
        ].filter(Boolean) as string[];
        const who = [describe(r) || "会社のタイプは選択なし", r.role].filter(Boolean).join("・");
        return html`<div class="vo"><div>${words.length ? words.map((w) => html`<p>${w}</p>`) : html`<p>自由記入なし</p>`}<small>${who}　開いた記事 ${r.opened.length}本</small></div><button type="button" data-delete="${r.rid}">削除</button></div>`;
      })}`
}</div>`,
  });
}
