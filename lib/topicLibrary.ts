import "server-only";
import type { CheckQuestion, GlossaryTerm, Topic, TopicField, TopicIndexEntry } from "@/types/content";
import { glossaryTerms } from "@/data/glossary";
import { taxonomy, topics, type FieldTaxonomy } from "@/data/topics";

// ============================================================================
// 教材の本文（図解・解説・確認問題）まで含む全データの取得ヘルパー。
// 圧縮後でも約180KBあるため、Server Component / Route Handler / テスト専用。
// クライアントでは一覧用の lib/content.ts を使う。
// ============================================================================

/** 本文つきのすべてのトピックを返す */
export function getAllFullTopics(): Topic[] {
  return topics;
}

/** id で本文つきトピックを1件取得（無ければ undefined） */
export function getFullTopic(id: string): Topic | undefined {
  return topics.find((t) => t.id === id);
}

/** 一覧用の軽量データを組み立てる（data/topicIndex.json の生成元） */
export function buildTopicIndex(): TopicIndexEntry[] {
  return topics.map((t) => ({
    id: t.id,
    field: t.field,
    category: t.category,
    title: t.title,
    summary: t.summary,
    estimatedMinutes: t.estimatedMinutes,
    difficulty: t.difficulty,
    importance: t.importance,
    tags: t.tags,
    prerequisites: t.prerequisites,
    nextTopicIds: t.nextTopicIds,
    examFrequency: t.examFrequency,
    reviewKeywords: t.reviewKeywords,
    referenceHints: t.referenceHints,
    questionCount: t.checkQuestions.length,
    reviewQuestion: t.reviewPrompt.question,
  }));
}

/** 試験の出題候補（トピック id → 確認問題） */
export function getQuestionsByTopicId(): Record<string, CheckQuestion[]> {
  return Object.fromEntries(topics.map((t) => [t.id, t.checkQuestions]));
}

/** 分野→中分類の taxonomy を返す */
export function getTaxonomy(): FieldTaxonomy[] {
  return taxonomy;
}

/** すべての用語集エントリを返す */
export function getAllGlossaryTerms(): GlossaryTerm[] {
  return glossaryTerms;
}

/** id で用語集エントリを1件取得（無ければ undefined） */
export function getGlossaryTerm(id: string): GlossaryTerm | undefined {
  return glossaryTerms.find((term) => term.id === id);
}

/** 用語名で用語集エントリを1件取得（完全一致） */
export function getGlossaryTermByName(name: string): GlossaryTerm | undefined {
  return glossaryTerms.find((term) => term.term === name);
}

/** タグで用語集エントリを取得 */
export function getGlossaryTermsByTag(tag: string): GlossaryTerm[] {
  return glossaryTerms.filter((term) => term.reviewTags.includes(tag));
}

/** 分野で用語集エントリを取得 */
export function getGlossaryTermsByField(field: TopicField): GlossaryTerm[] {
  return glossaryTerms.filter((term) => term.field === field);
}

/** 用語集の総数 */
export function getGlossaryTermCount(): number {
  return glossaryTerms.length;
}
