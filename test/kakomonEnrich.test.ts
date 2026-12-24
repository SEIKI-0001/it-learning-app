// 公開過去問ページに足す独自の中身（選択肢ごとの解説・解説スライドの静止画）のデータを守るテスト。
import { existsSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { CHOICE_LABELS } from "@/lib/pastExam/questionView";
import { getKakomonQuestionsByYear, kakomonQuestionDescription, kakomonYearLabel } from "@/lib/publicPages/kakomon";
import {
  getKakomonChoiceNotes,
  getKakomonDetailedExplanation,
  getKakomonSlideFigure,
  kakomonDetailedExplanationText,
} from "@/lib/publicPages/kakomonEnrich";
import { getKaisetsuTopic } from "@/lib/publicPages/kaisetsu";
import slideFigures from "@/data/kakomon/slideFigures.json";

const ROOT = path.resolve(__dirname, "..");

describe("kakomon choice notes (令和8年度)", () => {
  const questions = getKakomonQuestionsByYear(2026);

  it("covers all 100 questions", () => {
    expect(questions).toHaveLength(100);
    for (const q of questions) {
      expect(getKakomonChoiceNotes(2026, q.view.questionNumber, q.view.correctChoice), `問${q.view.questionNumber}`).not.toBeNull();
    }
  });

  it("gives one note per choice and marks exactly the official answer as correct", () => {
    for (const q of questions) {
      const notes = getKakomonChoiceNotes(2026, q.view.questionNumber, q.view.correctChoice)!;
      expect(notes.point.length).toBeGreaterThan(10);
      if (notes.kind === "choices") {
        expect(notes.items.map((i) => i.label), `問${q.view.questionNumber}`).toEqual(["ア", "イ", "ウ", "エ"]);
        expect(notes.items.filter((i) => i.correct)).toHaveLength(1);
      }
    }
  });

  it("uses statement notes only for questions that list statements a, b, c…, with the same labels", () => {
    for (const q of questions) {
      const notes = getKakomonChoiceNotes(2026, q.view.questionNumber, q.view.correctChoice)!;
      const labels = [...q.view.prompt.matchAll(/^([a-d]) /gm)].map((m) => m[1]);
      if (notes.kind === "statements") {
        expect(notes.items.map((i) => i.label), `問${q.view.questionNumber}`).toEqual(labels);
      }
    }
  });

  it("returns null for years without notes", () => {
    expect(getKakomonChoiceNotes(2022, 1, "A")).toBeNull();
  });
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
