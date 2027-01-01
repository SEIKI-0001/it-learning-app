"use client";

import Link from "next/link";
import PageActions from "@/components/ui/PageActions";
import PageHeader from "@/components/ui/PageHeader";
import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { AppState } from "@/types";
import { useAppState } from "@/lib/useAppState";
import { useStudyContext } from "@/lib/useStudyContext";
import { getTopic, getTopicsForExam } from "@/lib/content";
import { examSchemeOf } from "@/lib/examScheme";
import { getWrittenQuestionsForTopic } from "@/data/writtenQuestions";
import { generateLearningPlan } from "@/lib/studyPlanner";
import { buildCheckpointGate, getCheckpointProgress } from "@/lib/checkpoints";
import { buildTodaysLearningQueue } from "@/lib/learningLoop";
import { buildTodayPrimaryAction } from "@/lib/todayPrimary";
import { evaluateGrowthCheckGate } from "@/lib/growthCheck";
import { buildComebackMission } from "@/lib/comebackMission";
import { examPassedNotice, recordExamPass } from "@/lib/examPassed";
import {
  clearStudyAmount,
  defaultDailyMinutes,
  getSelectedMinutes,
  setStudyAmount,
} from "@/lib/studyAmount";
import { coreTodayMinutes, resolveTodayPace } from "@/lib/studyPace";
import {
  fetchRecoveryFocusTopicIds,
  getUserId,
  refreshIntegratedStatus,
  saveDailyTasksToDb,
  saveProgressToDb,
  todayLocalDate,
} from "@/lib/userSession";
import type { DailyStudyTaskInput } from "@/types/studyProgress";
import { getLessonHref, getLessonLocation } from "@/lib/learningCatalog";
import {
  activityRouteTask,
  buildQuestRoute,
  loadStoredRoute,
  saveStoredRoute,
  type TodayRouteTask,
} from "@/lib/questRoute";
import { buildTodayActivities, mergeActivityLogs } from "@/lib/todayActivities";
import {
  loadTodayActivityLog,
  rememberOfferedActivities,
  saveTodayActivityLog,
  type TodayActivityLog,
} from "@/lib/todayActivityLog";
import {
  completeRemoteActivity,
  fetchRemoteActivities,
  offerRemoteActivities,
} from "@/lib/todayActivitySync";
import {
  getWordProgressMap,
  subscribeWordProgress,
  syncWordProgressOnce,
} from "@/lib/wordlistProgress";
import { loadCachedTopicStages, refreshTopicStages } from "@/lib/topicStageCache";
import { saveAppState } from "@/lib/storage";
import { allQuestsDone, pinDailyQuests, resolveDailyQuests, type DailyQuestContext } from "@/lib/dailyQuests";
import { emitMochitEvent } from "@/components/mochit/mochitEventBus";
import FirstRunGuide from "@/components/guide/FirstRunGuide";
import LoadingScreen from "@/components/LoadingScreen";
import ComebackMissionCard from "@/components/today/ComebackMissionCard";
import ExamPassedCard from "@/components/today/ExamPassedCard";
import GrowthCheckCard from "@/components/today/GrowthCheckCard";
import ReadingCheck from "@/components/today/ReadingCheck";
import TodayBookScope from "@/components/today/TodayBookScope";
import TodayCueSheet from "@/components/today/TodayCueSheet";
import TodayFocusCta from "@/components/today/TodayFocusCta";
import { getMochitDisplayName } from "@/lib/mochitName";
import TodayHero from "@/components/today/TodayHero";
import TodayMissions from "@/components/today/TodayMissions";
import TodayMochitContext from "@/components/today/TodayMochitContext";
import TodayMochitTalk from "@/components/today/TodayMochitTalk";
import { buildTodaySlots, isAllDone, splitTodaySlots, type TodaySlot } from "@/components/today/todaySlots";
import s from "@/components/today/todayView.module.css";
import { buttonClass } from "@/components/ui/Button";
import Icon from "@/components/ui/Icon";

type TodayTask = TodayRouteTask & { reason: string };

