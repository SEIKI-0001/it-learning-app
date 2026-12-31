"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { FIELD_LABELS, type TopicField } from "@/types/content";
import { useAppState } from "@/lib/useAppState";
import {
  getContinueLesson,
  getLessonHref,
  getLessonLocation,
  getLessonsForTheme,
  getNextLessonForTheme,
  getThemeProgress,
  getThemesForScheme,
} from "@/lib/learningCatalog";
import PageHeader from "@/components/ui/PageHeader";
import Icon from "@/components/ui/Icon";
import ThemeCard from "@/components/learn/ThemeCard";
import OutOfScopeLessons from "@/components/learn/OutOfScopeLessons";
import { examSchemeOnScreen } from "@/lib/examScheme";
import FirstRunGuide from "@/components/guide/FirstRunGuide";
import { getThemeMasterState } from "@/lib/lessonState";
import { READING_LINKS } from "@/lib/shell/navigation";
import type { ThemeExamSummary } from "@/types/themeExam";
import PageActions from "@/components/ui/PageActions";
import { PageTabs } from "@/components/ui/PageTabs";
import { buttonClass } from "@/components/ui/Button";

type FieldFilter = "all" | TopicField;

const FIELDS: { id: FieldFilter; label: string }[] = [
  { id: "all", label: "すべて" },
  { id: "strategy", label: "ストラテジ" },
  { id: "management", label: "マネジメント" },
  { id: "technology", label: "テクノロジ" },
];

const FIELD_ORDER: TopicField[] = ["strategy", "management", "technology"];

