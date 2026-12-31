import Link from "next/link";
import type { UserProgress } from "@/types";
import type { LearningTheme } from "@/types/learningCatalog";
import { getLessonHref, getLessonsOutOf2027, getLessonStatus } from "@/lib/learningCatalog";
import Icon from "@/components/ui/Icon";

// 新試験を受ける人の一覧で、出題されないレッスンを最後にまとめて見せる。
// 計画・模試・進捗には入れないが、すでに学んだ人が読み返せるように残す。
export default function OutOfScopeLessons({
  themes,
  progress,
  className = "",
}: {
  /** この章のぶんだけ出す。省略時は全章。 */
  themes?: LearningTheme[];
  progress: UserProgress | undefined;
  className?: string;
}) {
  const lessons = getLessonsOutOf2027(themes);
  if (lessons.length === 0) return null;
  return (
    <details className={`rounded-xl border border-gray-200 bg-white ${className}`}>
      <summary className="cursor-pointer px-4 py-3.5 text-sm font-semibold text-gray-800">
        新試験では出題されないレッスン（{lessons.length}）
      </summary>
      <div className="border-t border-gray-100 px-4 py-3">
        <p className="text-sm leading-relaxed text-gray-600">
          2027年4月からの新試験の範囲に入らないので、学習計画・模試・進捗には含めていません。
        </p>
        <ul className="mt-2 divide-y divide-gray-100">
          {lessons.map((lesson) => (
            <li key={lesson.id}>
              <Link
                href={getLessonHref(lesson.id, { from: "learn", activity: "learn", anchor: "lesson-content" })}
                className="flex min-h-11 items-center gap-3 py-2 text-sm text-gray-700 transition hover:text-brand-700"
              >
                <span className="min-w-0 flex-1">{lesson.title}</span>
                {getLessonStatus(lesson.id, progress) === "completed" && (
                  <span className="shrink-0 text-xs text-gray-500">学習済み</span>
                )}
                <Icon name="chevron-right" className="h-4 w-4 shrink-0 text-gray-300" />
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </details>
  );
}
