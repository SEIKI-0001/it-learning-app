# モチット カラートークン

マスター `public/characters/mochit/master.png` から、キャラクター領域の色クラスタ平均をプログラムで抽出した値。SVG再構成・Riveエディタでの塗り設定はこの表を唯一の基準とする。

## 基本トークン

| トークン | 値 | 用途 | 抽出根拠 |
| --- | --- | --- | --- |
| `mochit/ink` | `#021C48` | 輪郭線・瞳・口・コア枠線 | 紺クラスタ平均（n≈26k px） |
| `mochit/body` | `#FDF9F3` | 体・腕・足・アンテナ茎の塗り | クリームクラスタ平均（n≈374k px） |
| `mochit/white` | `#FFFFFF` | グロス・キャッチライト・コアバー・白目 | 最明部サンプル |
| `mochit/core-cyan` | `#6DEEFE` | コア内部の塗り | シアンクラスタ平均（n≈13k px） |
| `mochit/core-bevel` | `#38DAF1` | コア内側の濃い縁 | マスターの縁を目視で合わせた値 |
| `mochit/mint` | `#8CF1D9` | アンテナ先端のハート | ミントクラスタ平均（n≈4.7k px） |
| `mochit/mint-light` | `#D3FFF3` | ハートのハイライト | 小さい表示で見えるよう、実測（#A9FAE4）より明るくした値 |
| `mochit/circuit` | `#52D1BC` | 回路トレース・ノード | 回路線クラスタ平均（n≈1.3k px） |
| `mochit/cheek` | `#FBDAD8` | 頬（単色） | 中心の最飽和画素 #F9DADA を実測 |
| `mochit/shadow` | `#D9E4E6` | 体・腕・足のソフトシャドウ | 冷色影クラスタ平均（n≈18k px） |
| `mochit/tongue` | `#F8B4C0` | Mouth_Open の舌（新規パーツ） | **マスターに存在しない近似値**。happy/cheering.webp の口内色を参考 |

## 既存UIとの関係

- アプリの成長段階グロー（`app/globals.css` の `.mochit-growth-2/3`）は Tailwind cyan-400 `rgba(34,211,238,…)` を使用している。Rive側の `Core_Glow` は `mochit/core-cyan` (#6DEEFE) ベースであり、厳密には別トークン。Rive移行完了時にどちらかへ寄せる判断が必要（推奨: キャラクター内演出は `core-cyan`、UI側リングは現状維持）。
- 線幅の基準（1254px座標系）: 本体・腕・足・アンテナ 11 / ハート 12 / コア外枠 9 / コア内側 4 / 回路 8 / 口 12（笑顔 13）/ にっこり目 17。

## 禁止事項（デザイン仕様の再掲）

3D風表現・厚塗り・過剰な発光・複雑な装飾・文字・床・接地影・吹き出し・背景エフェクト・別画風は不可（`docs/superpowers/specs/2026-07-12-mochit-design.md`）。