export default function LearnHome({ themeExams = [] }: { themeExams?: ThemeExamSummary[] }) {
  const [state] = useAppState();
  const [fieldFilter, setFieldFilter] = useState<FieldFilter>("all");
  const [query, setQuery] = useState("");
  const [openThemeIds, setOpenThemeIds] = useState<Set<string>>(() => new Set());
  const scheme = examSchemeOnScreen(state);
  const themes = useMemo(() => getThemesForScheme(scheme), [scheme]);
  const progress = state?.progress;
  const examBySlug = useMemo(
    () => new Map(themeExams.map((exam) => [exam.themeSlug, exam])),
    [themeExams],
  );
  const totalExamQuestions = themeExams.reduce((sum, exam) => sum + exam.questionCount, 0);

  const visibleThemes = useMemo(() => {
    const normalizedQuery = query.trim().toLocaleLowerCase("ja-JP");
    return themes.filter((theme) => {
      if (fieldFilter !== "all" && theme.field !== fieldFilter) return false;
      if (!normalizedQuery) return true;
      const searchable = [
        theme.title,
        theme.description,
        ...theme.sections.flatMap((section) => [section.title, section.description]),
        ...getLessonsForTheme(theme).flatMap((lesson) => [
          lesson.title,
          lesson.summary,
          ...lesson.tags,
          ...lesson.referenceHints.flatMap((hint) => hint.keywords),
        ]),
      ]
        .join(" ")
        .toLocaleLowerCase("ja-JP");
      return searchable.includes(normalizedQuery);
    });
  }, [fieldFilter, query, themes]);

  const allProgress = useMemo(
    () => themes.map((theme) => getThemeProgress(theme, progress)),
    [progress, themes],
  );
  const totalLessons = allProgress.reduce((sum, item) => sum + item.totalLessons, 0);
  const completedLessons = allProgress.reduce(
    (sum, item) => sum + item.completedLessons,
    0,
  );
  const overallPercent =
    totalLessons === 0 ? 0 : Math.round((completedLessons / totalLessons) * 100);
  // 強調は「学習中」の行だけ。学習中が1つもなければ最初の未着手テーマを「次に学ぶ」として強調する
  const masterStates = useMemo(
    () => new Map(themes.map((theme) => [theme.id, getThemeMasterState(theme, progress)])),
    [progress, themes],
  );
  const hasInProgress = themes.some((theme) => masterStates.get(theme.id) === "in_progress");
  const nextThemeId = hasInProgress
    ? null
    : (themes.find((theme) => masterStates.get(theme.id) === "not_started")?.id ?? null);

  const continueLesson = getContinueLesson(progress, scheme);
  const continueLocation = continueLesson
    ? getLessonLocation(continueLesson.id)
    : undefined;
  const hasOpenVisibleTheme = visibleThemes.some((theme) => openThemeIds.has(theme.id));

  function toggleTheme(themeId: string) {
    setOpenThemeIds((current) => {
      const next = new Set(current);
      if (next.has(themeId)) {
        next.delete(themeId);
      } else {
        next.add(themeId);
      }
      return next;
    });
  }

  function setVisibleThemesOpen(open: boolean) {
    setOpenThemeIds((current) => {
      const next = new Set(current);
      visibleThemes.forEach((theme) => {
        if (open) {
          next.add(theme.id);
        } else {
          next.delete(theme.id);
        }
      });
      return next;
    });
  }

  return (
    <main>
      <PageHeader
        title="学ぶ"
        tabs={<PageTabs label="分野" tabs={FIELDS} current={fieldFilter} onSelect={setFieldFilter} />}
        description="試験範囲を参考書の章立てで整理しています。気になる章から開けます。"
        mochit={{ say: "どこからでも大丈夫。迷ったら、右下の「続きから学ぶ」を押してね。" }}
      >
        <div className="mt-4" data-guide="learn-overall">
          <div className="flex items-baseline justify-between text-sm">
            <span className="text-gray-600">
              学習済み <span className="font-semibold tabular-nums text-gray-900">{completedLessons} / {totalLessons}</span>レッスン
            </span>
            <span className="font-semibold tabular-nums text-gray-900">
              {state === undefined ? "—" : `${overallPercent}%`}
            </span>
          </div>
          <div
            className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-gray-200"
            role="progressbar"
            aria-label="全体の学習進捗"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={overallPercent}
          >
            <div className="h-full rounded-full bg-brand-600" style={{ width: `${overallPercent}%` }} />
          </div>
        </div>
      </PageHeader>

      <div className="page-body space-y-6 py-6">
        <Link href="/netlab/quest" className="flex items-center justify-between gap-4 rounded-xl border border-emerald-200 bg-emerald-50 p-5 text-emerald-900">
          <div><p className="text-xs font-semibold text-emerald-700">登録不要・1回約3分</p><h2 className="mt-1 font-bold">ネットワーク冒険ラボ</h2><p className="mt-1 text-sm">つないで、試して、5つのミッションで基礎を学ぼう。</p></div>
          <Icon name="arrow-right" className="h-5 w-5 shrink-0" />
        </Link>
        <nav aria-labelledby="readings-heading">
          <h2 id="readings-heading" className="mb-2 text-base font-semibold text-gray-900">読みもの</h2>
          <ul className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {READING_LINKS.map((reading) => (
              <li key={reading.href}>
                <Link
                  href={reading.href}
                  className="flex min-h-11 items-center gap-2 rounded-lg border border-gray-200 bg-white px-3 py-2.5 text-sm font-semibold text-gray-800 transition hover:bg-gray-50"
                >
                  <Icon name={reading.icon} className="h-4 w-4 shrink-0 text-brand-600" />
                  {reading.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <section aria-label="テーマの絞り込み" className="flex flex-wrap items-center gap-3" data-guide="learn-filter">
          <label className="relative block min-w-52 flex-1">
            <span className="sr-only">テーマ・セクションを検索</span>
            <Icon
              name="search"
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400"
            />
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="テーマ・セクションを検索"
              className="w-full rounded-lg border border-gray-300 bg-white py-2.5 pl-9 pr-4 text-sm text-gray-800 outline-none placeholder:text-gray-400 focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
            />
          </label>
          {visibleThemes.length > 0 && (
            <button
              type="button"
              onClick={() => setVisibleThemesOpen(!hasOpenVisibleTheme)}
              className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm font-semibold text-gray-700 transition hover:bg-gray-50"
            >
              {hasOpenVisibleTheme ? "すべて閉じる" : "すべて開く"}
            </button>
          )}
        </section>

        {FIELD_ORDER.map((field) => {
          const fieldThemes = visibleThemes.filter((theme) => theme.field === field);
          // 操作ガイドで照らすのは、最初に見えている分野だけ（全分野だと縦に長すぎる）
          const isFirstField = field === FIELD_ORDER.find((f) => visibleThemes.some((t) => t.field === f));
          if (fieldThemes.length === 0) return null;
          const fieldProgress = fieldThemes.map((theme) => getThemeProgress(theme, progress));
          const fieldLessons = fieldProgress.reduce((sum, item) => sum + item.totalLessons, 0);
          const fieldCompleted = fieldProgress.reduce((sum, item) => sum + item.completedLessons, 0);
          const fieldPercent = fieldLessons === 0 ? 0 : Math.round((fieldCompleted / fieldLessons) * 100);

          return (
            <section
              key={field}
              aria-labelledby={`${field}-heading`}
              data-guide={isFirstField ? "learn-themes" : undefined}
            >
              <div className="mb-2 flex items-baseline justify-between gap-2">
                <h2 id={`${field}-heading`} className="text-base font-semibold text-gray-900">
                  {FIELD_LABELS[field]}
                </h2>
                <p className="text-xs tabular-nums text-gray-500">
                  {fieldThemes.length}テーマ・進捗 {fieldPercent}%
                </p>
              </div>
              <div className="divide-y divide-gray-100 rounded-xl border border-gray-200 bg-white">
                {fieldThemes.map((theme) => {
                  const themeProgress = getThemeProgress(theme, progress);
                  const nextLesson = getNextLessonForTheme(theme, progress);
                  const masterState = masterStates.get(theme.id) ?? "not_started";
                  return (
                    <ThemeCard
                      key={theme.id}
                      theme={theme}
                      progress={themeProgress}
                      masterState={masterState}
                      highlighted={masterState === "in_progress" || theme.id === nextThemeId}
                      nextLessonTitle={nextLesson?.title}
                      nextLessonHref={
                        nextLesson
                          ? getLessonHref(nextLesson.id, { from: "learn", activity: "learn", anchor: "lesson-content" })
                          : undefined
                      }
                      userProgress={progress}
                      themeExam={examBySlug.get(theme.slug)}
                      isOpen={openThemeIds.has(theme.id)}
                      onToggle={() => toggleTheme(theme.id)}
                    />
                  );
                })}
              </div>
            </section>
          );
        })}

        {scheme === "2027" && fieldFilter === "all" && !query.trim() && <OutOfScopeLessons progress={progress} />}

        {/* 章ごとの仕上げ。各章の行を開くと同じ試験へ入れるが、
            章を横断して選びたいときのために一覧への入口も置く。 */}
        {themeExams.length > 0 && (
          <section
            aria-labelledby="theme-exam-heading"
            className="rounded-xl border border-gray-200 bg-white p-4"
            data-guide="learn-theme-exam"
          >
            <div className="flex items-start gap-3">
              <Icon name="award" className="mt-0.5 h-5 w-5 shrink-0 text-brand-600" />
              <div className="min-w-0">
                <h2 id="theme-exam-heading" className="text-base font-semibold text-gray-900">
                  総まとめ試験
                </h2>
                <p className="mt-1 text-sm leading-relaxed text-gray-600">
                  章の内容を横断した、本試験に近い形式の試験です。
                  組合せ型・計算・資料の読み取りを含みます。
                </p>
                <p className="mt-1 text-xs tabular-nums text-gray-500">
                  {themeExams.length}章・全{totalExamQuestions}問
                </p>
                <Link
                  href="/theme-exam"
                  className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-gray-300 bg-white px-5 py-2.5 text-sm font-semibold text-gray-800 transition hover:bg-gray-50"
                >
                  章を選んで解く
                  <Icon name="chevron-right" className="h-4 w-4" />
                </Link>
              </div>
            </div>
          </section>
        )}

        {visibleThemes.length === 0 && (
          <section className="rounded-xl border border-gray-200 bg-white py-12 text-center">
            <Icon name="search" className="mx-auto h-6 w-6 text-gray-300" />
            <h2 className="mt-3 text-base font-semibold text-gray-900">一致するテーマがありません</h2>
            <p className="mt-1 text-sm text-gray-500">検索語や分野を変えてみてください。</p>
            <button
              type="button"
              onClick={() => {
                setQuery("");
                setFieldFilter("all");
              }}
              className="mt-4 rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-semibold text-gray-700 transition hover:bg-gray-50"
            >
              絞り込みを解除する
            </button>
          </section>
        )}

        <PageActions
          guide={continueLesson ? "learn-continue" : undefined}
          note={
            continueLesson && continueLocation
              ? `前回の続き：${continueLesson.title}（目安${continueLesson.estimatedMinutes}分）`
              : undefined
          }
        >
          <Link href="/theme-exam" className={buttonClass("secondary", "lg")}>
            総まとめ試験
          </Link>
          {continueLesson && (
            <Link
              href={getLessonHref(continueLesson.id, { from: "learn", activity: "learn", anchor: "lesson-content" })}
              className={buttonClass("primary", "lg")}
            >
              続きから学ぶ
              <Icon name="arrow-right" />
            </Link>
          )}
        </PageActions>
      </div>
      <FirstRunGuide guide="learn" />
    </main>
  );
}
