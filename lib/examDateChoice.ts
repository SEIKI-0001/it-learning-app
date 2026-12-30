// 試験日の選び方（純関数）。
//
// 「何か月後」か「未定」でも選べるようにして、試験日のない人を作らない。
// 試験日が無いと、Today の量を逆算できない（lib/studyPace.ts）。
//   - N か月後: その日付を試験日にする（examPlan="decided"）。日付は下の欄で直せる。
//   - 未定: 3か月後を仮の試験日にする（examPlan="provisional"）。Today に仮であることを出す。
//     3か月後が新制度（2027年4月以降）にかかるときは、教材の範囲に合う現行試験の期間の終わり（3月末）にする。
//   - 日付を直接入れた: examPlan="decided"。過ぎた日付は使えず、今日は本人に確かめる（examDateIssue）。

import type { UserProfile } from "@/types";
import { EXAM_REFORM } from "@/lib/examReform";

export const EXAM_MONTH_PRESETS = [1, 2, 3] as const;
export const PROVISIONAL_EXAM_MONTHS = 3;
/** 3月末に合わせるのは、そこまで1か月以上あるときだけ（直前の仮日付で急がせない）。 */
const MIN_CAPPED_MONTHS = 1;

export type ExamDateChoice =
  | { kind: "months"; months: number }
  | { kind: "undecided" }
  /** confirmedToday は「今日が試験日」と本人が確かめたか。 */
  | { kind: "date"; date: string; confirmedToday?: boolean };

function toIso(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

/** N か月後の日付（"YYYY-MM-DD"）。月末を越える日は、その月の末日に寄せる（1/31 の1か月後 = 2/28）。 */
export function monthsLater(today: Date, months: number): string {
  const target = new Date(today.getFullYear(), today.getMonth() + months, 1);
  const lastDay = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
  target.setDate(Math.min(today.getDate(), lastDay));
  return toIso(target);
}

/** 「未定」の人の仮の試験日。capped は、新制度にかからないよう3月末に合わせたか。 */
export function provisionalExamDate(today: Date = new Date()): { date: string; capped: boolean } {
  const date = monthsLater(today, PROVISIONAL_EXAM_MONTHS);
  const capped =
    date >= EXAM_REFORM.newSchemeStart &&
    monthsLater(today, MIN_CAPPED_MONTHS) <= EXAM_REFORM.currentSchemeEnd;
  return capped ? { date: EXAM_REFORM.currentSchemeEnd, capped } : { date, capped };
}

/**
 * 選び方をプロフィールの試験日へ変換する。日付が空なら試験日なし（従来どおり）。
 * current が既に仮の試験日なら、「未定」のまま保存し直しても日付を動かさない
 * （設定を保存するたびに仮の試験日が先へずれるのを防ぐ）。過ぎた仮の試験日は決め直す。
 */
export function resolveExamDateChoice(
  choice: ExamDateChoice | null,
  today: Date = new Date(),
  current?: Pick<UserProfile, "examDate" | "examPlan">,
): Pick<UserProfile, "examDate" | "examPlan"> {
  if (!choice) return { examDate: undefined, examPlan: "undecided" };
  switch (choice.kind) {
    case "months":
      return { examDate: monthsLater(today, choice.months), examPlan: "decided" };
    case "undecided":
      // 仮の試験日を過ぎていたら引き継がない（未定のまま保存しても、過ぎた日付が残り続けるため）。
      if (current?.examPlan === "provisional" && current.examDate && current.examDate >= toIso(today)) {
        return { examDate: current.examDate, examPlan: "provisional" };
      }
      return { examDate: provisionalExamDate(today).date, examPlan: "provisional" };
    case "date":
      return choice.date
        ? { examDate: choice.date, examPlan: "decided" }
        : { examDate: undefined, examPlan: "undecided" };
  }
}

/** 直接入れた試験日のうち、そのまま計画に使えないもの。 */
export type ExamDateIssue =
  /** 過ぎた日付 */
  | "past"
  /** 今日。日付欄を開いただけで今日が入る端末があるので、本人に確かめる。 */
  | "confirm-today";

/**
 * 選んだ試験日をそのまま使ってよいか。問題がなければ null。
 * 保存済みの試験日から変えていないときは問わない（試験日を過ぎた人が、ほかの設定を保存できるように）。
 */
export function examDateIssue(
  choice: ExamDateChoice | null,
  today: Date = new Date(),
  current?: Pick<UserProfile, "examDate">,
): ExamDateIssue | null {
  if (choice?.kind !== "date" || !choice.date || choice.date === current?.examDate) return null;
  const todayIso = toIso(today);
  if (choice.date < todayIso) return "past";
  return choice.date === todayIso && !choice.confirmedToday ? "confirm-today" : null;
}

/** 日付欄で選べる最初の日（今日）。 */
export function earliestExamDate(today: Date = new Date()): string {
  return toIso(today);
}

/** 保存済みのプロフィールから、画面で選ばれている状態を復元する。 */
export function examDateChoiceFromProfile(
  profile: Pick<UserProfile, "examDate" | "examPlan"> | undefined,
): ExamDateChoice | null {
  if (!profile?.examDate) return null;
  if (profile.examPlan === "provisional") return { kind: "undecided" };
  return { kind: "date", date: profile.examDate };
}
