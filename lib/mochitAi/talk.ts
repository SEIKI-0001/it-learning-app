// モチットから始める会話の「最初の一言」（純関数・LLM は呼ばない）。
// 問いは教材に書かれたものだけを使う。モチットに問題や正解を作らせない。

import type { MochitIntent, MochitTalk, MochitTalkIntent } from "./types";

const TALK_INTENTS: ReadonlySet<MochitIntent> = new Set<MochitTalkIntent>(["hook", "recall", "teach"]);

export function isMochitTalkIntent(intent: MochitIntent): intent is MochitTalkIntent {
  return TALK_INTENTS.has(intent);
}

/** レッスン冒頭の「最初に考えてみよう」を、モチットが聞く。 */
export function hookTalk(topicId: string, question: string): MochitTalk {
  return {
    intent: "hook",
    topicId,
    opening: `${question}\n\n正解じゃなくて大丈夫。思ったことをそのまま教えて！`,
  };
}

/** 教材の復習問題を、モチットが思い出しクイズとして聞く。 */
export function recallTalk(topicId: string, question: string): MochitTalk {
  return {
    intent: "recall",
    topicId,
    opening: `${question}\n\n見ないで、ひとことで答えてみて。うろ覚えでもいいよ！`,
  };
}

/** 学習者がモチットに教える。title が無ければ、いま話している内容について聞く。 */
export function teachTalk(topicId: string, title?: string): MochitTalk {
  return {
    intent: "teach",
    topicId,
    opening: `${title ? `「${title}」って、どういうこと？` : "いまの話、ぼくにも教えて！"}\n\nぼくにもわかるように、きみの言葉で説明してみて。短くて大丈夫だよ。`,
  };
}
