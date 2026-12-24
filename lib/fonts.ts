import localFont from "next/font/local";

// アプリ全体の書体。
// - Geist: 英数字（数値は tabular-nums と合わせて揃える）
// - 和文: OS の書体（Hiragino Sans / Noto Sans JP / Yu Gothic UI）。
//   Google Fonts の和文Webフォントは分割配信で GPOS が落ち、palt（約物・かなの詰め）が
//   効かない。和文が間延びして見えるため、palt が効く OS 書体に任せる（--font-app-sans は globals.css）。
// - Geist Mono: 時刻・目盛りなど等幅が要る数字だけ
// 書体ファイルは同梱する（ビルド時に Google から取らない）。更新は scripts/vendor-fonts.mjs。
// font-sans は「Geist → 和文」の順に並べ、英数字は Geist、和文は OS 書体で描く。

// 省略すると vinext が sans-serif を足し、後ろに並べた和文の書体（--font-app-sans）が使われなくなる。
// 和文を持たない名前だけを渡して、和文は必ず後ろの書体に回す。
// （next/font の引数は直書きの値しか受け付けないので、定数にまとめない）

const geist = localFont({
  src: "./fonts/geist-latin.woff2",
  weight: "400 600",
  display: "swap",
  fallback: ["Geist Fallback"],
  variable: "--font-app-num",
});

const geistMono = localFont({
  src: "./fonts/geist-mono-latin.woff2",
  weight: "400 500",
  display: "swap",
  fallback: ["Geist Fallback"],
  variable: "--font-app-mono",
});

export const appFontVariables = `${geist.variable} ${geistMono.variable}`;
