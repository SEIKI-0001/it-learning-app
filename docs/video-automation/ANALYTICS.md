# YouTube Shorts: Analytics / PDCA

実装: `video/shorts/lib/analytics.mjs`。ネットワーク・DBを使わず、まず JSON import で運用する。自動公開、広告出稿、課金 API、DB mutation は含まない。

## API の確認結果（2026-11-23）

| 取得元 | 実装で取得する値 | 制約 |
| --- | --- | --- |
| Data API `videos.list(part=statistics)` | 累計 views / likes / comments | 期間値ではない。1 call = 1 quota unit。[公式仕様](https://developers.google.com/youtube/v3/docs/videos/list) |
| Analytics 基本レポート | views, engagedViews, estimatedMinutesWatched, averageViewDuration, averageViewPercentage | channel==MINE、video filter、期間指定。[レポート仕様](https://developers.google.com/youtube/analytics/channel_reports) |
| Analytics retention | elapsedVideoTimeRatio ごとの audienceWatchRatio / relativeRetentionPerformance | video は1件限定。基本集計とは別 request。[公式 retention 仕様](https://developers.google.com/youtube/analytics/channel_reports#audience-retention) |

`averageViewDuration` は秒、`averageViewPercentage` は平均視聴割合。`engagedViews` と `views` は異なる指標なので混ぜない。retention の `audienceWatchRatio` は再視聴を含み得るため100%へ丸めない。最終点の維持率を「完走した人数」とみなさない。[指標定義](https://developers.google.com/youtube/analytics/metrics)

API は要求した終了日まで必ず揃うとは限らず、全指標が利用可能な最終日まで返す。今回の集計レスポンスから「確定済み期間」は判定できない。数日遅れで再取得し、比較時点を揃える。OAuth は `yt-analytics.readonly` と、現在の仕様冒頭に記載された `youtube.readonly` を確認する。[reports.query](https://developers.google.com/youtube/analytics/reference/reports/query)

Studio の表示項目すべてを API で取れるとは仮定しない。Shorts feed の swipe-away / stayed-to-watch、外部リンククリック数、任意の CTR はこの実装では収集しない。取得不可、未許可、空行、未返却は `null`。ゼロとは区別する。403 等は source/status のみ保存し、レスポンス本文や token を出力しない。

## 読み取り関数

```js
import { collectYouTubeMetrics } from './video/shorts/lib/analytics.mjs';
const measurement = await collectYouTubeMetrics({
  videoId: 'abcdefghijk',
  startDate: '2026-11-01', endDate: '2026-11-07',
  accessToken: tokenFromApprovedLocalCredentialFlow,
  liveReadApproved: true,
});
```

これは実行例の形のみ。実 token の読み込み・OAuth認可・実 request は今回行っていない。承認の既定値は false、環境変数から勝手に有効化しない。ユーザーが実読み取りを承認した後に呼出元で true を渡す。1動画で GET 3回、redirect禁止、各30秒 timeout、再試行なし。token refresh / API enabled / channel owner / quota の確認は呼出元の責務。`fetchImpl` を注入可能で tests はすべて模擬レスポンス。

返り値: `{videoId,startDate,endDate,measuredAt,lifetime,metrics,retention,errors}`。`lifetime` は週次集計に入れない。期間メトリクスがないとき累計値で代用しない。動画ごとの topic / hook / format / durationSeconds は制作台帳と結合して付与する。

## ローカル週次レポート

```sh
node video/shorts/lib/analytics.mjs report --input /tmp/youtube-week.json --output /tmp/youtube-reports
node --test video/shorts/tests/analytics.test.mjs
```

入力例（架空の測定値）:

```json
{
  "weekStart": "2026-11-01",
  "weekEnd": "2026-11-07",
  "videos": [{
    "videoId": "abcdefghijk",
    "topic": "network",
    "hook": "question",
    "format": "quiz",
    "durationSeconds": 30,
    "startDate": "2026-11-01",
    "endDate": "2026-11-07",
    "metrics": {"views": 100, "engagedViews": 60, "averageViewPercentage": 75}
  }],
  "attribution": {"siteVisitors": null, "signups": null}
}
```

開始日から7日間、動画ごとの測定期間一致、videoId重複なしを必須にする。尺は 0–15 / 16–30 / 31–45 / 46–60 / 61秒以上。各軸について件数、値がある動画数、再生数合計、動画当たり平均、動画単位の平均視聴割合を表示する。視聴割合の単純平均はチャンネル全体の加重平均ではない。欠損除外後の件数を coverage に残す。

出力: `<weekStart>.json`, `<weekStart>.md`, `history.json`。同週の再実行は同じ記録を更新し、実験を重複作成しない。history JSON は atomic rename、ディレクトリ lock により同時 writer を拒否する。途中終了で `.report.lock` が残る場合、実行中プロセスがないことを確認して手動削除する。ローカル分析ファイルのみ。個人ID・メール・token は入力しない。

## PDCA と実験の継続

X Growth の既存ポリシーと同じく、主変数は1つ、欠損は null、割付は記録する。初期提案は definition-first 対 question-first の hook 比較。主指標 `averageViewPercentage`、各群14動画、28日を運用上の最低基準とする。これは有意差の保証ではない。

- **Plan**: 題材・形式・尺・時刻・CTA を揃え、冒頭だけ変更する仮説を保存。
- **Do**: 提案をレビュー後、制作台帳へ `experimentId` / `variant`（A/B）を記録。次回レポート入力の動画行にも渡す。割付の少ない群を次候補として提示する。投稿・生成はこのモジュールから行わない。
- **Check**: 週次比較で異常と欠損を確認。各動画の公開後72時間など同じ経過時間の観測を別途保管して実験判断に使う。週次合計は動画の公開後経過時間が揃わず、そのまま勝者判定には使えない。
- **Act**: 少標本は `insufficient_data`。2 hook 群に各14件の有効値があっても `descriptive_only`。原因・有意差・勝者を自動断定しない。別題材で再現を確認してから採用する。

`history.json` は experiment ID、仮説、主変数、最低件数、制約、policyVersion、assignments、次候補を保持する。実験は proposed/running の間継続し、週が変わっても作り直さない。同一動画のvariant変更は拒否する。終了時は手動レビューで status を completed にし、判定理由と同経過時間の測定を運用台帳へ残す。週次 JSON は結果記録として残る。自動的な勝者採用、探索比率変更、複数変数の最適化は未実装。

## サイト流入・登録との接続

既存の `lib/growth/attributionCookie.ts` は first-touch の `utm_source` / `utm_medium` / `utm_campaign` / `ref` を保持する。`utm_content` は対応していない。`buildTrackingUrl(baseUrl, contentId)` は `utm_source=youtube&utm_medium=shorts&utm_campaign=yt-<contentId>` を生成する。campaign は lowercase、英数・`.`・`_`・`-`、64文字以内。投稿IDとcampaignを制作台帳で対応させる。

`lib/growth/attribution.ts` は新規登録時に signup_attributions へ記録する既存経路。今回ここを変更せず、DBアクセスも追加しない。現在の分析モジュールには YouTube 向け訪問者抽出RPCはない。管理者が同期間・同campaign群の集計済み siteVisitors / signups を既存分析から手動 export し、上の attribution に入れる。利用できなければ null のままにする。

プロフィール共通リンクは投稿別の流入を断定できない。固有campaignの実際に遷移できる導線だけ投稿別に集計する。クリックしにくい Shorts 内リンクの効果を期待値として数値化しない。first-touch は再訪・別端末・Cookie制約で取りこぼす。visits/views は異なる計測系の参考比率で、YouTube CTRではない。signups/visitors は分母0なら null。個人単位の情報は import しない。
