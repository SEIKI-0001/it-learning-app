import { learningThemes } from "@/data/learningCatalog";
import { getAllTopics, getTopic } from "@/lib/content";
import { isTopicInScheme, type ExamScheme } from "@/lib/examScheme";
import type { UserProgress } from "@/types";
import type { TopicIndexEntry } from "@/types/content";
import type {
  LearningSection,
  LearningTheme,
  LessonActivity,
  LessonEntrySource,
  LessonLocation,
  LessonStatus,
  ThemeProgress,
} from "@/types/learningCatalog";

export { learningThemes } from "@/data/learningCatalog";

export function getAllThemes(): LearningTheme[] {
  return [...learningThemes].sort((a, b) => a.order - b.order);
}

/**
 * 章の中のレッスンを、受ける試験の範囲だけに絞る。レッスンが無くなったセクションは外す。
 * 返した章をそのまま getThemeProgress などへ渡せば、件数も進捗も範囲内だけで数えられる。
 */
export function themeInScheme(theme: LearningTheme, scheme: ExamScheme): LearningTheme {
  return {
    ...theme,
    sections: theme.sections.flatMap((section) => {
      const lessonIds = section.lessonIds.filter((id) => isTopicInScheme(id, scheme));
      return lessonIds.length > 0 ? [{ ...section, lessonIds }] : [];
    }),
  };
}

/** 受ける試験の範囲に絞った章の一覧。1レッスンも残らない章は外す。 */
export function getThemesForScheme(scheme: ExamScheme): LearningTheme[] {
  return getAllThemes()
    .map((theme) => themeInScheme(theme, scheme))
    .filter((theme) => theme.sections.length > 0);
}

/**
 * 新試験では出題されないレッスン（章の順）。新試験を受ける人の一覧で、範囲外としてまとめて見せる。
 * 現行試験の人には、新試験で加わるレッスンを一覧に出さないので使わない。
 */
export function getLessonsOutOf2027(themes: LearningTheme[] = getAllThemes()): TopicIndexEntry[] {
  return themes.flatMap(getLessonsForTheme).filter((topic) => !isTopicInScheme(topic.id, "2027"));
}

export function getThemeBySlug(themeSlug: string): LearningTheme | undefined {
  return learningThemes.find((theme) => theme.slug === themeSlug);
}

export function getSectionBySlug(
  themeSlug: string,
  sectionSlug: string,
): LearningSection | undefined {
  return getThemeBySlug(themeSlug)?.sections.find(
    (section) => section.slug === sectionSlug,
  );
}

export function getLessonLocation(lessonId: string): LessonLocation | undefined {
  for (const theme of learningThemes) {
    for (const section of theme.sections) {
      if (section.lessonIds.includes(lessonId)) {
        return { theme, section, lessonId };
      }
    }
  }
  return undefined;
}

export function getLessonsForSection(section: LearningSection): TopicIndexEntry[] {
  return section.lessonIds
    .map((lessonId) => getTopic(lessonId))
    .filter((topic): topic is TopicIndexEntry => Boolean(topic));
}

export function getLessonsForTheme(theme: LearningTheme): TopicIndexEntry[] {
  return theme.sections.flatMap(getLessonsForSection);
}

export function getOrderedLessonIds(): string[] {
  return getAllThemes().flatMap((theme) =>
    [...theme.sections]
      .sort((a, b) => a.order - b.order)
      .flatMap((section) => section.lessonIds),
  );
}

export function getLessonHref(
  lessonId: string,
  options: {
    from?: LessonEntrySource;
    activity?: LessonActivity;
    anchor?: string;
  } = {},
): string {
  const location = getLessonLocation(lessonId);
  if (!location) return "/learn";

  const { theme, section } = location;
  const query = new URLSearchParams();
  if (options.from) query.set("from", options.from);
  if (options.activity) query.set("activity", options.activity);
  const suffix = query.size > 0 ? `?${query.toString()}` : "";
  const anchor = options.anchor ? `#${options.anchor}` : "";
  return `/learn/${theme.slug}/${section.slug}/${lessonId}${suffix}${anchor}`;
}

export function getLessonStatus(
  lessonId: string,
  progress: UserProgress | undefined,
): LessonStatus {
  if (!progress) return "not_started";
  if (progress.reviewQueue.some((item) => item.topicId === lessonId)) {
    return "review_due";
  }
  const mastery = progress.topicMastery[lessonId] ?? 0;
  if (progress.completedTopics.includes(lessonId) || mastery >= 100) {
    return "completed";
  }
  if (mastery > 0) return "in_progress";
  return "not_started";
}

function isLessonCompleted(lessonId: string, progress: UserProgress): boolean {
  return (
    progress.completedTopics.includes(lessonId) ||
    (progress.topicMastery[lessonId] ?? 0) >= 100
  );
}