// 今日の役割は「何を、どれくらいで、どこまで終えたか」を見せること。
// 「どれくらい」は試験日から逆算する（lib/studyPace.ts）。ペースは1行だけ出し、
// 合格準備度・ストリーク・CP などの進捗情報は /progress に置く。
// 教材本文と確認問題は /learn のレッスンページだけに置く。
export default function TodayPage() {
  const router = useRouter();
  const [state, setState] = useAppState();
  const topics = getTopicsForExam(state?.profile);
  const startRef = useRef<HTMLAnchorElement | null>(null);
  const savedTasksDateRef = useRef<string | null>(null);
  // 新規学習の順番（参考書順かアプリ順か）。アプリ順なら bookQueue=null・ready=true で従来と同じ。
  const { ready: studyReady, bookQueue, orderKey } = useStudyContext(state);

  useEffect(() => {
    if (state === null) router.replace("/onboarding");
  }, [router, state]);

  // 統合進捗（合格準備度など）を当日分に更新しておく。表示は /progress が担う。
  useEffect(() => {
    const userId = getUserId();
    if (userId) void refreshIntegratedStatus(userId);
  }, []);

  // 立て直し提案で採用した弱点トピック（採用から7日間）。取れなければ空で従来どおり。
  const [focusTopicIds, setFocusTopicIds] = useState<string[]>([]);
  useEffect(() => {
    const userId = getUserId();
    if (!userId) return;
    let cancelled = false;
    void fetchRecoveryFocusTopicIds(userId).then((ids) => {
      if (!cancelled && ids.length > 0) setFocusTopicIds(ids);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  // 単語帳の進捗（端末＋DB同期）と、確認パックのトピック別ステージ。
  // どちらも Today の「関連用語を4択で確認」タスクを決める材料で、取れなければ出さないだけ。
  const [wordProgress, setWordProgress] = useState(() => getWordProgressMap());
  const [topicStages, setTopicStages] = useState(() => loadCachedTopicStages());
  useEffect(() => {
    const refresh = () => setWordProgress(getWordProgressMap());
    const unsubscribe = subscribeWordProgress(refresh);
    void syncWordProgressOnce().then(refresh);
    void refreshTopicStages().then(setTopicStages);
    return unsubscribe;
  }, []);

  // 今日のトピック以外のタスクの状態。正はサーバ（daily_study_tasks）で、端末のキャッシュを
  // 先に出しておき、サーバから取れたら置き換える。取れない（未ログイン・失敗）ときは端末だけで続ける。
  const [activityLog, setActivityLog] = useState<TodayActivityLog>(() =>
    loadTodayActivityLog(todayLocalDate()));
  const [activitySynced, setActivitySynced] = useState(false);
  useEffect(() => {
    let cancelled = false;
    const date = todayLocalDate();
    void fetchRemoteActivities(date).then((remote) => {
      if (cancelled) return;
      const merged = mergeActivityLogs(loadTodayActivityLog(date), remote);
      if (remote) {
        saveTodayActivityLog(merged, date);
        // 端末では終えたがサーバへ届いていなかった完了を再送する。
        for (const activity of merged.unsyncedDone) void completeRemoteActivity(date, activity);
      }
      setActivityLog({ offered: merged.offered, done: merged.done });
      setActivitySynced(true);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  // 試験日から逆算した今日の量。その日最初の計算結果を固定して保存する（日内でメニューが縮まないように）。
  const paceResolution = useMemo(
    () => (state?.profile ? resolveTodayPace(state, topics, new Date()) : null),
    [state, topics],
  );
  const pace = paceResolution?.pace ?? null;
  useEffect(() => {
    if (!paceResolution || !state || paceResolution.state === state) return;
    saveAppState(paceResolution.state);
    setState(paceResolution.state);
    const userId = getUserId();
    if (userId) saveProgressToDb(userId, paceResolution.state.progress);
  }, [paceResolution, setState, state]);

  // 学習量: 選んだ量 → 逆算した「おまかせ」の量 → 申告した時間（土日は休日の分数）。
  const selectedMinutes = state ? getSelectedMinutes(state, todayLocalDate()) : null;
  const omakaseMinutes = pace?.minutes ?? defaultDailyMinutes(state?.profile, new Date());
  const budgetMinutes = selectedMinutes ?? omakaseMinutes;
  // トピック以外のタスク（関連用語・公式過去問）。学習キューへ同じ優先度の物差しで並べる。
  const activities = useMemo(() => {
    if (!state?.profile) return { active: [], done: [], pinned: [] };
    const now = new Date();
    const upcomingTopicIds = buildTodaysLearningQueue({
      state, progress: state.progress, topics, now, focusTopicIds,
      ...(bookQueue ? { book: bookQueue } : {}),
    })
      .flatMap((item) => (item.topicId ? [item.topicId] : []))
      .slice(0, 5);
    return buildTodayActivities({
      state,
      topics,
      now,
      budgetMinutes,
      wordProgress,
      topicStages,
      upcomingTopicIds,
      log: activityLog,
    });
  }, [activityLog, bookQueue, budgetMinutes, focusTopicIds, state, topicStages, topics, wordProgress]);
  // 今日のルート: メニューは進捗で毎回再生成され完了タスクが消えるため、
  // その日のルート順序をlocalStorageに固定し、完了した行を消さずに前進を見せる。
  // 学習順の前提（orderKey）が違う日に固定した並びは使わない（参考書順への切替・本の切替の日）。
  const storedRouteIds = useMemo(
    () => (studyReady ? loadStoredRoute(todayLocalDate(), orderKey) : null),
    // 並びは当日中は固定する。前提が変わったときだけ読み直す。
    [studyReady, orderKey],
  );
  const plan = useMemo(
    () =>
      state?.profile
        ? generateLearningPlan(
          state,
          topics,
          new Date(),
          budgetMinutes,
          activities.active,
          {
            ...(bookQueue ? { book: bookQueue, orderKey } : {}),
            focusTopicIds,
            offeredTopicIds: storedRouteIds ?? undefined,
          },
        )
        : null,
    [activities.active, bookQueue, budgetMinutes, focusTopicIds, orderKey, state, storedRouteIds, topics],
  );
  const menu = plan?.todayMenu;
  const learningQueue = useMemo(
    () => (state
      ? buildTodaysLearningQueue({
        state,
        progress: state.progress,
        topics,
        activities: activities.active,
        focusTopicIds,
        ...(bookQueue ? { book: bookQueue } : {}),
      })
      : []),
    [activities.active, bookQueue, focusTopicIds, state, topics],
  );

  // 今日のメニューに初めて載ったタスクを保存し、その日のうちは中身（対象の単語・問題）を固定する。
  // サーバの状態を読み終えてから行う（別端末が先に出した中身を上書きしないため）。
  useEffect(() => {
    if (!activitySynced) return;
    const fresh = (menu?.sequence ?? []).flatMap((entry) =>
      entry.type === "activity" && !activityLog.offered[entry.activity.id] && !activityLog.done[entry.activity.id]
        ? [entry.activity]
        : []);
    if (fresh.length === 0) return;
    const date = todayLocalDate();
    rememberOfferedActivities(fresh, date);
    // サーバの保存結果（別端末と競合したらそちらの中身）で置き換える。
    // 保存できなかった（未ログイン・失敗）ときは端末の記録で固定する。
    void offerRemoteActivities(date, fresh).then((remote) => {
      const merged = mergeActivityLogs(loadTodayActivityLog(date), remote);
      if (remote) saveTodayActivityLog(merged, date);
      setActivityLog({ offered: merged.offered, done: merged.done });
    });
  }, [activityLog, activitySynced, menu]);

  // 既存の daily_study_tasks 保存を維持する。教材は保存せず、topicIdだけを参照する。
  useEffect(() => {
    // 参考書順の材料を読み込み中は保存しない（アプリ順の並びで先に保存してしまわないため）。
    if (!state?.profile || !menu || !studyReady) return;
    const userId = getUserId();
    if (!userId) return;
    const date = todayLocalDate();
    if (savedTasksDateRef.current === `${date}|${orderKey}`) return;
    // その日に保存したメニューと学習順の前提が違えば、未着手の自動メニューを入れ替える。
    const replacePendingTodayMenu = !isSameDailyTaskOrderKey(date, orderKey);

    const defaultReason = plan?.todayReasons.join(" / ") || undefined;
    const reasons = new Map(learningQueue.flatMap((item) =>
      item.topicId ? [[item.topicId, item.reason] as const] : []));
    const inputs: DailyStudyTaskInput[] = [];
    const savedTopicIds = new Set<string>();
    for (const item of menu.items) {
      savedTopicIds.add(item.topicId);
      inputs.push({
        taskType: item.kind === "review" ? "review" : "topic_quiz",
        topicId: item.topicId,
        title: item.title,
        estimatedMinutes: item.estimatedMinutes,
        reason: reasons.get(item.topicId) ?? defaultReason,
        source: "today_menu",
      });
    }
    if (inputs.length > 0) {
      savedTasksDateRef.current = `${date}|${orderKey}`;
      rememberDailyTaskOrderKey(date, orderKey);
      void saveDailyTasksToDb(userId, date, inputs, { replacePendingTodayMenu });
    }
  }, [menu, orderKey, plan?.todayReasons, state?.profile, learningQueue, studyReady]);

  const tasks = useMemo((): TodayTask[] => {
    if (!menu) return [];
    const seen = new Set<string>();
    const result: TodayTask[] = [];
    const defaultReason = plan?.todayReasons[0] ?? "今日の学習を進めましょう。";
    const reasons = new Map(learningQueue.flatMap((item) =>
      item.topicId ? [[item.topicId, item.reason] as const] : []));

    // activities を渡したメニューは sequence（トピックと関連用語・公式過去問を、復習・新規・過去問が交互になる順に並べたもの）を持つ。
    const sequence = menu.sequence ?? menu.items.map((item) => ({ type: "topic" as const, item }));
    for (const entry of sequence) {
      if (entry.type === "activity") {
        if (seen.has(entry.activity.id)) continue;
        seen.add(entry.activity.id);
        result.push({ ...activityRouteTask(entry.activity), reason: entry.activity.reason });
        continue;
      }
      const item = entry.item;
      if (seen.has(item.topicId) || !getLessonLocation(item.topicId)) continue;
      seen.add(item.topicId);
      result.push({
        topicId: item.topicId,
        title: item.title,
        estimatedMinutes: item.estimatedMinutes,
        reason: reasons.get(item.topicId) ?? defaultReason,
        activity: item.kind === "review" ? "review" : "learn",
      });
    }
    // 今日いちど出したタスクは、予算の再計算で押し出されても当日中は残す。
    for (const activity of activities.pinned) {
      if (seen.has(activity.id)) continue;
      seen.add(activity.id);
      result.push({ ...activityRouteTask(activity), reason: activity.reason });
    }
    return result;
  }, [activities.pinned, menu, plan?.todayReasons, learningQueue]);

  const completionReactionSentRef = useRef(false);
  const nodes = useMemo(
    () => (state ? buildQuestRoute(state, tasks, storedRouteIds, new Date(), activities.done) : []),
    [activities.done, state, tasks, storedRouteIds],
  );
  const slots = buildTodaySlots(nodes);
  // おまかせで申告した時間より多く出す日は、申告した時間までを「今日の分」、その先を「余裕があれば」に分ける。
  const declaredMinutes = selectedMinutes === null
    ? coreTodayMinutes(pace, state?.profile, new Date())
    : null;
  const { core, extra } = splitTodaySlots(slots, declaredMinutes);
  const coreDone = isAllDone(core);
  const coreCount = core.length;
  useEffect(() => {
    if (studyReady && nodes.length > 0) {
      saveStoredRoute(todayLocalDate(), nodes.map((node) => node.topicId), orderKey, coreCount);
    }
  }, [coreCount, nodes, orderKey, studyReady]);

  // 今日の3ミッションは今日のルートと一致させる（用語タスクがある日だけ用語ミッション）。
  const questContext = useMemo((): DailyQuestContext => {
    const tasks = nodes.flatMap((node) => (node.task ? [node.task] : []));
    const vocab = tasks.find((task) => task.spec.kind === "vocab");
    return {
      todayActivityKinds: new Set(tasks.map((task) => task.kind)),
      todayVocabWordCount: vocab?.spec.kind === "vocab" ? vocab.spec.wordIds.length : undefined,
    };
  }, [nodes]);
  // タスクがサーバと同期できたら、その日の3ミッションを保存して固定する
  // （Today を経由しない学習完了でも同じ3件で進むように）。
  useEffect(() => {
    if (!activitySynced || !state?.profile) return;
    const date = todayLocalDate();
    const pinned = pinDailyQuests(state, date, questContext);
    if (pinned === state) return;
    saveAppState(pinned);
    setState(pinned);
    const userId = getUserId();
    if (userId) saveProgressToDb(userId, pinned.progress);
  }, [activitySynced, questContext, setState, state]);

  useEffect(() => {
    if (!state?.profile || !menu || !plan) return;
    if (nodes.length > 0) {
      completionReactionSentRef.current = false;
      return;
    }
    if (completionReactionSentRef.current) return;
    completionReactionSentRef.current = true;
    emitMochitEvent("taskComplete");
  }, [menu, nodes.length, plan, state?.profile]);

  if (state === undefined || state === null || !menu || !plan || !studyReady) {
    return <LoadingScreen />;
  }

  const gate = buildCheckpointGate(state, getCheckpointProgress(state).currentCheckpointId);
  // 成長確認（踊り場）はCPの中間で最大1回。緊急の復習が溜まっていれば延期する。
  const growthCheckGate = evaluateGrowthCheckGate({ state, gate });
  // 数日空いた人向けの短い再開点。対象外なら null で何も出さない。
  const comeback = buildComebackMission({ state });

  const persistState = (next: AppState) => {
    if (next === state) return;
    saveAppState(next);
    setState(next);
    const userId = getUserId();
    if (userId) saveProgressToDb(userId, next.progress);
  };

  // 今日の最優先1件（GF-P0-001）。候補は既存の推奨ロジックが選んだものだけを使う。
  const primary = buildTodayPrimaryAction({
    state,
    nodes,
    gate,
    queue: learningQueue,
    reviewItems: menu.reviewItems,
  });

  const hrefFor = (slot: TodaySlot) =>
    getLessonHref(slot.topicId, {
      from: "today",
      activity: slot.activity,
      anchor: slot.activity === "review" ? "lesson-quiz" : "lesson-content",
    });
  const aiGradingHrefFor = (slot: TodaySlot) =>
    getWrittenQuestionsForTopic(slot.topicId).length > 0
      ? `/ai-grading?topicId=${encodeURIComponent(slot.topicId)}`
      : null;

  // 参考書の範囲は「今日の新規レッスン」のトピックで示す（なければ今日の全行）。
  // トピックは既存の学習ロジックが決めたもの。参考書はそれを章・節へ変換して見せるだけで、順序には関与しない。
  const newSlots = slots.filter((slot) => slot.kind === "new");
  const topicSlots = slots.filter((slot) => !slot.task);
  const readingTopics = (newSlots.length > 0 ? newSlots : topicSlots).flatMap((slot) => {
    const topic = getTopic(slot.topicId);
    return topic ? [topic] : [];
  });

  // 画面右下の主ボタン。進行表が開いている1件と同じものを指す。
  const nowSlot = slots.find((slot) => slot.state === "now");
  const start =
    primary?.kind === "final_exam"
      ? { href: primary.href, label: "突破試験に挑戦する" }
      : nowSlot
        ? {
            href: nowSlot.task ? nowSlot.task.href : hrefFor(nowSlot),
            label: nowSlot.task
              ? nowSlot.task.ctaLabel
              : nowSlot.kind === "review"
                ? "復習を始める"
                : "レッスンを始める",
          }
        : null;

  const now = new Date();
  const dateLabel = `${now.getMonth() + 1}月${now.getDate()}日（${"日月火水木金土"[now.getDay()]}）`;
  const date = todayLocalDate();
  // 試験日を過ぎた人には、結果と次の試験日をたずねる。対象外なら null。
  const examPassed = examPassedNotice(state, date);

  return (
    <main className={s.view}>
      <PageHeader
        eyebrow={dateLabel}
        title="今日の学習"
        actions={
          <Link href="/plan" className={buttonClass("secondary", "sm")}>
            <Icon name="map" className="h-4 w-4" />
            計画を見る
          </Link>
        }
        mochit={{
          face: start ? "cheering" : "happy",
          say: start && coreDone
            ? "今日のぶんは終わったよ。続きは、余裕があれば。"
            : start ? "上から順番にやれば大丈夫。一緒に進めよう。" : "今日のぶんは終わったよ。おつかれさま！",
        }}
      />

      <div className="page-body page-body-wide">
        <TodayHero
          slots={core}
          extraSlots={extra}
          selectedMinutes={selectedMinutes}
          defaultMinutes={omakaseMinutes}
          declaredMinutes={declaredMinutes}
          onSelectMinutes={(minutes) => persistState(setStudyAmount(state, date, minutes))}
          onClearMinutes={() => persistState(clearStudyAmount(state, date))}
          pace={pace}
          provisionalExam={state.profile?.examPlan === "provisional"}
          examDate={state.profile?.examDate}
        />

        <div className={s.body}>
          <div className={s.main}>
            {examPassed && (
              <div className={s.comeback}>
                <ExamPassedCard
                  notice={examPassed}
                  onPassed={() => persistState(recordExamPass(state, date))}
                />
              </div>
            )}
            {/* 久しぶりの人へ、重いルートより先に短い再開点を出す */}
            {comeback && (
              <div className={s.comeback}>
                <ComebackMissionCard mission={comeback} />
              </div>
            )}
            <TodayCueSheet
              slots={core}
              extraSlots={extra}
              primary={primary}
              hrefFor={hrefFor}
              aiGradingHrefFor={aiGradingHrefFor}
              startRef={startRef}
            />
          </div>

          <div className={s.side}>
            <TodayMissions state={state} setState={setState} context={questContext} />
            <TodayMochitContext
              date={date}
              slots={slots}
              primary={primary}
              coreDone={coreDone}
              missionsComplete={allQuestsDone(resolveDailyQuests(state, date, questContext))}
            />
            <div className={`${s.sideExtra} empty:hidden`}>
              <TodayMochitTalk
                date={date}
                completedTopicIds={state.progress.completedTopics}
                todayTopicIds={slots.map((slot) => slot.topicId)}
                scheme={examSchemeOf(state.profile)}
              />
            </div>
            {menu.bookUnitLabel && <TodayBookScope label={menu.bookUnitLabel} />}
            <ReadingCheck date={date} topics={readingTopics} />
            {growthCheckGate.available && (
              <div className={s.sideExtra}>
                <GrowthCheckCard available />
              </div>
            )}
          </div>
        </div>

        <PageActions>
          {start ? (
            <>
              <TodayFocusCta displayName={getMochitDisplayName(state)} />
              <Link
                ref={startRef}
                href={start.href}
                className={buttonClass("primary", "lg")}
                data-guide="today-start"
              >
                {start.label}
                <Icon name="arrow-right" />
              </Link>
            </>
          ) : (
            <>
              <Link href="/learn" className={buttonClass("secondary", "lg")}>
                テーマから選ぶ
              </Link>
              <Link href="/review" className={buttonClass("primary", "lg")}>
                もう少し復習する
              </Link>
            </>
          )}
        </PageActions>
      </div>
      <FirstRunGuide />
      <FirstRunGuide guide="today" />
    </main>
  );
}

// その日の daily_study_tasks をどの学習順の前提で保存したか（端末ごと）。
// 前提が変わった日だけ、未着手の自動メニューを入れ替える（アプリ順のままなら従来どおり追加のみ）。
const DAILY_TASK_ORDER_KEY = "fequest:dailyTasksOrderKey";

function isSameDailyTaskOrderKey(date: string, orderKey: string): boolean {
  try {
    const raw = window.localStorage.getItem(DAILY_TASK_ORDER_KEY);
    const saved = raw ? (JSON.parse(raw) as { date?: string; orderKey?: string }) : null;
    if (!saved || saved.date !== date) return orderKey === "app";
    return saved.orderKey === orderKey;
  } catch {
    return true;
  }
}

function rememberDailyTaskOrderKey(date: string, orderKey: string): void {
  try {
    window.localStorage.setItem(DAILY_TASK_ORDER_KEY, JSON.stringify({ date, orderKey }));
  } catch {
    /* ignore */
  }
}
