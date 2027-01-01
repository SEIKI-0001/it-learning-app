import { describe, expect, it } from "vitest";
import {
  findChoiceReferences,
  relabelChoiceReferences,
  usesLettersAsNames,
} from "@/lib/questionBank/choiceReferences";
import { getQuestionsByOrigin } from "@/lib/questionBank/loader";
import type { ChoiceKey } from "@/types";

const plain = { prompt: "適切なものはどれか。", choices: [{ text: "甲" }, { text: "乙" }] };
const SHOWN: Record<ChoiceKey, string> = { A: "D", B: "A", C: "B", D: "C" };
const relabel = (text: string, q = plain) => relabelChoiceReferences(q, text, (k) => SHOWN[k]);

describe("解説の選択肢記号の読み替え", () => {
  it("選択肢を指す記号を、同時に置き換える", () => {
    // 1つずつ置き換えると A→D→C のように二重に変わる。まとめて変わることを確かめる。
    expect(relabel("Aが正しい。BとCは逆で、Dも誤り。B・C・Dはいずれも")).toBe(
      "Dが正しい。AとBは逆で、Cも誤り。A・B・Cはいずれも",
    );
  });

  it("語・式・人名・社名の一部は変えない", () => {
    const text = "CSRとM&A、$B$1とA2、Aさんの鍵、B社の強み、PDCA、DNS";
    expect(relabel(text)).toBe(text);
  });

  it("問題文が A〜D を別の名前に使っているときは変えない", () => {
    const q = { ...plain, prompt: "作業Aの後に作業Bを行う。" };
    expect(usesLettersAsNames(q)).toBe(true);
    expect(relabel("Bは5日かかる。", q)).toBe("Bは5日かかる。");
  });
});

describe("問題バンクの独自問題", () => {
  const questions = getQuestionsByOrigin("app_original");
  const textsOf = (q: (typeof questions)[number]) => [
    q.explanation,
    ...Object.values(q.choiceExplanations ?? {}),
  ];

  it("解説は正解の選択肢を「誤り」と名指ししない", () => {
    const wrong = questions.filter((q) =>
      textsOf(q).some((text) =>
        findChoiceReferences(q, text).length > 0
        && new RegExp(`(?<![A-Za-z0-9&$])${q.correctChoice}(?:は|も|が)誤り`).test(text)),
    );
    expect(wrong.map((q) => q.id)).toEqual([]);
  });

  // 問題文と解説の両方に A〜D が出る問題は、記号の意味を機械で判定できず読み替えない。
  // ここに載る問題の解説の A〜D は、すべて作業やデータの名前だと目で確かめてある。
  // 新しく増えて落ちたら、解説で選択肢を記号で指していないかを確認してから足すこと。
  it("記号が選択肢か名前か区別できない問題は、確認済みのものだけ", () => {
    const LETTER = /(?<![A-Za-z0-9&$])[A-D](?![A-Za-z0-9&$]|さん|社)/;
    const ambiguous = questions.filter(
      (q) => usesLettersAsNames(q) && textsOf(q).some((text) => LETTER.test(text)),
    );
    expect(ambiguous.map((q) => q.id).sort()).toEqual([
      "tech-data-structure-ex1",
      "theme-exam-project-management-01",
    ]);
  });
});
