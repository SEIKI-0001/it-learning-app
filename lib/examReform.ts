// ITパスポート試験の制度変更（2027年4月）に関する日付と判定。
//
// 根拠は IPA の公表内容（確認日 EXAM_REFORM.checkedAt）。再開日・申込開始日・新制度の
// 開始は IPA が「予定」としているので、IPA が更新したらここと本文を直す。
//   - 2027年1月以降の実施予定（2026-12-23 更新）
//     https://www.ipa.go.jp/shiken/2026/cbt-202701-yotei.html
//   - 2027年度以降の試験制度（2026-12-22 公表）
//     https://www.ipa.go.jp/shiken/syllabus/henkou/2026/20261222.html
// 出典と未確認事項の一覧: docs/content/ipa-exam-reform-2027.md

export const EXAM_REFORM = {
  checkedAt: "2026-12-24",
  /** この日から試験の実施を休止（休止前の最終は 12/27）。 */
  pauseStart: "2026-12-28",
  /** ITパスポート試験の申込受付の開始予定日。 */
  applicationStart: "2027-01-12",
  /** 試験の再開予定日。 */
  resumeDate: "2027-01-19",
  /** この日以降に実施する試験は新制度の出題（予定）。 */
  newSchemeStart: "2027-04-01",
  /**
   * 現行試験（このアプリの教材の範囲）を受けられる期間の終わり。IPA の案内は「2027年3月まで」で、
   * 最終の試験日は未公表なので、画面では日付でなく「3月末」と書く。
   */
  currentSchemeEnd: "2027-03-31",
} as const;

export type ExamDateNotice = "paused" | "new-scheme";

/** 試験日（"YYYY-MM-DD"）に添える注意。日付だけの文字列比較なので時差の影響を受けない。 */
export function examDateNotice(examDate: string | undefined): ExamDateNotice | null {
  if (!examDate) return null;
  if (examDate >= EXAM_REFORM.newSchemeStart) return "new-scheme";
  if (examDate >= EXAM_REFORM.pauseStart && examDate < EXAM_REFORM.resumeDate) return "paused";
  return null;
}
