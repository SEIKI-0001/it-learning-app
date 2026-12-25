"use client";

// 画面遷移・配色の変更に合わせて <html data-theme> を付け直す（最初の描画前は themeBootScript が付ける）。

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { documentThemeFor } from "@/lib/theme";
import { useThemePreference } from "@/lib/useTheme";

export default function ThemeSync() {
  const pathname = usePathname();
  const preference = useThemePreference();
  useEffect(() => {
    const theme = documentThemeFor(preference, pathname ?? "/");
    document.documentElement.setAttribute("data-theme", theme);
    // 専用の書体は、その配色を選んだ人だけが読み込む（文字の範囲ごとに分割済み）
    if (theme === "mochit") void import("./mochitFonts");
    if (theme === "calm") void import("./calmFonts");
  }, [preference, pathname]);
  return null;
}
