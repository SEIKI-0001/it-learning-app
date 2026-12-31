// アプリで最後に開いていた画面。公開ページ（学習ガイドなど）の「学習に戻る」が使う。
// fequest: で始まるので、ログアウト時に clearLocalUserData（lib/userSession）が消す。

import { resolveShellLocation } from "@/lib/shell/navigation";

export const LAST_APP_PATH_KEY = "fequest:lastAppPath";

/** クエリは残さない（LINE の一時トークン ?t= が入ることがあるため）。pathname だけを渡す。 */
export function saveLastAppPath(pathname: string): void {
  try {
    window.localStorage.setItem(LAST_APP_PATH_KEY, pathname);
  } catch {
    /* 保存できない端末では「学習に戻る」が出ないだけ */
  }
}

/** アプリの画面と確かめられたパスだけを返す。使ったことがない端末では null。 */
export function readLastAppPath(): string | null {
  try {
    const path = window.localStorage.getItem(LAST_APP_PATH_KEY);
    return resolveShellLocation(path) ? path : null;
  } catch {
    return null;
  }
}
