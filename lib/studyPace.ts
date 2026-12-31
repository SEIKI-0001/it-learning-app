// 試験日から逆算した「今日の量」（ペースメーカー・純関数）。
//
// 設計の要:
//   - 残りの必要量を、試験日までの各日に「申告した時間の比」で割り振る。
//     休日を多めに申告していれば、休日の取り分が大きくなる。
//   - 今日の量 = 申告した時間と、今日の取り分の大きい方（上限 PACE_DAILY_CAP_MINUTES）。
//     申告より増やすのは「おまかせ」のときだけ。5/15/30分を選べばその量を使う（lib/studyAmount.ts）。
//   - 学習すると残りが減るので、その日最初の計算結果を固定する（paceBudget）。
//   - 決めるのは「どれだけ」だけ。「何を」の優先順位は learningLoop が保つ。

import type { AppState, UserProfile, UserProgress } from "@/types";
import type { TopicSummary } from "@/types/content";
import type { PaceBudget, StudyPaceStatus } from "@/types/checkpoint";
import { INITIAL_CHECKPOINT_PROGRESS } from "@/types/checkpoint";
import { getCheckpointProgress } from "@/lib/checkpoints";
import { daysUntilExamDate } from "@/lib/planningInputs";
import {
  declaredDailyMinutes,
  declaredHolidayMinutes,
  declaredWeekdayMinutes,
} from "@/lib/dailyMinutes";
import { localDateKey } from "@/lib/bookStudyPlan";
import { requiredMinutesEstimate } from "@/lib/studyPlanner";

/** 「おまかせ」で自動的に増やす上限（分）。これを超える分は over_cap として伝える。 */
export const PACE_DAILY_CAP_MINUTES = 120;
const DAY_MS = 86_400_000;

export type StudyPace = {
  /** 今日を含む、試験前日までの学習日数。 */
  daysRemaining: number;
  /** 「おまかせ」で使う今日の量（分）。 */
  todayMinutes: number;
  /** 今日の申告した時間（分）。土日は休日の分数。 */
  declaredTodayMinutes: number;
  /** 今日の取り分（分・5分単位）。上限で切る前の値。 */
  neededTodayMinutes: number;
  remainingMinutes: number;
  status: StudyPaceStatus;
  /** 試験日が仮（「未定」を選んだ人の3か月後）。 */
  provisional: boolean;
};

function ceilTo5(minutes: number): number {
  return Math.ceil(minutes / 5) * 5;
}

/** 試験日がない・試験当日を過ぎたときは null（逆算しない）。 */
export function computeStudyPace(input: {
  profile: UserProfile | undefined;
  progress: UserProgress;
  topics: TopicSummary[];
  now?: Date;
}): StudyPace | null {
  const { profile, progress, topics } = input;
  const now = input.now ?? new Date();
  const daysRemaining = daysUntilExamDate(profile?.examDate, now);
  if (daysRemaining === null || daysRemaining <= 0) return null;

  const declaredTodayMinutes = declaredDailyMinutes(profile, now);
  let totalWeight = 0;
  for (let i = 0; i < daysRemaining; i += 1) {
    totalWeight += declaredDailyMinutes(profile, new Date(now.getTime() + i * DAY_MS));
  }
  const remainingMinutes = requiredMinutesEstimate(topics, progress);
  const neededTodayMinutes = totalWeight > 0
    ? ceilTo5((remainingMinutes * declaredTodayMinutes) / totalWeight)
    : 0;

  const status: StudyPaceStatus =
    neededTodayMinutes <= declaredTodayMinutes
      ? "on_pace"
      : neededTodayMinutes > PACE_DAILY_CAP_MINUTES
        ? "over_cap"
        : "raised";
  const todayMinutes = Math.max(
    declaredTodayMinutes,
    Math.min(neededTodayMinutes, PACE_DAILY_CAP_MINUTES),
  );

  return {
    daysRemaining,
    todayMinutes,
    declaredTodayMinutes,
    neededTodayMinutes,
    remainingMinutes,
    status,
    provisional: profile?.examPlan === "provisional",
  };
}

