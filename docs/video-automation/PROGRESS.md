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

2026-12-08 再開・統合後検証:
- PR #269 は2026-12-06 07:48 UTCにmainへマージ済み（96f94d9）。最新origin/main a3d5af4から専用追補worktree/branchを作成。
- 当該PRのQuality checks、Question bank gates、Shorts offline-checksは成功。E2Eのみ旧進捗画面の文言を探す2ケースが失敗していた。
- 最新mainで同じ2失敗を再現。ProgressCompactへの刷新後もテストが旧見出しと固定CTAを期待していた。合格準備度region・判定前・fixtureの次の学習リンクとhrefを検査するよう修正。アプリの動作は変更していない。
- 修正後、Playwright全14件成功（390px/1280px、登録・初回学習導線を含む）。
- 実アップロード・公開・有料API・本番DB操作は行っていない。動画の人による内容/発音/権利確認と本番運用承認は引き続き必要。
- 追補の検証: Node22でtypecheck/lint成功（既存警告2件）、npm test -- --maxWorkers=2は371ファイル/4096件成功。Shorts専用47件成功。3本のMP4を再検査し、保存済みSHAと一致、automatedChecks=passed。

- 改訂PR: https://github.com/SEIKI-0001/it-learning-app/pull/276 。origin/main 09b5df1を統合。追補PR #274のマージ済み記録と本改訂の記録を両方保持。レビュー必須・自動マージ無効のため承認待ち。

2026-12-20 物理3D追加要件: origin/main dbb3e3aからcodex/shorts-physical-3dを分岐。
参考5サイトの公開情報、Pico寸法図と既存Blenderキットを調査。既存キットは概念模型なので精密形状には流用せず、音声/字幕/合成/検査を再利用。外部CC0スタジオHDRIをライセンス/SHA固定で再利用。
寸法付きPico簡略モデル・PBR材質ライブラリ・再利用GLB/.blend・分解カメラアニメーションを実装。最初の露出/DOF失敗と材質/構図失敗を記録して修正。53テスト成功。約52秒の音声を準備し、寄りの画と合成を検証中。Branch Education相当の完成度を達成したとは報告しない。
再開: 利用上限による自動承認処理の停止後、USB外装の後面/側面形状を修正して再描画。説明用の金属外装断面を追加（透過素材として扱わず明示）。専用57件/動画型検査成功。全体テストは描画と同時実行で既存questionQualityに制限時間超過が出たため、描画終了後に分離して再検査する。

2026-12-21 再開・3D成果物検証:
- origin/mainはdbb3e3aのまま。PR #276のマージを確認。今回の専用worktreeは /private/tmp/shorts-3d、branchはcodex/shorts-physical-3d。
- 288フレームの3D描画、6静止画、52.181秒/1080×1920/30fps/AACのMP4が完走。全デコード・個別音声6本・タイムライン・寸法・穴貫通・生フレームの白飛び検査に通過。evidence/physical-quality.json保存。
- 全編5秒間隔と分解区間の1秒間隔で完成画を確認。説明対象の寄りの画と、明示したUSB外装断面を確認。細かな時間方向のちらつき、実際の発音/自然さ、学習者の理解度は確認済みと扱わない。
- 動画/字幕/音声/代表PNG/品質記録/GLB/素材同梱.blendを /Users/seikikobayashi/.codex/visualizations/2026/11/23/01a2087a-ee09-7d90-af2e-8461c4882659/physical-3d に保存。参照PDFと大きな生成ファイルはGitに含めない。
- 専用57件、動画型検査、Python構文検査に成功。root typecheck/lint成功（既存警告2件）。Node22.24.0の npm test -- --maxWorkers=2 は371ファイル/4096件成功（94.19秒）。初回の時間切れは描画と分離した再実行で解消。GLB v2は255メッシュ/9材質、外部参照なしで構造検査成功。
- レビュー指摘の「BGMが無音ナレーションを隠す」「字幕帯が素材の白飛びを隠す」を個別WAV/生フレーム検査で修正。公開ゲートはreview_requiredを維持。実投稿、有料API、本番DB操作なし。
- 実装コミット: 7c40cd7。PR: https://github.com/SEIKI-0001/it-learning-app/pull/277 。レビュー必須のため未マージ。再開時はこのPRの最新CI・承認状態を確認し、未解消の失敗があれば修正する。要レビューの映像品質項目はPHYSICAL-3D.mdを参照。動画の公開承認とコードのマージ承認は別に扱う。

