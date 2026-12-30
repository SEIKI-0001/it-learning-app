"use client";

// 試験予定日の入力（初回設定・設定で共通）。
// 「1か月後／2か月後／3か月後／未定」から選ぶか、日付を直接入れる。
// 未定なら3か月後を仮の試験日にして、Today の量を逆算する（lib/examDateChoice.ts）。

import type { UserProfile } from "@/types";
import ExamDateNotice from "@/components/settings/ExamDateNotice";
import {
  EXAM_MONTH_PRESETS,
  PROVISIONAL_EXAM_MONTHS,
  earliestExamDate,
  examDateIssue,
  provisionalExamDate,
  resolveExamDateChoice,
  type ExamDateChoice,
} from "@/lib/examDateChoice";

export default function ExamDateField({
  choice,
  onChange,
  current,
}: {
  choice: ExamDateChoice | null;
  onChange: (choice: ExamDateChoice | null) => void;
  /** 保存済みのプロフィール。仮の試験日を保存し直しても動かさないために使う。 */
  current?: Pick<UserProfile, "examDate" | "examPlan">;
}) {
  const today = new Date();
  const resolved = resolveExamDateChoice(choice, today, current);
  const issue = examDateIssue(choice, today, current);
  const provisionalLabel = provisionalExamDate(today).capped
    ? "現行試験を受けられる2027年3月末"
    : `${PROVISIONAL_EXAM_MONTHS}か月後`;

  const presetButton = (key: string, label: string, active: boolean, next: ExamDateChoice) => (
    <button
      key={key}
      type="button"
      onClick={() => onChange(next)}
      aria-pressed={active}
      className={`h-12 rounded-lg border text-sm transition active:scale-[0.98] ${
        active
          ? "border-brand-600 bg-brand-50 font-semibold text-brand-800"
          : "border-gray-300 bg-white text-gray-600 hover:bg-gray-50"
      }`}
    >
      {label}
    </button>
  );

  return (
    <div>
      <div className="grid grid-cols-4 gap-2" role="group" aria-label="試験までの期間">
        {EXAM_MONTH_PRESETS.map((months) =>
          presetButton(
            `m${months}`,
            `${months}か月後`,
            choice?.kind === "months" && choice.months === months,
            { kind: "months", months },
          ),
        )}
        {presetButton("undecided", "未定", choice?.kind === "undecided", { kind: "undecided" })}
      </div>
      <label className="mt-3 block">
        <span className="mb-1.5 block text-sm text-gray-600">日付で指定する</span>
        <input
          type="date"
          min={earliestExamDate(today)}
          aria-invalid={issue === "past" || undefined}
          value={resolved.examDate ?? ""}
          onChange={(e) => onChange(e.target.value ? { kind: "date", date: e.target.value } : null)}
          className="w-full rounded-lg border border-gray-300 bg-white px-4 py-3 text-base text-gray-800 outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
        />
      </label>
      <p className="mt-1.5 text-xs text-gray-500">
        {choice?.kind === "undecided"
          ? `決まっていなければ、${provisionalLabel}を仮の試験日にして逆算します。決まったら変えてください。`
          : "試験日から逆算して、毎日の量を決めます。あとから変えられます。"}
      </p>
      <div aria-live="polite">
        {issue === "past" && (
          <p className="mt-2 rounded-lg bg-red-50 px-3 py-2.5 text-sm text-red-700">
            過ぎた日付です。これから受ける試験日を選んでください。
          </p>
        )}
        {issue === "confirm-today" && resolved.examDate && (
          <div className="mt-2 rounded-lg bg-brand-50 px-3 py-2.5 text-sm text-gray-800">
            <p>今日の日付になっています。試験は今日ですか？違うときは、日付を選び直してください。</p>
            <button
              type="button"
              onClick={() => onChange({ kind: "date", date: earliestExamDate(today), confirmedToday: true })}
              className="mt-2 min-h-11 rounded-lg border border-brand-600 bg-white px-4 text-sm font-semibold text-brand-800 transition hover:bg-brand-50 active:scale-[0.98]"
            >
              はい、今日が試験日です
            </button>
          </div>
        )}
        <ExamDateNotice examDate={resolved.examDate} className="mt-2" />
      </div>
    </div>
  );
}
