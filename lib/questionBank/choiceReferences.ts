import type { ChoiceKey } from "@/types";

// ============================================================================
// 解説文の中の選択肢記号を、画面に出ている記号へ読み替える（純粋関数）。
// ----------------------------------------------------------------------------
// アプリ独自問題の解説は、データ上の並び（A〜D）を指して
// 「Bは境界での防御を…」のように書かれている。出題時は選択肢を並び替えて
// 記号を振り直すので、そのまま出すと解説が別の選択肢を指してしまう
// （正解の選択肢を「誤り」と説明することもある）。
//
// 選択肢を並び替えて解説を出す画面は、必ずここを通すこと。
// ============================================================================

/**
 * 選択肢を指しうる、単独の英大文字 A〜D。次のものは選択肢の記号ではないので拾わない。
 *   - 語・式の一部     … "CSR" "M&A" "$B$1" "A2"
 *   - 人や会社の呼び名 … "Aさん" "B社"
 */
const LETTER = /(?<![A-Za-z0-9&$])[A-D](?![A-Za-z0-9&$]|さん|社)/g;

type ReferencedQuestion = {
  prompt: string;
  choices: readonly { text: string }[];
};

function hasLetter(text: string): boolean {
  return text.search(LETTER) !== -1;
}

/**
 * 問題文か選択肢が A〜D を別の名前（作業A、口座B、データC など）として使っているか。
 *
 * この場合、解説の「B」が作業Bなのか選択肢Bなのかは機械には区別できないので、
 * 読み替えの対象から外す。こうした問題の解説では、選択肢を記号で指さず言葉で書く。
 */
export function usesLettersAsNames(q: ReferencedQuestion): boolean {
  return hasLetter(q.prompt) || q.choices.some((c) => hasLetter(c.text));
}

/** 解説文が指している選択肢（データ上の記号）。出てくる順・重複あり。 */
export function findChoiceReferences(q: ReferencedQuestion, text: string): ChoiceKey[] {
  if (usesLettersAsNames(q)) return [];
  return (text.match(LETTER) ?? []) as ChoiceKey[];
}

/** 解説文の選択肢記号を、labelFor が返す画面上の記号に置き換える。 */
export function relabelChoiceReferences(
  q: ReferencedQuestion,
  text: string,
  labelFor: (sourceKey: ChoiceKey) => string,
): string {
  if (usesLettersAsNames(q)) return text;
  return text.replace(LETTER, (letter) => labelFor(letter as ChoiceKey));
}
