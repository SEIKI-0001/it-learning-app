# モチット レイヤーマップ（Rive移行用）

対象ファイル: `design/mochit/source/mochit-layered.svg`
承認済みマスター: `public/characters/mochit/master.png`（1254×1254、アルファ無し・市松模様焼き込み）
実装で使用中の透過画像: `public/characters/mochit/{normal,happy,thinking,cheering}.webp`（512px、透過あり）

## 座標系

- アートボードは **1024×1024・透過**。
- 形状はマスターのピクセル座標系（1254×1254）で作図し、ルートグループ `Mochit_Root` の `scale(0.816587)`（= 1024/1254）で1024アートボードへ収めている。Riveへインポートするとこのスケールはグループ変換として保持される。
- キャラクターの占有域はアートボード上で約 x 160–845 / y 190–845。アンテナ揺れ・バウンス・スクワッシュ＆ストレッチ用の余白を四辺に確保済み。

## 検証方法

マスターの輪郭線を行・列ごとに走査して線の中心を実測し、その点に最小二乗で合わせたなめらかな曲線で作図した（v6）。左半分を作図し、右半分は x=618 で左右反転している。比較資産:

- `design/mochit/references/overlay-compare.html`（ブラウザで開く。不透明度スライダー＋差分モード）
- `design/mochit/exports/mochit-overlay-check.png`（左=マスター / 右=再構成）
- `design/mochit/exports/mochit-layered-preview.png`（1024px透過プレビュー）

SVG を変えたら `node design/mochit/scripts/gen-svg-markup.mjs` でアプリ用マークアップを作り直す。

## レイヤー構成（下 → 上）

**v6の構成原則（重ねて隠す接続）**: 体の輪郭は1本の続いた線。腕とアンテナは体の**手前**に重ねた別の形で、塗りが付け根の体の線を隠す。回しても継ぎ目が開かない。★印は元絵に無い追加パーツで、既定では見えない。

| グループ | 内容 | 既定表示 | 備考 |
| --- | --- | --- | --- |
| `Body_Base` | 体の塗り | 表示（最下層） | |
| `Foot_L` / `Foot_R` | 足の塗り | 表示 | 輪郭は `Body_Outline` 側 |
| `Body_Shadow` | 脇腹〜足〜底の影（`_L` / `_R`） | 表示 | ぼかし無しのくっきりした影。上端は腕を上げたとき脇の影として見える |
| `Body_Highlight` | 頭の縁の白い反射（`_Rim`）＋右上のつや2つ | 表示 | |
| `Body_Outline` | `_Silhouette`（体を一周）`_BottomDip` `Foot_*_EdgeOutline` `_Creases`（先細りのしわ） | 表示 | |
| `Antenna_Base` | 茎の塗り・影・左右の線 | 表示 | 揺れは `Anim_Antenna` ごと (680,360) で回す |
| `Antenna_Tip` | ハート＋つや | 表示 | |
| `Arm_L` / `Arm_R` | 腕の塗り・影・反射・しわ・外側の線 | 表示 | 支点 (292,712) / (944,712) |
| `ArmUnder_L_Clip` / `_R_Clip` ★ | 腕の下側の線と影（中身は `ArmUnder_L/R`） | 体の外だけ | `outsideBody` で切り抜き。**必ず `Arm_L/R` と同じ角度で回す**。切り抜き枠の方は回さない |
| `Cheek_L` / `Cheek_R` | 頬 | 表示 | |
| `Eyes_Open` | `EyeWhite_*` ★ `Pupil_*` `EyeHighlight_*` `Eyelid_*` ★ | 表示 | まぶたは y=557 から scaleY。中の `Eyelash_*` は視線と一緒に動かす |
| `Eyes_Happy` ★ | にっこり目（∩） | **非表示** | 出すときは `Eyes_Open` を消す |
| `Brows_Thinking` ★ | 片方だけ上がる眉 | **非表示** | `Mouth_Thinking` と一緒に出す |
| `Mouth_Neutral` | 微笑 | 表示 | |
| `Mouth_Smile/Thinking/Open` ★ | 表情バリエーション | **非表示** | |
| `Circuit_L/R` | 回路トレース＋リングノード | 表示 | |
| `Core_Glow` ★ | コア周囲の放射グロー | **非表示** | 成長・祝福演出用 |
| `Core_Frame` | 角丸六角の外枠 | 表示 | |
| `Core_Inner` | 濃いめの縁（`_Bevel`）＋シアン塗り＋白バー×3 | 表示 | バー下端 876 / 882 / 876 は `mochitGrowthDecor.ts` と一致させる |
| `Core_Highlight` | 左上のつや | 表示 | |

## マスターとの既知の差分

1. 左右対称に作図しているため、マスターの手描きの左右差（右腕で最大5px）は再現していない。
2. 回路の線は 8（マスターは約6）。小さく表示したときに消えないよう太くしている。
3. 頬はマスターより少し濃く、3px 外側。小さい表示で見えるようにし、瞳と重ならないようにするため。
4. 腕の下側・にっこり目・眉・まぶた・Smile / Thinking / Open の口は、マスターに無い追加パーツ。

## Riveリグ想定（参考）

- ルートボーン → 体（バウンス・スクワッシュ）→ 頭部（傾き）→ アンテナ3節（遅延追従）/ 目・口・眉（表情）/ 腕L・R（`ArmUnder` も同じ骨に付ける）/ 足L・R。
- 瞳・キャッチライトは `attentionX/attentionY` でのポインタ追従を想定し、`EyeWhite` の範囲内で移動。
- `Core_Glow`・`Core_Bar_1..3` は成長段階（`growthStage`）と祝福演出（`triggerCheckpointClear` 等）で制御。
- 命名済みの状態機械コントラクトはアプリ側 `components/mochit/mochitTypes.ts` と `design/mochit/docs/mochit-rive-import-checklist.md` を参照。
