# LP（/lp）の3案くらべ

`/lp` を開いた人に、3つのデザインを同じ割合で出し分け、その後の行動を比べる。

| 案 | 見た目 | 中身 |
| --- | --- | --- |
| A 赤ペンノート | 方眼ノートに赤ペン | `app/lp/v/a` |
| B モチットと一緒 | 相棒が話しかける | `app/lp/v/b` |
| C 合格路線図 | 試験日から逆算した路線図 | `app/lp/v/c` |

料金・収録数・FAQ・構造化データは `app/lp/content.ts` を3案と従来の LP が共有する。

## 仕組み

- `proxy.ts` が初回に案を選び、Cookie `fq_lp`（90日）で固定する。URL は `/lp` のまま、`/lp/v/{a,b,c}` の中身を出す。
- 3案とも正規URLは `/lp`。title・description・構造化データも `/lp` と同じ。
- 案を見たとき、`public_funnel_events` に `view`（placement=`lp_ab_a|b|c`、ref_path=`/lp`）を1件足す。migration は不要。
  ref_path があるので、集客分析の「訪問」（ref_path が無い view）は増えない。
- ボタンの置き場所は `lp_top_start` / `lp_hero_try` / `lp_hero_start` / `lp_sim_try` / `lp_last_try` / `lp_last_start`。
- 案・行動ともアカウントとは結びつけない。

## 見方

- 結果: `/admin/lp-experiment`（管理画面の「LPの3案くらべ」）
- 各案を直接見る: `/lp/v/a`・`/lp/v/b`・`/lp/v/c`（結果の人数には入らない）

最初に見た案ごとに、見たあとの体験開始・ログイン開始・初回設定の完了を人数で数える。
主に見るのは「初回設定まで完了」。運営の端末は `ACQUISITION_EXCLUDED_VISITOR_IDS` で除く。

## いつ決めるか

登録率 5% と 10% の差を見分けるのに、1案あたり約435人（3案で約1,300人）要る。
2026-12-24 時点の `/lp` は直近28日で13人なので、今の訪問数では差を判定できない。
人数が届くまでは、割合の差で勝敗を決めない。先に `/lp` へ来る人を増やすか、
実際に使ってもらった感想で選ぶほうが早い。

## やめる・決める

- 止める: `lib/growth/lpExperiment.ts` の `LP_EXPERIMENT_ENABLED` を `false` にする。全員に従来の `app/lp/page.tsx` が出る。
- 1案に決める: その案を `app/lp/page.tsx` に移し、`app/lp/v`・`lpExperiment*`・管理画面・`proxy.ts` の分岐を消す。

## 文言を変えるとき

書体は使う文字だけを同梱している（`app/lp/v/fonts`）。文字が足りないと `test/lpVariantFonts.test.tsx` が落ちるので、
出た文字を `chars.json` に足して `node scripts/build-lp-fonts.mjs` を実行する。
