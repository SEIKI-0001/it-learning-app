// ITパスポート試験 公開問題（IPA 公式公開）を統一問題バンクへ取り込む生成スクリプト。
//
// 使い方:
//   npm run questions:import:ipa           … 収録済みの全年度
//   npm run questions:import:ipa -- 2025   … 年度を指定（西暦）
//
// 方針:
//   - 入力は年度ごとに Git 管理された1ファイルだけ:
//       data/question-bank/sources/official/ipa/it-passport-<西暦>.source.json
//     公式PDFはリポジトリに含めない。原文の転記結果はこの source.json が正。
//   - 出力は決定的。同じ入力なら同じ JSON になる（実行時刻・乱数を混ぜない）。
//     再実行して git diff が出ないことを CI で確認する。
//   - 原文（prompt / choices / correctChoice）は official.original に必ず保存し，
//     表示用の prompt / choices / correctChoice にも同じ値を入れる。
//     今回は言い換え・要約をしないため両者は完全一致する（検証テストで強制）。
//   - 分類は3軸を別々に持つ（混ぜない）:
//       official.examField … 公式問題冊子上の出題区分。問番号から機械的に決める。
//       syllabusNode.field … 問題内容から見た IPA シラバス分類。primaryTopicId から引く。
//       primaryTopicId     … アプリ内の復習先トピック。source.json が持つ。
//     公式区分と内容分類はずれることがある（例: 問16 / 問52）。片方で他方を上書きしない。
//   - 独自解説は原文とは別ファイルで管理する:
//       data/question-bank/explanations/official/ipa/it-passport-<西暦>.json
//     source.json（＝公式原文の転記結果）には解説を混ぜない。原文と独自著作物を
//     ファイルごと分けておくことで、「どこまでが IPA の公開物か」が常に一目で分かる。
//   - 解説がそろっている問題は version 2 / status "published" に上げ、
//     レビュー情報（reviewedAt / reviewedBy）を付ける。解説の有無で状態が変わるのは
//     この1点だけで、原文・図表・分類は解説の有無にかかわらず不変。
//   - 公開後に解説を直した問題は、解説ファイルの revisions に問番号ごとの
//     version（3以上）/ reviewedAt / reviewedBy / notes を書く。直した問題だけ版が上がる。
//   - contentHash はアプリ側と同じ実装（lib/questionBank/contentHash.ts）を使う。
//     explanation はハッシュ対象なので、解説を入れると必ず再計算される。
//
// Node の TypeScript 型ストリップで .ts を直接読む。
// 読み込む .ts は import type だけを使っているため、@/ エイリアスの解決は不要。

