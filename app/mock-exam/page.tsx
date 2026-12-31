"use client";

import ShareOnX from "@/components/growth/ShareOnX";
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { AppState, UserAnswer } from "@/types";
import type { ExamTopic, TopicField } from "@/types/content";
import { getAllTopics, getTopic } from "@/lib/content";
import { loadExamTopics } from "@/lib/examTopicsLoader";
import { examSchemeOf } from "@/lib/examScheme";
import {
  generateMockExam,
  buildMockExamInsights,
  MOCK_EXAM_RULE,
  mockExamFields,
  mockExamFieldScores,
  recordMockExamResult,
  scoreMockExam,
  type MockExam,
  type MockExamResult,
} from "@/lib/mockExam";
import { useAppState } from "@/lib/useAppState";
import { saveAppStateVerified } from "@/lib/storage";
import { isStrictOffsetIsoTimestamp } from "@/lib/strictIsoTimestamp";
import {
  assessmentAnswerIdempotencyKey,
  completeAssessmentSessionForCurrentSession,
  createAssessmentSessionId,
  saveAnswersToDb,
  saveProgressToDb,
  saveAssessmentQuestionAttemptsForCurrentSession,
} from "@/lib/userSession";
import {
  beginAssessmentSession,
  finalizeAnonymousAssessment,
  type AssessmentExposureResult,
  type AssessmentMode,
} from "@/lib/examReadiness/assessmentMode";
import {
  clearPendingAssessmentFinalization,
  findPendingAssessmentFinalization,
  isValidAssessmentAppState,
  isValidAssessmentUserAnswers,
  resumePendingAssessmentFinalization,
  type PendingAssessmentFinalization,
} from "@/lib/examReadiness/pendingFinalization";
import TopicQuiz from "@/components/learn/TopicQuiz";
import PageHeader from "@/components/ui/PageHeader";
import Icon from "@/components/ui/Icon";
import { buttonClass } from "@/components/ui/Button";
import LoadingPanel from "@/components/LoadingPanel";
import LoadingScreen from "@/components/LoadingScreen";
import RecordingLockNotice from "@/components/billing/RecordingLockNotice";
import { getLessonHref } from "@/lib/learningCatalog";
import PageActions from "@/components/ui/PageActions";

type MockFinalizationBase = {
  appState: AppState;
  tagged: UserAnswer[];
  /** The selected 100-question frame is part of the frozen result authority. */
  exam: MockExam;
};

type MockFinalizationNext = { appState: AppState };
type MockPendingFinalization = PendingAssessmentFinalization<
  MockFinalizationBase,
  MockFinalizationNext,
  MockExamResult
>;

function isMockPendingFinalization(
  value: PendingAssessmentFinalization<unknown, unknown, unknown>,
): value is MockPendingFinalization {
  return value.source === "mock";
}

function isValidMockFrozenFinalization(
  value: MockPendingFinalization,
  examTopics: ExamTopic[],
): boolean {
  const baseState = value.baseState;
  if (
    !isValidAssessmentAppState(baseState.appState)
    || !isValidAssessmentUserAnswers(baseState.tagged)
    || rebuildMockExamResult(value, examTopics) === null
    || !isSameJson(value.result, rebuildMockExamResult(value, examTopics))
  ) return false;
  if (!Object.hasOwn(value, "nextState")) return true;
  return value.nextState !== undefined && isValidAssessmentAppState(value.nextState.appState);
}

/**
 * Rebuild the score from the durable question frame rather than accepting a
 * browser-cached aggregate. The same validation also binds every strict
 * attempt/completion answer to the immutable mock question it represents.
 */
