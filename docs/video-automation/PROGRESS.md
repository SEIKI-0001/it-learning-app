# Progress

2026-11-23: origin/main 2ec3f00よりcodex/youtube-shorts-automationを作成。
専用worktree: /Users/seikikobayashi/.codex/worktrees/youtube-shorts-automation/it-learning-app
Phase 0完了。共有作業ツリーの.gitignore変更には触れていない。
VOICEVOX localhost:50021は未起動。macOS Kyoko音声とffmpeg利用可能。Gemini課金APIは使用しない。
次: 教材抽出台本のテストと実装。YouTube/Analyticsは独立ファイルで並行実装中。

2026-12-02 再開: 3本のMP4と各quality.jsonを発見。54.080 / 49.387 / 52.331秒、1080x1920、AAC。代表図解フレームを目視し字幕の修正を確認。独立テスト35件成功。前回Node22の全4007件成功は履歴であり、最新main統合後に再実行する。
Phase 1〜5の初期実装は保存済み。残り: 独立メディア検証、運用手順、最新main統合、回帰検査、レビュー、PR。

2026-12-06 再開: origin/main fe5a0d4と同期済み。3本の再生成は前回完走（57.685 / 49.387 / 52.331秒）。今回media.mjsで出典・全WAV・無音・実尺・MP4全デコード・SHAを再検査成功。独立テスト47件、動画typecheck成功。
レビュー修正: live投稿のSHA品質ゲート、出典オブジェクト全体一致、2進数の桁図、ナレーションに対応する強調、字幕/図の重なり検出、A/Bジョブと重複制作防止。検査時にRemotionのゼロ幅メタデータマウントを除外する判断（実描画は検査）。
既存回帰のxGrowthE2Eは固定日付が実日付と重なり当日投稿上限で3件失敗。X本番コードを変更せず、このテスト内だけ2000年の過去期間へ固定して3件成功。全件再検査中。
運用判断: 課金API無し、ローカル音声を検証用に使用。レビュー未了動画の公開は不可。有限の検証済み教材カタログが尽きたら停止。運用手順OPERATIONS.md作成、専用offline CI追加。
2026-12-06 検証追記: 動画専用47件・型検査成功。typecheck/lint成功、全体テストとレンダリングの同時実行でxGrowthCli/xGrowthWeekly/questionQualityにタイムアウトが出たため、生成終了後に並列数を抑えて全件再実行する。成果物はチャットのshorts-artifactsへコピー済み。
