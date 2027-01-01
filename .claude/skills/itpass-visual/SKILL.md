---
name: itpass-visual
description: ITパスポート・Iパスの解説動画、ショート、Blenderの機器モデル、GLB、人物や部屋を含む3D教材の新規制作・改善・品質検査。「前と同じ品質で」「実機に近づけて」「動画用のモデルを作って」にも使う。文章だけの解説や投稿は対象外。
argument-hint: "[題材、動画または3Dモデル、希望する尺・画風など]"
---

# 教材の映像・立体制作

依頼内容（引数は制作条件として扱う）
$ARGUMENTS

Claude Code が調査、設計、実装、試写、検査、修正まで担当する。企画やレビューだけの依頼ではその範囲を守る。題材が不明な場合だけ先に確認。完成品の例と検査方法を下記から選び、両方を求められたらモデルを先に検査し、動画も独立して検査する。

## 準備

- アプリ内の既存 Remotion は当該 video 配下の README と元の工程を使う。既存の学習ページの人物は下の「人物」へ。既存企画の画風や制作環境を勝手に移行しない。
- ローカル制作の基準は `~/Developer/video-studio` にある。そこの AGENTS.md、suite13/AGENTS.md、skill/video-studio/SKILL.md を読み、以降の相対パスは suite13 基準。各手順の Codex・制作AI は自分を指す。外部の作業場所にアクセスできなければ、必要なパスと未実施の工程を伝える。Claude Code の起動例は `claude --add-dir "$HOME/Developer/video-studio"`。秘密情報、投稿、予約、有料処理には触れない。
- 新規IDで作業し、採用作や他人の変更は保持。Blender は直列。一次資料、実寸と推定、演出上の省略、素材の出所と権利を FACTS.md・CREDITS.md に記録。参考画像は比較にのみ使う。再生成コードを保存。試写は画像を開いて同じ画角で比較し、変更理由と採否を STYLE.md に記録。

## 動画

1. `cd ~/Developer/video-studio && ./studio doctor && cd suite13 && ./studio doctor`。Iパスの新規ショートは ../skill/itpass-short/SKILL.md を全文読み、そこにある short.py new から開始。既定は auto。一般動画は ./auto で候補を確認して ./studio new。選定だけで止めない。
2. 実景調は ../skill/itpass-short/references/cycles.md と style-studies/lan-wan-cycles の採用映像を確認。全景→作用点→結果を同じ空間でつなぐ。語りごとに何がどう動くか決め、字幕の差し替えだけで説明しない。voice の読みと timing.json を照合し、各ショットの開始・中間・終端と動作の前後を確認。新規の縦型IT機器Cyclesなら**設計前に** quality95/README.md を読み、quality95/references のスイッチ改良版とSSD版を開き、対象ショットに hardware を設定。projects/ip-fan-q95 は動作例。
3. 描画後は最新の out/qa.json、sheet.png、実フレーム、全編のデコード、音声全体を確認。共通6観点は各3点以上。機器動画はさらに out/benchmark.png の採用2作と比較。実際に確認できた場合のみ当該MP4の指紋と説明・動作・聴感・字幕の観察理由を review95.json に記録し、`./studio quality95 ID` を実行。全検査合格、合計95以上、各8以上、passed が必要。音声を聴けない場合は聴感を未評価とし、波形や文字起こしで代用しない。
4. repair や失敗時は build/quality95/latest.json と判定理由、該当フレームを見て原因を一つずつ直し、再生成・再検査。旧出力や再採点で通さない。review_required は未完了。

## 単体の機器モデル

- hardware/README.md と hardware/build/approved.json の run が指す 実行ディレクトリ直下の review.jpg、実機写真を開く。登録済みの C9200L-24T-4G のみ `./auto "24ポートスイッチの3D教材" --switch24` を使用。別機種は専用の寸法、参照写真、対応点、形状、部品数、干渉・可動検査を用意。既存の機種設定は上書きしない。
- 正背面で合わせ、調整に使わなかった斜め写真でも初期版と比較。悪化時は採用を保留。画像特徴の誤差を点数に換算しない。8視点で形状20・材質20・光15・尺度15・細部15・環境10・視認性5を根拠付きで評価。合計90以上かつ実機・別視点・構造検査を確認。登録機種は review.py の手順に従い、lesson.html を hardware/verify.cjs で検証。編集用 blend、組立状態の GLB、比較画像と依頼された表示形式を確認する。

## 人物を含むアプリ内3D

アプリの最新 main を基に scripts/explain3d/posture/README.md を読む。原本は ~/Blender。対象6シーンは空の新規出力先で計測し、必要なら生成ループを実施。4方向と左右の腕、写真との誤差を確認。検出不足・誤差20超・終了コード2は要確認。新しい動作は対象と写真の対応を登録してから比較する。実ページで顔、手指、足、家具との接触、遮蔽を確認し、採用モデルと params.json を対で管理する。

## 引き渡し

出力パス、手本、修正前後の違い、実測値と目視・試聴の所見、未確認事項を短く報告。改善可能な問題は自分で直す。必要な原本・機能の不足や改善限界は試作と明記し、採用や公開を自動決定しない。