function rebuildMockExamResult(value: Pick<MockPendingFinalization,
  "sessionId" | "attempts" | "completion" | "baseState"
>, examTopics: ExamTopic[]): MockExamResult | null {
  const { exam, tagged } = value.baseState;
  const catalog = new Map(examTopics.flatMap((topic) => topic.checkQuestions.map((question) => [
    question.id,
    { question, topicId: topic.id, field: topic.field },
  ])));
  if (
    !isValidFrozenMockExam(exam, catalog)
    || new Set(tagged.map((answer) => answer.questionId)).size !== tagged.length
    || new Set(value.attempts.map((attempt) => attempt.questionId)).size !== value.attempts.length
    || value.attempts.length !== tagged.length
  ) return null;

  const taggedByQuestionId = new Map(tagged.map((answer) => [answer.questionId, answer]));
  const attemptsByQuestionId = new Map(value.attempts.map((attempt) => [attempt.questionId, attempt]));
  for (const [questionId, answer] of taggedByQuestionId) {
    const source = catalog.get(questionId);
    const attempt = attemptsByQuestionId.get(questionId);
    if (
      source === undefined
      || answer.topicId !== source.topicId
      || exam.topicIdByQuestionId[questionId] !== source.topicId
      || attempt === undefined
      || attempt.questionType !== "mock_exam"
      || attempt.topicId !== source.topicId
      || attempt.selectedAnswer !== (answer.selectedChoice ?? null)
      || attempt.isCorrect !== (answer.selectedChoice !== undefined
        && answer.selectedChoice === source.question.correctChoice)
      || attempt.answeredAt !== answer.answeredAt
      || attempt.attemptGroupId !== value.sessionId
      || !isStrictOffsetIsoTimestamp(attempt.answeredAt)
      || answer.isCorrect !== (answer.selectedChoice !== undefined
        && answer.selectedChoice === source.question.correctChoice)
    ) return null;
  }

  return scoreMockExam(exam, tagged);
}

function isValidFrozenMockExam(
  exam: MockExam,
  catalog: ReadonlyMap<string, { question: MockExam["questions"][number]; topicId: string; field: TopicField }>,
): boolean {
  const ids = exam.questions.map((question) => question.id);
  if (
    exam.questions.length !== MOCK_EXAM_RULE.questionCount
    || new Set(ids).size !== ids.length
    || Object.keys(exam.topicIdByQuestionId).length !== ids.length
    || Object.keys(exam.fieldByQuestionId).length !== ids.length
  ) return false;
  return exam.questions.every((question) => {
    const source = catalog.get(question.id);
    return source !== undefined
      && isSameJson(question, source.question)
      && exam.topicIdByQuestionId[question.id] === source.topicId
      && exam.fieldByQuestionId[question.id] === source.field;
  });
}

function isSameJson(left: unknown, right: unknown): boolean {
  return JSON.stringify(left) === JSON.stringify(right);
}

