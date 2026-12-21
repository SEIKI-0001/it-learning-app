# Wi-Fi学習Shorts Implementation Plan

> **For agentic workers:** Use superpowers:executing-plans task-by-task. User authorized continuous implementation.

**Goal:** IT初心者が無線LAN接続とインターネット接続を区別できる、確認問題付き45〜90秒の実MP4を生成する。
**Architecture:** 既存Blender PBRライブラリ/CC0 HDRI、VOICEVOX、Remotion、タイムライン・メディア検査を再利用。独立したvideo/wifiに教材・台本・制作・検証を置く。
**Tech Stack:** Blender 5.x / Remotion / Node 22 / VOICEVOX 四国めたん / ffmpeg
**Spec:** docs/video-automation/VIEWER-FIRST-PLAN.md

## Global Constraints
平均前後の学習能力を想定するIT初心者。IPA Ver.6.5 58/60と既存tech-lan-wan/tech-web-internet-basicsに対応。主目標は二つの接続の区別。機器は説明用汎用モデル、実製品の精密再現や電波シミュレーションとは呼ばない。実投稿・有料API・本番DB変更なし。

## Review Focus
- 学習目標/出典の改変が検査をすり抜けないこと
- 外側の通信停止が家の無線LAN切断と混同されないこと
- 確認問題の解答が考える間の前に表示されないこと
- 音声欠落・はみ出し・白飛び・再生不能を検知すること
- 初心者が用語を追えるテンポと表示量（人の理解度評価は未実施と明記）

### Task 1: 教材と音声契約
Files: video/wifi/episode.json, contracts.mjs, prepare.mjs, tests/contracts.test.mjs
- [ ] 学習項目/台本/出典/確認問題/表示状態の契約テストを先に作り、失敗を確認
- [ ] 既存timeline/VOICEVOX/physical contractsを再利用し、holdSecondsにより問題の思考時間を確保
- [ ] テスト成功、実音声の実尺を確認してコミット

### Task 2: 映像と合成
Files: video/wifi/scene.py, run.mjs; video/shorts/src/Wifi.tsx,index.tsx
- [ ] 物理材質の室内・スマホ・家庭用Wi-Fiルーター・外部サーバーを制作し、粗い試写と代表フレームを確認
- [ ] 対象の位置を維持し、家の接続と外部経路の違いを明示。パケット表示は模式図と表示
- [ ] 実尺ナレーションに同期するフレーズ字幕・思考時間・答えと理由を合成
- [ ] native 1080x1920のMP4とVTT、代表フレームを生成

### Task 3: 検証と保存
Files: video/wifi/verify.mjs,README.md; docs/video-automation/PROGRESS.md,TASKS.md; .github/workflows/youtube-shorts-checks.yml
- [ ] 全デコード/各音声/実尺/学習契約/字幕/図の表示状態を検査、視覚確認後に修正
- [ ] 専用テスト・動画型検査・root typecheck/lint/test。独立レビューで重要な問題を修正
- [ ] 成果物とテスト結果を永続保存、明示ファイルでコミット・draft PR、CI確認
