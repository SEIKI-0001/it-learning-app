// 学習の記録や既読が変わったことを、ナビのバッジへ伝える合図（同じタブの中だけ）。
// 値は運ばない。受け取った側（useShellNotifications）が保存先を読み直す。

const REFRESH_EVENT = "fequest:shellRefresh";

/** todo: 今日のやること（端末の保存内容） / report: 週間レポートの既読（サーバー） */
export type ShellRefreshTarget = "todo" | "report";

export function requestShellRefresh(target: ShellRefreshTarget): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent<ShellRefreshTarget>(REFRESH_EVENT, { detail: target }));
}

export function subscribeShellRefresh(onRefresh: (target: ShellRefreshTarget) => void): () => void {
  const listener = (event: Event) => onRefresh((event as CustomEvent<ShellRefreshTarget>).detail);
  window.addEventListener(REFRESH_EVENT, listener);
  return () => window.removeEventListener(REFRESH_EVENT, listener);
}
