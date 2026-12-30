import type { ReactNode } from "react";
import Icon, { type IconName } from "@/components/ui/Icon";

// 用語の「しくみ」を1コマで見せる小さな絵（64×48）。攻撃の手口や分析の手法のように、
// 汎用アイコンでは違いが伝わらない用語にだけ使う。
// 色の約束：灰＝ふつうの物・守る側、赤＝悪意のある物・攻撃の動き、青＝注目する物。
// 線の太さは共通アイコン（components/ui/Icon）に合わせる。

const GRAY = "text-gray-600";
const RED = "text-rose-600";
const BLUE = "text-brand-600";

function Art({ children }: { children: ReactNode }) {
  return (
    <span className="block h-12 w-16 rounded-md bg-gray-50 ring-1 ring-gray-200">
      <svg viewBox="0 0 64 48" fill="none" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" className="h-full w-full" aria-hidden>
        {children}
      </svg>
    </span>
  );
}

/** 共通アイコンを絵の中に置く */
function I({ n, x, y, s = 20, c = GRAY }: { n: IconName; x: number; y: number; s?: number; c?: string }) {
  return <Icon name={n} x={x} y={y} width={s} height={s} strokeWidth={(1.5 * 24) / s} className={c} />;
}

/** 線と図形。色は c で決める */
function L({ d, c = GRAY, dash, w }: { d: string; c?: string; dash?: string; w?: number }) {
  return <path d={d} stroke="currentColor" strokeDasharray={dash} strokeWidth={w} className={c} />;
}

/** 右向きの矢印（x から len の長さ） */
function Arrow({ x, y, len = 8, c = GRAY }: { x: number; y: number; len?: number; c?: string }) {
  return <L c={c} d={`M${x} ${y}h${len}m-3-3 3 3-3 3`} />;
}

function Doc({ x, y, c = GRAY }: { x: number; y: number; c?: string }) {
  return <L c={c} d={`M${x} ${y}h12l6 6v18h-18zM${x + 12} ${y}v6h6`} />;
}

function Bars({ hs, x, w, c }: { hs: number[]; x: number; w: number; c: string[] }) {
  return (
    <>
      {hs.map((h, i) => (
        <rect key={i} x={x + i * (w + 3)} y={40 - h} width={w} height={h} rx={1} fill="currentColor" className={c[i]} />
      ))}
    </>
  );
}

function Dots({ at, c, r = 2 }: { at: [number, number][]; c: string; r?: number }) {
  return (
    <>
      {at.map(([cx, cy]) => (
        <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r={r} fill="currentColor" className={c} />
      ))}
    </>
  );
}

// ---- マルウェア ----------------------------------------------------------------------------

/** ファイルに寄生し、別のファイルへうつる */
export const VirusArt = () => (
  <Art>
    <Doc x={4} y={12} />
    <I n="bug" x={7} y={20} s={12} c={RED} />
    <Arrow x={27} y={24} c={RED} />
    <Doc x={41} y={12} />
    <I n="bug" x={44} y={20} s={12} c={RED} />
  </Art>
);

/** ファイルなしで、自分だけで増える */
export const WormArt = () => (
  <Art>
    <I n="bug" x={3} y={15} s={18} c={RED} />
    <L c={RED} d="M25 20 36 12M25 24h12M25 28l11 8" />
    <I n="bug" x={41} y={1} s={14} c={RED} />
    <I n="bug" x={44} y={17} s={14} c={RED} />
    <I n="bug" x={41} y={33} s={14} c={RED} />
  </Art>
);

/** 贈り物（便利なソフト）の中に隠れて入る */
export const TrojanArt = () => (
  <Art>
    <L d="M17 20h30v23H17zM14 13h36v7H14zM32 13C31 8 28 4 25 5s-2 7 7 8c9-1 10-7 7-8s-6 3-7 8" />
    <I n="bug" x={24} y={23} s={16} c={RED} />
  </Art>
);

/** 端末の情報をのぞいて、外へ送る */
export const SpywareArt = () => (
  <Art>
    <L d="M5 12h26v18H5zM2 35h32" />
    <I n="eye" x={10} y={13} s={16} c={RED} />
    <Arrow x={36} y={21} len={7} c={RED} />
    <I n="attacker" x={45} y={12} s={17} c={RED} />
  </Art>
);

