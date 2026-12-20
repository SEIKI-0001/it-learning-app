# Shorts 運用手順

## 実行環境と範囲
Node 22、ffmpeg/ffprobe、macOS日本語音声Kyoko（またはローカルVOICEVOX）、Remotion用Chromeが必要。
リポジトリ直下と動画プロジェクトの両方で `npm ci` を実行する。動画プロジェクトはアプリ本体のNext.jsビルドから分離されている。

```sh
npm ci
npm ci --prefix video/shorts
npm test --prefix video/shorts
npm run typecheck --prefix video/shorts
node video/shorts/run.mjs
node video/shorts/lib/media.mjs
```

`run.mjs` は教材のASTを読み、3テーマの台本・絵コンテを生成し、行単位のTTS→実測タイムライン→1080×1920 MP4→VTT→代表PNG→検証結果→メタデータを出力する。出力は `video/shorts/out/<topic>/`、音声は `public/<topic>/`。生成物・秘密状態はGit対象外。既存LPの自作BGM合成スクリプトとtutorialのテーマを利用する。Geminiは呼ばない。

1テーマのみ: `node video/shorts/run.mjs tech-network-address A`
冒頭B: `node video/shorts/run.mjs tech-network-address B`（出力は `tech-network-address-b`）。Aは定義、Bは問いかけ。対応教材は3テーマのみ。教材追加は出典・図解・読み辞書・尺の試験を追加してレビューする。
VOICEVOXは `SHORTS_TTS=voicevox VOICEVOX_SPEAKER=3 node video/shorts/run.mjs`。localhostのみ接続する。話者の利用規約・クレジットは公開前に確認する。macOS音声版も公開利用権利は未承認の検証用成果物である。

## 品質ゲート
- 教材本文・出典パス/ID/SHA256・絵コンテが正規生成結果と一致すること。
- 実測WAV長から字幕・動画を同じフレーム数で生成。各WAVの無音、タイムライン重複、文字量、未知英字を拒否。
- レンダリング時に文字の画面外・図解と字幕の重なりをDOM座標で検査。
- ffmpeg全デコード、1080×1920、45〜90秒、音声ストリームと非無音を確認。
- quality.jsonにMP4のSHA256を記録。実アップロードはこのハッシュと合致する合格レポート必須。
- `review_required` は公開可能という意味ではない。教材の意味的正確性・実際の読み・権利・視覚的可読性は担当者が確認する。辞書と教材一致だけで誤読や事実を完全に自動判定したとは扱わない。

代表フレームはhook/diagram/summary.png。字幕の同期は文単位であり単語単位の強制アラインメントではない。外部教材・過去問画像は転載しない。自作教材の説明と自作図だけを使う。

## 投稿と認証
[YOUTUBE.md](YOUTUBE.md) のOAuth・private・再開手順を参照。デフォルトはモック。

```sh
node video/shorts/lib/youtube.mjs upload \
 --file video/shorts/out/tech-network-address/short.mp4 \
 --title 'IPアドレスとDNS | ITパスポート' \
 --state-dir video/shorts/state/youtube
```

本物のアップロードはチャンネル所有者の明示承認後のみ。`--approve-live` と環境変数の二重ゲートに加え `--quality-file` が必要。公開するAPIは存在しない。public/unlistedは拒否する。title/description/tagsは生成metadata.jsonを利用する。OAuthトークン/再開URL/認証コードをログ・Git・PRへ貼らない。

途中失敗は保存したセッションを照会して再開する。完了不明・セッション失効時は新規投稿せずStudioで照合する。クラッシュでlockが残った場合、稼働中プロセスが無いことを確認した担当者だけが該当lockを削除する。履歴を消して重複防止を回避しない。

## 成果収集・毎週の改善
[ANALYTICS.md](ANALYTICS.md) に指標仕様・入力例がある。通常の再生数とengagedViewsを別に保存。欠測はnull。少数・不揃いな観測から因果関係や勝者を断定しない。

承認後に、公開済み/承認済みの実動画IDとテーマ/構成/冒頭/尺を持つmanifestを用意する。

```sh
YOUTUBE_LIVE_READ_APPROVED=yes node video/shorts/lib/collection.mjs \
 manifest.local.json video/shorts/state/reports --approve-live-read
```

