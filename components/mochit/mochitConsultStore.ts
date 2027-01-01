// モチット相談（AI 相談シート）のストア。ページ → 常駐モチットへの一方向の受け渡し口。
//
// - 開閉: 常駐モチットのタップ、または画面内の「モチットに聞く」ボタンから開く。
// - 表示中の問題: 問題画面が「回答後の問題」を公開する。未回答の問題は公開しない
//   （正解をモチットに聞けてしまうと確認問題・試験の判定材料が崩れるため）。
// - 今日のルート: Today が既存ロジックで決めたタスクを公開する（モチットは作り直さない）。
// - モチットからの会話: 問いかけ・声かけへの返事から、モチットが先に話した状態で開く。
// - 振り返り: Today の完了を受けて、その日1回だけ「30秒だけ振り返る」を差し出す。
//
// どれも React 外の小さな外部ストア（useSyncExternalStore で読む）。学習ロジックには触れない。

import type {
  MochitIntent,
  MochitQuestionContext,
  MochitTalk,
  MochitTodaySnapshot,
} from "@/lib/mochitAi/types";

export type MochitReflectionStatus = "none" | "offered" | "dismissed" | "completed";

export type MochitConsultEntrance = "pet" | "question_button" | "reflection" | "talk" | "nudge";

export type MochitConsultState = {
  /** 相談シートがこの画面に置かれているか（初期設定前・公開ページでは無い）。 */
  available: boolean;
  open: boolean;
  /** 開くたびに増える（シートが「開いた瞬間」を知るため）。 */
  openSeq: number;
  /** 開いた入口。計測用。 */
  openedFrom: MochitConsultEntrance | null;
  /** 開くと同時に始めたい相談（「モチットに聞く」ボタン・振り返り・モチットからの会話）。 */
  pending:
    | { kind: "question" | "reflection" | "talk" }
    | { kind: "send"; message: string; intent: MochitIntent }
    | null;
  /** モチットから始めた会話。画面を移るか、別の問題の相談を始めるまで話題として保つ。 */
  talk: MochitTalk | null;
  /** 画面に表示中の、回答済みの問題。 */
  question: { owner: string; context: MochitQuestionContext } | null;
  today: MochitTodaySnapshot | null;
  reflection: { date: string; status: MochitReflectionStatus };
};

const REFLECTION_STORAGE_KEY = "fequest:mochitReflection:v1";

let state: MochitConsultState = {
  available: false,
  open: false,
  openSeq: 0,
  openedFrom: null,
  pending: null,
  talk: null,
  question: null,
  today: null,
  reflection: { date: "", status: "none" },
};
const listeners = new Set<() => void>();

function emit(next: MochitConsultState) {
  state = next;
  for (const listener of listeners) listener();
}

export function subscribeMochitConsult(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getMochitConsultSnapshot(): MochitConsultState {
  return state;
}

export function openMochitConsult(options: {
  from?: MochitConsultState["openedFrom"];
  question?: MochitQuestionContext;
  reflection?: boolean;
  /** モチットが先に話した状態で開く。 */
  talk?: MochitTalk;
  /** 開くと同時に送る発話（声かけの返事ボタン）。 */
  send?: { message: string; intent: MochitIntent };
} = {}) {
  const from = options.from ?? "pet";
  const question = options.question
    ? { owner: "ask-button", context: options.question }
    : state.question;
  emit({
    ...state,
    open: true,
    openSeq: state.openSeq + 1,
    openedFrom: from,
    question,
    // モチットを直接タップしたときだけ、途中の会話の続きから開く
    talk: options.talk ?? (from === "pet" ? state.talk : null),
    pending: options.question
      ? { kind: "question" }
      : options.reflection
        ? { kind: "reflection" }
        : options.talk
          ? { kind: "talk" }
          : options.send
            ? { kind: "send", ...options.send }
            : null,
  });
}

/** 相談シートが置かれた／外れたことを知らせる。会話を始めるボタンは、あるときだけ出す。 */
export function setMochitConsultAvailable(available: boolean) {
  if (state.available === available) return;
  emit({ ...state, available });
}

/** 会話の話題を差し替える（相談の途中で「自分の言葉で説明する」に切り替えたとき・画面を移ったとき）。 */
export function setMochitTalk(talk: MochitTalk | null) {
  if (state.talk === talk) return;
  emit({ ...state, talk });
}

export function closeMochitConsult() {
  if (!state.open) return;
  emit({ ...state, open: false, pending: null });
}

/** 開いた直後の相談を受け取ったら消す（二重に送らない）。 */
export function consumeMochitConsultPending() {
  if (!state.pending) return;
  emit({ ...state, pending: null });
}

/**
 * 表示中の回答済み問題を公開する。owner は公開したコンポーネントの識別子で、
 * 取り下げ（null）は同じ owner のものだけを消す（別の問題を消さない）。
 */
export function publishMochitQuestion(owner: string, context: MochitQuestionContext | null) {
  if (context) {
    if (state.question?.owner === owner && state.question.context.questionId === context.questionId
      && state.question.context.selectedLabel === context.selectedLabel) return;
    // 新しく問題に答えたら、次に開いたときの話題はその問題にする（開いている会話は途中で変えない）
    emit({ ...state, question: { owner, context }, talk: state.open ? state.talk : null });
    return;
  }
  if (state.question?.owner !== owner) return;
  emit({ ...state, question: null });
}

export function publishMochitToday(snapshot: MochitTodaySnapshot | null) {
  if (JSON.stringify(state.today) === JSON.stringify(snapshot)) return;
  emit({ ...state, today: snapshot });
}

// ---------------------------------------------------------------------------
// 振り返り（1日1回・強制しない）
// ---------------------------------------------------------------------------

function readReflectionRecord(): { date: string; status: MochitReflectionStatus } | null {
  try {
    const raw = window.localStorage.getItem(REFLECTION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { date?: unknown; status?: unknown };
    if (typeof parsed.date !== "string") return null;
    if (parsed.status !== "dismissed" && parsed.status !== "completed") return null;
    return { date: parsed.date, status: parsed.status };
  } catch {
    return null;
  }
}

function writeReflectionRecord(date: string, status: "dismissed" | "completed") {
  try {
    window.localStorage.setItem(REFLECTION_STORAGE_KEY, JSON.stringify({ date, status }));
  } catch {
    // 保存できなくても、その画面の間は同じ状態を保つ
  }
}

/**
 * 今日の学習が完了したときに呼ぶ。その日にもう閉じた／終えた振り返りは出し直さない。
 * 新しく差し出したときだけ true。
 */
export function offerMochitReflection(date: string): boolean {
  if (state.reflection.date === date && state.reflection.status !== "none") return false;
  const record = readReflectionRecord();
  if (record && record.date === date) {
    emit({ ...state, reflection: record });
    return false;
  }
  emit({ ...state, reflection: { date, status: "offered" } });
  return true;
}

export function settleMochitReflection(status: "dismissed" | "completed") {
  const { date } = state.reflection;
  if (!date) return;
  writeReflectionRecord(date, status);
  emit({ ...state, reflection: { date, status } });
}

/** テスト用：ストアを初期状態へ戻す。 */
export function resetMochitConsultStoreForTest() {
  state = {
    available: false,
    open: false,
    openSeq: 0,
    openedFrom: null,
    pending: null,
    talk: null,
    question: null,
    today: null,
    reflection: { date: "", status: "none" },
  };
  for (const listener of listeners) listener();
}
