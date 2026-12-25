// 画面の配色テーマ。端末ごとに localStorage へ保存する（既定=スタンダード）。初回設定と、設定・進捗でいつでも選べる。
//   - ice:     「スタンダード」氷色の地に白いカード、主ボタンは青
//   - mochit:  「ポップ」LP のB案と同じ、ミントの見出し帯・紺の太線・丸ゴシック（app/theme-mochit.css）
//   - calm:    「目にやさしい」まぶしさと色数を抑え、読み分けやすい UD 書体にする（app/theme-calm.css）
//   - dark:    「ダーク」暗い地に暗いカード。立体模型など色を直書きした絵だけ明るいまま（app/theme-dark.css）
// 値（ice など）は保存済みの端末があるので変えない。画面に出す名前は THEME_OPTIONS の label だけを直す。
// 公開ページ（LP・ガイド・解説など）は常に classic（別にデザインしているため。利用者は選べない）。
// 以前選べた「クラシック」を保存している端末は、スタンダードとして扱う。
// このファイルはサーバーからも読む（layout の themeBootScript）ので React に依存させない。
// 最初の描画前に付けるため、同じ判定を themeBootScript でも行う（app/layout.tsx）。

import { PUBLIC_PREFIXES } from "@/lib/auth/publicRoutes";

export type ThemePreference = "ice" | "mochit" | "calm" | "dark";
export type DocumentTheme = ThemePreference | "classic";

export const THEME_STORAGE_KEY = "fequest:theme";
/** 旧版（/progress のライト・ダーク切り替え）の保存先。ダークを選んでいた人は引き継ぐ */
const LEGACY_SCHEME_KEY = "fequest:colorScheme";
const CHANGE_EVENT = "fequest:themeChange";
/** 確認用ページ（テスト環境）は /lp 配下だがアプリ画面として扱う */
const APP_PREVIEW_PREFIX = "/lp/preview";

export const THEME_OPTIONS: { value: ThemePreference; label: string; note: string }[] = [
  { value: "ice", label: "スタンダード", note: "白と青のすっきりした画面" },
  { value: "mochit", label: "ポップ", note: "モチットが案内する、丸くて明るい画面" },
  { value: "calm", label: "目にやさしい", note: "まぶしさと色数を抑えた、読みやすい画面" },
  { value: "dark", label: "ダーク", note: "夜や暗い部屋で見やすい、黒い画面" },
];

function parsePreference(stored: string | null, legacy: string | null): ThemePreference {
  if (stored === "ice" || stored === "mochit" || stored === "calm" || stored === "dark") return stored;
  return stored === null && legacy === "dark" ? "dark" : "ice";
}

export function readThemePreference(): ThemePreference {
  try {
    return parsePreference(
      window.localStorage.getItem(THEME_STORAGE_KEY),
      window.localStorage.getItem(LEGACY_SCHEME_KEY),
    );
  } catch {
    return "ice";
  }
}

export function saveThemePreference(preference: ThemePreference): void {
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, preference);
    window.localStorage.removeItem(LEGACY_SCHEME_KEY);
  } catch {
    /* 保存できなくても、この表示中は切り替わる */
  }
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

export function isPublicThemePath(pathname: string): boolean {
  if (pathname === APP_PREVIEW_PREFIX || pathname.startsWith(`${APP_PREVIEW_PREFIX}/`)) return false;
  return PUBLIC_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
}

/** <html data-theme> に付ける値。 */
export function documentThemeFor(preference: ThemePreference, pathname: string): DocumentTheme {
  if (isPublicThemePath(pathname)) return "classic";
  return preference;
}

/** 配色の変更（この画面での保存・他のタブでの保存）を購読する。 */
export function subscribeTheme(onChange: () => void): () => void {
  window.addEventListener(CHANGE_EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(CHANGE_EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

/**
 * 最初の描画前に <html data-theme> を付けるスクリプト（app/layout.tsx の <head> に置く）。
 * 判定は documentThemeFor と同じ。読めないときはスタンダード（公開ページはクラシック）。
 */
export function themeBootScript(): string {
  const prefixes = JSON.stringify(PUBLIC_PREFIXES);
  return `(function(){var d=document.documentElement,p=location.pathname,pre=${prefixes},pv=${JSON.stringify(APP_PREVIEW_PREFIX)};var pub=!(p===pv||p.indexOf(pv+"/")===0)&&pre.some(function(x){return p===x||p.indexOf(x+"/")===0});var t="ice";try{var s=localStorage.getItem(${JSON.stringify(THEME_STORAGE_KEY)});if(s==="mochit"||s==="calm"||s==="dark")t=s;else if(!s&&localStorage.getItem(${JSON.stringify(LEGACY_SCHEME_KEY)})==="dark")t="dark";}catch(e){}d.setAttribute("data-theme",pub?"classic":t);})();`;
}
