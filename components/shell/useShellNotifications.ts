"use client";

import { useEffect, useState } from "react";
import {
  buildShellNotifications,
  countTodayTodo,
  type ShellNotifications,
  type TodayTodo,
  type UnreadWeeklyReport,
} from "@/lib/shell/notifications";
import { subscribeShellRefresh } from "@/lib/shell/refresh";
import { loadTodayRouteIds } from "@/lib/questRoute";
import { loadTodayActivityLog } from "@/lib/todayActivityLog";
import { loadAppState } from "@/lib/storage";
import { todayLocalDate } from "@/lib/userSession";

const TODO_DELAY_MS = 200;
/** 画面に戻ってきたとき、前回の確認からこれだけ経っていれば週間レポートを確かめ直す */
const REPORT_STALE_MS = 10 * 60_000;

function readTodo(): TodayTodo {
  const date = todayLocalDate();
  return countTodayTodo(
    loadAppState(),
    loadTodayRouteIds(date),
    new Set(Object.keys(loadTodayActivityLog(date).done)),
  );
}

async function fetchUnreadWeekly(): Promise<UnreadWeeklyReport | null> {
  const response = await fetch("/api/journal/unread");
  // 未ログイン・一時的な失敗ではバッジを出さないだけ。
  if (!response.ok) return null;
  const body = (await response.json()) as { weekly?: UnreadWeeklyReport | null };
  return body.weekly ?? null;
}

/** ナビのバッジとベルの中身。画面の移動では読み直さず、記録が変わった合図と画面への復帰で更新する。 */
export function useShellNotifications(): ShellNotifications {
  const [todo, setTodo] = useState<TodayTodo>(null);
  const [weekly, setWeekly] = useState<UnreadWeeklyReport | null>(null);

  useEffect(() => {
    let cancelled = false;
    let timer = 0;
    let reportCheckedAt = 0;

    // 保存は続けて何度も起きるので、まとめて1回だけ数える。
    const refreshTodo = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        const next = readTodo();
        setTodo((current) => (JSON.stringify(current) === JSON.stringify(next) ? current : next));
      }, TODO_DELAY_MS);
    };
    const refreshReport = () => {
      reportCheckedAt = Date.now();
      void fetchUnreadWeekly()
        .then((next) => {
          if (!cancelled) setWeekly(next);
        })
        .catch(() => undefined);
    };
    const onVisible = () => {
      if (document.visibilityState !== "visible") return;
      refreshTodo();
      if (Date.now() - reportCheckedAt > REPORT_STALE_MS) refreshReport();
    };

    refreshTodo();
    refreshReport();
    const unsubscribe = subscribeShellRefresh((target) =>
      target === "todo" ? refreshTodo() : refreshReport(),
    );
    document.addEventListener("visibilitychange", onVisible);
    // 別のタブで学習を進めたとき
    window.addEventListener("storage", refreshTodo);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      unsubscribe();
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("storage", refreshTodo);
    };
  }, []);

  return buildShellNotifications({ weekly, todo });
}