2026-12-21 Wi-Fi学習動画: origin/main a41261cからcodex/shorts-wifi-learningを分岐。承認済みの初心者/合格目標をVIEWER-FIRST-PLAN.mdへ保存。実装計画WIFI-PLAN.md。次は台本・学習契約テストと音声。
Task 1: 学習目標・出典・表示状態・確認問題の契約を追加。3テストをRED→GREENで確認。既存VOICEVOX helper/timeline/physical contractを再利用し、四国めたんspeedScale=1.02で70.1秒の実尺タイムラインを生成。確認問題の音声後に3秒の思考時間。次は3D代表フレームと合成。

初回実MP4は70.144秒/1080×1920/AAC、全デコード・非無音・字幕タイミング・代表フレーム検査成功。しかしユーザーFB「面白くない」により演出を再設計。架空ライブ開始直前の中断→経路追跡→外側のみ通信停止の物語へ変更中。初回の生成成功を完成と扱わない。

改訂版の実MP4: 72.554667秒/1080×1920/30fps/AAC。SHA256 ab866f100fd7c5b961e318b3c2ebcd046cf26c56e25936c72e12c8e981180e5f。
- カウントダウン、BGMの中断、3Dフレームの寄り引き、模式的な経路の急停止、会社での確認問題を追加。質問音声の後3.531秒で答えに切り替わる。
- 全デコード、11本の個別WAVの非無音・実尺、台本/出典/学習目標の一致、表示境界、3枚の3D生フレーム＋11枚の完成フレーム検査に成功。
- 完成動画の全編を5秒間隔、試写冒頭を1秒間隔、最終版の確認問題55〜59秒を1秒間隔で視覚確認。3→2→1→答えの表示順、外側だけ遮断して家の接続が緑に残ることを確認。音声の実試聴・細かな時間方向のちらつき・学習者の理解度は未確認。
- モデルの最初の試写で接地・机上配置・白い壁とルーターの識別・サーバーの見切れを修正。汎用機器の模式モデルとして扱い、製品CADや電波の物理シミュレーションとは呼ばない。
- 成果物35ファイルは /Users/seikikobayashi/.codex/visualizations/2026/11/23/01a2087a-ee09-7d90-af2e-8461c4882659/wifi-learning-story に保存し、MP4のSHA一致を確認。品質結果はevidence/wifi-quality.json。
- 動画専用62テスト・動画型検査・Python構文検査成功。root typecheck/lint成功（既存警告2件）。全体回帰と独立レビューを進行中。
- 実投稿、有料API、本番DBの操作なし。面白さ/学習効果の向上は仮説として記録し、review_requiredを維持。

全体回帰: Node22.24.0 / npm test -- --maxWorkers=2 は371ファイル・4096件成功（122.49秒）。独立レビューとPR作成へ進む。

