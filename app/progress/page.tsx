"use client";

import Link from "next/link";
import Icon from "@/components/ui/Icon";
import { buttonClass } from "@/components/ui/Button";
import PageActions from "@/components/ui/PageActions";
import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useAppState } from "@/lib/useAppState";
import { mergeAppState } from "@/lib/mergeAppState";
import { repairUnansweredMisses } from "@/lib/unansweredRepair";
import { saveAppState } from "@/lib/storage";
import {
  fetchProgressBootstrap,
  getUserId,
  loadCachedProgressBootstrap,
  todayLocalDate,
  type ProgressBootstrapCache,
} from "@/lib/userSession";
import { getAllTopics } from "@/lib/content";
import { hasUsableReferenceBook, referenceReadingOverview } from "@/lib/referenceBook";
import { useReferenceBook } from "@/lib/useReferenceBook";
import { daysUntilExam } from "@/lib/aiPlanner";
import { getStreakMeta } from "@/lib/streak";
import {
  CHECKPOINTS,
  getCheckpoint,
  getCheckpointProgress,
  getCheckpointStage,
  type CheckpointStage,
} from "@/lib/checkpoints";
import { buildCheckpointDetail } from "@/lib/checkpointDetail";
import type { CheckpointId } from "@/types/checkpoint";
import { computeStudyPace, getPinnedPace, paceSummary } from "@/lib/studyPace";
import { getClientBadgeSignals } from "@/lib/badgeSignals";
import { kakomonAccessFor } from "@/lib/studyPlanner";
import { selectNextAction } from "@/lib/progressNextAction";
import LoadingScreen from "@/components/LoadingScreen";
import PageHeader from "@/components/ui/PageHeader";
import CheckpointDetailSheet from "@/components/progress/CheckpointDetailSheet";
import FirstRunGuide from "@/components/guide/FirstRunGuide";
import { StudyDaysCard } from "@/components/progress/ProgressDetailCards";
import {
  GrowthCard,
  HeroCard,
  RoadCard,
  StatusCard,
  type PaceView,
} from "@/components/progress/ProgressCompact";
import { badgeActionHref } from "@/components/badges/BadgeList";
import { isExamDatePassed } from "@/lib/examPassed";
import { nextMilestone, progressTrend, weeklyAnswerBuckets, weekToDate } from "@/lib/progressGrowth";
import c from "@/components/progress/progressCompact.module.css";
import t from "@/components/today/todayView.module.css";

