// 試験日を過ぎた人への案内（純関数）。
//
// 試験日を過ぎると、残り日数は 0 のまま（lib/planningInputs の daysUntilExamDate）で、
// 毎日の量を逆算できない。Today で結果をたずね、次の試験日を決めてもらう。
//   - 合格した: その試験日への回答として記録する。学習の内容や評価は変えない。
//   - もう一度受ける・日程が変わった: 設定で試験日を決め直す。日付が変われば案内は消える。
// 不合格とは書かない（結果を責めない）。

import type { AppState } from "@/types";
import { INITIAL_CHECKPOINT_PROGRESS } from "@/types/checkpoint";
import { getCheckpointProgress } from "@/lib/checkpoints";

export type ExamPassedNotice =
  /** 結果をまだ聞いていない。provisional は「未定」を選んだ人の仮の試験日。 */
  | { kind: "ask"; examDate: string; provisional: boolean }
  /** 今日「合格した」と答えた。お祝いはその日だけ出す。 */
  | { kind: "congrats"; examDate: string };

/** 試験日を過ぎたか。当日はまだ過ぎていない。残り日数は当日も過去日も 0 なので、日付で見る。 */
export function isExamDatePassed(examDate: string | undefined, today: string): boolean {
  return !!examDate && examDate < today;
}

/** Today に出す案内。試験日前・当日・回答済み（翌日以降）は null。today はローカル日付 "YYYY-MM-DD"。 */
export function examPassedNotice(state: AppState, today: string): ExamPassedNotice | null {
  const examDate = state.profile?.examDate;
  if (!examDate || !isExamDatePassed(examDate, today)) return null;
  const result = getCheckpointProgress(state).gameful?.examResult;
  if (result?.examDate === examDate) {
    return result.date === today ? { kind: "congrats", examDate } : null;
  }
  return { kind: "ask", examDate, provisional: state.profile?.examPlan === "provisional" };
}

/** 「合格した」を記録する。 */
export function recordExamPass(state: AppState, today: string): AppState {
  const examDate = state.profile?.examDate;
  if (!examDate) return state;
  const cp = state.progress.checkpointProgress ?? { ...INITIAL_CHECKPOINT_PROGRESS };
  return {
    ...state,
    progress: {
      ...state.progress,
      checkpointProgress: {
        ...cp,
        gameful: { ...cp.gameful, examResult: { examDate, result: "passed", date: today } },
      },
    },
  };
}
