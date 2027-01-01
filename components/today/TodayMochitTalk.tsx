"use client";

// 今日の画面で、モチットが前に学んだレッスンを1つ思い出させる（日ごとに1問・同じ日は同じ問い）。
// 問いは教材の復習問題をそのまま使う。学習の記録・復習の予定には影響しない会話だけの機会。

import MochitTalkCard from "@/components/mochit/MochitTalkCard";
import { getTopic } from "@/lib/content";
import { isTopicInScheme, type ExamScheme } from "@/lib/examScheme";
import { recallTalk } from "@/lib/mochitAi/talk";

/** 日付から1つ選ぶ。今日のメニューにあるもの（これから学ぶ・復習する）と、受ける試験の範囲外は聞かない。 */
export function pickRecallTopicId(
  date: string,
  completedTopicIds: readonly string[],
  todayTopicIds: readonly string[],
  scheme: ExamScheme,
): string | null {
  const today = new Set(todayTopicIds);
  const candidates = completedTopicIds.filter((id) => !today.has(id) && isTopicInScheme(id, scheme));
  if (candidates.length === 0) return null;
  const day = Math.floor(Date.parse(`${date}T00:00:00Z`) / 86_400_000);
  return candidates[day % candidates.length];
}

export default function TodayMochitTalk({
  date,
  completedTopicIds,
  todayTopicIds,
  scheme,
}: {
  date: string;
  completedTopicIds: readonly string[];
  todayTopicIds: readonly string[];
  scheme: ExamScheme;
}) {
  const topicId = pickRecallTopicId(date, completedTopicIds, todayTopicIds, scheme);
  const topic = topicId ? getTopic(topicId) : null;
  if (!topic) return null;
  return (
    <MochitTalkCard
      label="モチットの思い出しクイズ"
      face="thinking"
      actions={[{ label: "答えてみる", talk: recallTalk(topic.id, topic.reviewPrompt.question) }]}
    >
      <p>前に学んだ「{topic.title}」、まだ覚えてる？</p>
      <p className="mt-1 font-semibold">{topic.reviewPrompt.question}</p>
    </MochitTalkCard>
  );
}
