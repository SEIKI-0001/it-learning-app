// 公開過去問ページ（/kakomon/[year]/[no]）に足す、本サービス独自の中身（サーバ専用）。
//
// - 選択肢ごとの解説（data/kakomon/choiceNotes/<年度>.json）:
//   要点1文＋選択肢（ア〜エ）ごと、または組合せ問題では記述（a〜d）ごとの「なぜそうなるか」。
//   問題データの解説（1段落）に足して出す。段落のほうにだけ法改正などの補足があるので、置き換えないこと。
// - 詳しい解説（data/kakomon/detailedExplanations/<年度>.json）:
//   考え方・選択肢ごと・用語のおさらい・試験でのポイントまで書いた解説と、その問題専用のメタ説明。
//   ある問題では選択肢ごとの解説の代わりにこちらを出す。アプリ内の解説（問題バンクの explanation）は変えない。
//   explanation は contentHash と version の対象で、書き換えると回答実績の集計が版で分かれるため。
// - 要約形式のメタ説明（data/kakomon/descriptions/<年度>.json）:
//   詳しい解説がまだ無い問題の、論点とページで分かることの1〜2文。
//   先頭の【年度 問番号・正解】は正解データから付けるので、ここには書かない（写し間違いを防ぐ）。
// - 解説スライドの1枚（data/kakomon/slideFigures.json → 画像は scripts/kakomon/capture-slide-figures.mjs で撮影）:
//   その問題の論点を扱うテーマ別解説のスライドを静止画で載せる。
//
// まだ用意していない年度・問題では null を返し、ページは従来の表示のまま。
import notes2022 from "@/data/kakomon/choiceNotes/2022.json";
import notes2023 from "@/data/kakomon/choiceNotes/2023.json";
import notes2024 from "@/data/kakomon/choiceNotes/2024.json";
import notes2025 from "@/data/kakomon/choiceNotes/2025.json";
import notes2026 from "@/data/kakomon/choiceNotes/2026.json";
import descriptions2022 from "@/data/kakomon/descriptions/2022.json";
import descriptions2023 from "@/data/kakomon/descriptions/2023.json";
import descriptions2024 from "@/data/kakomon/descriptions/2024.json";
import descriptions2025 from "@/data/kakomon/descriptions/2025.json";
import descriptions2026 from "@/data/kakomon/descriptions/2026.json";
import detailed2026 from "@/data/kakomon/detailedExplanations/2026.json";
import slideFigures from "@/data/kakomon/slideFigures.json";
import slideFigureImages from "@/data/kakomon/slideFigureImages.json";
import { CHOICE_LABELS } from "@/lib/pastExam/questionView";
import type { ChoiceKey } from "@/types";

type RawNote = {
  point: string;
  choices?: Partial<Record<ChoiceKey, string>>;
  statements?: Record<string, string>;
};

const CHOICE_NOTES: Record<number, Record<string, RawNote>> = {
  2022: notes2022 as Record<string, RawNote>,
  2023: notes2023 as Record<string, RawNote>,
  2024: notes2024 as Record<string, RawNote>,
  2025: notes2025 as Record<string, RawNote>,
  2026: notes2026 as Record<string, RawNote>,
};

export type KakomonChoiceNotes = {
  point: string;
  kind: "choices" | "statements";
  items: { label: string; text: string; correct: boolean }[];
};

/** 選択肢ごとの解説。組合せ問題（a, b, c…を選ぶ形）は記述ごとに返す（正誤は問いの向きで変わるので付けない）。 */
export function getKakomonChoiceNotes(
  year: number,
  questionNumber: number,
  correctChoice: ChoiceKey,
): KakomonChoiceNotes | null {
  const raw = CHOICE_NOTES[year]?.[String(questionNumber)];
  if (!raw) return null;
  if (raw.statements) {
    return {
      point: raw.point,
      kind: "statements",
      items: Object.entries(raw.statements).map(([label, text]) => ({ label, text, correct: false })),
    };
  }
  const items = (Object.keys(CHOICE_LABELS) as ChoiceKey[])
    .filter((key) => raw.choices?.[key])
    .map((key) => ({ label: CHOICE_LABELS[key], text: raw.choices![key]!, correct: key === correctChoice }));
  return { point: raw.point, kind: "choices", items };
}

export type KakomonDetailedExplanation = {
  /** 正解の記号（ア〜エ）。公式の正解と一致することをテストで確かめる。 */
  answer: string;
  /** その問題専用のメタ説明。 */
  description: string;
  conclusion: string;
  approach: string;
  /** 組合せ問題（a, b, c…を選ぶ形）だけ。 */
  statements?: Record<string, string>;
  choices: Record<ChoiceKey, string>;
  terms: { term: string; text: string }[];
  examPoint: string;
};

const DETAILED: Record<number, Record<string, KakomonDetailedExplanation>> = {
  2026: detailed2026 as Record<string, KakomonDetailedExplanation>,
};

/** 詳しい解説。まだ書き直していない問題は null。 */
export function getKakomonDetailedExplanation(
  year: number,
  questionNumber: number,
): KakomonDetailedExplanation | null {
  return DETAILED[year]?.[String(questionNumber)] ?? null;
}

const DESCRIPTIONS: Record<number, Record<string, string>> = {
  2022: descriptions2022,
  2023: descriptions2023,
  2024: descriptions2024,
  2025: descriptions2025,
  2026: descriptions2026,
};

/** 要約形式のメタ説明の本文（先頭の【…】は付かない）。まだ無い問題は null。 */
export function getKakomonDescriptionBody(year: number, questionNumber: number): string | null {
  return DESCRIPTIONS[year]?.[String(questionNumber)] ?? null;
}

/** 詳しい解説を、ページの表示順のまま1本の文章にする（構造化データ用）。 */
export function kakomonDetailedExplanationText(d: KakomonDetailedExplanation): string {
  return [
    d.conclusion,
    d.approach,
    ...Object.entries(d.statements ?? {}).map(([label, text]) => `${label}：${text}`),
    ...(Object.keys(CHOICE_LABELS) as ChoiceKey[]).map((key) => `${CHOICE_LABELS[key]}：${d.choices[key]}`),
    ...d.terms.map((t) => `${t.term}：${t.text}`),
    d.examPoint,
  ].join("\n");
}

type SlideImage = { src: string; width: number; height: number; caption: string };

export type KakomonSlideFigure = SlideImage & { topicId: string; slide: number };

const FIGURE_MAP = slideFigures as unknown as Record<string, Record<string, [string, number]>>;
const FIGURE_IMAGES = slideFigureImages as Record<string, SlideImage>;

/** その問題に載せる解説スライドの静止画。対応表に無い問題は null。 */
export function getKakomonSlideFigure(year: number, questionNumber: number): KakomonSlideFigure | null {
  const entry = FIGURE_MAP[String(year)]?.[String(questionNumber)];
  if (!entry) return null;
  const [topicId, slide] = entry;
  const image = FIGURE_IMAGES[`${topicId}-${slide}`];
  return image ? { ...image, topicId, slide } : null;
}
