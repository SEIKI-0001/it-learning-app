# 教材用の家具と小物

Poly Haven の CC0 モデルは制作時だけ取得する。閲覧時に外部 API を呼び出さない。モデル一覧は models.txt、利用作品の作者と出典は public/models/room-credits.txt に記録する。再生成時に新規モデルを追加した場合は build/haven/CREDITS.md を反映する。

## ローカル制作エージェント

企画の script.json 直下に例えば `"polyhaven": ["croissant", "metal_office_desk"]` を追加する。
通常の Blender ショットの実行前に取得し、build/polyhaven/manifest.json と CREDITS.md を生成する。事前取得だけなら `./studio props 企画ID` を使う。素材のない企画は従来どおり実行する。

通常の Blender ショットで以下のように配置できる。位置は底面中央。回転は Z 軸の度数。budget は各メッシュの簡略化目標で、0 で原形を維持する。

```python
from studio_props import Library
assets = Library()
assets.put("metal_office_desk", (0,0,0), budget=0)
assets.put("croissant", (0.35,0,0.788), angle=22)
```

## 2部屋のモデルを再構築

リポジトリのルートで実行する。Blender 5.2、Node、sharp、gltfpack とローカル制作エージェントの学習済み画像評価モデルを使う。出力は今回の天板や人物位置に合わせた部屋専用。天板や皿は室内本体に含まれる。別の部屋には rooms.py の座標をそのまま流用しない。

```sh
P=scripts/explain3d/polyhaven
npm install --prefix build/pack gltfpack@1.3.0
python3 "$P/fetch.py" build/haven $(cat "$P/models.txt")
blender -b --factory-startup --python-exit-code 1 -P "$P/rooms.py"
node "$P/pack.mjs" --sample
~/Developer/video-studio/suite13/comfy/bin/python "$P/fit.py"
node "$P/pack.mjs"
```

1K glTF がない素材はエラーを返す。ID の変更や新しい配布版を採用するときは新しいキャッシュに取得し、作者・ライセンスとサイズを再確認する。元データは Git に含めない。画像の類似度は圧縮の検査専用。家具の配置や写実性はブラウザの最終画像で別途評価する。

`./studio props-search desk lamp` で英語の検索語を指定し、公式カタログからモデルIDの候補を確認できる。検索結果には1K glTF未対応の素材も含まれる。素材を取得できない場合は制作を停止し、別の候補を選択する。
