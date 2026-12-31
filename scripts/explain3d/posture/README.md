# 人物の姿勢レビュー

リポジトリ直下で実行。macOS の Vision、Swift、Python 3、Node、Playwright の Chromium を利用する。初回の出力先は未作成のディレクトリにする。

```sh
D=scripts/explain3d/posture
python3 -m unittest discover -s "$D"
python3 "$D/loop.py" build/check-only --params "$D/params.json"
python3 "$D/loop.py" build/pose-run --builder "$D/build.sh" --rounds 3 --params "$D/params.json"
```

2行目は単体テスト、3行目は計測のみ。再生成には Blender 5.2、gltfpack 1.3（GLTFPACK でパス指定可能）、制作機の ~/Blender 以下にある6シーンの原本、prep.py、scene.py、cyber/build.py とベイク済みの素材が必要。4シーンの動的部分は git の 689fddd4 を使用する。原本を更新した場合は blender/splice.py と people.json の位置、向き、倍率、動作も見直す。人物の頭部と手の元メッシュは MakeHuman の CC0 base.obj。別の生成器を使う場合は入力の targets.json と出力先ディレクトリを順に受け取る Bash スクリプトを渡す。

- 参考写真の更新は、向きと対象人物を確認した PNG をローカルに用意する。マニフェストは動作名をキーに配列を持たせる。例は `{"desk":[{"file":"build/desk.png","side":"left","person":0,"source":"掲載ページURL"}]}`。全動作のデータを用意し、`python3 "$D/photos.py" build/manifest.json build/check-only/detect build/references.json` で再計算する。確認した集計結果のみ references.json に反映する。写真や検出座標の原本は公開しない。
- レンダーは正面寄り・斜め・左右。カメラの奥行きと建物の表示を確認用に制限する。中央近くの人物で関節信頼度が0.30以上、腕の各区間が10px以上のものを採用。4方向で片腕以上、左右の側面で手前の腕がそれぞれ検出できることを要求する。
- 横から見た上腕と前腕の鉛直下向きからの傾きを動作別に比較。カフェの着席客には机上で両手を使うノートPC姿勢を近似に使用。スマホの空いた手は立ち姿と比較する。誤差は上腕の絶対差と前腕の絶対差×0.65の和を左右で平均。逆向きの前腕は符号を反転する。20超または検出不足は再確認対象。これは写真への近さをみる経験的な指標で、自然さの点数ではない。
- 生成器は手の位置を維持し肘を範囲内で調整。各回の検出結果、次の補正、画像を保存し、提案が既出なら停止。シーン単位で再確認人数、可視数、最大誤差、合計誤差の順に比較する。selected に採用モデル、画像、補正値、判定を保存。要確認が残ると終了コード2。公開や本番への書き込みは行わない。採用後はモデルと params.json を一緒に管理し、顔、指先、足元、家具との接触は実ページでも確認する。