import { readFileSync, writeFileSync, existsSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

import { computeContentHash } from "../../lib/questionBank/contentHash.ts";
import { getOfficialExamField } from "../../lib/questionBank/officialExamField.ts";
import { ipaSyllabusItems } from "../../data/ipaSyllabus.ts";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

/** 収録済みの年度（西暦）。新しい年度を足したらここに1行足す。 */
export const IMPORTABLE_YEARS = [2022, 2023, 2024, 2025, 2026];

/**
 * 年度ごとの入出力パス。年度は「西暦」で統一する（和暦は表示だけで使う）。
 * ここ以外に年度を散らかさないこと。
 */
function pathsFor(year) {
  const sourceRel = `data/question-bank/sources/official/ipa/it-passport-${year}.source.json`;
  const questionsRel = `data/question-bank/official/ipa/it-passport-${year}.json`;
  return {
    year,
    inSource: path.join(ROOT, sourceRel),
    inExplanations: path.join(
      ROOT,
      `data/question-bank/explanations/official/ipa/it-passport-${year}.json`,
    ),
    outQuestions: path.join(ROOT, questionsRel),
    outManifest: path.join(
      ROOT,
      `data/question-bank/manifests/official-ipa-it-passport-${year}.json`,
    ),
    figureDir: path.join(ROOT, `public/question-bank/official/ipa/it-passport/${year}`),
    bankSource: `official/ipa/it-passport-${year}`,
    generatedFrom: sourceRel,
    questionsRel,
  };
}

/** 全問共通。原文出題なので改変なし。 */
const ORIGIN = "official_past";

/** 解説がない問題（＝内容監査だけ済んだ状態）。 */
const STATUS_WITHOUT_EXPLANATION = "content_verified";
const VERSION_WITHOUT_EXPLANATION = 1;

/** 独自解説を入れて二段階監査を通した問題。 */
const STATUS_WITH_EXPLANATION = "published";
const VERSION_WITH_EXPLANATION = 2;

const CHOICE_KEYS = ["A", "B", "C", "D"];
/** 公式の選択肢記号 → 内部キー。 */
const KANA_TO_KEY = { ア: "A", イ: "B", ウ: "C", エ: "D" };

/** topicId -> IPA シラバス上の位置。分野別集計・年度別演習の下地にする。 */
function buildSyllabusIndex() {
  const index = new Map();
  for (const item of ipaSyllabusItems) {
    for (const topicId of item.topicIds) {
      if (index.has(topicId)) continue; // 先勝ち（1トピックが複数項目に出る場合がある）
      index.set(topicId, {
        itemId: item.id,
        field: item.field,
        majorCategory: item.majorCategory,
        middleCategory: item.middleCategory,
      });
    }
  }
  return index;
}

function questionId(year, number) {
  return `ipa-it-passport-${year}-q${String(number).padStart(3, "0")}`;
}

function toQuestionRecord(src, exam, syllabusIndex, explanations) {
  const { number } = src;
  const explanation = explanations.byNumber.get(number) ?? "";
  const hasExplanation = explanation !== "";
  // 公開後に解説を直した問題だけが持つ、問題ごとの版とレビュー情報。
  const revision = explanations.revisions.get(number);

  // --- 原文 -----------------------------------------------------------------
  // 選択肢は必ず A→D の順に並べる（source の記載順に依存させない）。
  const choices = CHOICE_KEYS.map((key) => ({ key, text: src.choices[key] }));

  // 正答は解答例PDFの記号から機械的に写す。問題内容からは推測しない。
  const correctChoice = KANA_TO_KEY[src.correctChoiceKana];
  if (!correctChoice) {
    throw new Error(`問${number}: 正解記号が不正です: "${src.correctChoiceKana}"`);
  }
  if (correctChoice !== src.correctChoice) {
    throw new Error(
      `問${number}: correctChoice が正解記号と矛盾します（${src.correctChoice} / ${src.correctChoiceKana}→${correctChoice}）`,
    );
  }

  const original = {
    prompt: src.prompt,
    choices,
    correctChoice,
  };

  // --- 図表 -----------------------------------------------------------------
  const figures = src.figures.map((f) => ({
    id: f.id,
    kind: f.kind,
    src: `${exam.figureBaseUrl}/${f.file}`,
    alt: f.alt,
  }));
  if (figures.length > 0) {
    // 原文がどの図表を参照しているかを原文側にも残す（順序は問題文の参照順）。
    original.figureIds = figures.map((f) => f.id);
  }

  // --- 本文（表示用） --------------------------------------------------------
  // 今回は正規化のみで言い換えをしないため、原文と同じ値を入れる。
  const body = {
    prompt: original.prompt,
    choices: original.choices,
    correctChoice: original.correctChoice,
    // 独自解説（IPA の公式解説ではない）。未作成なら空文字のまま。
    explanation,
  };

  const record = {
    id: questionId(exam.year, number),
    version:
      revision?.version ??
      (hasExplanation ? VERSION_WITH_EXPLANATION : VERSION_WITHOUT_EXPLANATION),
    origin: ORIGIN,
    status: hasExplanation ? STATUS_WITH_EXPLANATION : STATUS_WITHOUT_EXPLANATION,
    primaryTopicId: src.primaryTopicId,
    questionPattern: src.questionPattern,
    prompt: body.prompt,
    choices: body.choices,
    correctChoice: body.correctChoice,
    explanation: body.explanation,
    estimatedDifficulty: src.estimatedDifficulty,
    tags: src.tags,
    official: {
      provider: exam.provider,
      examType: exam.examType,
      year: exam.year,
      questionNumber: number,
      sourceUrl: exam.sourceUrl,
      answerSourceUrl: exam.answerSourceUrl,
      attribution: exam.attributionTemplate.replace("{n}", String(number)),
      // 公式問題冊子上の出題区分。問番号の並びから機械的に決まるので source.json には持たせない。
      // 内容分類（syllabusNode.field）とは別物で、一致しない問がある。
      examField: getOfficialExamField(number, exam.year),
      isModified: false,
      examSession: exam.examSession,
      original,
      retrievedAt: exam.retrievedAt,
    },
    contentHash: computeContentHash(body),
    // レビュー情報は「解説の二段階監査を通したか」を表す。解説がなければ未レビュー。
    reviewedAt: revision?.reviewedAt ?? (hasExplanation ? explanations.reviewedAt : null),
    reviewedBy: revision?.reviewedBy ?? (hasExplanation ? explanations.reviewedBy : null),
  };

  if (figures.length > 0) record.figures = figures;

  // 内容分類。primaryTopicId（＝何を問うている問題か）から引く。
  // official.examField（公式冊子の出題区分）で上書きしないこと。両者はずれることがあり、
  // ずれ自体が「公式区分と内容が違う問」という情報なので潰してはいけない。
  const syllabusNode = syllabusIndex.get(src.primaryTopicId);
  if (syllabusNode) record.syllabusNode = syllabusNode;

  return record;
}

// ---------------------------------------------------------------------------
// 独自解説
// ---------------------------------------------------------------------------

/**
 * 未完成の解説を published に昇格させないための検出パターン。
 * 「仮」「後で」のような日常語の部分一致は誤検知するので使わない
 * （例: 問10 の「発想を出し切った後で行う」は正当な本文）。
 */
const PLACEHOLDER_PATTERNS = [
  /TODO/i,
  /FIXME/i,
  /\bWIP\b/i,
  /後で(書く|埋める|追記)/,
  /(仮|ダミー|サンプル|暫定)の?(解説|文|テキスト)/,
  /未(作成|記入|定)/,
  /あとで/,
  /^\s*$/,
];

/** 解説が「公式の解説」だと誤解される書き方になっていないか。 */
const CLAIMS_OFFICIAL_PATTERNS = [/公式解説/, /公式の解説/, /IPAの解説/, /IPA公式解説/];

/** 独自解説ファイルを読み、published に上げてよい品質かを確認する。 */
function loadExplanations(paths) {
  if (!existsSync(paths.inExplanations)) {
    throw new Error(`独自解説ファイルがありません: ${path.relative(ROOT, paths.inExplanations)}`);
  }
  const file = JSON.parse(readFileSync(paths.inExplanations, "utf8"));

  if (typeof file.reviewedAt !== "string" || Number.isNaN(Date.parse(file.reviewedAt))) {
    throw new Error("独自解説ファイルの reviewedAt が ISO8601 の日時ではありません。");
  }
  if (typeof file.reviewedBy !== "string" || file.reviewedBy.trim() === "") {
    throw new Error("独自解説ファイルの reviewedBy が空です。");
  }

  const byNumber = new Map();
  const problems = [];
  const seenText = new Map(); // 解説本文 -> 最初に出てきた問番号

  for (const [key, text] of Object.entries(file.explanations ?? {})) {
    const number = Number(key);
    if (!Number.isInteger(number) || number < 1 || number > 100) {
      problems.push(`解説のキー "${key}" が問番号(1〜100)ではありません。`);
      continue;
    }
    if (typeof text !== "string") {
      problems.push(`問${number}: 解説が文字列ではありません。`);
      continue;
    }

    for (const pattern of PLACEHOLDER_PATTERNS) {
      if (pattern.test(text)) problems.push(`問${number}: 未完成の解説と思われます（${pattern}）。`);
    }
    for (const pattern of CLAIMS_OFFICIAL_PATTERNS) {
      if (pattern.test(text)) {
        problems.push(`問${number}: 公式解説と誤認させる表現があります（${pattern}）。`);
      }
    }

    // 同一文章の大量流用の検出。書き出しだけ変えた使い回しも拾えるよう全文で見る。
    const duplicatedAt = seenText.get(text);
    if (duplicatedAt !== undefined) {
      problems.push(`問${number}: 問${duplicatedAt} と解説本文が完全に同一です。`);
    } else {
      seenText.set(text, number);
    }

    byNumber.set(number, text);
  }

  const revisions = new Map();
  for (const [key, revision] of Object.entries(file.revisions ?? {})) {
    const number = Number(key);
    if (!byNumber.has(number)) problems.push(`revisions の "${key}" に対応する解説がありません。`);
    if (!Number.isInteger(revision.version) || revision.version <= VERSION_WITH_EXPLANATION) {
      problems.push(`問${key}: revisions の version は ${VERSION_WITH_EXPLANATION + 1} 以上の整数にしてください。`);
    }
    if (typeof revision.reviewedAt !== "string" || Number.isNaN(Date.parse(revision.reviewedAt))) {
      problems.push(`問${key}: revisions の reviewedAt が ISO8601 の日時ではありません。`);
    }
    if (typeof revision.reviewedBy !== "string" || revision.reviewedBy.trim() === "") {
      problems.push(`問${key}: revisions の reviewedBy が空です。`);
    }
    revisions.set(number, revision);
  }

  if (problems.length > 0) {
    throw new Error(`独自解説に問題があります:\n  - ${problems.join("\n  - ")}`);
  }

  // 年度演習は「全100問が監査済み」を前提にしているので、中途半端な状態を作らない。
  if (byNumber.size !== 0 && byNumber.size !== 100) {
    throw new Error(
      `独自解説は 0 問か 100 問のどちらかである必要があります（現在 ${byNumber.size} 問）。` +
        "一部だけ published になると年度別演習が開始できない状態になります。",
    );
  }

  return { byNumber, revisions, reviewedAt: file.reviewedAt, reviewedBy: file.reviewedBy };
}

/** 生成前に、入力そのものが壊れていないかを確認する。 */
function assertSourceIsSane(source, paths) {
  const { questions } = source;

  if (source.exam?.year !== paths.year) {
    throw new Error(
      `source.json の exam.year（${source.exam?.year}）が取り込み対象の年度（${paths.year}）と違います。`,
    );
  }
  if (source.source !== paths.bankSource) {
    throw new Error(
      `source.json の source（${source.source}）が "${paths.bankSource}" ではありません。`,
    );
  }

  if (questions.length !== 100) {
    throw new Error(`公開問題は100問のはずですが ${questions.length} 問です。`);
  }

  const numbers = questions.map((q) => q.number);
  for (let i = 0; i < 100; i += 1) {
    if (numbers[i] !== i + 1) {
      throw new Error(`問番号が1〜100の連番になっていません（${i + 1}番目が ${numbers[i]}）。`);
    }
  }

  const figureFiles = new Set();
  for (const q of questions) {
    for (const key of CHOICE_KEYS) {
      if (typeof q.choices[key] !== "string" || q.choices[key].trim() === "") {
        throw new Error(`問${q.number}: 選択肢 ${key} が空です。`);
      }
    }
    if (typeof q.prompt !== "string" || q.prompt.trim() === "") {
      throw new Error(`問${q.number}: 問題文が空です。`);
    }
    for (const f of q.figures) {
      if (!f.alt || f.alt.trim() === "") throw new Error(`問${q.number}: 図表 ${f.id} の alt が空です。`);
      const abs = path.join(paths.figureDir, f.file);
      if (!existsSync(abs)) throw new Error(`問${q.number}: 図表ファイルがありません: ${f.file}`);
      if (figureFiles.has(f.file)) throw new Error(`図表ファイルが重複しています: ${f.file}`);
      figureFiles.add(f.file);
      // 問題文の参照順と配列順が一致していること（promptAnchor は転記時に記録した参照語）。
      if (f.promptAnchor && !q.prompt.includes(f.promptAnchor)) {
        throw new Error(`問${q.number}: 図表 ${f.id} の参照語 "${f.promptAnchor}" が問題文にありません。`);
      }
    }
  }

  // 孤立画像（どの問題からも参照されていないファイル）がないこと。
  // 図表が1点も無い年度はディレクトリ自体を作らないので、無ければ空扱いにする。
  const onDisk = existsSync(paths.figureDir)
    ? readdirSync(paths.figureDir).filter((f) => f.endsWith(".png"))
    : [];
  const orphans = onDisk.filter((f) => !figureFiles.has(f));
  if (orphans.length > 0) {
    throw new Error(`参照されていない図表ファイルがあります: ${orphans.join(", ")}`);
  }
}

function importYear(year) {
  const paths = pathsFor(year);
  const source = JSON.parse(readFileSync(paths.inSource, "utf8"));
  assertSourceIsSane(source, paths);

  const explanations = loadExplanations(paths);
  const syllabusIndex = buildSyllabusIndex();
  const questions = source.questions.map((q) =>
    toQuestionRecord(q, source.exam, syllabusIndex, explanations),
  );

  const ids = questions.map((q) => q.id);
  const duplicated = ids.filter((id, i) => ids.indexOf(id) !== i);
  if (duplicated.length > 0) {
    throw new Error(`問題IDが重複しています: ${[...new Set(duplicated)].join(", ")}`);
  }

  const file = {
    schemaVersion: 1,
    source: paths.bankSource,
    questions,
  };

  // generatedAt のような実行時刻は入れない。再実行で無意味な差分が出るのを避け、
  // 「入力が同じなら出力も同じ」を保つ（生成日時は git 履歴で追える）。
  const manifest = {
    file: paths.questionsRel,
    generatedFrom: paths.generatedFrom,
    questionCount: questions.length,
    questionIds: ids,
  };

  writeFileSync(paths.outQuestions, `${JSON.stringify(file, null, 2)}\n`, "utf8");
  writeFileSync(paths.outManifest, `${JSON.stringify(manifest, null, 2)}\n`, "utf8");

  const withFigures = questions.filter((q) => q.figures);
  const figureCount = withFigures.reduce((sum, q) => sum + q.figures.length, 0);
  const withSyllabus = questions.filter((q) => q.syllabusNode).length;
  const countBy = (field) => questions.filter((q) => q.official.examField === field).length;

  console.log(`取り込みました: ${questions.length} 問`);
  console.log(`  出典: ${source.exam.examName}`);
  console.log(`  図表: ${withFigures.length} 問 / ${figureCount} 点`);
  console.log(`  シラバス紐づけあり: ${withSyllabus} 問`);
  console.log(
    `  独自解説あり: ${questions.filter((q) => q.explanation !== "").length} 問` +
      `（published: ${questions.filter((q) => q.status === "published").length} 問）`,
  );
  console.log(
    `  公式出題区分: ストラテジ ${countBy("strategy")} / マネジメント ${countBy("management")} / テクノロジ ${countBy("technology")} 問`,
  );
  console.log(`  出力: ${path.relative(ROOT, paths.outQuestions)}`);
  console.log(`  出力: ${path.relative(ROOT, paths.outManifest)}`);
}

function main() {
  const args = process.argv.slice(2);
  const years = args.length === 0 ? IMPORTABLE_YEARS : args.map(Number);

  for (const year of years) {
    if (!IMPORTABLE_YEARS.includes(year)) {
      throw new Error(
        `未登録の年度です: ${args.join(" ")}` +
          `（収録済み: ${IMPORTABLE_YEARS.join(" / ")}）。` +
          "新しい年度を足すときは IMPORTABLE_YEARS と lib/questionBank/officialExamField.ts の両方に登録すること。",
      );
    }
  }

  for (const year of years) {
    importYear(year);
  }
}

main();
