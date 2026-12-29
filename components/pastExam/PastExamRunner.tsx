"use client";

// 公式過去問 年度別演習のRunner。
//
// 既存の TopicQuiz は「選択肢をシャッフルする」「回答したら必ず正答を出す」挙動なので
// 流用しない。公式過去問では出題順・選択肢順が公式の並びそのものであることに意味があり、
// 本番モードでは採点まで正答を見せてはいけない。TopicQuiz 側は一切変更していない。
//
// 画面の段階:
//   select  … モード選択（前回の途中状態があれば「再開する」を出す）
//   running … 出題
//   result  … 採点結果

import { useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import Button from "@/components/ui/Button";
import PastExamQuestionCard from "@/components/pastExam/PastExamQuestionCard";
import {
  PagingBar,
  ignoreHeldEnter,
  useEnterToAdvance,
  useRevealAboveBar,
  useScrollToTopOnPageChange,
} from "@/components/learn/slidePaging";
import PastExamResultView from "@/components/pastExam/PastExamResultView";
import type { PastExamQuestionView } from "@/lib/pastExam/questionView";
import {
  gradePastExam,
  recordPastExamLearningResult,
} from "@/lib/pastExam/scoring";
import { saveSingleAttempt } from "@/lib/pastExam/saveAttempts";
import { getUnknownQuestionExposureStates } from "@/lib/questionExposure";
import {
  clearSession,
  createSession,
  formatRemaining,
  getResumableServerSnapshot,
  getResumableSnapshot,
  isValidOfficialPastFinalizationForSession,
  loadSession,
  parseResumable,
  remainingSeconds,
  saveSession,
  subscribeToSessions,
  withAnswer,
  withAnswerExposure,
} from "@/lib/pastExam/session";
import { loadAppState, saveAppStateVerified } from "@/lib/storage";
import { isStrictOffsetIsoTimestamp } from "@/lib/strictIsoTimestamp";
import {
  abandonAssessmentSessionForCurrentSession,
  assessmentAnswerIdempotencyKey,
  completeAssessmentSessionForCurrentSession,
  resolveQuestionExposureIdentity,
  saveAssessmentQuestionAttemptsForCurrentSession,
  saveProgressToDb,
  type QuestionExposureIdentity,
} from "@/lib/userSession";
import { resumePendingAssessmentFinalization } from "@/lib/examReadiness/pendingFinalization";
import {
  beginAssessmentSession,
  finalizeAnonymousAssessment,
  type AssessmentExposureResult,
  type AssessmentMode,
} from "@/lib/examReadiness/assessmentMode";
import type { AppState, ChoiceKey } from "@/types";
import type { QuestionExposureMap, QuestionExposureState } from "@/types";
import {
  EXAM_MODE_DURATION_MINUTES,
  type PastExamMode,
  type PastExamPendingFinalization,
  type PastExamPendingMutation,
  type PastExamResult,
  type PastExamSession,
} from "@/types/pastExam";

type Phase = "select" | "running" | "result";

type Props = {
  year: number;
  yearLabel: string;
  questions: PastExamQuestionView[];
};

function hasFrozenFinalization(
  pending: PastExamPendingMutation | undefined,
): pending is Extract<PastExamPendingMutation, { action: "complete" }> & {
  finalization: PastExamPendingFinalization;
} {
  return pending?.action === "complete" && pending.finalization !== undefined;
}

/**
 * The official session schema can establish that its nested payload is shaped
 * correctly, but only this runner has the immutable question frame needed to
 * bind answer snapshots, strict attempts, and every result aggregate together.
 */
function rebuildOfficialPastExamResult(
  value: Pick<PastExamPendingFinalization,
    "sessionId" | "attempts" | "completion" | "baseState"
  >,
  questions: readonly PastExamQuestionView[],
): PastExamResult | null {
  const { baseState } = value;
  if (
    questions.length === 0
    || new Set(questions.map((question) => question.id)).size !== questions.length
    || new Set(questions.map((question) => question.questionNumber)).size !== questions.length
    || !questions.every((question) => question.year === baseState.year)
    || value.attempts.length !== questions.length
    || new Set(value.attempts.map((attempt) => attempt.questionId)).size !== value.attempts.length
  ) return null;
  const questionsByNumber = new Map(questions.map((question) => [question.questionNumber, question]));
  const questionIds = new Set(questions.map((question) => question.id));
  if (!Object.keys(baseState.answerSnapshot).every((key) => {
    const number = Number(key);
    return Number.isInteger(number) && questionsByNumber.has(number);
  })) return null;
  const attemptsByQuestionId = new Map(value.attempts.map((attempt) => [attempt.questionId, attempt]));
  for (const question of questions) {
    const answer = baseState.answerSnapshot[question.questionNumber];
    const attempt = attemptsByQuestionId.get(question.id);
    const selected = answer?.selected ?? null;
    const isCorrect = selected !== null && selected === question.correctChoice;
    if (
      attempt === undefined
      || !questionIds.has(attempt.questionId)
      || attempt.questionType !== "official_past"
      || attempt.topicId !== question.topicId
      || attempt.selectedAnswer !== selected
      || attempt.isCorrect !== isCorrect
      || attempt.attemptMode !== baseState.mode
      || attempt.attemptGroupId !== value.sessionId
      || attempt.timeSpentSeconds !== (answer?.timeSpentSeconds ?? null)
      || attempt.answeredAt !== (answer?.answeredAt ?? null)
      || (answer !== undefined && !isStrictOffsetIsoTimestamp(answer.answeredAt))
    ) return null;
  }
  return gradePastExam({
    sessionId: value.sessionId,
    year: baseState.year,
    mode: baseState.mode,
    questions: [...questions],
    answers: baseState.answerSnapshot,
  });
}

function isValidOfficialPastFinalizationForRunner(
  value: PastExamPendingFinalization,
  session: PastExamSession,
  questions: readonly PastExamQuestionView[],
): boolean {
  if (!isValidOfficialPastFinalizationForSession(
    value,
    session.sessionId,
    session.year,
    session.mode,
  )) return false;
  const canonical = rebuildOfficialPastExamResult(value, questions);
  return canonical !== null && isSameJson(value.result, canonical);
}

function isSameJson(left: unknown, right: unknown): boolean {
  return JSON.stringify(left) === JSON.stringify(right);
}

export default function PastExamRunner({ year, yearLabel, questions }: Props) {
  const [phase, setPhase] = useState<Phase>("select");
  const [session, setSession] = useState<PastExamSession | null>(null);
  const [result, setResult] = useState<PastExamResult | null>(null);

  // 採点は1セッションにつき1回だけ走らせる。
  //
  // 採点を複数回通すと、本番モードでは saveAllAttempts() が100問ぶんの保存を
  // そのたびに送るため、同じ回答が二重に記録される。二重に走りうる経路が複数ある:
  //   - 「採点する」の連打（再描画前に onClick が続けて発火する）
  //   - 時間切れの自動採点と手動採点の競合
  //   - 残り0秒のあいだタイマーが毎秒 onTimeUp を呼び続ける
  //
  // state だけでは再描画を待つ隙に通り抜けるので、同期的に閉じる ref を正とし、
  // state（submitting）はボタンを無効化する表示のためだけに使う。
  const submittedRef = useRef(false);
  // 未ログインでも試験は完遂できる。認証の有無は開始時に一度だけ決める。
  const assessmentModeRef = useRef<AssessmentMode>("authenticated");
  const [submitting, setSubmitting] = useState(false);
  const finalizingRef = useRef(false);
  const finalizingIdentityRef = useRef<string | null>(null);
  const finalizationGenerationRef = useRef(0);
  const identityGenerationRef = useRef<string | null>(null);
  const mountedRef = useRef(false);
  const [finalizingIdentity, setFinalizingIdentity] = useState<string | null>(null);
  const [startingMode, setStartingMode] = useState<PastExamMode | null>(null);
  const [persistenceError, setPersistenceError] = useState<string | null>(null);
  const pendingStartRef = useRef<Partial<Record<PastExamMode, PastExamSession>>>({});
  const autoResumedSessionRef = useRef<string | null>(null);
  const [identity, setIdentity] = useState<QuestionExposureIdentity | null>(null);
  useLayoutEffect(() => {
    mountedRef.current = true;
    return () => {
      // A manual (legacy practice) completion does not have the auto-resume
      // callback's active flag. Fence it at unmount so a response resolving
      // after navigation cannot mutate shared storage for the old year.
      mountedRef.current = false;
      finalizationGenerationRef.current += 1;
    };
  }, []);
  useEffect(() => {
    void resolveQuestionExposureIdentity().then(setIdentity);
  }, []);
  // pending/unknown must never share the anonymous key. Only a server-confirmed
  // authenticated or anonymous identity may persist resumable state.
  const userReady = identity?.authState === "authenticated"
    || identity?.authState === "anonymous";
  const userId = identity?.authState === "authenticated" ? identity.userId : null;
  const sessionUserId = userReady ? userId : "__unverified__";
  const finalizationIdentity = `${sessionUserId}:${year}`;
  const currentFinalizationIdentityRef = useRef(finalizationIdentity);
  // A route prop can change before passive effects run. Updating this fence in
  // the layout phase closes that gap for a response that resolves immediately
  // after the new year has committed.
  useLayoutEffect(() => {
    currentFinalizationIdentityRef.current = finalizationIdentity;
  }, [finalizationIdentity]);
  // A stale promise may retain its old state, but it must not disable controls
  // for a new user/year identity while its old remote request settles.
  const finalizing = finalizingIdentity === finalizationIdentity;
  const isFinalizingCurrentIdentity = useCallback(
    () => finalizingRef.current && finalizingIdentityRef.current === finalizationIdentity,
    [finalizationIdentity],
  );

  // 描画と同じ commit の中で保存する。useEffect だと、画面に出てから保存されるまでに
  // 隙間ができ、その間に別の処理が書いた・消した途中状態を古い内容で上書きしうる。
  useLayoutEffect(() => {
    if (userReady && session) saveSession(sessionUserId, session);
  }, [session, sessionUserId, userReady]);

  // 再開できる途中状態があるか。保存・削除のたびに購読側へ通知される。
  const resumableSnapshot = useSyncExternalStore(
    subscribeToSessions,
    useCallback(() => getResumableSnapshot(sessionUserId, year), [sessionUserId, year]),
    getResumableServerSnapshot,
  );
  const resumable = parseResumable(resumableSnapshot);

  const persist = useCallback(
    (next: PastExamSession) => {
      if (submittedRef.current) return;
      setSession(next);
      if (userReady) saveSession(sessionUserId, next);
    },
    [sessionUserId, userReady],
  );

  const persistExposure = useCallback(
    (sessionId: string, questionNumber: number, exposureState: QuestionExposureState) => {
      setSession((current) => {
        if (!current || current.sessionId !== sessionId) return current;
        const next = withAnswerExposure(current, questionNumber, exposureState);
        if (userReady) saveSession(sessionUserId, next);
        return next;
      });
    },
    [sessionUserId, userReady],
  );

  /** 新しい演習を始めるたびに採点ガードを開け直す（セッション単位の1回制限のため）。 */
  const allowSubmit = useCallback(() => {
    submittedRef.current = false;
    setSubmitting(false);
  }, []);

  const resolveMutationStorageUserId = useCallback(async (): Promise<string | null> => {
    if (userReady) return sessionUserId;
    const resolved = await resolveQuestionExposureIdentity();
    if (resolved.authState === "unknown") {
      throw new Error("Assessment mutation identity is unavailable");
    }
    setIdentity(resolved);
    return resolved.userId;
  }, [sessionUserId, userReady]);

  const commitPendingCompletion = useCallback(async (
    current: PastExamSession,
    pending: Extract<PastExamPendingMutation, { action: "complete" }>,
    storageUserId: string | null,
    isActive: () => boolean = () => true,
  ): Promise<boolean> => {
    if (isFinalizingCurrentIdentity()) return false;
    const operationIdentity = finalizationIdentity;
    const operationGeneration = finalizationGenerationRef.current;
    const isCurrentOperation = () => isActive()
      && mountedRef.current
      && finalizationIdentity === operationIdentity
      && currentFinalizationIdentityRef.current === operationIdentity
      && finalizingRef.current
      && finalizingIdentityRef.current === operationIdentity
      && finalizationGenerationRef.current === operationGeneration;
    const assertCurrentOperation = () => {
      if (!isCurrentOperation()) {
        // A stale user/year operation may have received an idempotent remote
        // acknowledgement, but it must leave its frozen session available for
        // that identity to resume. In particular, do not commit shared local
        // state or clear that session after the identity boundary.
        throw new Error("Past exam finalization is stale");
      }
    };
    finalizingRef.current = true;
    finalizingIdentityRef.current = operationIdentity;
    setFinalizingIdentity(operationIdentity);
    submittedRef.current = true;
    setSubmitting(true);
    setPersistenceError(null);
    if (hasFrozenFinalization(pending)) {
      let persistedSession = current;
      // 認証あり/なしで共通の導出。
      const rederiveResult = ({ baseState, attempts, completion, sessionId }: {
        baseState: PastExamPendingFinalization["baseState"];
        attempts: PastExamPendingFinalization["attempts"];
        completion: PastExamPendingFinalization["completion"];
        sessionId: string;
      }) => {
        const result = rebuildOfficialPastExamResult(
          { baseState, attempts, completion, sessionId },
          questions,
        );
        if (result === null) throw new Error("Assessment finalization result is inconsistent");
        return result;
      };
      const deriveAppState = (
        baseState: PastExamPendingFinalization["baseState"],
        graded: ReturnType<typeof rederiveResult>,
        exposureResult: AssessmentExposureResult,
        completedAt: string,
      ) => baseState.appState
        ? recordPastExamLearningResult(
          baseState.appState,
          graded,
          baseState.answerSnapshot,
          exposureResult.exposures,
          new Date(completedAt),
        )
        : null;
      if (assessmentModeRef.current === "anonymous") {
        // 未ログイン: サーバーの受領証は無い。ローカルだけで確定させる。
        try {
          assertCurrentOperation();
          const finalized = finalizeAnonymousAssessment(
            {
              sessionId: pending.finalization.sessionId,
              baseState: pending.finalization.baseState,
              attempts: pending.finalization.attempts,
              completion: pending.finalization.completion,
              result: pending.finalization.result,
              answers: pending.finalization.baseState.appState?.answers ?? [],
            },
            {
              rederiveResult,
              deriveNextState: ({ baseState, completion, exposureResult, result: graded }: {
                baseState: PastExamPendingFinalization["baseState"];
                completion: PastExamPendingFinalization["completion"];
                exposureResult: AssessmentExposureResult;
                result: ReturnType<typeof rederiveResult>;
              }) => ({
                appState: deriveAppState(baseState, graded, exposureResult, completion.completedAt),
              }),
            },
          );
          assertCurrentOperation();
          if (finalized.nextState.appState !== null
            && !saveAppStateVerified(finalized.nextState.appState)) {
            throw new Error("Assessment finalization local state could not be persisted");
          }
          assertCurrentOperation();
          if (!clearSession(storageUserId, year, current.mode)) {
            throw new Error("Assessment finalization could not be cleared");
          }
          setSession(null);
          setResult(finalized.result);
          setPhase("result");
          return true;
        } catch {
          if (isCurrentOperation()) {
            submittedRef.current = false;
            setPersistenceError("採点結果を保存できませんでした。もう一度お試しください。");
          }
          return false;
        } finally {
          if (finalizingIdentityRef.current === operationIdentity
            && finalizationGenerationRef.current === operationGeneration) {
            finalizingRef.current = false;
            finalizingIdentityRef.current = null;
          }
          if (isCurrentOperation()) {
            setSubmitting(false);
            setFinalizingIdentity(null);
          }
        }
      }
      try {
        assertCurrentOperation();
        const finalized = await resumePendingAssessmentFinalization(pending.finalization, {
          validate: (value) => isValidOfficialPastFinalizationForRunner(value, current, questions),
          rederiveResult,
          // Official past exams already have a durable, user-scoped session
          // record. Keep this nested there instead of creating a competing key.
          freeze: (value) => {
            assertCurrentOperation();
            const nextMutation: Extract<PastExamPendingMutation, { action: "complete" }> = {
              action: "complete",
              completedAt: value.completion.completedAt,
              answerSnapshot: value.baseState.answerSnapshot,
              assessmentAnswers: value.completion.answers,
              ...(value.exposureResult === undefined
                ? {}
                : {
                    exposures: value.exposureResult.exposures,
                    confirmedUserId: value.exposureResult.userId,
                  }),
              ...(Object.hasOwn(value, "nextState")
                ? { progressSnapshot: value.nextState?.appState?.progress ?? null }
                : {}),
              finalization: value,
            };
            const nextSession: PastExamSession = {
              ...persistedSession,
              answers: value.baseState.answerSnapshot,
              pendingMutation: nextMutation,
            };
            if (!saveSession(storageUserId, nextSession)) {
              throw new Error("Could not persist pending assessment finalization");
            }
            const restored = loadSession(storageUserId, nextSession.year, nextSession.mode);
            if (!restored || !hasFrozenFinalization(restored.pendingMutation)) {
              throw new Error("Could not reload pending assessment finalization");
            }
            assertCurrentOperation();
            persistedSession = restored;
            setSession(restored);
            return restored.pendingMutation.finalization;
          },
          saveAttempts: async (attempts) => {
            assertCurrentOperation();
            const exposureResult = await saveAssessmentQuestionAttemptsForCurrentSession(attempts);
            assertCurrentOperation();
            return exposureResult;
          },
          completeSession: async (completion) => {
            assertCurrentOperation();
            await completeAssessmentSessionForCurrentSession(completion);
            assertCurrentOperation();
          },
          deriveNextState: ({ baseState, completion, exposureResult, result: graded }) => {
            assertCurrentOperation();
            const nextState = {
              appState: baseState.appState
                ? recordPastExamLearningResult(
                  baseState.appState,
                  graded,
                  baseState.answerSnapshot,
                  exposureResult.exposures,
                  new Date(completion.completedAt),
                )
                : null,
            };
            assertCurrentOperation();
            return nextState;
          },
          saveProgress: async ({ exposureResult, nextState, sessionId }) => {
            assertCurrentOperation();
            if (nextState.appState === null) return true;
            const saved = await saveProgressToDb(exposureResult.userId, nextState.appState.progress, {
              triggerType: "assessment",
              triggerId: sessionId,
            });
            assertCurrentOperation();
            return saved;
          },
        });
        assertCurrentOperation();
        if (finalized.nextState === undefined) {
          throw new Error("Assessment finalization was not fully persisted");
        }
        if (finalized.nextState.appState !== null) {
          assertCurrentOperation();
          if (!saveAppStateVerified(finalized.nextState.appState)) {
            throw new Error("Assessment finalization local state could not be persisted");
          }
          assertCurrentOperation();
        }
        assertCurrentOperation();
        if (!clearSession(storageUserId, year, current.mode)) {
          throw new Error("Assessment finalization could not be cleared");
        }
        assertCurrentOperation();
        setSession(null);
        setResult(finalized.result);
        setPhase("result");
        return true;
      } catch {
        if (isCurrentOperation()) {
          submittedRef.current = false;
          setPersistenceError("採点結果を保存できませんでした。もう一度お試しください。");
        }
        return false;
      } finally {
        const ownsOperation = isCurrentOperation();
        if (finalizingIdentityRef.current === operationIdentity
          && finalizationGenerationRef.current === operationGeneration) {
          finalizingRef.current = false;
          finalizingIdentityRef.current = null;
        }
        if (ownsOperation) {
          setSubmitting(false);
          setFinalizingIdentity(null);
        }
      }
    }

    const graded = gradePastExam({
      sessionId: current.sessionId,
      year,
      mode: current.mode,
      questions,
      answers: pending.answerSnapshot,
    });
    let appStateToCommit: AppState | null = null;
    try {
      assertCurrentOperation();
      await completeAssessmentSessionForCurrentSession({
        action: "complete",
        sessionId: current.sessionId,
        completedAt: pending.completedAt,
        answers: pending.assessmentAnswers,
      });
      assertCurrentOperation();

      const currentState = loadAppState();
      if (currentState && pending.progressSnapshot !== null) {
        assertCurrentOperation();
        const recomputed = recordPastExamLearningResult(
          currentState,
          graded,
          pending.answerSnapshot,
          pending.exposures ?? getUnknownQuestionExposureStates(
            questions.map((question) => question.id),
          ),
          new Date(pending.completedAt),
        );
        const next = pending.progressSnapshot === undefined
          ? recomputed
          : { ...recomputed, progress: pending.progressSnapshot };
        assertCurrentOperation();
        if (pending.confirmedUserId) {
          assertCurrentOperation();
          const progressSaved = await saveProgressToDb(
            pending.confirmedUserId,
            next.progress,
            {
              triggerType: "assessment",
              triggerId: current.sessionId,
            },
          );
          assertCurrentOperation();
          if (!progressSaved) throw new Error("Assessment progress finalization failed");
        }
        appStateToCommit = next;
      }

      if (appStateToCommit !== null) {
        assertCurrentOperation();
        if (!saveAppStateVerified(appStateToCommit)) {
          throw new Error("Assessment finalization local state could not be persisted");
        }
        assertCurrentOperation();
      }
      assertCurrentOperation();
      if (!clearSession(storageUserId, year, current.mode)) {
        throw new Error("Assessment finalization could not be cleared");
      }
      assertCurrentOperation();
      setSession(null);
      setResult(graded);
      setPhase("result");
      return true;
    } catch {
      if (isCurrentOperation()) {
        submittedRef.current = false;
        setPersistenceError("採点結果を保存できませんでした。もう一度お試しください。");
      }
      return false;
    } finally {
      const ownsOperation = isCurrentOperation();
      if (finalizingIdentityRef.current === operationIdentity
        && finalizationGenerationRef.current === operationGeneration) {
        finalizingRef.current = false;
        finalizingIdentityRef.current = null;
      }
      if (ownsOperation) {
        setSubmitting(false);
        setFinalizingIdentity(null);
      }
    }
  }, [finalizationIdentity, isFinalizingCurrentIdentity, questions, year]);

  // 世代の切り替えは、再開ボタンが押せるようになるのと同じ commit で済ませる。
  // useEffect に置くと、描画直後のクリックで始まった採点を「古い世代」とみなして
  // 打ち切り、ロックだけが残って全ボタンが無効のまま固まる。
  useLayoutEffect(() => {
    if (identityGenerationRef.current !== finalizationIdentity) {
      identityGenerationRef.current = finalizationIdentity;
      finalizationGenerationRef.current += 1;
      autoResumedSessionRef.current = null;
      // A completion for another identity may still finish remotely, but its
      // UI/lock ownership ends at the identity boundary. Otherwise returning
      // to the old year after it settles can resurrect its stale lock.
      if (finalizingIdentityRef.current !== null
        && finalizingIdentityRef.current !== finalizationIdentity) {
        finalizingRef.current = false;
        finalizingIdentityRef.current = null;
        submittedRef.current = false;
        setSubmitting(false);
        setFinalizingIdentity(null);
      }
    }
  }, [finalizationIdentity]);

  useEffect(() => {
    if (!userReady) return;
    const existing = loadSession(sessionUserId, year, "exam");
    if (!existing || !hasFrozenFinalization(existing.pendingMutation)) return;
    const autoResumeKey = `${finalizationIdentity}:${existing.sessionId}`;
    if (autoResumedSessionRef.current === autoResumeKey) return;
    autoResumedSessionRef.current = autoResumeKey;
    let active = true;
    void commitPendingCompletion(
      existing,
      existing.pendingMutation,
      sessionUserId,
      () => active,
    );
    return () => {
      active = false;
    };
  }, [commitPendingCompletion, finalizationIdentity, sessionUserId, userReady, year]);

  const settleExistingBeforeStart = useCallback(async (
    existing: PastExamSession,
    storageUserId: string | null,
    forceAbandon: boolean,
  ): Promise<"continue" | "settled" | "failed"> => {
    if (isFinalizingCurrentIdentity()) return "failed";
    if (existing.pendingMutation?.action === "complete") {
      const completed = await commitPendingCompletion(
        existing,
        existing.pendingMutation,
        storageUserId,
      );
      return completed ? "settled" : "failed";
    }
    if (!forceAbandon && existing.pendingMutation?.action !== "abandon") {
      return "continue";
    }

    const pending = existing.pendingMutation?.action === "abandon"
      ? existing.pendingMutation
      : { action: "abandon" as const, completedAt: new Date().toISOString() };
    const pendingSession = { ...existing, pendingMutation: pending };
    if (!saveSession(storageUserId, pendingSession)) {
      setPersistenceError("前回のセッション終了を端末に保存できませんでした。もう一度お試しください。");
      return "failed";
    }
    setSession(pendingSession);
    try {
      await abandonAssessmentSessionForCurrentSession({
        action: "abandon",
        sessionId: existing.sessionId,
        completedAt: pending.completedAt,
      });
      if (!clearSession(storageUserId, year, existing.mode)) {
        throw new Error("Could not clear completed session");
      }
      setSession(null);
      return "settled";
    } catch {
      setPersistenceError("前回のセッションを終了できませんでした。もう一度お試しください。");
      return "failed";
    }
  }, [commitPendingCompletion, isFinalizingCurrentIdentity, year]);

  const start = useCallback(
    async (mode: PastExamMode) => {
      if (startingMode !== null || isFinalizingCurrentIdentity()) return;
      setStartingMode(mode);
      setPersistenceError(null);
      let existing = userReady ? loadSession(sessionUserId, year, mode) : null;
      if (existing) {
        const pendingAction = existing.pendingMutation?.action;
        const settlement = await settleExistingBeforeStart(existing, sessionUserId, false);
        if (settlement === "failed" || (settlement === "settled" && pendingAction === "complete")) {
          setStartingMode(null);
          return;
        }
        if (settlement === "settled") existing = null;
      }
      const next = existing ?? pendingStartRef.current[mode] ?? createSession(year, mode);
      pendingStartRef.current[mode] = next;
      try {
        // 未ログインなら匿名モードで続行する（試験の失敗として見せない）。
        assessmentModeRef.current = await beginAssessmentSession({
          action: "start",
          sessionId: next.sessionId,
          source: "official_past",
          mode: next.mode,
          startedAt: next.startedAt,
          questionCount: questions.length,
        });
        delete pendingStartRef.current[mode];
        allowSubmit();
        persist(next);
        setPhase("running");
      } catch {
        setPersistenceError("評価セッションを開始できませんでした。もう一度お試しください。");
      } finally {
        setStartingMode(null);
      }
    },
    [allowSubmit, isFinalizingCurrentIdentity, persist, questions.length, sessionUserId, settleExistingBeforeStart, startingMode, userReady, year],
  );

  const restart = useCallback(
    async (mode: PastExamMode) => {
      if (startingMode !== null || isFinalizingCurrentIdentity()) return;
      setStartingMode(mode);
      setPersistenceError(null);
      const existing = userReady ? loadSession(sessionUserId, year, mode) : null;
      if (existing) {
        const settlement = await settleExistingBeforeStart(existing, sessionUserId, true);
        if (settlement === "failed" || existing.pendingMutation?.action === "complete") {
          setStartingMode(null);
          return;
        }
      }
      const next = pendingStartRef.current[mode] ?? createSession(year, mode);
      pendingStartRef.current[mode] = next;
      try {
        // 未ログインなら匿名モードで続行する（試験の失敗として見せない）。
        assessmentModeRef.current = await beginAssessmentSession({
          action: "start",
          sessionId: next.sessionId,
          source: "official_past",
          mode: next.mode,
          startedAt: next.startedAt,
          questionCount: questions.length,
        });
        delete pendingStartRef.current[mode];
        allowSubmit();
        persist(next);
        setPhase("running");
      } catch {
        setPersistenceError("評価セッションを開始できませんでした。もう一度お試しください。");
      } finally {
        setStartingMode(null);
      }
    },
    [allowSubmit, isFinalizingCurrentIdentity, persist, questions.length, sessionUserId, settleExistingBeforeStart, startingMode, userReady, year],
  );

  const finish = useCallback(
    async (current: PastExamSession) => {
      // 2回目以降は何もしない。ここを通すと保存も採点もやり直される。
      if (submittedRef.current || isFinalizingCurrentIdentity()) return;
      submittedRef.current = true;
      setSubmitting(true);
      setPersistenceError(null);
      try {
        if (current.pendingMutation?.action === "complete") {
          const storageUserId = await resolveMutationStorageUserId();
          await commitPendingCompletion(current, current.pendingMutation, storageUserId);
          return;
        }
        if (current.pendingMutation?.action === "abandon") {
          throw new Error("Cannot complete a session pending abandon");
        }

        const currentState = loadAppState();
        const storageUserId = await resolveMutationStorageUserId();
        const answerSnapshot = Object.fromEntries(
          Object.entries(current.answers).map(([number, answer]) => [number, { ...answer }]),
        );
        const completedAt = new Date().toISOString();
        const graded = gradePastExam({
          sessionId: current.sessionId,
          year,
          mode: current.mode,
          questions,
          answers: answerSnapshot,
        });
        const assessmentAnswers = questions.flatMap((question) => {
          const answer = answerSnapshot[question.questionNumber];
          if (!answer || answer.selected === null) return [];
          return [{
            idempotencyKey: assessmentAnswerIdempotencyKey(current.sessionId, question.id),
            canonicalQuestionId: question.id,
            topicId: question.topicId,
            isCorrect: answer.selected === question.correctChoice,
            answeredAt: answer.answeredAt,
          }];
        });

        if (current.mode === "exam") {
          const finalization: PastExamPendingFinalization = {
            version: 1,
            sessionId: current.sessionId,
            source: "official_past",
            attempts: questions.map((question) => {
              const answer = answerSnapshot[question.questionNumber];
              const selectedAnswer = answer?.selected ?? null;
              return {
                questionId: question.id,
                questionType: "official_past" as const,
                topicId: question.topicId,
                selectedAnswer,
                isCorrect: selectedAnswer !== null && selectedAnswer === question.correctChoice,
                timeSpentSeconds: answer?.timeSpentSeconds ?? null,
                answeredAt: answer?.answeredAt ?? null,
                attemptMode: "exam" as const,
                attemptGroupId: current.sessionId,
              };
            }),
            completion: {
              action: "complete",
              sessionId: current.sessionId,
              completedAt,
              answers: assessmentAnswers,
            },
            baseState: {
              kind: "official-past",
              year,
              mode: current.mode,
              appState: currentState,
              answerSnapshot,
            },
            result: graded,
          };
          const pendingMutation: Extract<PastExamPendingMutation, { action: "complete" }> = {
            action: "complete",
            completedAt,
            answerSnapshot,
            assessmentAnswers,
            finalization,
          };
          const pendingSession: PastExamSession = {
            ...current,
            answers: answerSnapshot,
            pendingMutation,
          };
          // This is the durability boundary: no strict attempt mutation may run
          // until the complete frozen payload is in the existing session record.
          if (!saveSession(storageUserId, pendingSession)) {
            throw new Error("Could not save pending assessment completion");
          }
          setSession(pendingSession);
          await commitPendingCompletion(pendingSession, pendingMutation, storageUserId);
          return;
        }

        let exposures: QuestionExposureMap = getUnknownQuestionExposureStates(
          questions.map((question) => question.id),
        );
        for (const question of questions) {
          const exposureState = answerSnapshot[question.questionNumber]?.exposureState;
          if (!exposureState) continue;
          exposures = {
            ...exposures,
            [question.id]: {
              questionId: question.id,
              state: exposureState,
              attemptedBefore:
                exposureState === "first"
                  ? false
                  : exposureState === "seen"
                    ? true
                    : null,
              firstAttemptAt: null,
              attemptCount: null,
            },
          };
        }
        const progressSnapshot = currentState
          ? recordPastExamLearningResult(
            currentState,
            graded,
            answerSnapshot,
            exposures,
            new Date(completedAt),
          ).progress
          : null;
        const pendingMutation: Extract<PastExamPendingMutation, { action: "complete" }> = {
          action: "complete",
          completedAt,
          answerSnapshot,
          assessmentAnswers,
          exposures,
          confirmedUserId: userId,
          progressSnapshot,
        };
        const pendingSession = {
          ...current,
          answers: answerSnapshot,
          pendingMutation,
        };
        if (!saveSession(storageUserId, pendingSession)) {
          throw new Error("Could not save pending assessment completion");
        }
        setSession(pendingSession);
        await commitPendingCompletion(pendingSession, pendingMutation, storageUserId);
      } catch {
        submittedRef.current = false;
        setPersistenceError("採点結果を保存できませんでした。もう一度お試しください。");
        setSubmitting(false);
      }
    },
    [commitPendingCompletion, isFinalizingCurrentIdentity, questions, resolveMutationStorageUserId, userId, year],
  );

  if (phase === "result" && result) {
    return (
      <PastExamResultView
        result={result}
        questions={questions}
        yearLabel={yearLabel}
        onRestart={() => {
          setResult(null);
          setPhase("select");
        }}
      />
    );
  }

  if (phase === "running" && session) {
    return (
      <QuestionStage
        session={session}
        questions={questions}
        onChange={persist}
        onExposure={persistExposure}
        onIdentity={setIdentity}
        onFinish={finish}
        submitting={submitting}
        persistenceError={persistenceError}
        onPersistenceError={setPersistenceError}
      />
    );
  }

  return (
    <ModeSelect
      total={questions.length}
      resumable={resumable}
      onStart={(mode) => void start(mode)}
      onRestart={(mode) => void restart(mode)}
      startingMode={startingMode}
      finalizing={finalizing}
      persistenceError={persistenceError}
    />
  );
}

// ---------------------------------------------------------------------------
// モード選択
// ---------------------------------------------------------------------------

function ModeSelect({
  total,
  resumable,
  onStart,
  onRestart,
  startingMode,
  finalizing,
  persistenceError,
}: {
  total: number;
  resumable: Record<PastExamMode, boolean>;
  onStart: (mode: PastExamMode) => void;
  onRestart: (mode: PastExamMode) => void;
  startingMode: PastExamMode | null;
  finalizing: boolean;
  persistenceError: string | null;
}) {
  return (
    <div className="space-y-4">
      {persistenceError && (
        <p role="alert" className="rounded-xl bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-700">
          {persistenceError}
        </p>
      )}
      <ModeCard
        title="練習モード"
        description={`公式の並びどおりに${total}問を解きます。1問ごとに正誤と解説を確認でき、前後の問題へ自由に移動できます。制限時間はありません。`}
        points={[
          "回答するとすぐ解説が出る",
          "回答は最初の1回で確定する",
          "制限時間なし",
          "途中でやめても再開できる",
        ]}
        resumable={resumable.practice}
        onStart={() => onStart("practice")}
        onRestart={() => onRestart("practice")}
        disabled={startingMode !== null || finalizing}
      />
      <ModeCard
        title="本番モード"
        description={`本番と同じ${EXAM_MODE_DURATION_MINUTES}分で${total}問に挑戦します。解答中は正答も解説も表示されません。終了するか時間切れになると採点します。`}
        points={[
          `制限時間 ${EXAM_MODE_DURATION_MINUTES} 分`,
          "採点まで正答・解説は見えない",
          "リロードしても残り時間は戻らない",
        ]}
        resumable={resumable.exam}
        onStart={() => onStart("exam")}
        onRestart={() => onRestart("exam")}
        disabled={startingMode !== null || finalizing}
      />
    </div>
  );
}

function ModeCard({
  title,
  description,
  points,
  resumable,
  onStart,
  onRestart,
  disabled,
}: {
  title: string;
  description: string;
  points: string[];
  resumable: boolean;
  onStart: () => void;
  onRestart: () => void;
  disabled: boolean;
}) {
  return (
    <section className="rounded-xl border border-gray-200 bg-white p-4">
      <h2 className="text-base font-bold text-gray-900">{title}</h2>
      <p className="mt-1.5 text-sm leading-relaxed text-gray-600">{description}</p>
      <ul className="mt-3 space-y-1">
        {points.map((point) => (
          <li key={point} className="flex gap-1.5 text-xs text-gray-600">
            <span aria-hidden="true" className="text-brand-600">
              •
            </span>
            {point}
          </li>
        ))}
      </ul>
      <div className="mt-4 flex flex-wrap gap-2">
        <Button onClick={onStart} disabled={disabled}>
          {resumable ? "続きから再開する" : "始める"}
        </Button>
        {resumable && (
          <Button variant="secondary" onClick={onRestart} disabled={disabled}>
            最初からやり直す
          </Button>
        )}
      </div>
    </section>
  );
}

// ---------------------------------------------------------------------------
// 出題
// ---------------------------------------------------------------------------

function QuestionStage({
  session,
  questions,
  onChange,
  onExposure,
  onIdentity,
  onFinish,
  submitting,
  persistenceError,
  onPersistenceError,
}: {
  session: PastExamSession;
  questions: PastExamQuestionView[];
  onChange: (next: PastExamSession) => void;
  onExposure: (
    sessionId: string,
    questionNumber: number,
    exposureState: QuestionExposureState,
  ) => void;
  onIdentity: (identity: QuestionExposureIdentity) => void;
  onFinish: (session: PastExamSession) => Promise<void>;
  /** 採点処理が走り出したか。ボタンを無効化して連打の入口を塞ぐ。 */
  submitting: boolean;
  persistenceError: string | null;
  onPersistenceError: (message: string | null) => void;
}) {
  const isExam = session.mode === "exam";
  const index = Math.min(Math.max(0, session.currentIndex), questions.length - 1);
  const question = questions[index];
  const answer = session.answers[question.questionNumber];
  const selected = answer?.selected ?? null;
  const completionFrozen = session.pendingMutation?.action === "complete";

  // 練習モードでは、回答済みの問題に戻ったときも解説を出す。
  const revealAnswer = !isExam && selected !== null;

  // 練習モードは最初に選んだ回答で確定する。正答と解説を見てから選び直せると、
  // 誤答を正答に付け替えられてしまい、回答履歴が実力を表さなくなるため。
  // 本番モードは採点までいつでも選び直せる（採点前は正答が見えないので問題ない）。
  const answerLocked = !isExam && selected !== null;

  // 同一セッションで保存済みの問題。回答の確定は上の answerLocked で足りるが、
  // 再描画前に連打された場合まで含めて「1問1回」を守るための保険。
  const savedQuestionsRef = useRef<Set<string>>(new Set());
  const [savedQuestionKeys, setSavedQuestionKeys] = useState<Set<string>>(() => new Set());
  const [classifying, setClassifying] = useState(false);
  const saveKey = `${session.sessionId}:${question.questionNumber}`;

  // 1問あたりの所要時間を測る基準。問題を切り替えたら測り直す。
  // Date.now() はレンダリング中に呼べない（純粋でない）ので、初期値は 0 にして
  // マウント後の effect で入れる。0 のまま回答された場合は下で経過を捨てる。
  const enteredAt = useRef<number>(0);
  useEffect(() => {
    enteredAt.current = Date.now();
  }, [index]);

  const answeredCount = Object.values(session.answers).filter(
    (a) => a.selected !== null,
  ).length;

  const stageRef = useRef<HTMLDivElement>(null);
  const nextRef = useRef<HTMLButtonElement>(null);
  useScrollToTopOnPageChange(index, stageRef);
  useRevealAboveBar(answeredCount, stageRef);
  useEnterToAdvance(answeredCount, index, stageRef, nextRef);

  const handleSelect = async (key: ChoiceKey) => {
    // UI 側でも選択肢を disabled にしているが、表示に依らずここでも弾く。
    if ((!isExam && savedQuestionsRef.current.has(saveKey)) || (isExam && answerLocked)) return;

    // The practice answer itself is frozen after selection. If its strict
    // persistence request failed, a second click resends that exact frozen
    // answer instead of replacing it with the newly clicked choice.
    if (answerLocked) {
      const saved = session.answers[question.questionNumber];
      if (!saved) return;
      savedQuestionsRef.current.add(saveKey);
      setSavedQuestionKeys(new Set(savedQuestionsRef.current));
      setClassifying(true);
      try {
        const exposureResult = await saveSingleAttempt({
          question,
          answer: saved,
          mode: session.mode,
          sessionId: session.sessionId,
          anonymousAnswers: loadAppState()?.answers ?? [],
        });
        onIdentity({ authState: exposureResult.authState, userId: exposureResult.userId });
        onExposure(session.sessionId, question.questionNumber, exposureResult.exposures[question.id]?.state ?? "unknown");
      } catch {
        savedQuestionsRef.current.delete(saveKey);
        setSavedQuestionKeys(new Set(savedQuestionsRef.current));
        onPersistenceError("回答を保存できませんでした。もう一度お試しください。");
      } finally {
        setClassifying(false);
      }
      return;
    }

    const now = Date.now();
    // effect が走る前に回答された場合（enteredAt が 0）は、経過時間を 0 とする。
    const elapsed = enteredAt.current === 0 ? 0 : (now - enteredAt.current) / 1000;
    enteredAt.current = now;
    const next = withAnswer(session, question.questionNumber, key, elapsed);
    onChange(next);

    // 練習モードは1問ごとに保存する（回答は確定するので1問1回だけ送る）。
    if (!isExam) {
      const saved = next.answers[question.questionNumber];
      if (saved) {
        savedQuestionsRef.current.add(saveKey);
        setSavedQuestionKeys(new Set(savedQuestionsRef.current));
        setClassifying(true);
        try {
          const exposureResult = await saveSingleAttempt({
            question,
            answer: saved,
            mode: session.mode,
            sessionId: next.sessionId,
            anonymousAnswers: loadAppState()?.answers ?? [],
          });
          onIdentity({
            authState: exposureResult.authState,
            userId: exposureResult.userId,
          });
          onExposure(
            next.sessionId,
            question.questionNumber,
            exposureResult.exposures[question.id]?.state ?? "unknown",
          );
        } catch {
          // A strict assessment save never yields unknown exposure data. Remove
          // this in-memory guard so a mounted retry can send the same answer.
          savedQuestionsRef.current.delete(saveKey);
          setSavedQuestionKeys(new Set(savedQuestionsRef.current));
          onPersistenceError("回答を保存できませんでした。もう一度お試しください。");
        } finally {
          setClassifying(false);
        }
      }
    }
  };

  const goTo = (nextIndex: number) => {
    const clamped = Math.min(Math.max(0, nextIndex), questions.length - 1);
    onChange({ ...session, currentIndex: clamped });
  };

  return (
    <div className="space-y-4">
      {persistenceError && (
        <p role="alert" className="rounded-xl bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-700">
          {persistenceError}
        </p>
      )}
      <StageHeader
        session={session}
        answeredCount={answeredCount}
        total={questions.length}
        onTimeUp={() => onFinish(session)}
      />

      <div ref={stageRef}>
      <PastExamQuestionCard
        question={question}
        index={index}
        total={questions.length}
        selected={selected}
        onSelect={handleSelect}
        revealAnswer={revealAnswer}
        disabled={(answerLocked && savedQuestionKeys.has(saveKey)) || classifying || submitting || completionFrozen}
      />

      <PagingBar>
      <nav className="flex items-center justify-between gap-2" aria-label="問題の移動">
        <Button
          variant="secondary"
          className="min-h-11"
          onClick={() => goTo(index - 1)}
          disabled={index === 0}
        >
          前の問題
        </Button>
        <span className="text-xs text-gray-500" aria-live="polite">
          {index + 1} / {questions.length}
        </span>
        <Button
          ref={nextRef}
          variant={selected !== null ? "primary" : "secondary"}
          className="min-h-11"
          onKeyDown={ignoreHeldEnter}
          onClick={() => goTo(index + 1)}
          disabled={index === questions.length - 1}
        >
          次の問題
        </Button>
      </nav>
      </PagingBar>
      </div>

      <QuestionJumpGrid
        questions={questions}
        session={session}
        currentIndex={index}
        onJump={goTo}
      />

      <div className="rounded-xl border border-gray-200 bg-white p-4">
        <p className="text-xs text-gray-600">
          {answeredCount} / {questions.length} 問に回答しました。
          {answeredCount < questions.length &&
            "未回答のまま採点すると、点数では不正解になります（習熟度や復習には入りません）。"}
        </p>
        <Button
          className="mt-3 w-full"
          onClick={() => void onFinish(session)}
          disabled={submitting || classifying}
        >
          {submitting
            ? "採点中…"
            : classifying
              ? "回答保存中…"
              : completionFrozen && persistenceError
                ? "保存を再試行する"
                : "採点する"}
        </Button>
      </div>
    </div>
  );
}

/** 進捗と、本番モードの残り時間。 */
function StageHeader({
  session,
  answeredCount,
  total,
  onTimeUp,
}: {
  session: PastExamSession;
  answeredCount: number;
  total: number;
  onTimeUp: () => void;
}) {
  const isExam = session.mode === "exam";
  const [remaining, setRemaining] = useState(() =>
    isExam ? remainingSeconds(session) : 0,
  );

  // 時間切れで自動採点する。onTimeUp は毎回関数が変わるので ref で受ける
  // （依存に入れるとタイマーが張り直され続ける）。
  const onTimeUpRef = useRef(onTimeUp);
  useEffect(() => {
    onTimeUpRef.current = onTimeUp;
  }, [onTimeUp]);

  // 時間切れの通知は1回だけにする。残り0秒のあいだ毎秒 onTimeUp を呼び続けると、
  // 採点側のガードを外したときにそのまま二重保存になる（多重防御としてここでも止める）。
  const timeUpNotifiedRef = useRef(false);

  useEffect(() => {
    if (!isExam) return;
    // 残り時間は毎秒「開始時刻からの経過」で計算し直す。
    // 残り秒数を減算していく方式にすると、タブが非表示の間に止まってしまう。
    const tick = () => {
      const left = remainingSeconds(session);
      setRemaining(left);
      if (left <= 0 && !timeUpNotifiedRef.current) {
        timeUpNotifiedRef.current = true;
        onTimeUpRef.current();
      }
    };
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [isExam, session]);

  const progress = Math.round((answeredCount / total) * 100);

  return (
    <div className="rounded-xl border border-gray-200 bg-white p-4">
      <div className="flex items-center justify-between gap-3">
        <p className="text-xs font-semibold text-gray-500">
          {isExam ? "本番モード" : "練習モード"}
        </p>
        {isExam && (
          <p
            className={`font-mono text-sm font-bold tabular-nums ${
              remaining <= 300 ? "text-accent-700" : "text-gray-900"
            }`}
            role="timer"
            aria-live="off"
          >
            残り {formatRemaining(remaining)}
          </p>
        )}
      </div>
      <div
        className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-gray-100"
        role="progressbar"
        aria-valuenow={answeredCount}
        aria-valuemin={0}
        aria-valuemax={total}
        aria-label="回答済みの問題数"
      >
        <div
          className="h-full rounded-full bg-brand-500 transition-all"
          style={{ width: `${progress}%` }}
        />
      </div>
    </div>
  );
}

/** 未回答の問題へ飛ぶための一覧。本番モードでも移動できる必要がある。 */
function QuestionJumpGrid({
  questions,
  session,
  currentIndex,
  onJump,
}: {
  questions: PastExamQuestionView[];
  session: PastExamSession;
  currentIndex: number;
  onJump: (index: number) => void;
}) {
  return (
    <details className="rounded-xl border border-gray-200 bg-white">
      <summary className="cursor-pointer px-4 py-3 text-sm font-semibold text-gray-900">
        問題一覧から選ぶ
      </summary>
      <div className="grid grid-cols-8 gap-1.5 px-4 pb-4 sm:grid-cols-10">
        {questions.map((q, i) => {
          const answered = session.answers[q.questionNumber]?.selected != null;
          const isCurrent = i === currentIndex;
          return (
            <button
              key={q.id}
              type="button"
              onClick={() => onJump(i)}
              aria-current={isCurrent ? "true" : undefined}
              aria-label={`問${q.questionNumber}${answered ? "（回答済み）" : "（未回答）"}`}
              className={`rounded py-1.5 text-xs font-semibold transition ${
                isCurrent
                  ? "bg-brand-600 text-white"
                  : answered
                    ? "bg-brand-50 text-brand-700 hover:bg-brand-100"
                    : "bg-gray-100 text-gray-500 hover:bg-gray-200"
              }`}
            >
              {q.questionNumber}
            </button>
          );
        })}
      </div>
    </details>
  );
}