// 進捗画面。「合格できそうか → 試験日に間に合うか → どこを直すか → 続けられているか」の順に読む。
// 今日やること・所要時間・今日のミッションは /today に任せ、ここには置かない。
export default function ProgressPage() {
  const router = useRouter();
  const [state, setState] = useAppState();
  const { book: referenceBook } = useReferenceBook();
  // 前回のサーバー応答があれば即表示し（スケルトンを出さない）、最新値は背景で差し替える。
  // 初回描画は LoadingScreen（state===undefined）のため、遅延初期化でも hydration は一致する。
  const [bootstrap, setBootstrap] = useState<ProgressBootstrapCache | null>(() =>
    loadCachedProgressBootstrap(),
  );
  const [bootstrapLoading, setBootstrapLoading] = useState(true);
  // 詳細シートで開いている CP（閉じているときは null）。
  const [openCheckpointId, setOpenCheckpointId] = useState<CheckpointId | null>(null);
  const closeCheckpoint = useCallback(() => setOpenCheckpointId(null), []);
  const bootstrappedKeyRef = useRef<string | null>(null);

  useEffect(() => {
    if (state === undefined) return;

    let alive = true;
    const userId = getUserId();
    const key = userId ?? "session";
    if (bootstrappedKeyRef.current === key) return;
    bootstrappedKeyRef.current = key;
    setBootstrapLoading(true);

    void fetchProgressBootstrap(userId)
      .then((data) => {
        if (!alive) return;
        if (data) {
          setBootstrap({
            integratedStatus: data.integratedStatus,
            examReadiness: data.examReadiness,
            planAdjustmentProposal: data.planAdjustmentProposal,
            progressHistory: data.progressHistory,
          });
        }
        if (data?.userId) bootstrappedKeyRef.current = data.userId;

        if (data?.appState) {
          const next = state
            ? mergeAppState(state, data.appState)
            : repairUnansweredMisses(data.appState);
          if (JSON.stringify(next) !== JSON.stringify(state)) {
            saveAppState(next);
            setState(next);
          }
        }
      })
      .finally(() => {
        if (alive) setBootstrapLoading(false);
      });

    return () => {
      alive = false;
    };
  }, [state, setState]);

  useEffect(() => {
    if (state === null && !bootstrapLoading) router.replace("/onboarding");
  }, [state, bootstrapLoading, router]);

  if (state === undefined || state === null) {
    return <LoadingScreen />;
  }

  const { profile, progress } = state;
  const topics = getAllTopics();
  const readiness = bootstrap?.examReadiness ?? null;
  const status = bootstrap?.integratedStatus ?? null;
  const proposal = bootstrap?.planAdjustmentProposal ?? null;

  // ── 道のり ──
  const cpProgress = getCheckpointProgress(state);
  const current = getCheckpoint(cpProgress.currentCheckpointId);
  const badgeSignals = getClientBadgeSignals();
  const currentDetail = buildCheckpointDetail(state, current.id, badgeSignals);
  const stages = Object.fromEntries(
    CHECKPOINTS.map((cp) => [cp.id, getCheckpointStage(cpProgress, cp.id)]),
  ) as Record<CheckpointId, CheckpointStage>;

  // ── 試験日とペース ──
  // 学習ペースは Today と同じ物差し（試験日からの逆算）。
  const examDays = daysUntilExam(profile);
  const computedPace = computeStudyPace({ profile, progress, topics });
  // 残り日数は当日も過去日も 0 になるので、過ぎたかどうかは日付で見る。
  const examPassed = isExamDatePassed(profile?.examDate, todayLocalDate());
  const pace: PaceView = examPassed
    ? { label: "試験日を過ぎました", note: "新しい試験日を決めると、毎日の量を逆算します", tone: "neutral" }
    : examDays === 0
      ? { label: "今日が試験日です", note: "学んだ範囲の見直しに使いましょう", tone: "neutral" }
      : paceSummary(
          getPinnedPace(state) ??
            (computedPace
              ? { status: computedPace.status, minutes: computedPace.todayMinutes }
              : null),
        );
  // 立て直し提案の本体は /plan に置く。ここでは提案があるときだけ導線にする。
  const proposalHref = proposal && proposal.status !== "accepted" ? "/plan" : null;

  // ── くわしく見る ──
  // 参考書の読了状況（未設定なら出さない）。
  const reading =
    referenceBook && hasUsableReferenceBook(referenceBook)
      ? referenceReadingOverview(referenceBook)
      : null;

  const openDetail = openCheckpointId
    ? buildCheckpointDetail(state, openCheckpointId, badgeSignals)
    : null;
  const openIndex = openCheckpointId ? CHECKPOINTS.findIndex((cp) => cp.id === openCheckpointId) : -1;

  const now = new Date();
  const dateLabel = `${now.getMonth() + 1}/${now.getDate()}時点`;

  // ── 次の一手（画面右下の主ボタン。1つだけ） ──
  const waitingReadiness = bootstrap === null && bootstrapLoading;
  const firstMissing =
    currentDetail.requiredBadges.find((row) => !row.earned && !row.conditionMet)?.def ?? null;
  const nextAction = waitingReadiness
    ? null
    : selectNextAction({
        gate: currentDetail.gate,
        readiness,
        kakomonUnlocked: kakomonAccessFor(topics, progress, state.answers, examDays).unlocked,
        missingCondition: firstMissing && {
          label: firstMissing.conditionLabel,
          href: badgeActionHref(firstMissing),
        },
      });

  // スマホの右下に収まらない長さのときだけ、ボタンの言葉を短くする。
  const shortenAction = (nextAction?.label.length ?? 0) > 8;

  // ── 成長 ──
  const history = bootstrap?.progressHistory ?? [];
  const trend = progressTrend(history, now, {
    readiness: readiness?.score ?? null,
    understood: status?.basicUnderstoodTopicCount ?? null,
  });
  const weeks = weeklyAnswerBuckets(state.answers, now);
  const longestStreak = Math.max(getStreakMeta(progress).longestStreak, progress.streakCount);

  return (
    <main className={`${t.view} ${c.theme}`}>
      <PageHeader
        title="進捗"
        description="合格までの距離と、いま直したいところをまとめています。"
        actions={
          <Link href="/plan" className={buttonClass("secondary", "sm")}>
            <Icon name="map" className="h-4 w-4" />
            計画を見る
          </Link>
        }
        mochit={{
          face: readiness ? "happy" : "thinking",
          say: readiness
            ? `いまの合格準備度は${readiness.score}点だよ。${nextAction ? `次は「${nextAction.label}」をやってみよう。` : ""}`
            : `まだ判定前だよ。問題に答えると、合格までの距離が見えてくるよ。${nextAction ? `まずは「${nextAction.label}」から。` : ""}`,
        }}
      />
      <div className="page-body page-body-wide">
        <div className={c.layout}>
          <HeroCard
            dateLabel={dateLabel}
            readiness={readiness}
            loading={waitingReadiness}
            weekDelta={trend.readinessWeekDelta}
            series={trend.readinessSeries}
            className={c.spanHero}
          />
          <RoadCard
            checkpoints={CHECKPOINTS}
            stages={stages}
            detail={currentDetail}
            exam={{ daysLeft: examPassed ? null : examDays, date: profile?.examDate ?? null }}
            pace={pace}
            proposalHref={proposalHref}
            onSelectCheckpoint={setOpenCheckpointId}
            className={c.spanRoad}
          />
          <StatusCard
            readiness={readiness}
            status={status}
            totalTopicCount={topics.length}
            reading={reading}
            bookTitle={referenceBook?.title ?? null}
            className={c.spanStatus}
          />
          <GrowthCard
            weeks={weeks}
            current={weekToDate(state.answers, now)}
            streak={progress.streakCount}
            longestStreak={longestStreak}
            understoodGrowth={trend.understoodGrowth}
            milestone={status ? nextMilestone(status.basicUnderstoodTopicCount) : null}
            days={<StudyDaysCard answers={state.answers} />}
            className={c.spanGrowth}
          />
        </div>

        <PageActions
          note={
            nextAction && (
              <>
                {/* 狭い画面ではボタンを短くするので、何をするのかは左の説明に出す */}
                <span className="sm:hidden">{shortenAction ? nextAction.label : nextAction.sub}</span>
                <span className="hidden sm:inline">{nextAction.sub}</span>
              </>
            )
          }
        >
          <Link href="/mock-exam" className={buttonClass("secondary", "lg")}>
            100問模試
          </Link>
          {nextAction && (
            <Link href={nextAction.href} className={buttonClass("primary", "lg", "min-w-0")}>
              {shortenAction && (
                <span className="sm:hidden">
                  次の学習へ<span className="sr-only">：{nextAction.label}</span>
                </span>
              )}
              <span className={`truncate ${shortenAction ? "hidden sm:inline" : ""}`}>{nextAction.label}</span>
              <Icon name="arrow-right" className="h-5 w-5 shrink-0" />
            </Link>
          )}
        </PageActions>
      </div>
      {openDetail && (
        <CheckpointDetailSheet
          detail={openDetail}
          onClose={closeCheckpoint}
          onPrev={openIndex > 0 ? () => setOpenCheckpointId(CHECKPOINTS[openIndex - 1].id) : null}
          onNext={
            openIndex >= 0 && openIndex < CHECKPOINTS.length - 1
              ? () => setOpenCheckpointId(CHECKPOINTS[openIndex + 1].id)
              : null
          }
        />
      )}
      <FirstRunGuide guide="progress" />
    </main>
  );
}
