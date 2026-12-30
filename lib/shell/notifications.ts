// 週間レポートの新着と、今日のやることの残りを、バッジと通知一覧の形にする純粋関数。
// 画面（ナビのバッジ・ベル）はここで決めた結果をそのまま出す。

import { isTaskDoneToday } from "@/lib/questRoute";
import type { AppState } from "@/types";

/** まだ開いていない最新の週間レポート（GET /api/journal/unread）。 */
export type UnreadWeeklyReport = { id: string; periodStart: string; periodEnd: string };

/** 今日のやること。まだ「今日」を開いておらず件数が決まっていないときは not_started。 */
export type TodayTodo =
  | { status: "not_started" }
  | { status: "remaining"; remaining: number; total: number }
  | { status: "done" }
  | null;

/** count: 件数つき / dot: 新着だけを示す点 */
export type ShellBadge = { kind: "count"; count: number; label: string } | { kind: "dot"; label: string };

export type ShellNotification = {
  id: "weekly-report" | "today-todo";
  title: string;
  body: string;
  href: string;
};

export type ShellNotifications = {
  items: ShellNotification[];
  today: ShellBadge | null;
  report: ShellBadge | null;
  /** 週間レポートのリンク先。未読があれば、そのレポートを直接開く */
  reportHref: string;
};

/**
 * 今日のルート（/today が保存した並び）から残りを数える。/today の「済み」と同じ判定を使う。
 * routeIds: 今日のルート。まだ決まっていなければ null。
 */
export function countTodayTodo(
  state: AppState | null,
  routeIds: string[] | null,
  doneActivityIds: ReadonlySet<string>,
  now: Date = new Date(),
): TodayTodo {
  if (!state?.profile) return null;
  if (!routeIds) return { status: "not_started" };
  const ids = [...new Set(routeIds)];
  const remaining = ids.filter((id) =>
    id.startsWith("act:") ? !doneActivityIds.has(id) : !isTaskDoneToday(state, id, now),
  ).length;
  return remaining > 0 ? { status: "remaining", remaining, total: ids.length } : { status: "done" };
}

function monthDay(isoDate: string): string {
  const [, month, day] = isoDate.split("-").map(Number);
  return `${month}/${day}`;
}

export function buildShellNotifications(input: {
  weekly: UnreadWeeklyReport | null;
  todo: TodayTodo;
}): ShellNotifications {
  const { weekly, todo } = input;
  const items: ShellNotification[] = [];
  const reportHref = weekly ? `/journal/${weekly.id}` : "/report";

  if (weekly) {
    items.push({
      id: "weekly-report",
      title: "新しい週間レポートが届いています",
      body: `${monthDay(weekly.periodStart)}〜${monthDay(weekly.periodEnd)}のふりかえり`,
      href: reportHref,
    });
  }
  if (todo?.status === "remaining") {
    items.push({
      id: "today-todo",
      title: `今日のやることが、あと${todo.remaining}件あります`,
      body: `${todo.total}件のうち${todo.total - todo.remaining}件完了`,
      href: "/today",
    });
  } else if (todo?.status === "not_started") {
    items.push({
      id: "today-todo",
      title: "今日のやることを確認しましょう",
      body: "「今日」を開くと、今日の順番が決まります",
      href: "/today",
    });
  }

  return {
    items,
    today:
      todo?.status === "remaining"
        ? { kind: "count", count: todo.remaining, label: `やること残り${todo.remaining}件` }
        : todo?.status === "not_started"
          ? { kind: "dot", label: "今日のやることは未確認" }
          : null,
    report: weekly ? { kind: "dot", label: "未読の週間レポート" } : null,
    reportHref,
  };
}
