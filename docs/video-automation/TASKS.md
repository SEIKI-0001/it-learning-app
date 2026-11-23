# Implementation Plan

Goal: 教材から3本の実MP4を作成し、安全なYouTube接続とPDCAを検証する。
Architecture: 独立 video/shorts、既存Remotion・教材・ブランド・自作音源を再利用。Spec: PRD.md。

- [x] Phase 0: origin/main取得、専用worktree、既存資産調査、設計保存
- [ ] Phase 1: source.mjs と教材選定・抜粋台本、出典ハッシュ、改ざん拒否のnode:testをRED→GREEN
- [ ] Phase 2: Remotion縦型Composition、ローカルTTS/VOICEVOX、音声から字幕タイムライン、3本レンダリング
- [ ] Phase 3: ffprobe/ffmpeg検査・代表フレーム・文字量と読み辞書・検査結果保存
- [ ] Phase 4: OAuth/private再開アップロード・重複防止のモック試験
- [ ] Phase 5: 指標取得・UTM・週次レポート・次回実験のモック試験
- [ ] 最終: typecheck/lint/npm test、独立動画テスト、運用手順、レビュー、PR、mainへの統合

Review focus: 改ざん出典、音声欠落、同時アップロード/曖昧な完了、API欠測、少数サンプルの誤結論。
