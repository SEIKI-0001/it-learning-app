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

2026-12-06 最終検証:
- npm run typecheck成功、npm run lint成功（既存警告2件）。Node22で npm test -- --maxWorkers=2: 370ファイル/4091テスト成功。レンダリングと同時の初回は3件タイムアウト、分離した再検査は全件成功。
- node --test video/shorts/tests/*.test.mjs: 47件成功。動画typecheck成功。
- 3本の実MP4検査成功。モックprivate投稿と同一ファイル再投稿のduplicate判定を3本で確認。evidence/に結果保存。
- 空の週次入力から insufficient_data レポート→実験案→A動画制作→品質検査→モック投稿→production.json保存が完走。実APIは未使用。
- 独立レビュー指摘を修正済み。発音/意味/権利はreview_requiredを維持し、完全自動保証とは報告しない。
- PR: https://github.com/SEIKI-0001/it-learning-app/pull/269 。最終CI後にマージ予定。
- 生成動画・VTT・台本・PNGは /Users/seikikobayashi/.codex/visualizations/2026/11/23/01a2087a-ee09-7d90-af2e-8461c4882659/shorts-artifacts に退避済み。

2026-12-20 FB改訂: origin/main a3d5af4からcodex/shorts-story-v2を分岐。
教材朗読中心の旧版から、好奇心・物語・動く模型を中心に改訂。四国めたん（VOICEVOX Engine 0.26.2、speaker 2）をローカル生成。サービスCTAを除外。出典/品質/privateゲートは維持。専用テスト49件・動画型検査成功。3本生成と視覚検証を進行中。
- 全体回帰371ファイル/4096件成功（Node22、maxWorkers=2）。typecheck/lint成功（既存警告2件）。動画専用50件・動画型検査成功。
- 代表フレームの確認で、DNS案内後の通信は利用者からサイトへ直接向かう経路に修正。SVGテキスト検査はSVGのclientWidthをHTMLと同一視しないよう修正し、境界矩形で検査。冒頭で答えを見せないよう値札の点灯を遅らせた。
- 最終MP4: 55.552 / 56.853 / 59.264秒。全て1080×1920/AAC、全デコード・非無音・出典・実尺検査成功。3本モックprivate投稿とduplicate=trueを確認。evidence/story-*.json保存。
- 成果物: /Users/seikikobayashi/.codex/visualizations/2026/11/23/01a2087a-ee09-7d90-af2e-8461c4882659/shorts-story-v2 。動画・字幕・台本・代表PNG・品質結果を保存。
- 主観的な面白さ/自然さ、実視聴維持率は未検証。公開前の試聴・意味/権利レビューを維持。実投稿・有料API未使用。
