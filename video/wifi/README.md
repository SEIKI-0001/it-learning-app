# Wi-Fi学習動画

ITパスポート初心者向けの「無線LANとインターネットの違い」を扱う一本。架空のライブ開始→映像停止→接続先を追う→家の外だけ通信停止→会社での確認問題、という物語にする。教材対応は `tech-lan-wan` / `tech-web-internet-basics`、IPAシラバス6.5の58/60。

## 制作

Node 22、ffmpeg/ffprobe、Blender 5.x、ローカルVOICEVOX Engineが必要。`video/shorts`の依存をインストールする。音声は四国めたんのノーマル（speaker 2）、速度1.02。外部の有料音声APIは使わない。

```sh
npm ci --prefix video/shorts
# VOICEVOXを127.0.0.1:50021で起動してから
node video/wifi/run.mjs
```

`BLENDER_BIN`で実行ファイルを指定可能。既定はmacOSの `/Applications/Blender.app/Contents/MacOS/Blender`。初回はfetch-garden.mjsでCC0の庭園HDRIを取得し、固定SHAを検査する。無料の素材取得にもネットワーク接続が必要。

出力は `video/wifi/out/short.mp4`、`captions.vtt`、`quality.json`、`review-short-*.png`。再利用モデルは `network-diorama.blend`（人物リグ・テクスチャ・HDRI同梱）と `network-diorama.glb`（住宅・機器・中庭のメッシュ）。GLBには人物リグと演技を含めない。木目・布の凹凸や照明を含む見た目の再現にはBlender版を使う。

```sh
# 小さい試写用動画を3D生成から作る
node video/wifi/run.mjs --preview
# 全解像度の3D素材が既にある場合に、合成だけやり直す
node video/wifi/run.mjs --compose-only
# 台本を変更したときは先に音声を更新する
node video/wifi/prepare.mjs
# 生成済みの全解像度3D素材で小さい試写動画を合成
node video/wifi/run.mjs --preview --compose-only
node video/wifi/verify.mjs
```

試写動画は540×960で、人物とスマホ素材も静止画。納品用ではBlenderで描いた人物の視線・眉・手の演技と読み込み表示を使用する。冒頭は人物→スマホ、解説は部屋→外のネットワークへ切り替える。カメラ風の寄り・引きは3Dフレームのリフレーミング。模式的な通信経路は同じ変換に追従する。

## 人物と家（2026-12-22改訂）

人物には [Avatar Studio](https://github.com/memoriesrohit/avatar-studio) の Mei（[Microsoft Rocketbox](https://github.com/microsoft/Microsoft-Rocketbox) 由来）を使う。モデルを含む配布物には [両方のMITライセンス](CHARACTER-NOTICES.md) を同梱する。固定版GLBのSHAを fetch-character.mjs で照合し、自動スクリプトを無効にしたBlenderで読み込む。

衣装を選択して色を変え、独自に着座姿勢、頭と眼球の角度、まばたき、笑顔から驚きへの動き、片手の動きを設定する。1・26・70フレーム目で手首の高さ、顎、まばたきの値を記録する。検査後も指の接地と視線は目視で確認する。

家具は [New Plymouth Houseの映像紹介](https://thelocalproject.com.au/videos/new-plymouth-house-by-ema-video-feature-the-local-project/) の木工と庭に開いたラウンジを参考にした。家具の形状・布地・配色は library/furnishing.py で独自に生成する。テーブルのうち高い側にスマホを配置する。

### ガラスの中庭住宅

[The Local Project の Salmon Residence 紹介映像と解説](https://thelocalproject.com.au/videos/salmon-residence-by-fgr-architects-ft-thermeco-video-feature-the-local-project/) を設計の参考にした。FGR Architectsによる大開口のガラス、コンクリート、庭の水盤という要素を選び、独自の架空住宅に構成した。現地の測量値や設計図、映像フレーム、第三者の建築モデルは使用していない。

- `library/courtyard.py` で幅9.2m、奥行き10.8mのリビングと庭を作る。屋根、四周の壁、黒いサッシ、ガラス戸、木の軒天、石床、低いソファと照明を含む。テーブル上面は437mm、ルーター台上面は770mm。家具の変更時は機器と人物の接地を確認する。
- `scene.py` の透視投影カメラで、人物、スマホ、室内、中庭、外からの逆向きの画を作る。庭の遠景と環境光に [Garden Nook](https://polyhaven.com/a/garden_nook) を使う。手前の水盤、テラス、建物は3D形状。ガラスには透明と反射を混ぜる。
- 住宅や光源の変更後は人物とスマホの連番も本描画し直す。`--compose-only` は同じ版の全解像度素材がある場合だけ使う。旧版の連番を混ぜない。 `--preview` の後は本描画して投影座標と検査記録を更新する。
- モデル検査で透視投影、屋根・基礎・水盤・家具の有無、各カットの記録を確認する。接地、反射、通信線の重なりは目視で確認する。

## 内容・権利・品質の境界

- 機器はオリジナルの汎用模型。特定メーカー製品の精密CADではない。寸法、室内スケール、アンテナ/ポートの形状は説明用。内部回路は描かない。
- 家庭用機器はアクセスポイントとルーターが一体の想定。すべての無線LANが単体ルーター経由だという定義にはしない。
- 配信先の表示、通信線、粒と停止マークは説明用の図。窓の向こうの特定の建物と通信していることを示すものではない。
- ライブは架空。実アーティストの映像、楽曲、実事件は使用しない。イントロの照明・数字も自作。
- HDRIはDimitrios Savva、Jarod Guest / Poly HavenのCC0。正確なURLとSHAは `assets.json`。自作モデル・音響・VOICEVOXの利用条件は `assets.json`。
- 台本と出典の一致、各WAVの非無音、実尺、MP4全デコード、縦横サイズ、代表フレーム、確認問題の思考時間、表示境界を検査する。出典IDの検査だけでは自然言語の正確性を証明できない。
- 学習目標・教材ID・主要2語・公式出典URLは、台本とは独立した契約でも照合する。企画を変更する際はこの契約もレビューする。
- 完成MP4の各発話を元WAVと1秒窓で照合（1500Hzローパス後、相関0.8以上）。AACの約43msの遅延は60msまで許容し、それ以上の同期ずれ、別音声、場面の欠落を拒否する。短い無声音や細かな発音間違いを完全保証するものではない。代表画像も検証のたびに完成MP4から取り直す。
- 字幕はWAV実尺に合わせた文単位。音素ごとの強調ではない。日本語の読み・自然さ、面白さ、初心者の理解度は自動検査の合格に含めない。
- `quality.json`は `review_required` を維持する。発音・内容・権利と視聴者評価を公開前に確認する。YouTube連携へ自動投入・アップロード・公開は行わない。

## 回帰検査

```sh
node --test video/shorts/tests/*.test.mjs video/physical/tests/*.test.mjs video/wifi/tests/*.test.mjs
npm run typecheck --prefix video/shorts
python3 -m compileall -q video/wifi
npm run typecheck
npm run lint
npm test -- --maxWorkers=2
```

Blender描画と全体回帰は同時実行しない。過去にCPU競合で既存テストが時間切れになったため。
