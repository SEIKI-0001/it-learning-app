import type { CSSProperties, ReactNode } from "react";
import "./klee/klee.css";

// 週間レポートだけで使う手書き風の書体。日記として「人が書いた」感触を出す。
// 和文グリフは unicode-range で分割してあり、使う分だけ読み込まれる（klee/klee.css。更新は scripts/vendor-fonts.mjs）。
const DIARY_FONT = { "--font-diary": '"Klee One"' } as CSSProperties;

export default function ReportLayout({ children }: { children: ReactNode }) {
  return <div style={DIARY_FONT}>{children}</div>;
}
