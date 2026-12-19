# Implementation Plan

Goal: 教材から3本の実MP4を作成し、安全なYouTube接続とPDCAを検証する。
Architecture: 独立 video/shorts、既存Remotion・教材・ブランド・自作音源を再利用。Spec: PRD.md。

- [x] Phase 0: origin/main取得、専用worktree、既存資産調査、設計保存
- [x] Phase 1: source.mjs と教材選定・抜粋台本、出典ハッシュ、改ざん拒否のnode:testをRED→GREEN
- [x] Phase 2: Remotion縦型Composition、ローカルTTS/VOICEVOX、音声から字幕タイムライン、3本レンダリング
- [x] Phase 3: ffprobe/ffmpeg検査・代表フレーム・文字量と読み辞書・検査結果保存
- [x] Phase 4: OAuth/private再開アップロード・重複防止のモック試験
- [x] Phase 5: 指標取得・UTM・週次レポート・次回実験のモック試験
- [x] 最終検証: typecheck/lint/npm test、独立動画テスト、運用手順、レビュー、PR作成
- [x] PR #269のmainへの統合（2026-12-06、96f94d9）。当時のE2E失敗は追補で修正・再検証。

Review focus: 改ざん出典、音声欠落、同時アップロード/曖昧な完了、API欠測、少数サンプルの誤結論。

## 残る運用上の制約
- 実アップロード・公開・定期実行は未有効化。明示承認が必要。
- 発音/意味/著作権の完全自動判定は行わずreview_required。
- 対応教材は3テーマ×冒頭A/B。使い切ると安全に停止。
- サイト流入集計の取り込みと固定72時間実験の最終評価は手動。

## FB改訂（2026-12-20）
- [x] サービス誘導から視聴者の好奇心を優先する企画へ改訂
- [x] VOICEVOX四国めたん・音声クレジット・暗黙フォールバック廃止
- [x] 3種類の物語/クイズと場面別の動く模型
- [x] 版ごとの制作履歴・実際の冒頭表現に一致する実験案
- [x] 最終3本の再検査・保存・モック投稿/重複防止
- [ ] 改訂PRのCI・レビュー・マージ確認