/** ファイルに鍵をかけて、お金を要求する */
export const RansomArt = () => (
  <Art>
    <Doc x={7} y={12} />
    <I n="lock" x={9.5} y={19} s={13} c={RED} />
    <Arrow x={29} y={24} len={7} c={RED} />
    <circle cx={49} cy={24} r={10} stroke="currentColor" className={RED} />
    <I n="yen" x={42.5} y={17.5} s={13} c={RED} />
  </Art>
);

// ---- サイバー攻撃 --------------------------------------------------------------------------

/** 鍵を片っ端から試す */
export const BruteForceArt = () => (
  <Art>
    <I n="key" x={4} y={3} s={12} c={RED} />
    <I n="key" x={4} y={18} s={12} c={RED} />
    <I n="key" x={4} y={33} s={12} c={RED} />
    <L c={RED} d="M20 10l10 8M20 24h9M20 38l10-8" />
    <I n="lock" x={35} y={12} s={24} />
  </Art>
);

/** よそで盗んだ一覧を、別のサイトで使う */
export const PasswordListArt = () => (
  <Art>
    <L c={RED} d="M5 9h18v30H5z" />
    <I n="key" x={7} y={11} s={8} c={RED} />
    <I n="key" x={7} y={20} s={8} c={RED} />
    <I n="key" x={7} y={29} s={8} c={RED} />
    <L c={RED} d="M17 15h3M17 24h3M17 33h3" />
    <Arrow x={27} y={24} len={7} c={RED} />
    <I n="monitor" x={37} y={12} s={24} />
  </Art>
);

/** 決められた枠から、データがあふれる */
export const OverflowArt = () => (
  <Art>
    <L d="M6 16h30v16H6z" />
    <rect x={8.5} y={18.5} width={7} height={11} rx={1} fill="currentColor" className="text-gray-400" />
    <rect x={17.5} y={18.5} width={7} height={11} rx={1} fill="currentColor" className="text-gray-400" />
    <rect x={26.5} y={18.5} width={7} height={11} rx={1} fill="currentColor" className="text-gray-400" />
    <rect x={38.5} y={18.5} width={7} height={11} rx={1} fill="currentColor" className={RED} />
    <rect x={47.5} y={18.5} width={7} height={11} rx={1} fill="currentColor" className={RED} />
    <Arrow x={42} y={38} len={10} c={RED} />
  </Art>
);

/** 弱点の発見と修正の「あいだ」を突く */
export const ZeroDayArt = () => (
  <Art>
    <L d="M6 37h52" />
    <Dots at={[[12, 37], [52, 37]]} c={GRAY} />
    <I n="alert" x={5} y={15} s={14} />
    <I n="zap" x={23} y={9} s={18} c={RED} />
    <I n="shield" x={45} y={15} s={14} c="text-gray-400" />
    <L c={RED} w={3} d="M17 37h30" />
  </Art>
);

/** 見ただけでマルウェアが落ちてくる */
export const DriveByArt = () => (
  <Art>
    <L d="M9 6h46v30H9zM9 13h46M26 42h12M32 36v6" />
    <I n="bug" x={18} y={16} s={16} c={RED} />
    <L c={RED} d="M44 17v12m-4-4 4 4 4-4" />
  </Art>
);

/** 入力欄からデータベースへ命令を流し込む */
export const SqlInjectionArt = () => (
  <Art>
    <L d="M4 17h25v14H4z" />
    <L c={RED} d="M9 21l3 3-3 3M15 27h8" />
    <Arrow x={32} y={24} len={7} c={RED} />
    <I n="database" x={41} y={14} s={20} />
  </Art>
);

/** 対応表を書き換えて、偽サイトへ向ける */
export const DnsPoisonArt = () => (
  <Art>
    <I n="server" x={3} y={14} s={20} />
    <L c="text-gray-400" dash="2 3" d="M26 20 40 12" />
    <I n="globe" x={43} y={3} s={16} c="text-gray-400" />
    <L c={RED} d="M26 28l14 8m-4.5-.5L40 36l-2-4" />
    <I n="fishhook" x={43} y={28} s={17} c={RED} />
  </Art>
);

