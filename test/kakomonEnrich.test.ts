// 公開過去問ページに足す独自の中身（選択肢ごとの解説・解説スライドの静止画）のデータを守るテスト。
import { existsSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { CHOICE_LABELS } from "@/lib/pastExam/questionView";
import { getPlayableOfficialExamYears } from "@/lib/questionBank";
import { getAllKakomonQuestions, getKakomonQuestionsByYear, kakomonQuestionDescription, kakomonYearLabel } from "@/lib/publicPages/kakomon";
import {
  getKakomonChoiceNotes,
  getKakomonDescriptionBody,
  getKakomonDetailedExplanation,
  getKakomonSlideFigure,
  kakomonDetailedExplanationText,
} from "@/lib/publicPages/kakomonEnrich";
import { getKaisetsuTopic } from "@/lib/publicPages/kaisetsu";
import slideFigures from "@/data/kakomon/slideFigures.json";

const ROOT = path.resolve(__dirname, "..");

describe.each(getPlayableOfficialExamYears())("kakomon choice notes (%i)", (year) => {
  const entries = getKakomonQuestionsByYear(year).map((q) => ({
    no: q.view.questionNumber,
    view: q.view,
    notes: getKakomonChoiceNotes(year, q.view.questionNumber, q.view.correctChoice),
  }));

  it("covers all 100 questions", () => {
    expect(entries).toHaveLength(100);
    expect(entries.filter((e) => e.notes === null).map((e) => e.no)).toEqual([]);
  });

  it("gives one distinct note per choice and marks exactly the official answer as correct", () => {
    for (const { no, view, notes } of entries) {
      expect(notes!.point.length, `問${no}`).toBeGreaterThan(10);
      for (const item of notes!.items) expect(item.text.length, `問${no} ${item.label}`).toBeGreaterThanOrEqual(10);
      if (notes!.kind !== "choices") continue;
      expect(notes!.items.map((i) => i.label), `問${no}`).toEqual(["ア", "イ", "ウ", "エ"]);
      expect(new Set(notes!.items.map((i) => i.text)).size, `問${no}`).toBe(4);
      expect(notes!.items.filter((i) => i.correct).map((i) => i.label), `問${no}`).toEqual([
        CHOICE_LABELS[view.correctChoice],
      ]);
    }
  });

  it("uses statement notes only for questions that list statements a, b, c…, with the same labels", () => {
    for (const { no, view, notes } of entries) {
      if (notes!.kind !== "statements") continue;
      const labels = [...view.prompt.matchAll(/^([a-e]) /gm)].map((m) => m[1]);
      expect(notes!.items.map((i) => i.label), `問${no}`).toEqual(labels);
    }
  });
});

it("returns no choice notes for unknown years", () => {
  expect(getKakomonChoiceNotes(2021, 1, "A")).toBeNull();
});

describe("kakomon detailed explanations (令和8年度・優先10問)", () => {
  const rewritten = getKakomonQuestionsByYear(2026).flatMap((q) => {
    const detailed = getKakomonDetailedExplanation(2026, q.view.questionNumber);
    return detailed ? [{ q, detailed, no: q.view.questionNumber }] : [];
  });

  it("covers the ten priority questions", () => {
    expect(rewritten.map((r) => r.no)).toEqual([1, 13, 26, 43, 63, 65, 69, 86, 92, 98]);
  });

  it("agrees with the official answer in the data, the text and the description", () => {
    for (const { q, detailed, no } of rewritten) {
      const label = CHOICE_LABELS[q.view.correctChoice];
      expect(detailed.answer, `問${no}`).toBe(label);
      expect(kakomonQuestionDescription(q)).toBe(detailed.description);
      expect(detailed.description.startsWith(`【${kakomonYearLabel(2026)} 問${no}・正解${label}】`), `問${no}`).toBe(true);
      expect(detailed.choices[q.view.correctChoice], `問${no}`).toContain("正解");
    }
  });

  it("explains every choice and every listed statement, within the length guide", () => {
    for (const { q, detailed, no } of rewritten) {
      expect(Object.keys(detailed.choices), `問${no}`).toEqual(q.view.choices.map((c) => c.key));
      const labels = [...q.view.prompt.matchAll(/^([a-d]) /gm)].map((m) => m[1]);
      expect(Object.keys(detailed.statements ?? {}), `問${no}`).toEqual(labels);
      expect(detailed.terms.length).toBeGreaterThanOrEqual(2);
      const length = kakomonDetailedExplanationText(detailed).length;
      expect(length, `問${no}`).toBeGreaterThanOrEqual(500);
      expect(length, `問${no}`).toBeLessThanOrEqual(900);
      expect(detailed.description.length, `問${no}`).toBeGreaterThanOrEqual(75);
      expect(detailed.description.length, `問${no}`).toBeLessThanOrEqual(90);
    }
  });

  it("returns null for questions that are not rewritten yet", () => {
    expect(getKakomonDetailedExplanation(2026, 2)).toBeNull();
  });
});

describe("kakomon summary descriptions (全年度)", () => {
  const questions = getAllKakomonQuestions();

  /** a と b に共通する、いちばん長い連続部分の長さ。 */
  function longestCommonRun(a: string, b: string): number {
    let best = 0;
    for (let i = 0; i < a.length; i += 1) {
      while (i + best < a.length && b.includes(a.slice(i, i + best + 1))) best += 1;
    }
    return best;
  }

  it("covers every question exactly once, either by a summary or by a detailed explanation", () => {
    for (const q of questions) {
      const { year, questionNumber: no } = q.view;
      const sources = [getKakomonDescriptionBody(year, no), getKakomonDetailedExplanation(year, no)];
      expect(sources.filter(Boolean), `${year} 問${no}`).toHaveLength(1);
    }
  });

  it("leads with the year, number and official answer, within the length guide and without duplicates", () => {
    const descriptions = questions.map((q) => {
      const { year, questionNumber: no } = q.view;
      const text = kakomonQuestionDescription(q);
      const head = `【${kakomonYearLabel(year)} 問${no}・正解${CHOICE_LABELS[q.view.correctChoice]}】`;
      expect(text.startsWith(head), `${year} 問${no}`).toBe(true);
      expect(text.lastIndexOf("【"), `${year} 問${no}`).toBe(0);
      expect(text.length, `${year} 問${no}`).toBeGreaterThanOrEqual(75);
      expect(text.length, `${year} 問${no}`).toBeLessThanOrEqual(90);
      expect(text.endsWith("解説します。"), `${year} 問${no}`).toBe(true);
      return text.slice(head.length);
    });
    expect(new Set(descriptions).size).toBe(questions.length);
  });

  it("summarizes instead of pasting the question text", () => {
    for (const q of questions) {
      const { year, questionNumber: no } = q.view;
      const body = getKakomonDescriptionBody(year, no);
      if (!body) continue;
      for (const text of [q.view.prompt, ...q.view.choices.map((c) => c.text)]) {
        expect(longestCommonRun(body, text), `${year} 問${no}`).toBeLessThan(20);
      }
    }
  });

  it("promises per-choice or per-statement notes only when the page shows them that way", () => {
    for (const q of questions) {
      const { year, questionNumber: no } = q.view;
      const body = getKakomonDescriptionBody(year, no);
      if (!body) continue;
      // 選択肢ごとの解説が無い年度（解説が1段落だけ）では、どちらも約束しない。
      const kind = getKakomonChoiceNotes(year, no, q.view.correctChoice)?.kind;
      if (body.includes("選択肢ごと")) expect(kind, `${year} 問${no}`).toBe("choices");
      if (/記述(a〜[a-d])?ごと/.test(body)) expect(kind, `${year} 問${no}`).toBe("statements");
    }
  });
});

describe("kakomon slide figures", () => {
  const map = slideFigures as unknown as Record<string, Record<string, [string, number]>>;

  it("has a captured image file for every mapped question, from an existing topic", () => {
    for (const [year, byNo] of Object.entries(map)) {
      for (const [no, [topicId]] of Object.entries(byNo)) {
        const fig = getKakomonSlideFigure(Number(year), Number(no));
        expect(fig, `${year}/${no}`).not.toBeNull();
        expect(existsSync(path.join(ROOT, "public", fig!.src)), fig!.src).toBe(true);
        expect(fig!.caption.length).toBeGreaterThan(0);
        expect(getKaisetsuTopic(topicId), topicId).not.toBeNull();
      }
    }
  });

  it("returns null for questions without a mapped slide", () => {
    expect(getKakomonSlideFigure(2026, 1)).toBeNull();
  });
});
