import { NextResponse } from "next/server";
import { getQuestionsByTopicId } from "@/lib/topicLibrary";

// GET /api/exam-questions
// 模試・突破試験・成長確認の出題候補（トピック id → 確認問題）を返す。
// 全ユーザー共通の教材データで、リクエストごとの計算・DB アクセスは無い。
export const dynamic = "force-static";

export function GET() {
  return NextResponse.json(getQuestionsByTopicId());
}