/** 正面は閉まっていても、裏口から入れる */
export const BackdoorArt = () => (
  <Art>
    <L d="M6 42V14l14-9 14 9v28z" />
    <I n="lock" x={13.5} y={22} s={13} />
    <L c={RED} d="M34 24h9v18h-9M43 24l-6 3v18" />
    <L c={RED} d="M58 34H48m3-3-3 3 3 3" />
  </Art>
);

/** 1つの組織を、いろいろな手口で長く狙う */
export const AptArt = () => (
  <Art>
    <I n="building" x={22} y={13} s={20} />
    <L c={RED} d="M5 11l12 6m-4-.5 4 .5-2-3.5M4 26h12m-3-3 3 3-3 3M5 41l12-7m-2 3.5 2-3.5-4 .5" />
    <I n="clock" x={46} y={16} s={15} c={RED} />
  </Art>
);

// ---- データ分析の手法 ----------------------------------------------------------------------

/** 2つの案を同時に出して比べる */
export const AbTestArt = () => (
  <Art>
    <L d="M6 8h22v16H6zM10 13h14M10 18h8" />
    <L c={BLUE} d="M36 8h22v16H36zM40 13h8M40 18h14" />
    <rect x={6} y={33} width={11} height={5} rx={1} fill="currentColor" className="text-gray-400" />
    <rect x={36} y={33} width={21} height={5} rx={1} fill="currentColor" className={BLUE} />
  </Art>
);

/** たくさんの項目を、少ない指標にまとめる */
export const PcaArt = () => (
  <Art>
    <Dots at={[[8, 7], [8, 15.5], [8, 24], [8, 32.5], [8, 41]]} c="text-gray-400" r={2.5} />
    <L c="text-gray-400" d="M13 8l24 8M13 16l24 2M13 24l24-4M13 24l24 8M13 32l24 2M13 40l24-4" />
    <Dots at={[[46, 17], [46, 34]]} c={BLUE} r={5} />
  </Art>
);

/** 似たものどうしを囲む */
export const ClusterArt = () => (
  <Art>
    <Dots at={[[13, 17], [20, 13], [21, 21], [14, 24]]} c={BLUE} />
    <Dots at={[[42, 26], [49, 24], [47, 33], [41, 35], [52, 30]]} c={GRAY} />
    <circle cx={17} cy={19} r={12} stroke="currentColor" strokeDasharray="3 3" className={BLUE} />
    <circle cx={46.5} cy={29.5} r={13} stroke="currentColor" strokeDasharray="3 3" className={GRAY} />
  </Art>
);

/** 大きい順に並べて、3つに区切る */
export const AbcArt = () => (
  <Art>
    <L d="M6 40h52" />
    <Bars x={8} w={6} hs={[32, 26, 15, 11, 5, 3]} c={[BLUE, BLUE, "text-brand-300", "text-brand-300", "text-gray-400", "text-gray-400"]} />
  </Art>
);

/** 大量のデータの山から掘り出す */
export const MiningArt = () => (
  <Art>
    <Dots
      at={[[7, 8], [17, 8], [27, 8], [7, 18], [17, 18], [7, 28], [17, 28], [7, 38], [17, 38], [27, 38], [37, 8], [47, 8], [57, 8]]}
      c="text-gray-300"
    />
    <I n="search" x={26} y={14} s={30} c={BLUE} />
    <L c={BLUE} d="M35 27l3-4 3 3 3-5" />
  </Art>
);

/** 集計して画面に見せる */
export const BiArt = () => (
  <Art>
    <L d="M9 5h46v31H9zM25 43h14M32 36v7" />
    <L c={BLUE} w={3} d="M17 30v-6M24 30V19M31 30v-9" />
    <L c={BLUE} d="M38 26l4-6 4 3 4-9" />
  </Art>
);

/** 横・縦・円の大きさの3つを1枚で */
export function BubbleChartFig() {
  return (
    <svg viewBox="0 0 120 80" fill="none" strokeWidth={1.5} strokeLinecap="round" className="h-20 w-[7.5rem] flex-none text-sky-900" aria-hidden>
      <path d="M12 6v62h102" stroke="currentColor" />
      {[
        [32, 52, 6],
        [58, 38, 11],
        [92, 26, 16],
        [88, 57, 4],
      ].map(([cx, cy, r]) => (
        <circle key={cx} cx={cx} cy={cy} r={r} fill="currentColor" fillOpacity={0.25} stroke="currentColor" />
      ))}
    </svg>
  );
}