/** 固定した量を捨てて計算し直す条件（試験日・申告時間）。 */
export function paceBasis(profile: UserProfile | undefined): string {
  return [
    profile?.examDate ?? "",
    declaredWeekdayMinutes(profile),
    declaredHolidayMinutes(profile),
  ].join("|");
}

/** 今日固定した逆算ペース。日付か前提が違えば undefined。 */
export function getPinnedPace(state: AppState, now: Date = new Date()): PaceBudget | undefined {
  const pinned = getCheckpointProgress(state).gameful?.paceBudget;
  if (!pinned) return undefined;
  if (pinned.date !== localDateKey(now) || pinned.basis !== paceBasis(state.profile)) return undefined;
  return pinned;
}

/**
 * 今日の逆算ペースを返す。固定済みならそれを、なければ計算して固定した state を返す。
 * 逆算できない（試験日なし・当日以降）ときは pace=null で state はそのまま。
 */
export function resolveTodayPace(
  state: AppState,
  topics: TopicSummary[],
  now: Date = new Date(),
): { pace: PaceBudget | null; state: AppState } {
  const pinned = getPinnedPace(state, now);
  if (pinned) return { pace: pinned, state };

  const computed = computeStudyPace({ profile: state.profile, progress: state.progress, topics, now });
  if (!computed) return { pace: null, state };

  const pace: PaceBudget = {
    date: localDateKey(now),
    basis: paceBasis(state.profile),
    minutes: computed.todayMinutes,
    status: computed.status,
    daysRemaining: computed.daysRemaining,
    computedAt: now.toISOString(),
  };
  const cp = state.progress.checkpointProgress ?? { ...INITIAL_CHECKPOINT_PROGRESS };
  return {
    pace,
    state: {
      ...state,
      progress: {
        ...state.progress,
        checkpointProgress: { ...cp, gameful: { ...cp.gameful, paceBudget: pace } },
      },
    },
  };
}

/**
 * 逆算して申告した時間より多く出す日の、「今日のぶん」の時間（申告した時間）。
 * 申告した時間で足りる日・逆算できない日は null（分けない）。
 */
export function coreTodayMinutes(
  pace: Pick<PaceBudget, "status"> | null,
  profile: UserProfile | undefined,
  now: Date,
): number | null {
  return pace && pace.status !== "on_pace" ? declaredDailyMinutes(profile, now) : null;
}

/**
 * 今日の一覧の先頭から何件を「今日のぶん」にするか（残りは「余裕があれば」）。Web の Today と LINE で共有する。
 * 区切りは申告した時間にいちばん近い行の切れ目（同じ差なら手前）に置く。
 * まだ何も終えていなければ最低1件。spent は今日すでに終えて一覧に無い分（分）。
 */
export function coreItemCount(minutes: number[], declared: number | null, spent = 0): number {
  if (declared === null) return minutes.length;
  let start = spent;
  for (let i = 0; i < minutes.length; i += 1) {
    const end = start + minutes[i];
    if (start > 0 && end - declared >= declared - start) return i;
    start = end;
  }
  return minutes.length;
}

/** /progress の「学習ペース」の見出しと一言。Today のペースの1行と同じ判定。 */
export function paceSummary(
  pace: { status: StudyPaceStatus; minutes: number } | null,
): { label: string; note: string; tone: "good" | "neutral" | "warn" } {
  if (!pace) {
    return { label: "試験日が未設定", note: "試験日を決めると、毎日の量を逆算します", tone: "neutral" };
  }
  switch (pace.status) {
    case "on_pace":
      return { label: "間に合うペース", note: "今の学習時間で間に合います", tone: "good" };
    case "raised":
      return { label: "多めにすれば間に合う", note: `今日は${pace.minutes}分で間に合うペースです`, tone: "neutral" };
    case "over_cap":
      return {
        label: "頻出から優先",
        note: `1日${PACE_DAILY_CAP_MINUTES}分でも残りが多いので、頻出テーマから進めます`,
        tone: "warn",
      };
  }
}
