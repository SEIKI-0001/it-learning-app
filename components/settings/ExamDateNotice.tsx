import Link from "next/link";
import { examDateNotice } from "@/lib/examReform";

// 選んだ試験日が、試験の休止期間か新制度（2027年4月以降）にかかるときだけ出す注記。
// 入力途中の画面でも使うので、ガイドは新しいタブで開く。
export default function ExamDateNotice({
  examDate,
  className = "",
}: {
  examDate: string | null | undefined;
  className?: string;
}) {
  const notice = examDateNotice(examDate ?? undefined);
  if (!notice) return null;
  return (
    <p className={`rounded-lg bg-brand-50 px-3 py-2.5 text-xs leading-relaxed text-gray-700 ${className}`}>
      {notice === "new-scheme"
        ? "4月以降の試験は新制度の出題になる予定です。学習計画と模試は新試験の範囲に絞ります。新しく加わる内容の教材は、まだありません。"
        : "2026年12月28日から2027年1月18日までは、試験が休止される予定です。再開は1月19日の予定です。"}
      <Link
        href="/guide/exam-changes-2027"
        target="_blank"
        rel="noopener"
        className="ml-1 font-semibold text-brand-700 underline underline-offset-2"
      >
        試験の変更点を見る（新しいタブ）
      </Link>
    </p>
  );
}
