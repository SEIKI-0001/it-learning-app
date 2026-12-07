# 公開ページの技術SEO：修正記録と回帰テスト

2026-10-20 前後から検索表示がほぼ 0 になり、インデックス登録も 765 → 192（2026-11-28）まで減った。
その調査（2026-12-06）で見つかった技術的な欠陥の修正と、再発を止める検査をまとめる。
表示が減った原因そのものは確定していない（Google 側の評価やコンテンツの評価の可能性も残る）。
ここで扱うのは「原因が確定している技術的な欠陥」だけ。

## 見つかった欠陥と修正

| # | 欠陥 | 影響範囲（2026-12-06 本番） | 修正 |
|---|---|---|---|
| P1-1 | title・description・robots・canonical が `<head>` ではなく body 末尾の `<div hidden>` に出る（vinext のストリーミングメタデータ）。描画後も `<head>` へ移らない。URL 検査で「ユーザーが指定した正規 URL: なし」 | 動的な公開ページ 760 件（過去問・英略語・解説・過去問の年度別） | `next.config.ts` の `htmlLimitedBots: /.*/`。すべての UA でメタデータを `<head>` 内に描く（ブラウザと Googlebot の HTML が揃う） |
| P1-2 | 本番 Worker が `it-learning-app-vinext-pilot.kobayasiseiki.workers.dev` でも同じページを 200・index で返す | 全ページ | `wrangler.jsonc` の `workers_dev: false`。加えて、Host が `shikaku-mochit.com` 以外なら `X-Robots-Tag: noindex`（`next.config.ts`） |
| P1-3 | favicon の `<link data-vinext-streamed-icon="/kakomon/2026/27:xxxx:0">` のキーにパスが入り、Google が URL として拾って 404（GSC の 404 は 42 件） | P1-1 と同じ 760 件 | P1-1 で解消（ストリーミングしない描画では、このキーを出さない） |
| P1-4 | sitemap の lastmod が一斉に動く恐れ | — | 既に PR#250 で「本体が変わったページだけ」の日付（`data/seo/page-lastmod.json`）。今回は、時刻を変えても sitemap が同じことを確かめるテストを追加 |
| P1-5 | 特商法・プライバシー・規約に canonical が無く、description が 3 ページ同じ（ルートの文言） | 3 ページ | 各ページに固有の description と canonical |

### 採らなかった案

- **vinext を 1.0.0-beta.9 → 1.4.x に上げる**：ランタイム全体が変わり、影響範囲が大きすぎる。設定 1 行で直るため見送った。別途検証してから上げる。
- **generateMetadata を同期にする**：vinext は「プリレンダーでない動的ページ」で、UA が HTML 制限ボットでない限りメタデータを body 側へ流す。実装が同期かどうかでは決まらないので効果が無い。
- **workers.dev を正規ドメインへリダイレクト**：バージョンのプレビュー URL（`<version>-it-learning-app-vinext-pilot…workers.dev`）も同じ仕組みに乗るため、確認用の環境まで飛ばしてしまう。プレビュー URL は Cloudflare が `X-Robots-Tag: noindex` を付けて返すことを確認済みなので残す。

## 回帰テスト

| どこで | 何を | どれくらい |
|---|---|---|
| `npm test`（`test/seoPublicSurface.test.ts`・`test/seoCanonicalHost.test.ts`・`test/seoPageLastmod.test.ts`） | sitemap が未ログインで読めるページだけ／時刻を変えても同じ／正規ドメイン以外は noindex／workers.dev を止めている／lastmod が本体の指紋と一致 | 1 秒前後 |
| CI の `Quality checks` の最後（`SEO smoke`） | ビルドした Worker を workerd（`wrangler dev --local --local-upstream shikaku-mochit.com`）で動かし、代表 13 URL と robots.txt・sitemap.xml を `scripts/seo/audit-public.mjs` で検査 | 20〜30 秒 |
| `.github/workflows/seo-audit.yml`（毎週月曜 09:30 JST・手動実行も可） | 本番の sitemap 全 URL ＋ 内部リンク | 1〜2 分。結果は Actions の artifact（90 日） |

`scripts/seo/audit-public.mjs` が見るもの（Googlebot スマホ版と通常 Chrome の 2 つの UA で取得）:

- HTTP 200（リダイレクトしない）
- `<head>` 内に title・description・robots・canonical がちょうど 1 つずつ。body 側に重ねて出ていない
- canonical ＝ `https://shikaku-mochit.com` ＋ そのパス
- meta robots・`X-Robots-Tag` に noindex が無い
- favicon が 200。パス入りの icon キーが無い
- 本文（`<main>`）が 150 字以上取れる
- 2 つの UA で title・description・robots・canonical が同じ
- サイト全体：robots.txt に Sitemap 行があり公開パスを塞いでいない／sitemap の URL が正規ドメインのみ・重複なし・クエリなし・ログイン必須パスなし・lastmod が未来でない／title・description の重複なし
- `--all` のときだけ：sitemap 外の内部リンクが 4xx・5xx でない

手元で回すには:

```sh
npm run build:vinext
npx wrangler dev --config dist/server/wrangler.json --port 8799 --local --local-upstream shikaku-mochit.com &
node scripts/seo/audit-public.mjs --base http://127.0.0.1:8799          # 代表URL
node scripts/seo/audit-public.mjs --base http://127.0.0.1:8799 --all    # 全URL
node scripts/seo/audit-public.mjs --base https://shikaku-mochit.com --all --out seo-audit  # 本番
```