`YOUTUBE_ACCESS_TOKEN` を安全に環境から渡す。manifest: `{weekStart,weekEnd,videos:[{videoId,topic,hook,format,durationSeconds,experimentId,variant}],attribution:{siteVisitors,signups}}`。期間は7日間。収集は読み取りAPIだけで、snapshots.json・週次JSON/Markdown・実験履歴を保存する。認証・権限失敗は欠測として残す。
サイト流入は既存の `utm_source=youtube&utm_medium=shorts&utm_campaign=yt-<assetId>` で識別する。現行サイトの登録attributionに合わせ、utm_contentは使わない。訪問/登録の集計値は既存分析から手動で入力し、本番DBをこのCLIから変更しない。Shorts概要欄のURLが常にクリック可能とは想定しない。チャンネルプロフィール等の導線を担当者が設定する。

## 安全な自動運転入口

```sh
SHORTS_WEEKLY_INPUT=video/shorts/state/reports/2026-11-23-snapshots.json \
 node video/shorts/cycle.mjs
```

週次入力が無い場合は環境変数を省略。レポート生成→次の冒頭A/B案→未制作のテーマ/冒頭選定→動画生成→品質検査→**モック投稿のみ**→履歴保存を実行する。6通りの承認済み教材/冒頭を使い切ると `catalog_exhausted` で停止し、同じ動画を無制限に再制作しない。固定72時間で比較する実験の最終評価は担当者が行う。
ローカルのスケジューラからこのコマンドを定期実行できるが、今回スケジュールは有効化しない。稼働ホスト・頻度・保存容量・VOICEVOX運転と公開権利を決めてから設定する。停止はスケジューラ無効化。実投稿をcycleへ自動接続する変更は別途レビューする。

## 本番開始に必要な承認
1. 教材・音声・図解・BGMの公開権利、ナレーション読み、代表フレームの確認。
2. 所有YouTubeチャンネル、Google OAuthクライアント、Data/Analytics APIスコープ、割当/クォータの設定。
3. 最初のprivate実アップロードの承認とStudioでの再生確認。
4. 個別の公開承認（本実装は公開操作を提供しない）。
5. 運転ホスト・実行頻度・データ保存方針とサイト流入集計の権限。

## 障害復旧と再開
PROGRESS.mdを読み、現在のブランチと成果物を確認。共有作業ツリーをswitch/stashしない。
source_changedなら教材変更を確認して再生成。durationなら台本を根拠付きで編集/読み速度を調整し再生成。silent_audioなら音声エンジン確認。画面外/重なりならレイアウト修正後再生成。品質失敗した古いMP4はアップロードしない。APIが未設定でも独立テストとモック投稿を実行可能。

## Story edition（2026-12-20）
通常の `node video/shorts/run.mjs` は物語版3本とVOICEVOX四国めたんを使用する。
localhost:50021でVOICEVOX Engineを起動してから実行。モデルをダウンロードするのは初回だけ。起動・インストールは自動で行わず、エンジンがなければ停止する。課金APIやMac音声へのフォールバックはない。
出力は `out/story-<topicId>/`。旧版は `SHORTS_EDITION=classic SHORTS_TTS=macos node video/shorts/run.mjs` と明示する。
`cycle.mjs` も版ごとに制作履歴を分離し、モック投稿だけを行う。
音声規約: https://voicevox.hiroshiba.jp/term/ 、https://zunko.jp/con_ongen_kiyaku.html （2026-12-20確認）。動画・概要欄に `VOICEVOX:四国めたん`。キャラクター画像は使用していない。
実公開前に音声、表現、利用目的と規約の適合を確認する。今回の動画はサービス誘導なしの一般的な仕組みの解説。

## 寸法資料に基づく3Dパイロット
`node video/physical/run.mjs`（Blender 5.x/ffmpeg/VOICEVOXが必要）。台帳に固定したCC0照明素材だけ取得し、Blenderでモデル・分解映像・寄りの画を作り、既存Remotionで字幕と音声を合成する。詳細は `video/physical/README.md` と `PHYSICAL-3D.md`。
通常の3テーマ制作は引き続きstory版。3Dパイロットを自動投稿サイクルへ直接つながない。機械検査と技術者/学習者による品質確認を分離し、簡略化した接続口や部品配置を精密な製造CADとして扱わない。
