// モチットを開いたページから「最初に出す候補」を決める（純関数）。
// モチット自体は全ページ共通の1コンポーネントで、ここは候補の出し分けだけを受け持つ。

import type { MochitIntent, MochitPageKind, MochitQuickAction } from "./types";

function within(pathname: string, prefix: string): boolean {
  return pathname === prefix || pathname.startsWith(`${prefix}/`);
}

/**
 * パスからページの種類を決める。問題を表示中かどうかはパスでは分からないので、
 * 呼び出し側が「回答済みの問題が公開されている」ときに question へ上書きする。
 */
export function pageKindForPath(pathname: string): MochitPageKind {
  if (within(pathname, "/today")) return "today";
  if (within(pathname, "/progress") || within(pathname, "/plan")) return "progress";
  if (topicIdFromPath(pathname)) return "learn";
  return "general";
}

/** 学習ページ（/learn/<theme>/<section>/<topicId>・/topics/<topicId>）のトピックID。 */
export function topicIdFromPath(pathname: string): string | null {
  const segments = pathname.split("/").filter(Boolean);
  if (segments[0] === "learn" && segments.length === 4) return decodeURIComponent(segments[3]);
  if (segments[0] === "topics" && segments.length === 2 && segments[1] !== "theme") {
    return decodeURIComponent(segments[1]);
  }
  return null;
}

const STATUS: MochitQuickAction = {
  id: "status",
  label: "今の学習状況を見る",
  intent: "status",
  message: "今の学習状況を教えて",
};

const QUICK_ACTIONS: Record<MochitPageKind, readonly MochitQuickAction[]> = {
  today: [
    STATUS,
    { id: "today_next", label: "今日あと何をすればいい？", intent: "today", message: "今日あと何をすればいい？" },
    { id: "today_consult", label: "今日のタスクについて相談", intent: "today", message: "今日のタスクについて相談したい" },
  ],
  question: [
    { id: "q_explain", label: "この問題を説明して", intent: "question", message: "この問題を説明して" },
    { id: "q_why_wrong", label: "なぜ自分の回答ではダメ？", intent: "question", message: "なぜ自分の回答ではダメなの？" },
    { id: "q_simpler", label: "もっと簡単に説明して", intent: "question", message: "もっと簡単に説明して" },
    { id: "q_field", label: "この分野について質問する", intent: "question", message: "この分野で押さえるべきポイントは？" },
  ],
  learn: [
    { id: "learn_simple", label: "この内容を簡単に説明して", intent: "learn", message: "この内容を簡単に説明して" },
    { id: "learn_analogy", label: "たとえ話で教えて", intent: "learn", message: "身近なものにたとえて説明して" },
    { id: "learn_teach", label: "自分の言葉で説明してみる", intent: "teach", message: "", local: "teach" },
    { id: "learn_importance", label: "この内容はどれくらい重要？", intent: "learn", message: "この内容は試験でどれくらい重要？" },
    { id: "learn_status", label: "関連する学習状況を見る", intent: "learn", message: "この内容に関係する自分の学習状況を教えて" },
  ],
  progress: [
    { id: "p_level", label: "今の実力を教えて", intent: "status", message: "今の実力を教えて" },
    { id: "p_weak", label: "苦手なところを教えて", intent: "status", message: "苦手なところを教えて" },
    { id: "p_growth", label: "最近伸びたところを教えて", intent: "status", message: "最近伸びたところを教えて" },
    { id: "p_exam", label: "試験までの進み具合を教えて", intent: "plan", message: "試験までの進み具合を教えて" },
  ],
  general: [
    STATUS,
    { id: "g_today", label: "今日やることについて相談", intent: "today", message: "今日は何をすればいい？" },
    { id: "g_question", label: "分からないことを聞く", intent: "general", message: "" },
  ],
};

/**
 * ページの種類に応じた初期候補。message が空の候補は「入力欄へフォーカスするだけ」
 * （自由入力を促す）として扱う。
 */
export function quickActionsFor(page: MochitPageKind): readonly MochitQuickAction[] {
  return QUICK_ACTIONS[page];
}

