// 操作ガイド（実画面に重ねるコーチマーク）の台本と入口。
// 紹介動画（/tutorial）は「使ってみたい」を担い、操作はこのガイドが実画面の上で教える。
// 表示のきっかけは URL の ?guide=<値> だけにする（オンボーディング完了時と「その他」からの再表示）。
// 既読フラグを持たないので、端末をまたいでも既存ユーザーに突然出ることはない。
// 「今日」は初回ガイド（?guide=1）と、「その他」から開く詳しい案内（?guide=today）の2つ。
// 初回ガイドは最初の1件を始めるための2画面だけにする（登録しても始めない人が多いため、説明を増やさない）。
// ほかのページは見方ガイド（?guide=learn など）。

export const FIRST_RUN_GUIDE_PARAM = "guide";
export const FIRST_RUN_GUIDE_HREF = `/today?${FIRST_RUN_GUIDE_PARAM}=1`;

export type FirstRunGuideStep = {
  id: string;
  /** 照らす要素。null は画面中央のあいさつ。見つからない要素のステップは飛ばす。 */
  target: string | null;
  title: string;
  body: string;
};

export type PageGuideId = "firstRun" | "today" | "learn" | "progress" | "more";

export type PageGuide = {
  /** ?guide= の値。初回ガイドは既存の入口（?guide=1）を保つ。 */
  param: string;
  path: string;
  /** 最後のステップのボタン */
  doneLabel: string;
  /** 最後のステップのボタンで、閉じると同時に押すリンク */
  doneTarget?: string;
  steps: readonly FirstRunGuideStep[];
};

const START_BUTTON = '[data-guide="today-start"]';

export const FIRST_RUN_GUIDE_STEPS: readonly FirstRunGuideStep[] = [
  {
    id: "cues",
    target: '[data-guide="today-cues"]',
    title: "ようこそ！やることは上から順番に",
    body: "今日の学習がここに並んでいます。忙しい日は、上の「学習量」で5分だけにもできます。",
  },
  {
    id: "start",
    target: START_BUTTON,
    title: "まずは1件、始めてみましょう",
    body: "この青いボタンで、いまの1件がすぐ始まります。詳しい使い方は「その他」からいつでも見られます。",
  },
];

const TODAY_GUIDE_STEPS: readonly FirstRunGuideStep[] = [
  {
    id: "welcome",
    target: null,
    title: "「今日」は毎日のスタート地点です",
    body: "画面の使い方を、30秒で案内します。",
  },
  {
    id: "cues",
    target: '[data-guide="today-cues"]',
    title: "やることは上から順番に",
    body: "今日の学習が順番に並んでいます。右下の青いボタンを押せば、いまの1件がそのまま始まります。",
  },
  {
    id: "budget",
    target: '[data-guide="today-budget"]',
    title: "忙しい日は学習量を変えられます",
    body: "5分だけの日もOK。選んだ時間に合わせて、今日の順番が組み直されます。",
  },
  {
    id: "missions",
    target: '[data-guide="today-missions"]',
    title: "3つのミッションで宝箱",
    body: "学習を進めると自然にたまります。3つそろったら宝箱を開けてXPを受け取りましょう。",
  },
  {
    id: "mochit",
    target: ".mochit-companion",
    title: "困ったらモチットに相談",
    body: "タップすると勉強の相談ができます。長押しでメニュー、ドラッグで好きな場所へ動かせます。",
  },
  {
    id: "nav",
    target: "nav[data-app-nav]",
    title: "画面の切り替えはここから",
    body: "学ぶ＝教材一覧、演習＝復習と模試、進捗＝合格までの道のり。今日のやることが残っているときや、新しい週間レポートが届いたときは、アイコンに印が付きます。使い方動画とこのガイドは「その他」からいつでも見返せます。",
  },
];

