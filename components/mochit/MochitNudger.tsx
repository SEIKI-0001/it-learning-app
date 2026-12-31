"use client";

// モチットから声をかけるきっかけを見る（描画なし）。
//   画面を開いて少したった … 今日の学習・進捗・レッスン
//   学習中のできごと       … 続けてまちがえた・レッスンを終えた
// 何を言うか・言いすぎない判定は mochitNudges、吹き出しは FloatingMochit が受け持つ。
// 「リアクションレベル」が低・非表示の人には声をかけない。

import { useEffect, useSyncExternalStore } from "react";
import { topicIdFromPath } from "@/lib/mochitAi/pageContext";
import { trackMochitEvent } from "@/lib/mochitAi/client";
import { todayLocalDate } from "@/lib/userSession";
import { getMochitConsultSnapshot, subscribeMochitConsult } from "./mochitConsultStore";
import { subscribeMochitEvent } from "./mochitEventBus";
import {
  getFloatingMochitPreferencesServerSnapshot,
  getFloatingMochitPreferencesSnapshot,
  parseFloatingMochitPreferences,
  subscribeToFloatingMochitPreferences,
} from "./floatingMochitPreferences";
import {
  canNudge,
  getMochitNudge,
  lessonNudge,
  loadNudgeRecord,
  progressNudge,
  recordNudgeShown,
  setMochitNudge,
  stuckNudge,
  teachNudge,
  todayNudge,
  type MochitNudge,
} from "./mochitNudges";

const TODAY_DELAY_MS = 3_000;
const PROGRESS_DELAY_MS = 8_000;
/** 読みはじめを邪魔しない。ひととおり目を通したころに聞く。 */
const LESSON_DELAY_MS = 75_000;
/** 正誤の一言（1.4秒）が消えてから話しかける。 */
const STUCK_DELAY_MS = 2_000;
/** 完了の一言・お祝いのあと。 */
const TEACH_DELAY_MS = 4_000;
const RETRY_MS = 10_000;
const MAX_TRIES = 12;
const STUCK_STREAK = 2;

/** いま話しかけると邪魔になる、または吹き出しが見えない状態。 */
function isBusy(): boolean {
  if (document.visibilityState === "hidden" || getMochitConsultSnapshot().open || getMochitNudge()) return true;
  const active = document.activeElement;
  if (active instanceof HTMLInputElement || active instanceof HTMLTextAreaElement) return true;
  return document.querySelector(
    [
      '[role="dialog"][aria-modal="true"]',
      ".floating-mochit-overlay[role='menu']",
      ".floating-mochit-body[data-sleep='sleepy']",
      ".floating-mochit-body[data-activity='studying']",
      // 配色「モチット」で見出しのモチットが見えている間は、常駐モチットは隠れている
      "html[data-theme='mochit'][data-mochit-guide-in-view]",
    ].join(","),
  ) !== null;
}

function show(nudge: MochitNudge): void {
  const date = todayLocalDate();
  const now = Date.now();
  if (!canNudge(loadNudgeRecord(date), nudge, now)) return;
  recordNudgeShown(date, nudge.key, now);
  setMochitNudge(nudge);
  trackMochitEvent("mochit_nudge_shown", { source: nudge.kind });
}

/** delay 後に声をかける。取り込み中なら少し待って試し直す。戻り値で取り消す。 */
function schedule(build: () => MochitNudge | null, delayMs: number): () => void {
  let tries = 0;
  let timer = window.setTimeout(function attempt() {
    const nudge = isBusy() ? null : build();
    if (nudge) {
      show(nudge);
      return;
    }
    tries += 1;
    if (tries < MAX_TRIES) timer = window.setTimeout(attempt, RETRY_MS);
  }, delayMs);
  return () => window.clearTimeout(timer);
}

export default function MochitNudger({ pathname }: { pathname: string }) {
  const snapshot = useSyncExternalStore(
    subscribeToFloatingMochitPreferences,
    getFloatingMochitPreferencesSnapshot,
    getFloatingMochitPreferencesServerSnapshot,
  );
  const preferences = parseFloatingMochitPreferences(snapshot || null);
  const enabled = snapshot !== null && preferences.visible && preferences.reactionLevel !== "low";
  const topicId = topicIdFromPath(pathname);

  useEffect(() => {
    if (!enabled) return;
    const cancel =
      pathname === "/today"
        ? schedule(() => todayNudge(getMochitConsultSnapshot().today, new Date().getHours()), TODAY_DELAY_MS)
        : pathname === "/progress"
          ? schedule(progressNudge, PROGRESS_DELAY_MS)
          : topicId
            ? schedule(() => lessonNudge(topicId), LESSON_DELAY_MS)
            : null;
    return () => {
      cancel?.();
      setMochitNudge(null);
    };
  }, [enabled, pathname, topicId]);

  // 学習中のできごと。試験（模試・突破試験）では話しかけないよう、レッスンだけを見る。
  useEffect(() => {
    if (!enabled || !topicId) return;
    let misses = 0;
    let cancel: (() => void) | null = null;
    const unsubscribe = subscribeMochitEvent((signal) => {
      cancel?.();
      cancel = null;
      setMochitNudge(null);
      if (signal.type === "incorrect") {
        misses += 1;
        if (misses < STUCK_STREAK) return;
        misses = 0;
        cancel = schedule(
          // 次の問題へ進んだあとは、もう話題の問題が無い
          () => (getMochitConsultSnapshot().question ? stuckNudge(topicId) : null),
          STUCK_DELAY_MS,
        );
        return;
      }
      misses = 0;
      if (signal.type === "taskComplete" || signal.type === "allCorrect") {
        cancel = schedule(() => teachNudge(topicId), TEACH_DELAY_MS);
      }
    });
    return () => {
      cancel?.();
      unsubscribe();
    };
  }, [enabled, topicId]);

  // 会話が始まったら引っ込める。問題についての声かけは、その問題が画面から消えたときも引っ込める。
  useEffect(
    () =>
      subscribeMochitConsult(() => {
        const consult = getMochitConsultSnapshot();
        if (consult.open || (getMochitNudge()?.kind === "stuck" && !consult.question)) setMochitNudge(null);
      }),
    [],
  );

  return null;
}