独立レビューの重要指摘2件を修正（RED→GREEN）:
- 正本を変更して再生成すると目標/出典がすり替わる問題を、独立した学習目標・教材ID・主要語・公式URL契約と重複ID拒否で防止。
- 完成MP4の一場面だけ音声が欠ける問題を、各WAVとの1秒窓の照合で検出。BGMが残る1秒の欠落、別音声、200msの同期ずれ、無音/切詰めを拒否する回帰テスト追加。AAC高域差の影響を避けて1500Hz以下で照合し、60ms以内のエンコード遅延のみ許容。実MP4は68窓成功、最小相関0.829、最大遅延45.5ms。
- 検証時に完成MP4から代表フレームを再抽出し、古いPNGで差し替え動画を証明しない。
- 専用67テスト・動画型検査・実MP4再検査成功。映像本体のSHAは不変。発音の自然さ/面白さ/理解度/権利処理は独立レビューでも未判定、公開ゲートを維持。
- PR: https://github.com/SEIKI-0001/it-learning-app/pull/278 。新しいHEADのCIを確認中。マージと実公開は未実施。

2026-12-22: PR #278のmain統合（c5e3d1e）とCI成功を確認。人物と家モデルのFBを受け、最新mainからcodex/shorts-wifi-homeを分岐。共有作業ツリーの.gitignore変更には触れない。WIFI-HOME-PLAN.mdに方針を保存。既存の72.5秒ナレーションを再利用し、人物演技と住空間を改訂する。

人物/住空間: Snow v4.2公式CC-BY素材のアーカイブ/Blend SHAを固定し、自動スクリプト無効でデータ取り込み。座り姿勢・視線・眉/顎/手の演技を追加。3.6m×3.0mの室内にソファ/床板/ラグ/窓/カーテン/照明/本棚/収納/テーブル/小物を制作。代表フレームを3回描画し、スマホ子オブジェクトの変換評価順による読み込み表示欠落を修正。人物・家具・ライセンスの3契約テストをRED→GREENで確認（Wi-Fi全13件成功）。次は全解像度の人物アニメーションと合成。

人物/住空間の完成映像検証（2026-12-22）:
- 72.554667秒・1080×1920・30fps・AACの実MP4を再生成。SHA256: `760a54828224566dc1b8b28217bcf8439f7f05b9c826d75e2b8d05d616df0f15`。5枚の3D生フレーム・11枚の完成フレーム、全デコード、11音声の実尺/非無音、68窓の音声照合に成功。質問後の思考時間は3.531秒。`evidence/wifi-home-quality.json`に記録。
- 冒頭を1秒間隔、以降を6秒間隔で視覚確認。独立レビューでも冒頭7.5秒を0.5秒間隔で確認。顔・手・衣服・反応、家具・窓・床、スマホ/ルーターに接続した通信図解を確認。Critical/Importantなし。Minor: 靴底がラグに少し埋まる。完成映像の寄りでは下部グラデーション内なので、次回の描画調整へ延期。
- 専用70テスト、動画型検査、Python構文検査成功。root typecheck/lint成功（既存警告2件）、Node22.24.0 / `npm test -- --maxWorkers=2` は371ファイル/4096件成功（81.41秒）。描画と全体テストは分離した。
- 成果物46ファイル（MP4・字幕・音声・代表PNG・人物アニメーション・素材同梱blend・室内/機器GLB・ライセンス・概要欄案）を `/Users/seikikobayashi/.codex/visualizations/2026/11/23/01a2087a-ee09-7d90-af2e-8461c4882659/wifi-human-home` に保存。MP4のSHA一致を確認。
- 判断: 発音の自然さ・面白さ・初心者の理解度・連続再生での細かなちらつき・権利者の最終確認は、この検査では判定できない。自動合格と区別し `review_required` を維持する。誤って公開すれば誤学習や権利問題につながるため、実投稿・公開は未実施。
- コミットの自動承認処理は一度クレジット不足で停止したが、ユーザーの再開指示後の同じ操作の再試行は成功（1221da9）。承認処理を迂回していない。最新origin/mainとの差分は本改訂だけ。次はPR/CIとmain統合確認。
- 改訂PR: https://github.com/SEIKI-0001/it-learning-app/pull/279 。ドラフトで作成。CI・レビュー・main統合を確認する。公開承認とは別に扱い、実動画の `review_required` は維持する。