`--local-upstream` を付けないと Host が `127.0.0.1` になり、正規ドメイン以外の扱い（noindex）になって検査が落ちる。それが正しい挙動。

## 修正前後（2026-12-06）

全 786 URL の結果は `docs/operations/seo/2026-12-06-prod-before.csv`（本番・修正前）と
`docs/operations/seo/2026-12-06-local-after.csv`（同じコードをローカルの workerd で動かした修正後）。

- 修正前（本番）：問題 7,607 件。`<head>` に canonical が無い 763 URL、メタデータが body 側に出る 760 URL、不正な icon キー 760 URL、description の重複 1 組（法務 3 ページ）
- 修正後（ローカル workerd）：問題 0 件（786 URL ＋ 内部リンク）
- 修正後（Cloudflare 上）：`wrangler versions upload` で本番に切り替えない版（8c398553）を上げ、プレビュー URL で 786 URL を検査。残った指摘は全 URL の `X-Robots-Tag: noindex` だけ（正規ドメイン以外なので期待どおり）。メタデータ・canonical・favicon の問題は 0 件

代表 20 URL：

| URL | GSC（12/6） | 修正前（本番） | 修正後（ローカル workerd） |
|---|---|---|---|
| /lp | 登録済み | OK | OK |
| /words/oss | 登録済み | メタが body・head に canonical 無し・不正 icon キー | OK |
| /kaisetsu/strat-bcp | 登録済み | メタが body・head に canonical 無し・不正 icon キー | OK |
| /kakomon/2022/77 | 登録済み | メタが body・head に canonical 無し・不正 icon キー | OK |
| /kakomon/2026/40 | 登録済み | メタが body・head に canonical 無し・不正 icon キー | OK |
| /kakomon/2026/27 | クロール済み-未登録 | メタが body・head に canonical 無し・不正 icon キー | OK |
| /kakomon/2025/59 | クロール済み-未登録 | メタが body・head に canonical 無し・不正 icon キー | OK |
| /kaisetsu/tech-cloud-models | クロール済み-未登録 | メタが body・head に canonical 無し・不正 icon キー | OK |
| /words/ui | クロール済み-未登録 | メタが body・head に canonical 無し・不正 icon キー | OK |
| /kaisetsu/tech-keys | クロール済み-未登録 | メタが body・head に canonical 無し・不正 icon キー | OK |
| /words/waf | クロール済み-未登録 | メタが body・head に canonical 無し・不正 icon キー | OK |
| /guide/study-time | クロール済み-未登録 | OK | OK |
| /privacy | クロール済み-未登録 | head に canonical 無し | OK |
| /kakomon | クロール済み-未登録 | OK | OK |
| /guide | クロール済み-未登録 | OK | OK |
| /terms | クロール済み-未登録 | head に canonical 無し | OK |
| /words | クロール済み-未登録 | OK | OK |
| /legal/tokusho | クロール済み-未登録 | head に canonical 無し | OK |
| /guide/past-exam-strategy | クロール済み-未登録 | OK | OK |
| /kaisetsu/strat-legal-compliance | クロール済み-未登録 | メタが body・head に canonical 無し・不正 icon キー | OK |

ガイドや `/kakomon` のように修正前から技術的に問題の無いページも未登録になっている。技術的な欠陥だけでは減少を説明できない、という先行調査の見立てと合う。

## 本番反映とロールバック

- 本番は `main` へのマージで Cloudflare Workers Builds が自動デプロイする（`README.md`「Cloudflare 本番デプロイ」）。
- 反映後に `node scripts/seo/audit-public.mjs --base https://shikaku-mochit.com --all --out seo-audit` を回し、問題 0 件を確認する。あわせて `curl -A Googlebot` で workers.dev が 404/無効になったこと、`https://shikaku-mochit.com` が 200 のままであることを確認する。
- ロールバック：
  - すぐ戻す：Cloudflare ダッシュボード → Workers → `it-learning-app-vinext-pilot` → Deployments で直前の版を Rollback（または `npx wrangler rollback <version-id> --name it-learning-app-vinext-pilot`）。
  - コードで戻す：該当 PR を `git revert` して main へ。P1-1・P1-2・P1-5 は別 PR なので個別に戻せる。
  - workers.dev を戻す：`wrangler.jsonc` の `workers_dev` を `true` に戻してデプロイ（ダッシュボードの Settings → Domains & Routes でも切り替えられる）。

## 残っていること

- 旧 Worker `it-learning-app`・`it-learning-app2`（2026-09 のデプロイ）が workers.dev で 2026-09 時点の `/lp` を返している（canonical 無し・index）。本番 Worker とは別のスクリプトなので、このリポジトリからは止められない。不要ならダッシュボードで workers.dev を無効化するか削除する。
- 空の User-Agent に対しては、vinext がメタデータをストリーミングする（vinext の `shouldServeStreamingMetadata` が UA 無しを常に true にする）。検索エンジンは UA を送るので実害は無い。vinext を上げるときに見直す。
- 公開の解説（2 進数、`components/experiences/BinaryExperience.tsx`）から、ログイン必須の `/topics/tech-lan-wan` へのリンクが 1 本ある（未ログインは /login へ 307）。アプリと共用の部品なので今回は触っていない。
