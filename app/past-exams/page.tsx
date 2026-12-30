import Link from "next/link";
import type { Metadata } from "next";
import PageHeader from "@/components/ui/PageHeader";
import { formatJapaneseExamYear } from "@/lib/pastExam/yearLabel";
import { buttonClass } from "@/components/ui/Button";
import { FIELD_LABELS } from "@/types/content";
import { OFFICIAL_EXAM_FIELDS } from "@/lib/questionBank/officialExamField";
import {
  OFFICIAL_EXAM_QUESTION_COUNT,
  getPlayableOfficialExamYears,
  getPublishedOfficialQuestionsByYear,
} from "@/lib/questionBank";
import PageActions from "@/components/ui/PageActions";
import Icon from "@/components/ui/Icon";

export const metadata: Metadata = {
  title: "公式過去問 | ITパスポート学習コーチ",
  description:
    "IPAが公開しているITパスポート試験の過去問を、年度ごとに本番の並びのまま演習できます。",
};

/** 西暦 → 和暦の表示名（lib/pastExam/yearLabel が正）。 */
const yearLabel = formatJapaneseExamYear;

export default function PastExamsPage() {
  const years = getPlayableOfficialExamYears();

  return (
    <main>
      <PageHeader
        title="公式過去問"
        description="IPAが公開している過去問を、公式の並びのまま解けます。解説は本サービスが独自に作成したものです。"
        mochit={{
          face: "thinking",
          say: "IPAが公開している本物の過去問だよ。解説はこのアプリの書き下ろし。まずは分野をしぼって12問からどう？",
        }}
      />

      <div className="page-body space-y-4 py-6">
        {years.length === 0 && (
          <p className="rounded-xl border border-gray-200 bg-white p-4 text-sm text-gray-600">
            現在、演習できる年度はありません。
          </p>
        )}

        {years.length > 0 && (
          <section className="rounded-xl border border-gray-200 bg-white p-4">
            <h2 className="text-base font-bold text-gray-900">分野別に解く</h2>
            <p className="mt-1 text-xs leading-relaxed text-gray-500">
              全年度の公式問題から、まだ解いていない問題を優先して出題します。
              CP5以降は「今日の学習」から自動で出題されます。
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              {OFFICIAL_EXAM_FIELDS.map((field) => (
                <Link
                  key={field}
                  href={`/past-exams/drill?stage=field-drill&field=${field}&count=12`}
                  className={buttonClass("secondary", "sm")}
                >
                  {FIELD_LABELS[field]} 12問
                </Link>
              ))}
            </div>
          </section>
        )}

        {years.map((year) => {
          const questions = getPublishedOfficialQuestionsByYear(year);
          const figureCount = questions.reduce(
            (sum, q) => sum + (q.figures?.length ?? 0),
            0,
          );
          return (
            <section
              key={year}
              className="rounded-xl border border-gray-200 bg-white p-4"
            >
              <h2 className="text-base font-bold text-gray-900">
                {yearLabel(year)} ITパスポート試験 公開問題
              </h2>
              <ul className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs text-gray-600">
                <li>{questions.length}問</li>
                <li>公式問題</li>
                <li>独自解説付き</li>
                {figureCount > 0 && <li>図表{figureCount}点</li>}
              </ul>
              <p className="mt-2 text-xs leading-relaxed text-gray-500">
                問題文・選択肢はIPA公開問題です。解説は本サービス独自のものです。
              </p>
              <Link href={`/past-exams/${year}`} className={buttonClass("secondary", "md", "mt-4")}>
                年度別演習へ
              </Link>
            </section>
          );
        })}

        <p className="text-xs leading-relaxed text-gray-500">
          収録しているのは、IPAが公開している{OFFICIAL_EXAM_QUESTION_COUNT}問の公開問題です。
          出典元の問題文・選択肢・正答は原文のまま変更していません。
          すべて2027年3月までの現行制度の問題で、4月以降の新制度の試験（予定）とは出題分野の区分が異なります。
        </p>

        {years.length > 0 && (
          <PageActions>
            <Link href="/past-exams/drill?stage=retry-wrong&count=10" className={buttonClass("secondary", "lg")}>
              誤答の解き直し
            </Link>
            <Link href="/past-exams/drill?stage=random&count=20" className={buttonClass("primary", "lg")}>
              ランダム20問
              <Icon name="arrow-right" />
            </Link>
          </PageActions>
        )}
      </div>

    </main>
  );
}
