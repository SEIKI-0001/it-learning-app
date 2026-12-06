# YouTube 非公開アップロード

このモジュールは `video/shorts/lib/youtube.mjs`。Node.js の標準機能だけを使い、インポート時には何もしません。通常はモックで動きます。実 API・OAuth のトークン交換・アップロードは今回実行していません。

## モックで確認

```sh
node video/shorts/lib/youtube.mjs upload \
  --file /absolute/path/short.mp4 \
  --title 'IT用語を60秒で学ぶ' \
  --description '学習用の短い解説' \
  --tags 'IT,基本情報,学習' \
  --mode mock
node --test video/shorts/tests/youtube.test.mjs
```

モックは通信を行わず、`mock-...` の動画 ID と `privacyStatus: private` を返します。同じ動画のバイト列を再実行すると `duplicate: true` になり、新しい動画を作りません。ファイル名やタイトルを変更しても同一内容として扱います。

## 保存先と投稿履歴

既定の保存先は `~/.local/state/it-learning-shorts/youtube/`。`--state-dir /absolute/private/path` で変更できます。リポジトリ外の専用ディレクトリを指定し、履歴を継続して使ってください。履歴を消す、別の保存先を使う、別マシンで独立した履歴を使う場合は二重投稿を防げません。

- `mock/history.json` と `live/history.json` は完全に別管理です。
- 履歴キーは動画全体の SHA-256。状態、サイズ、時刻、成功時の動画 ID を保存します。
- 進行中のセッション URL は認証情報に準じて扱い、権限 `0600` の履歴ファイル内だけに保存します。成功時に削除します。返り値・ログには出しません。
- ディレクトリは `0700`、JSON は `0600`。一時ファイルの同期、rename、ディレクトリ同期で原子的に保存します。
- 名前空間ごとの `upload.lock` を排他的に作り、同時実行を拒否します。異常終了で残った場合、自動削除しません。稼働中のプロセスがないことを確認してから手動で復旧してください。

YouTube アカウントごとの自動判別はありません。チャンネルごとに専用の状態ディレクトリと OAuth 認証情報を使ってください。同じ状態ディレクトリでアカウントを切り替えると既存履歴が優先されます。

## OAuth 準備（実接続を承認した後）

Google Cloud 側で YouTube Data API v3 と OAuth クライアントを設定し、許可済みリダイレクト URI を登録してください。既定スコープは `youtube.upload` のみです。分析指標も取得する場合は `oauth-start --include-analytics` を使い、`yt-analytics.readonly` と `youtube.readonly` を追加して認可してください。既存のアップロード用トークンから切り替える場合は同意を取り直します。Google の同意画面やアプリ審査は別途必要な場合があります。

秘密値はシェル履歴や Git に残さず、秘密管理ツールから環境変数に設定してください。

| 環境変数 | 用途 |
| --- | --- |
| `YOUTUBE_CLIENT_ID` | OAuth クライアント ID |
| `YOUTUBE_CLIENT_SECRET` | OAuth クライアント秘密値（クライアント種別に応じて設定） |
| `YOUTUBE_REDIRECT_URI` | 登録した HTTPS または localhost/127.0.0.1 の HTTP リダイレクト URI |
| `YOUTUBE_OAUTH_CODE` | リダイレクト応答の認可コード（交換時のみ） |
| `YOUTUBE_OAUTH_STATE` | リダイレクト応答の state（交換時のみ） |
| `YOUTUBE_LIVE_UPLOAD_APPROVED=yes` | 実ネットワーク処理を許可する第1のゲート |
| `YOUTUBE_ACCESS_TOKEN` | 任意。保存済み OAuth トークンの代わりに使うアクセストークン |

```sh
node video/shorts/lib/youtube.mjs oauth-start
```

これは通信せず、ランダムな state と S256 PKCE を作り、`live/oauth-pending.json` に秘密の verifier を保存して認可 URL を表示します。URL をブラウザで開き、同意後のリダイレクト応答から code と state を環境変数に渡します。ローカル HTTP コールバックサーバーは付属していません。登録先で応答を受け取れるようにしてください。

```sh
node video/shorts/lib/youtube.mjs oauth-exchange --approve-live
node video/shorts/lib/youtube.mjs oauth-refresh --approve-live
```

交換は保存した state を照合し、PKCE verifier を送信します。pending は10分で失効します。トークンは `live/oauth-tokens.json` に `0600` で保存し、標準出力には出しません。refresh は既存の refresh token を保持して更新します。アクセストークンが失効した場合は `oauth-refresh` を先に実行してください。API 呼び出し時の自動更新・自動リトライは行いません。

## 実アップロード（別途、実行承認がある場合のみ）

