# Progress

2026-11-23: origin/main 2ec3f00よりcodex/youtube-shorts-automationを作成。
専用worktree: /Users/seikikobayashi/.codex/worktrees/youtube-shorts-automation/it-learning-app
Phase 0完了。共有作業ツリーの.gitignore変更には触れていない。
VOICEVOX localhost:50021は未起動。macOS Kyoko音声とffmpeg利用可能。Gemini課金APIは使用しない。
次: 教材抽出台本のテストと実装。YouTube/Analyticsは独立ファイルで並行実装中。

2026-12-02 再開: 3本のMP4と各quality.jsonを発見。54.080 / 49.387 / 52.331秒、1080x1920、AAC。代表図解フレームを目視し字幕の修正を確認。独立テスト35件成功。前回Node22の全4007件成功は履歴であり、最新main統合後に再実行する。
Phase 1〜5の初期実装は保存済み。残り: 独立メディア検証、運用手順、最新main統合、回帰検査、レビュー、PR。