const ANALOGY: MochitQuickAction = {
  id: "fu_analogy", label: "たとえ話で", intent: "learn", message: "身近なものにたとえて説明して",
};
const TEACH: MochitQuickAction = {
  id: "fu_teach", label: "自分の言葉で説明してみる", intent: "teach", message: "", local: "teach",
};
const BACK_TO_STUDY: MochitQuickAction = {
  id: "fu_close", label: "学習にもどる", intent: "general", message: "", local: "close",
};

/** モチットの返事のあとに出す追いかけ候補。一往復で会話が途切れないよう、どの相談にも用意する。 */
const FOLLOW_UPS: Record<MochitIntent, readonly MochitQuickAction[]> = {
  question: [
    { id: "fu_simpler", label: "もっと簡単に", intent: "question", message: "もっと簡単に説明して" },
    { id: "fu_example", label: "具体例で", intent: "question", message: "具体例で説明して" },
    { id: "fu_detail", label: "もう少し詳しく", intent: "question", message: "もう少し詳しく教えて" },
    TEACH,
  ],
  learn: [
    ANALOGY,
    { id: "fu_learn_exam", label: "試験ではどう出る？", intent: "learn", message: "試験ではどこに気をつければいい？" },
    TEACH,
  ],
  status: [
    { id: "fu_weak", label: "苦手をもう少し詳しく", intent: "status", message: "苦手なところをもう少し詳しく教えて" },
    { id: "fu_next", label: "次は何をすればいい？", intent: "today", message: "今日は何をすればいい？" },
  ],
  today: [
    { id: "fu_why", label: "どうしてそれが先？", intent: "today", message: "どうしてそれを先にやるといいの？" },
    { id: "fu_short", label: "5分しかないときは？", intent: "today", message: "今日は5分しかないとき、どれをやればいい？" },
  ],
  plan: [
    { id: "fu_plan_today", label: "今日は何をすればいい？", intent: "today", message: "今日は何をすればいい？" },
    { id: "fu_plan_weak", label: "どこを伸ばすといい？", intent: "status", message: "次に伸ばすといいところを教えて" },
  ],
  general: [
    { id: "fu_today", label: "今日は何をすればいい？", intent: "today", message: "今日は何をすればいい？" },
    { id: "fu_status", label: "今の学習状況は？", intent: "status", message: "今の学習状況を教えて" },
  ],
  hook: [ANALOGY, TEACH, BACK_TO_STUDY],
  recall: [ANALOGY, TEACH, BACK_TO_STUDY],
  teach: [ANALOGY, BACK_TO_STUDY],
  // 振り返りは「特になし（終わる）」だけを出し、引き延ばさない
  reflection: [],
};

/** hasTopic: 話題のトピックが決まっているか。決まっていなければ「説明してみる」は出せない。 */
export function followUpsFor(intent: MochitIntent, hasTopic: boolean): readonly MochitQuickAction[] {
  return hasTopic ? FOLLOW_UPS[intent] : FOLLOW_UPS[intent].filter((action) => action.local !== "teach");
}

/** モチットの問いかけに、まだ答えていないあいだの助け舟。 */
const TALK_HINTS: Partial<Record<MochitIntent, readonly MochitQuickAction[]>> = {
  hook: [
    { id: "talk_hook_hint", label: "考えるヒントがほしい", intent: "hook", message: "見当がつかないから、考えるヒントをちょうだい" },
  ],
  recall: [
    { id: "talk_recall_hint", label: "ヒントがほしい", intent: "recall", message: "ヒントをちょうだい" },
    { id: "talk_recall_tell", label: "わからない、教えて", intent: "recall", message: "わからないから、答えを教えて" },
  ],
  teach: [
    { id: "talk_teach_start", label: "何から話せばいい？", intent: "teach", message: "何から説明すればいい？" },
  ],
};

export function talkHintsFor(intent: MochitIntent): readonly MochitQuickAction[] {
  return TALK_HINTS[intent] ?? [];
}
