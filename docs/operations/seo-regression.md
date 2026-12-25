# 公開ページの技術SEO：修正記録と回帰テスト

2026-10-20 前後から検索表示がほぼ 0 になり、インデックス登録も 765 → 192（2026-11-28）まで減った。
その調査（2026-12-06）で見つかった技術的な欠陥の修正と、再発を止める検査をまとめる。
表示が減った原因そのものは確定していない（Google 側の評価やコンテンツの評価の可能性も残る）。
ここで扱うのは「原因が確定している技術的な欠陥」だけ。

## 見つかった欠陥と修正

| # | 欠陥 | 影響範囲（2026-12-06 本番） | 修正 |
|---|---|---|---|---|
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

定期実行（GitHub Actions）は `--bot-ua crawler` で回す。GitHub の IP から Googlebot を名乗ると Cloudflare が偽 Googlebot として 403 を返し（2026-12-14 の定期実行は sitemap.xml が 403 で 0 ページしか見られなかった）、Chrome を名乗ると JS チャレンジ（`cf-mitigated: challenge`）になる。`crawler` は検査用ボットを名乗る UA でボット側を取り、Chrome 側がチャレンジを受けたページは問題ではなく「未検査」として数える。`next.config.ts` の `htmlLimitedBots` は全 UA が対象なので、メタデータの出方の検査はボット側だけで足りる。4xx・5xx の指摘に `cf-mitigated` が付いていれば Cloudflare の遮断で、サイトの欠陥ではない。

## 修正前後（2026-12-06）

全 786 URL の結果は `docs/operations/seo/2026-12-06-prod-before.csv`（本番・修正前）と
`docs/operations/seo/2026-12-06-local-after.csv`（同じコードをローカルの workerd で動かした修正後）、
`docs/operations/seo/2026-12-20-prod-after.csv`（本番反映後）。

- 修正前（本番）：問題 7,607 件。`<head>` に canonical が無い 763 URL、メタデータが body 側に出る 760 URL、不正な icon キー 760 URL、description の重複 1 組（法務 3 ページ）
- 修正後（ローカル workerd）：問題 0 件（786 URL ＋ 内部リンク）
- 修正後（Cloudflare 上）：`wrangler versions upload` で本番に切り替えない版（8c398553）を上げ、プレビュー URL で 786 URL を検査。残った指摘は全 URL の `X-Robots-Tag: noindex` だけ（正規ドメイン以外なので期待どおり）。メタデータ・canonical・favicon の問題は 0 件

代表 20 URL：

| URL | GSC（12/6） | 修正前（本番） | 修正後（ローカル workerd） | 修正後（本番 12/20） |
|---|---|---|---|---|
| /lp | 登録済み | OK | OK | OK |
| /words/oss | 登録済み | メタが body・head に canonical 無し・不正 icon キー | OK | OK |
| /kaisetsu/strat-bcp | 登録済み | メタが body・head に canonical 無し・不正 icon キー | OK | OK |
| /kakomon/2022/77 | 登録済み | メタが body・head に canonical 無し・不正 icon キー | OK | OK |
| /kakomon/2026/40 | 登録済み | メタが body・head に canonical 無し・不正 icon キー | OK | OK |
| /kakomon/2026/27 | クロール済み-未登録 | メタが body・head に canonical 無し・不正 icon キー | OK | OK |
| /kakomon/2025/59 | クロール済み-未登録 | メタが body・head に canonical 無し・不正 icon キー | OK | OK |
| /kaisetsu/tech-cloud-models | クロール済み-未登録 | メタが body・head に canonical 無し・不正 icon キー | OK | OK |
| /words/ui | クロール済み-未登録 | メタが body・head に canonical 無し・不正 icon キー | OK | OK |
| /kaisetsu/tech-keys | クロール済み-未登録 | メタが body・head に canonical 無し・不正 icon キー | OK | OK |
| /words/waf | クロール済み-未登録 | メタが body・head に canonical 無し・不正 icon キー | OK | OK |
| /guide/study-time | クロール済み-未登録 | OK | OK | OK |
| /privacy | クロール済み-未登録 | head に canonical 無し | OK | OK |
| /kakomon | クロール済み-未登録 | OK | OK | OK |
| /guide | クロール済み-未登録 | OK | OK | OK |
| /terms | クロール済み-未登録 | head に canonical 無し | OK | OK |
| /words | クロール済み-未登録 | OK | OK | OK |
| /legal/tokusho | クロール済み-未登録 | head に canonical 無し | OK | OK |
| /guide/past-exam-strategy | クロール済み-未登録 | OK | OK | OK |
| /kaisetsu/strat-legal-compliance | クロール済み-未登録 | メタが body・head に canonical 無し・不正 icon キー | OK | OK |

ガイドや `/kakomon` のように修正前から技術的に問題の無いページも未登録になっている。技術的な欠陥だけでは減少を説明できない、という先行調査の見立てと合う。

## 本番反映後の検証（2026-12-08〜12-20）