export function getNextLessonForTheme(
  theme: LearningTheme,
  progress: UserProgress | undefined,
): TopicIndexEntry | undefined {
  const lessonId = getLessonsForTheme(theme)
    .map((lesson) => lesson.id)
    .find((id) => !progress || !isLessonCompleted(id, progress));
  return lessonId ? getTopic(lessonId) : undefined;
}

export function getThemeProgress(
  theme: LearningTheme,
  progress: UserProgress | undefined,
): ThemeProgress {
  const lessons = getLessonsForTheme(theme);
  const completedLessons = progress
    ? lessons.filter((lesson) => isLessonCompleted(lesson.id, progress)).length
    : 0;
  const totalLessons = lessons.length;
  const reviewDueCount = progress
    ? lessons.filter((lesson) =>
        progress.reviewQueue.some((item) => item.topicId === lesson.id),
      ).length
    : 0;
  const progressPercent =
    totalLessons === 0 ? 0 : Math.round((completedLessons / totalLessons) * 100);

  return {
    themeId: theme.id,
    totalLessons,
    completedLessons,
    progressPercent,
    reviewDueCount,
    status:
      completedLessons === 0
        ? "not_started"
        : completedLessons >= totalLessons
          ? "completed"
          : "in_progress",
    nextLessonId: getNextLessonForTheme(theme, progress)?.id ?? null,
  };
}

export function getContinueLesson(
  progress: UserProgress | undefined,
  scheme: ExamScheme,
): TopicIndexEntry | undefined {
  if (!progress) return undefined;
  const orderedIds = getOrderedLessonIds().filter((id) => isTopicInScheme(id, scheme));
  const completedIds = new Set(progress.completedTopics);
  const lastCompleted = [...progress.completedTopics]
    .reverse()
    .find((id) => orderedIds.includes(id));
  const afterLast = lastCompleted
    ? orderedIds.slice(orderedIds.indexOf(lastCompleted) + 1).find((id) => !completedIds.has(id))
    : undefined;
  const firstIncomplete = orderedIds.find((id) => !completedIds.has(id));
  return getTopic(afterLast ?? firstIncomplete ?? "");
}

/** 前後のレッスン。受ける試験の範囲外のレッスンは飛ばす。 */
export function getAdjacentLessons(lessonId: string, scheme: ExamScheme): {
  previous?: TopicIndexEntry;
  next?: TopicIndexEntry;
} {
  const ids = getOrderedLessonIds();
  const index = ids.indexOf(lessonId);
  if (index === -1) return {};
  const inScheme = (id: string) => isTopicInScheme(id, scheme);
  return {
    previous: getTopic(ids.slice(0, index).reverse().find(inScheme) ?? ""),
    next: getTopic(ids.slice(index + 1).find(inScheme) ?? ""),
  };
}

/** 開発時・テストで使う、静的カタログの整合性検査。 */
export function validateLearningCatalog(): string[] {
  const errors: string[] = [];
  const topicIds = new Set(getAllTopics().map((topic) => topic.id));
  const registeredIds = new Set<string>();
  const themeSlugs = new Set<string>();
  const themeOrders = new Set<number>();
  const chapterNumbers = new Set<number>();

  for (const theme of learningThemes) {
    if (themeSlugs.has(theme.slug)) errors.push(`テーマslugが重複しています: ${theme.slug}`);
    themeSlugs.add(theme.slug);
    if (themeOrders.has(theme.order)) errors.push(`テーマorderが重複しています: ${theme.order}`);
    themeOrders.add(theme.order);
    if (chapterNumbers.has(theme.chapterNumber)) {
      errors.push(`章番号が重複しています: ${theme.chapterNumber}`);
    }
    chapterNumbers.add(theme.chapterNumber);

    const sectionSlugs = new Set<string>();
    const sectionOrders = new Set<number>();
    for (const section of theme.sections) {
      if (section.lessonIds.length === 0) {
        errors.push(`空のセクションがあります: ${theme.title} > ${section.title}`);
      }
      if (sectionSlugs.has(section.slug)) {
        errors.push(`セクションslugが重複しています: ${theme.slug}/${section.slug}`);
      }
      sectionSlugs.add(section.slug);
      if (sectionOrders.has(section.order)) {
        errors.push(`セクションorderが重複しています: ${theme.title} > ${section.order}`);
      }
      sectionOrders.add(section.order);

      for (const lessonId of section.lessonIds) {
        if (!topicIds.has(lessonId)) errors.push(`存在しないTopic IDです: ${lessonId}`);
        if (registeredIds.has(lessonId)) errors.push(`Topic IDが重複しています: ${lessonId}`);
        registeredIds.add(lessonId);
      }
    }
  }

  for (const topicId of topicIds) {
    if (!registeredIds.has(topicId)) errors.push(`カタログ未登録のTopicです: ${topicId}`);
  }
  return errors;
}
