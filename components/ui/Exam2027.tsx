import Link from "next/link";
import { isAddedFor2027 } from "@/data/ipaSyllabus2027";

// 2027年4月からの新試験のために追加した教材に付ける、利用者向けの目印。
// 追加したものかどうかは ID（ip27-）で決まるので、教材を足すだけで各画面に出る。
// 使い方の決まりは docs/content/ipa-syllabus-2027-mapping.md。

/** 目印そのもの。今あるテーマに追記した箇所など、ID で判定できないところに直接置く。 */
export function Exam2027Mark({ className = "" }: { className?: string }) {
  return (
    <span
      className={`inline-block shrink-0 whitespace-nowrap rounded-full border border-brand-200 bg-brand-50 px-2 py-0.5 text-[11px] font-semibold leading-snug text-brand-700 ${className}`}
    >
      新試験で追加（2027年4月〜）
    </span>
  );
}

/** テーマ・問題・用語の ID を渡すと、新試験のために追加したものにだけ目印を出す。 */
export function Exam2027Badge({ id, className }: { id: string; className?: string }) {
  return isAddedFor2027(id) ? <Exam2027Mark className={className} /> : null;
}

/** テーマや用語を開いたときの説明。どちらの試験を受ける人に必要かまで書く。 */
export function Exam2027Notice({ id, className = "" }: { id: string; className?: string }) {
  if (!isAddedFor2027(id)) return null;
  return (
    <div
      role="note"
      className={`rounded-lg border border-brand-200 bg-brand-50 px-3 py-2.5 text-sm leading-relaxed text-gray-700 ${className}`}
    >
      <p className="font-semibold text-brand-700">2027年4月からの新試験で加わる内容です</p>
      <p className="mt-0.5">
        2027年3月までに受ける現行試験の範囲ではありません。
        <Link
          href="/guide/exam-changes-2027"
          className="ml-1 font-semibold text-brand-700 underline underline-offset-2"
        >
          試験の変更点を見る
        </Link>
      </p>
    </div>
  );
}