- #270〜#273 は 2026-12-07 23:08〜23:09 UTC にマージ。Workers Builds が 23:18 UTC に版 `1e4bda88` を 100% で反映。
- 反映直後（23:18 UTC）の全 URL 検査：786 URL・問題 0 件。workers.dev（`it-learning-app-vinext-pilot.kobayasiseiki.workers.dev`）は 404、`shikaku-mochit.com` は 200、`/favicon.ico`・`/robots.txt`・`/sitemap.xml` は 200。
- Googlebot UA で `<head>` に title と自分自身を指す canonical が出ることを確認（例 `/kaisetsu/tech-iot`）。
- **ただし直後の2回目（23:20 UTC）は 79 URL が 503**（`/kakomon`・`/words`・一部 `/kaisetsu`・`/lp/try`）。`wrangler tail` の outcome は `exceededCpu`（`cpuTime: 10`）。下の「Worker の CPU 時間上限」を参照。
- 2026-12-20 の全 URL 検査（手元・2回続けて）：786 URL・問題 0 件。503 は出ていない。

## Worker の CPU 時間上限（未解決・要判断）

- 本番 Worker は 1 リクエストあたり CPU 10ms で打ち切られている（Workers Free の上限）。一方、正常に返ったページの `cpuTime` は 15〜17ms（`/lp`・`/words/oss`・`/kakomon/2025?cb=1`）。つまり公開ページの描画はふだんから上限を超えており、Cloudflare が超過を見逃すかどうかで 200 と 503（本文なし）が分かれる。
- 2026-12-08 は特定の URL だけが毎回 503 になり、同じページにクエリを付ける（`?cb=1`）と 200 だった。版のプレビュー URL でも 200。コードの差ではなく、Cloudflare 側の打ち切りの掛かり方による。
- #270 の前（2026-12-06、版 `98603dd3`）の全 URL 検査は全て 200、反映直後も全て 200 だったので、#270 で CPU が増えたという証拠は無い。
- Googlebot がこの 503 をどれだけ受けているかは未確認（Cloudflare のアナリティクスで outcome 別・日別の件数を見れば分かる）。503 が続くと Google はクロールを減らし、長引けば登録を外すので、10 月以降の登録減の一因である可能性がある。
- 対応案：Workers Paid（月 5 ドル〜、既定の CPU 上限 30 秒）に上げるのが確実。描画を 10ms 未満に削るのは React の SSR では現実的でない。

## 本番反映とロールバック

- 本番は `main` へのマージで Cloudflare Workers Builds が自動デプロイする（`README.md`「Cloudflare 本番デプロイ」）。
- 反映後に `node scripts/seo/audit-public.mjs --base https://shikaku-mochit.com --all --out seo-audit` を回し、問題 0 件を確認する。あわせて `curl -A Googlebot` で workers.dev が 404/無効になったこと、`https://shikaku-mochit.com` が 200 のままであることを確認する。
- ロールバック：
  - すぐ戻す：Cloudflare ダッシュボード → Workers → `it-learning-app-vinext-pilot` → Deployments で直前の版を Rollback（または `npx wrangler rollback <version-id> --name it-learning-app-vinext-pilot`）。
  - コードで戻す：該当 PR を `git revert` して main へ。P1-1・P1-2・P1-5 は別 PR なので個別に戻せる。
  - workers.dev を戻す：`wrangler.jsonc` の `workers_dev` を `true` に戻してデプロイ（ダッシュボードの Settings → Domains & Routes でも切り替えられる）。

## 対応済み：旧 Worker の停止（2026-12-25）

- 旧 Worker `it-learning-app`・`it-learning-app2`（2026-09 のデプロイ）が workers.dev で 2026-09 時点の `/lp` を返していた（canonical 無し・index）。Cloudflare 側で両方の workers.dev とプレビュー URL を無効にした（API で設定を確認済み。URL を開いての確認は未実施）。
- `it-learning-app2` は main への push のたびに Workers Builds が失敗していた。`npm run build`（Next.js）の後に `npx wrangler deploy` を実行する古い設定のままで、`wrangler.jsonc` の `main`（`vinext/server/fetch-handler`）が見つからないため。ビルドトリガーを削除し、Git 連携を外した。`it-learning-app` は 2026-09-15 に同じ理由で解除済み（`cloudflare-vinext-pilot.md`）。
- Worker 自体は削除していない。本番 `it-learning-app-vinext-pilot` のビルド設定とドメインは変更していない。
- 戻すとき：各 Worker の「ドメイン」タブで workers.dev を有効にする。Git 連携は Settings → Builds で再接続する。ただし上のコマンドのままでは再び失敗する。

## 残っていること

- Worker の CPU 時間上限で公開ページが 503 になることがある（上の「Worker の CPU 時間上限」）。プランの判断が要る。
- 空の User-Agent に対しては、vinext がメタデータをストリーミングする（vinext の `shouldServeStreamingMetadata` が UA 無しを常に true にする）。検索エンジンは UA を送るので実害は無い。vinext を上げるときに見直す。
- 公開の解説（2 進数、`components/experiences/BinaryExperience.tsx`）から、ログイン必須の `/topics/tech-lan-wan` へのリンクが 1 本ある（未ログインは /login へ 307）。アプリと共用の部品なので今回は触っていない。