const LEARN_GUIDE_STEPS: readonly FirstRunGuideStep[] = [
  {
    id: "welcome",
    target: null,
    title: "「学ぶ」は教材の本棚です",
    body: "試験範囲のレッスンが、参考書の章立てで並んでいます。見方を順に案内します。",
  },
  {
    id: "overall",
    target: '[data-guide="learn-overall"]',
    title: "全体でどこまで学んだか",
    body: "学習済みのレッスン数と割合です。レッスンを学び終えるたびに伸びていきます。",
  },
  {
    id: "continue",
    target: '[data-guide="learn-continue"]',
    title: "前回の続きはここから",
    body: "「続きから学ぶ」を押すと、最後に開いたレッスンの続きへすぐに戻れます。",
  },
  {
    id: "filter",
    target: '[data-guide="learn-filter"]',
    title: "タブと検索で探す",
    body: "上のタブで3分野（ストラテジ・マネジメント・テクノロジ）に絞り込めます。章の名前はここで、レッスンや単語は画面上の検索から探せます。",
  },
  {
    id: "themes",
    target: '[data-guide="learn-themes"]',
    title: "章を押すとレッスンが開きます",
    body: "1行が1つの章です。押すと中のレッスン一覧が開きます。右の表示と左の色の線で、学習中・復習待ち・習得済みが分かります。",
  },
  {
    id: "theme-exam",
    target: '[data-guide="learn-theme-exam"]',
    title: "章の仕上げに総まとめ試験",
    body: "章を学び終えたら、本試験に近い形式の問題で理解を確かめましょう。",
  },
];

const PROGRESS_GUIDE_STEPS: readonly FirstRunGuideStep[] = [
  {
    id: "welcome",
    target: null,
    title: "「進捗」は合格までの地図です",
    body: "いまどこにいて、合格まで何が残っているかをまとめています。見方を順に案内します。",
  },
  {
    id: "readiness",
    target: '[data-guide="progress-readiness"]',
    title: "合格準備度はいちばん大切な指標",
    body: "いまの実力を100点満点で示します。解いた問題が少ないうちは「仮の点数」です。判定に足りないものを埋めるほど、確かになります。",
  },
  {
    id: "kpis",
    target: '[data-guide="progress-kpis"]',
    title: "試験日に間に合うかをひと目で",
    body: "試験までの日数と、いまの学習時間で間に合うかの見込みです。",
  },
  {
    id: "road",
    target: '[data-guide="progress-road"]',
    title: "合格までの道のり",
    body: "CP（チェックポイント）を順に突破すると試験本番です。青い点がいまの場所。点を押すと完了条件を確認できます。",
  },
  {
    id: "gate",
    target: '[data-guide="progress-gate"]',
    title: "いまのCPに必要なこと",
    body: "下に並ぶ条件がそろうと突破試験に挑戦できます。合格すると次のCPへ進みます。",
  },
  {
    id: "breakdown",
    target: '[data-guide="progress-breakdown"]',
    title: "得意な分野と、直したい分野",
    body: "分野ごとの準備度です。その下の復習したいトピックは、押すと確認問題へ進めます。",
  },
];

const MORE_GUIDE_STEPS: readonly FirstRunGuideStep[] = [
  {
    id: "welcome",
    target: null,
    title: "困ったときに開くページです",
    body: "使い方の案内と、ご意見、プランの確認をまとめています。試験日や学習時間を変えるときは、同じ「その他」の中の「設定」へ。",
  },
  {
    id: "howto",
    target: '[data-guide="more-使い方"]',
    title: "迷ったらここ",
    body: "使い方動画と、各ページの操作ガイドをいつでも見返せます。",
  },
  {
    id: "opinions",
    target: '[data-guide="more-opinions"]',
    title: "気づいたことは意見箱へ",
    body: "分かりにくい所や欲しい機能があれば、ここから送れます。",
  },
  {
    id: "billing",
    target: "#billing",
    title: "プランの確認",
    body: "いまのプランの確認やお支払いはここから行えます。",
  },
];

export const PAGE_GUIDES: Record<PageGuideId, PageGuide> = {
  firstRun: {
    param: "1",
    path: "/today",
    doneLabel: "学習を始める",
    doneTarget: START_BUTTON,
    steps: FIRST_RUN_GUIDE_STEPS,
  },
  today: { param: "today", path: "/today", doneLabel: "閉じる", steps: TODAY_GUIDE_STEPS },
  learn: { param: "learn", path: "/learn", doneLabel: "閉じる", steps: LEARN_GUIDE_STEPS },
  progress: { param: "progress", path: "/progress", doneLabel: "閉じる", steps: PROGRESS_GUIDE_STEPS },
  more: { param: "more", path: "/more", doneLabel: "閉じる", steps: MORE_GUIDE_STEPS },
};

export function pageGuideHref(id: PageGuideId): string {
  const guide = PAGE_GUIDES[id];
  return `${guide.path}?${FIRST_RUN_GUIDE_PARAM}=${guide.param}`;
}
