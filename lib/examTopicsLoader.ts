"use client";

import type { CheckQuestion, ExamTopic } from "@/types/content";
import { getAllTopics } from "@/lib/content";

// 模試・突破試験・成長確認の出題候補を「必要になったとき」に読み込む（クライアント専用）。
// 一度読んだものはタブを閉じるまで使い回す。失敗は記憶せず、再試行できるようにする。

let cached: Promise<ExamTopic[]> | null = null;

async function fetchExamTopics(): Promise<ExamTopic[]> {
  const res = await fetch("/api/exam-questions");
  if (!res.ok) throw new Error(`exam questions: ${res.status}`);
  const questions = (await res.json()) as Record<string, CheckQuestion[]>;
  return getAllTopics().map((t) => ({ ...t, checkQuestions: questions[t.id] ?? [] }));
}

/** 確認問題つきの全トピックを読み込む。 */
export function loadExamTopics(): Promise<ExamTopic[]> {
  if (!cached) {
    const request = fetchExamTopics();
    cached = request;
    request.catch(() => {
      if (cached === request) cached = null;
    });
  }
  return cached;
}