export default function MockExamPage() {
  const router = useRouter();
  const [state, setState] = useAppState();
  const [exam, setExam] = useState<MockExam | null>(null);
  const [result, setResult] = useState<MockExamResult | null>(null);
  const [assessment, setAssessment] = useState<{ sessionId: string; startedAt: string } | null>(
    null,
  );
  const [starting, setStarting] = useState(false);
  // 未ログインでも模試は完遂できる。認証の有無は開始時に一度だけ決める。
  const [assessmentMode, setAssessmentMode] = useState<AssessmentMode>("authenticated");
  const [persistenceError, setPersistenceError] = useState<string | null>(null);
  const [pendingFinalization, setPendingFinalization] = useState<MockPendingFinalization | null>(null);
  const pendingStartRef = useRef<{
    assessment: { sessionId: string; startedAt: string };
    exam: MockExam;
  } | null>(null);
  const pendingFinalizationRef = useRef<MockPendingFinalization | null>(null);
  const finalizingRef = useRef(false);

  useEffect(() => {
    if (state === null) router.replace("/onboarding");
  }, [router, state]);

  // 開始を押してから待たせないよう、説明を読んでいる間に問題を読み込んでおく。
  // 失敗しても開始時に読み直すので、ここでは何も表示しない。
  useEffect(() => {
    loadExamTopics().catch(() => undefined);
  }, []);

  const resumeFinalization = useCallback(async (
    pending: MockPendingFinalization,
    isActive: () => boolean = () => true,
  ) => {
    if (finalizingRef.current) return;
    finalizingRef.current = true;
    pendingFinalizationRef.current = pending;
    setPendingFinalization(pending);
    setPersistenceError(null);
    let examTopics: ExamTopic[] = [];
    // 認証あり/なしの両方で同じ導出を使う。
    const rederiveResult = ({ baseState, attempts, completion, sessionId }: {
      baseState: MockPendingFinalization["baseState"];
      attempts: MockPendingFinalization["attempts"];
      completion: MockPendingFinalization["completion"];
      sessionId: string;
    }) => {
      const result = rebuildMockExamResult(
        { baseState, attempts, completion, sessionId },
        examTopics,
      );
      if (result === null) throw new Error("Assessment finalization result is inconsistent");
      return result;
    };
    const deriveNextState = ({ baseState, completion, exposureResult, result: scored }: {
      baseState: MockPendingFinalization["baseState"];
      completion: MockPendingFinalization["completion"];
      exposureResult: AssessmentExposureResult;
      result: MockExamResult;
    }) => ({
      appState: recordMockExamResult(
        baseState.appState,
        baseState.tagged,
        scored,
        exposureResult.exposures,
        new Date(completion.completedAt),
      ),
    });
    try {
      // 採点の検算に問題データが要る。出題時に読み込み済みなら通信は起きない。
      examTopics = await loadExamTopics();
      if (!isActive()) return;
      if (assessmentMode === "anonymous") {
        // 未ログイン: サーバーの受領証は無い。ローカルだけで確定させる。
        const finalized = finalizeAnonymousAssessment(
          {
            sessionId: pending.sessionId,
            baseState: pending.baseState,
            attempts: pending.attempts,
            completion: pending.completion,
            result: pending.result,
            answers: pending.baseState.appState.answers,
          },
          { rederiveResult, deriveNextState },
        );
        if (!isActive()) return;
        if (!saveAppStateVerified(finalized.nextState.appState)) {
          throw new Error("Assessment finalization local state could not be persisted");
        }
        setState(finalized.nextState.appState);
        setResult(finalized.result);
        pendingFinalizationRef.current = null;
        setPendingFinalization(null);
        return;
      }
      const finalized = await resumePendingAssessmentFinalization(pending, {
        validate: (value) => isValidMockFrozenFinalization(value, examTopics),
        rederiveResult,
        saveAttempts: saveAssessmentQuestionAttemptsForCurrentSession,
        completeSession: async (completion) => {
          await completeAssessmentSessionForCurrentSession(completion);
        },
        deriveNextState,
        saveProgress: async ({ exposureResult, nextState, sessionId }) =>
          saveProgressToDb(exposureResult.userId, nextState.appState.progress, {
            triggerType: "assessment",
            triggerId: sessionId,
          }),
      });
      pendingFinalizationRef.current = finalized;
      setPendingFinalization(finalized);
      if (!isActive()) return;
      if (finalized.nextState === undefined || finalized.exposureResult === undefined) {
        throw new Error("Assessment finalization was not fully persisted");
      }
      if (!saveAppStateVerified(finalized.nextState.appState)) {
        throw new Error("Assessment finalization local state could not be persisted");
      }
      if (!clearPendingAssessmentFinalization(finalized.sessionId)) {
        throw new Error("Assessment finalization could not be cleared");
      }
      setState(finalized.nextState.appState);
      setResult(finalized.result);
      if (finalized.exposureResult.userId) {
        saveAnswersToDb(
          finalized.exposureResult.userId,
          finalized.baseState.appState.progress.currentDay,
          finalized.baseState.tagged,
        );
      }
      pendingFinalizationRef.current = null;
      setPendingFinalization(null);
    } catch {
      if (isActive()) {
        setPersistenceError("採点結果を保存できませんでした。もう一度お試しください。");
      }
    } finally {
      finalizingRef.current = false;
    }
  }, [assessmentMode, setState]);

  useEffect(() => {
    const pending = findPendingAssessmentFinalization("mock");
    if (pending === null || !isMockPendingFinalization(pending)) return;
    let active = true;
    pendingFinalizationRef.current = pending;
    const timer = window.setTimeout(() => {
      if (active) void resumeFinalization(pending, () => active);
    }, 0);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [resumeFinalization]);

  if (state === undefined || state === null) return <LoadingScreen />;
  const appState: AppState = state;
  const isNewScheme = examSchemeOf(appState.profile) === "2027";
  const insights = result ? buildMockExamInsights(result, getAllTopics()) : null;

  async function startExam() {
    if (starting || pendingFinalizationRef.current !== null) return;
    setStarting(true);
    setPersistenceError(null);
    let examTopics: ExamTopic[];
    try {
      examTopics = await loadExamTopics();
    } catch {
      setPersistenceError("問題を読み込めませんでした。通信状況を確認して、もう一度お試しください。");
      setStarting(false);
      return;
    }
    // A failed response may still follow a committed start. Preserve the exact immutable
    // frame and question set so retry is idempotent.
    const pending = pendingStartRef.current ?? (() => {
      const startedAt = new Date().toISOString();
      const sessionId = createAssessmentSessionId();
      return {
        assessment: { sessionId, startedAt },
        exam: generateMockExam(appState, examTopics, `${startedAt}:${appState.answers.length}`),
      };
    })();
    pendingStartRef.current = pending;
    try {
      // 未ログインなら匿名モードで続行する（模試の失敗として見せない）。
      setAssessmentMode(await beginAssessmentSession({
        action: "start",
        sessionId: pending.assessment.sessionId,
        source: "mock",
        mode: "exam",
        startedAt: pending.assessment.startedAt,
        questionCount: pending.exam.questions.length,
      }));
      setAssessment(pending.assessment);
      setExam(pending.exam);
      setResult(null);
      pendingStartRef.current = null;
    } catch {
      setPersistenceError("評価セッションを開始できませんでした。もう一度お試しください。");
    } finally {
      setStarting(false);
    }
  }

  async function handleComplete(answers: UserAnswer[]) {
    if (!exam || !assessment) return;
    const pending: MockPendingFinalization =
      pendingFinalizationRef.current ?? (() => {
          const tagged = answers.map((answer) => {
            const topicId = exam.topicIdByQuestionId[answer.questionId] ?? answer.topicId;
            const topic = topicId ? getTopic(topicId) : undefined;
            return {
              ...answer,
              topicId,
              tag: topic?.tags[0] ?? topic?.field ?? answer.tag,
            };
          });
          const completedAt = new Date().toISOString();
          const scored = scoreMockExam(exam, tagged);
          return {
            version: 1 as const,
            sessionId: assessment.sessionId,
            source: "mock" as const,
            attempts: tagged.map((answer) => ({
              questionId: answer.questionId,
              questionType: "mock_exam" as const,
              topicId: answer.topicId ?? "mock-exam",
              selectedAnswer: answer.selectedChoice ?? null,
              isCorrect: answer.isCorrect,
              mistakeReason: answer.isCorrect ? null : "模試の誤答",
              answeredAt: answer.answeredAt,
              attemptGroupId: assessment.sessionId,
            })),
            completion: {
              action: "complete" as const,
              sessionId: assessment.sessionId,
              completedAt,
              answers: tagged.flatMap((answer) => answer.selectedChoice === undefined ? [] : [{
                idempotencyKey: assessmentAnswerIdempotencyKey(
                  assessment.sessionId,
                  answer.questionId,
                ),
                canonicalQuestionId: answer.questionId,
                topicId: answer.topicId ?? "mock-exam",
                isCorrect: answer.isCorrect,
                answeredAt: answer.answeredAt,
              }]),
            },
            baseState: { appState, tagged, exam },
            result: scored,
          };
        })();
    pendingFinalizationRef.current = pending;
    await resumeFinalization(pending);
  }

  return (
    <main>
      <PageHeader
        title="本番形式 100問模試"
        description={
          isNewScheme
            ? "新試験（2027年4月から）の3分野の配分で出題。結果は分野別の見直しに使えます。"
            : "現行試験（2027年3月まで）の3分野の配分で出題。結果は分野別の見直しに使えます。"
        }
        mochit={{
          face: "cheering",
          say: isNewScheme
            ? "本番と同じ100問だよ。4月からの新試験の配分で出すね。まちがえても大丈夫、弱い分野が分かるよ。"
            : "本番と同じ100問だよ。いまの試験（2027年3月まで）の配分で出すね。まちがえても大丈夫、弱い分野が分かるよ。",
        }}
      />

      <div className="page-body space-y-6 py-6">
        {persistenceError && (
          <p role="alert" className="rounded-xl bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-700">
            {persistenceError}
          </p>
        )}
        {persistenceError && pendingFinalization !== null && (
          <button
            type="button"
            onClick={() => void resumeFinalization(pendingFinalization)}
            className={buttonClass("secondary", "md", "w-full")}
          >
            保存を再試行する
          </button>
        )}
        {!exam && !result && <RecordingLockNotice />}
        {starting && <LoadingPanel message="模試100問を準備中" />}
        {!exam && !result && !starting && (
          <section className="rounded-xl bg-brand-50 p-4">
            <div className="flex items-start gap-3">
              <Icon name="flask" className="mt-0.5 h-5 w-5 shrink-0 text-brand-500" />
              <div className="min-w-0">
                <p className="text-xs font-semibold text-brand-700">実力をまとめて確認</p>
                <p className="mt-1 text-sm leading-relaxed text-gray-700">
                  {MOCK_EXAM_RULE.questionCount}問・{MOCK_EXAM_RULE.timeLimitSeconds / 60}分。途中で時間切れになった場合も、回答済みの結果を保存します。
                </p>
              </div>
            </div>
            <div className="mt-4 grid grid-cols-3 divide-x divide-brand-200 border-y border-brand-200 text-center">
              {mockExamFields(isNewScheme ? "2027" : "current").map((field) => (
                <div key={field.id} className="px-2 py-3">
                  <p className="text-xs text-gray-600">{field.label}</p>
                  <p className="mt-1 text-xl font-semibold tabular-nums text-gray-900">
                    {field.questionCount}
                    <span className="ml-0.5 text-sm font-normal text-gray-500">問</span>
                  </p>
                </div>
              ))}
            </div>
            {isNewScheme && (
              <p className="mt-3 text-xs leading-relaxed text-gray-600">
                新試験で新しく加わる内容の問題は、まだ入っていません。いまの教材の問題から、新試験の範囲に入るものだけを出します。
              </p>
            )}
          </section>
        )}

        {exam && !result && (
          <TopicQuiz
            topicId="mock-exam"
            topicIdForQuestion={(question) => exam.topicIdByQuestionId[question.id]}
            questions={exam.questions}
            onComplete={handleComplete}
            completeLabel="模試を採点する"
            timeLimitSeconds={MOCK_EXAM_RULE.timeLimitSeconds}
          />
        )}

        {result && (
          <section className="animate-pop-in rounded-xl border border-gray-200 bg-white p-5 text-center">
            <Icon name="chart" className="mx-auto h-6 w-6 text-gray-400" />
            <h2 className="mt-2 text-base font-semibold text-gray-900">模試結果</h2>
            <p className="mt-1 text-3xl font-semibold tabular-nums text-gray-900">
              {result.correct}
              <span className="ml-0.5 text-base font-normal text-gray-500">
                {" "}/ {result.total}問正解
              </span>
            </p>
            <div className="mt-5 grid grid-cols-3 divide-x divide-gray-200 border-y border-gray-200">
              {mockExamFieldScores(result).map((score) => {
                const rate = score.total === 0 ? 0 : Math.round((score.correct / score.total) * 100);
                return (
                  <div key={score.id} className="px-2 py-3">
                    <p className="text-[11px] text-gray-600">{score.label}</p>
                    <p className="mt-1 text-base font-semibold tabular-nums text-gray-900">
                      {score.correct}/{score.total}
                    </p>
                    <p className="text-xs font-semibold tabular-nums text-brand-700">{rate}%</p>
                  </div>
                );
              })}
            </div>
            <p className="mt-4 text-sm leading-relaxed text-gray-600">
              間違えた {result.wrongTopicIds.length} トピックを「復習」に追加しました。まず苦手分野を1つ解き直しましょう。
            </p>
            <ShareOnX
              className="mt-3 inline-flex min-h-11 items-center rounded-full border border-gray-300 px-4 text-sm font-semibold text-gray-700 hover:bg-gray-50"
              text={`ITパスポートの100問模試、${result.correct}/${result.total}問正解でした。`}
              path="/lp"
              campaign="mock_exam_share"
              label="結果をXでシェア"
            />
            {insights && insights.topics.length > 0 && (
              <div className="mt-5 rounded-xl border border-accent-200 bg-accent-50 p-4 text-left">
                <h3 className="text-sm font-semibold text-gray-900">強化が必要なTopic</h3>
                <ol className="mt-2 space-y-2">
                  {insights.topics.map((topic) => (
                    <li key={topic.topicId} className="flex items-center justify-between gap-3 text-sm">
                      <span className="font-semibold text-gray-800">{topic.title}</span>
                      <span className="shrink-0 tabular-nums text-accent-700">{topic.rate}%</span>
                    </li>
                  ))}
                </ol>
              </div>
            )}
            {insights && (
              <div className="mt-4 text-left">
                <h3 className="text-sm font-semibold text-gray-900">次にやること</h3>
                <p className="mt-1 text-sm leading-relaxed text-gray-600">{insights.message}</p>
              </div>
            )}
          </section>
        )}

        {!exam && !result && (
          <PageActions>
            <Link href="/past-exams" className={buttonClass("secondary", "lg")}>
              過去問で試す
            </Link>
            <button
              type="button"
              onClick={() => void startExam()}
              disabled={starting || pendingFinalization !== null}
              className={buttonClass("primary", "lg")}
            >
              模試を始める
              <Icon name="arrow-right" />
            </button>
          </PageActions>
        )}
        {result && (
          <PageActions>
            <button
              type="button"
              onClick={() => void startExam()}
              disabled={starting || pendingFinalization !== null}
              className={buttonClass("secondary", "lg")}
            >
              もう一度挑戦
            </button>
            <Link
              href={
                insights?.primaryTopicId
                  ? getLessonHref(insights.primaryTopicId, {
                      from: "review",
                      activity: "review",
                      anchor: "lesson-quiz",
                    })
                  : "/review"
              }
              className={buttonClass("primary", "lg")}
            >
              復習する
            </Link>
          </PageActions>
        )}
      </div>
    </main>
  );
}
