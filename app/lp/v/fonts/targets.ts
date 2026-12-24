// 各書体を当てている場所。test/lpVariantFonts.test.tsx が、ここの文字が chars.json に揃っているか確かめる。
// 文言を直してテストが落ちたら、足りない文字を chars.json に足して `node scripts/build-lp-fonts.mjs` を実行する。
export const LP_FONT_TARGETS = {
  "a-head": { variant: "a", selector: "h1, h2, h3, .logo, .facts b, .price, output" },
  "a-hand": { variant: "a", selector: ".hand" },
  "b-body": { variant: "b", selector: ".lpv" },
  "b-head": { variant: "b", selector: "h1, h2, h3, b, strong, dt, summary, output, .logo, .kicker, .eyebrow, .top a, .btn, .btn2, .price, .cmp th, .cmp .you, .readout dd" },
  "c-head": { variant: "c", selector: "h1, h2, h3, .logo" },
  "c-num": { variant: "c", selector: ".facts b, .sign > b, .line b, output, .price" },
} as const;
export type LpFontKey = keyof typeof LP_FONT_TARGETS;
