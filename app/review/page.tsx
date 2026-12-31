"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAppState } from "@/lib/useAppState";
import { saveAppState } from "@/lib/storage";
import { getReviewItemsForUser, getTopic } from "@/lib/content";
import { examSchemeOf } from "@/lib/examScheme";
import { snoozeTopicReview } from "@/lib/study";
import { getUserId, saveProgressToDb } from "@/lib/userSession";
import { getLessonHref, getLessonLocation } from "@/lib/learningCatalog";
import LoadingScreen from "@/components/LoadingScreen";
import PageHeader from "@/components/ui/PageHeader";
import { buttonClass } from "@/components/ui/Button";
import Icon from "@/components/ui/Icon";
import { Exam2027Badge } from "@/components/ui/Exam2027";
import PageActions from "@/components/ui/PageActions";

type ReviewGroup = "scheduled" | "incorrect" | "weakness";

const GROUP_LABELS: Record<ReviewGroup, string> = {
  scheduled: "今日が復習予定",
  incorrect: "間違えた問題",
  weakness: "理解度が低い・苦手な内容",
};

/** 最初に見せる件数。全部並べると圧倒されるので、期限の古い順に少しだけ出す。 */
const GROUP_PREVIEW = 5;

function groupForReason(reason: string): ReviewGroup {
  if (reason.includes("間違")) return "incorrect";
  if (reason.includes("苦手") || reason.includes("理解")) return "weakness";
  return "scheduled";
}

// 復習ページは対象を選ぶ一覧。解説・問題はレッスンページの同じUIに集約する。
export default function ReviewPage() {
  const router = useRouter();
  const [state, setState] = useAppState();
  const [expanded, setExpanded] = useState<ReadonlySet<ReviewGroup>>(new Set());

  useEffect(() => {
    if (state === null) router.replace("/onboarding");
  }, [router, state]);

  const reviewItems = useMemo(
    () =>
      state
        ? getReviewItemsForUser({
            progress: state.progress,
            weakFields: state.profile?.weakFields,
            scheme: examSchemeOf(state.profile),
          })
        : [],
    [state],
  );

  const wrongByTopic = useMemo(() => {
    const map = new Map<string, number>();
    for (const answer of state?.answers ?? []) {
      if (!answer.isCorrect && answer.topicId) {
        map.set(answer.topicId, (map.get(answer.topicId) ?? 0) + 1);
      }
    }
    return map;
  }, [state?.answers]);

  const groupedItems = useMemo(
    () =>
      (Object.keys(GROUP_LABELS) as ReviewGroup[]).map((group) => ({
        group,
        items: reviewItems.filter((item) => groupForReason(item.reason) === group),
      })),
    [reviewItems],
  );

  if (state === undefined || state === null) return <LoadingScreen />;

  function handleSnooze(topicId: string) {
    if (!state) return;
    const next = snoozeTopicReview(state, topicId);
    saveAppState(next);
    setState(next);
    const userId = getUserId();
    // 先送りは完了イベントではないため、通常の UI 同期として待たない。
    if (userId) void saveProgressToDb(userId, next.progress);
  }

  const firstItem = groupedItems.flatMap(({ items }) => items)[0] ?? null;

  return (
    <main>
      <PageHeader
        title="復習"
        description="間違えた問題や、忘れかけているレッスンを学び直します。"
        mochit={
          reviewItems.length > 0
            ? { face: "cheering", say: `忘れかけている今が、いちばん覚えられるとき。${reviewItems.length}件、一緒に見直そう。` }
            : { face: "happy", say: "いまは復習するものがないよ。新しいテーマに進もう。" }
        }
      />

      <div className="page-body space-y-8 py-6">
        {reviewItems.length === 0 ? (
          <section className="rounded-xl bg-white p-8 text-center border border-gray-200">
            <Icon name="rotate" className="mx-auto h-6 w-6 text-gray-300" />
            <h2 className="mt-3 text-base font-semibold text-gray-900">いまは復習対象がありません</h2>
            <p className="mt-1 text-sm text-gray-500">学習後に、必要なレッスンをここへ自動で追加します。</p>
          </section>
        ) : (
          groupedItems.map(({ group, items }) => {
            if (items.length === 0) return null;
            const shown = expanded.has(group) ? items : items.slice(0, GROUP_PREVIEW);
            return (
              <section key={group}>
                <h2 className="text-base font-semibold text-gray-900">{GROUP_LABELS[group]}</h2>
                <div className="mt-3 space-y-3">
                  {shown.map((item) => {
                    const topic = getTopic(item.topicId);
                    const location = getLessonLocation(item.topicId);
                    if (!topic || !location) return null;
                    const wrong = wrongByTopic.get(topic.id) ?? 0;
                    return (
                      <article key={topic.id} className="rounded-xl bg-white p-5 border border-gray-200">
                        <p className="text-xs font-medium text-accent-700">
                          {item.reason}{wrong > 0 ? `・間違い${wrong}問` : ""}
                        </p>
                        <h3 className="mt-1 text-[15px] font-semibold text-gray-900">{topic.title}</h3>
                        <Exam2027Badge id={topic.id} className="mt-1" />
                        <p className="mt-1 text-sm text-gray-500">
                          {location.theme.title} ＞ {location.section.title}
                        </p>
                        <div className="mt-4 grid gap-2 sm:grid-cols-3">
                          <Link
                            href={getLessonHref(topic.id, { from: "review", activity: "review", anchor: "lesson-content" })}
                            className={buttonClass("soft")}
                          >
                            解説を読む
                          </Link>
                          <Link
                            href={getLessonHref(topic.id, { from: "review", activity: "quiz", anchor: "lesson-quiz" })}
                            className={buttonClass("secondary")}
                          >
                            問題に挑戦
                          </Link>
                          <button
                            type="button"
                            onClick={() => handleSnooze(topic.id)}
                            className="inline-flex items-center justify-center rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-sm font-semibold text-gray-700 transition hover:bg-gray-50 active:scale-[0.99]"
                          >
                            3日後に再表示
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>
                {shown.length < items.length && (
                  <button
                    type="button"
                    onClick={() => setExpanded((previous) => new Set(previous).add(group))}
                    className={buttonClass("soft", "md", "mt-3 w-full")}
                  >
                    ほかの復習も表示
                  </button>
                )}
              </section>
            );
          })
        )}

        <PageActions>
          {firstItem && (
            <Link href="/past-exams/drill?stage=retry-wrong&count=10" className={buttonClass("secondary", "lg")}>
              過去問の解き直し
            </Link>
          )}
          <Link
            href={
              firstItem
                ? getLessonHref(firstItem.topicId, { from: "review", activity: "quiz", anchor: "lesson-quiz" })
                : "/learn"
            }
            className={buttonClass("primary", "lg")}
          >
            {firstItem ? "上から復習を始める" : "テーマから学ぶ"}
            <Icon name="arrow-right" />
          </Link>
        </PageActions>
      </div>
    </main>
  );
}