環境変数の承認に加え、コマンドごとに `--approve-live` が必要です。`--mode live` を指定しない限りモックです。認証情報があるだけでは実行しません。

```sh
node video/shorts/lib/youtube.mjs upload \
  --file /absolute/path/short.mp4 \
  --title 'IT用語を60秒で学ぶ' \
  --description '学習用の短い解説' \
  --tags 'IT,基本情報,学習' \
  --quality-file /absolute/path/quality.json \
  --mode live --approve-live
```

実アップロードには `--quality-file`（APIでは `qualityFile`）が必須です。動画検証ツールが生成した JSON の `automatedChecks` が `passed` であり、`mediaSha256` が送信する動画の SHA-256 と完全一致することを、通信・投稿履歴の変更前に確認します。レポートの欠落、不正なJSON、検証失敗、動画の変更で無効になったレポートは拒否します。動画を作り直したら品質検証も実行し直してください。モックには品質レポートは不要です。

`reviewRequired` の項目が残っていても非公開アップロードは可能です。この自動検証は人による内容・音声・字幕の確認を代替せず、公開を許可するものではありません。

メタデータの公開範囲は常に `private`。公開・限定公開・予約公開への変更機能はありません。教育カテゴリ（27）、子ども向けではない設定を送ります。この設定が対象コンテンツに適切か事前確認してください。公開操作は YouTube Studio で別途判断します。

`--tags` はカンマ区切りです。APIの `tags` は文字列配列で、空タグは不可、区切りと空白を含むタグの引用符を含め合計500文字以下にします。

動画は MP4、空でない256 MiB以下を想定しています。ハッシュ計算から送信まで同一のバイト列を保証するため、一度メモリに読み込みます。CLI は MP4 のコーデック・尺・画面比率を検証しないため、動画生成側の検証を済ませてください。YouTube側の処理完了やShortsへの分類はこのアップロード成功とは別です。

## 中断からの再開と曖昧な完了

同じファイル・状態ディレクトリで再実行してください。再開時は最初にセッションへ `Content-Range: bytes */TOTAL` を送って状態を確認します。

- 完了応答と動画 ID を得た場合、履歴を成功に更新して再送しません。
- `308` と Range を得た場合、サーバーが受信済みと答えた位置の次から送ります。
- セッション開始前にも履歴を書きます。開始応答が失われセッション URL が分からない場合、新規セッションを自動作成しません。
- `404` / `410`、完了応答の ID 欠落、矛盾する Range は自動再投稿せず停止します。YouTube Studio で既存動画を確認し、履歴をバックアップして人が整合性を回復してください。特に「動画を見つけた」場合はその ID を対応する履歴エントリに `videoId` として記録し、`status` を `completed` にして保存してください。安易な履歴削除は二重投稿の原因になります。

通信は既定30秒で打ち切り、HTTPリダイレクトを拒否します。アップロード先は公式ドキュメントに掲載された `https://www.googleapis.com/upload/youtube/v3/videos` のセッション URL だけを許可します。ホスト・パス・userinfo・ポート等を検査し、第三者へトークンを送りません。エラーには上流応答本文・トークン・セッション URL を含めません。

## プログラムから使う

`createOAuthRequest`、`exchangeAuthorizationCode`、`refreshAccessToken`、`uploadPrivateVideo`、`runYouTubeCli`、`DEFAULT_STATE_DIR` を export しています。`createOAuthRequest({ includeAnalytics: true })` は分析用の読み取りスコープも含めます。`uploadPrivateVideo({ tags: ['IT', '学習'] })` でタグを設定できます。ネットワーク関数は `fetchImpl` と `timeoutMs` を注入できます。実処理には `approveLive: true` と `env.YOUTUBE_LIVE_UPLOAD_APPROVED === 'yes'` が両方必要です。`uploadPrivateVideo` は既定 `mode: 'mock'`。任意の `privacyStatus: 'public'` / `'unlisted'` は拒否します。

テストでは偽の fetch と一時ディレクトリを使い、OAuth state/PKCE、承認ゲート、非公開固定、SHA重複防止、名前空間分離、ロック、中断・完了照会・部分再開、セッション拒否、タイムアウト、秘密値のエラー抑制を確認します。実アカウントへの接続、実動画投稿、Google側の処理成功は未検証です。

公式仕様: [再開可能アップロード](https://developers.google.com/youtube/data/guides/using_resumable_upload_protocol)、[OAuth 2.0](https://developers.google.com/identity/protocols/oauth2/web-server)。

分析の認可要件: [YouTube Analytics reports.query](https://developers.google.com/youtube/analytics/reference/reports/query)。
