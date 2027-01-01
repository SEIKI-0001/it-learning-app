"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import type { AppState, ChoiceKey } from "@/types";
import type { ThemeExamQuestionView, ThemeExamResult } from "@/types/themeExam";
import { gradeThemeExam, percentage, recordThemeExamLearningResult } from "@/lib/themeExam";
import { getLessonHref } from "@/lib/learningCatalog";
import { recordUnderstandingCheck, recordUnderstandingSignal, understandingLevelFor } from "@/lib/chapterReview";
import {
  assessmentAnswerIdempotencyKey,
  completeAssessmentSessionForCurrentSession,
  createAssessmentSessionId,
  saveProgressToDb,
  saveAssessmentQuestionAttemptsForCurrentSession,
  getUserId,
} from "@/lib/userSession";
import { useAppState } from "@/lib/useAppState";
import { saveAppState, saveAppStateVerified } from "@/lib/storage";
import { isStrictOffsetIsoTimestamp } from "@/lib/strictIsoTimestamp";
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
  resumePendingAssessmentFinalization,
  type PendingAssessmentFinalization,
} from "@/lib/examReadiness/pendingFinalization";
import { buttonClass } from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import Icon from "@/components/ui/Icon";
import { Exam2027Badge } from "@/components/ui/Exam2027";
import UnderstandingCheck from "@/components/themeExam/UnderstandingCheck";
import type { UnderstandingCheckPick } from "@/lib/chapterReview";
import type { GradeResult } from "@/types/aiGrading";
import { relabelChoiceReferences } from "@/lib/questionBank/choiceReferences";

// テーマ別 高難易度試験の実施フロー（クライアント）。
//
// 確認パック（CheckPackRunner）との違い:
//   - 1問ごとに正誤を見せない。章を通して解ききってから採点する（本番に近い形）。
//   - 見直しのために前の問題へ戻れる。未回答のまま次へ進むこともできる。
//   - 結果画面では、誤答が多いトピックを復習先として上位から並べる。
//
// 採点はクライアントで完結する（lib/themeExam.ts の純関数を使う）。
// 共通評価セッションの保存が確定してから結果と復習導線へ進む。
//
// 結果画面では、合否のあとに「AI理解チェック」を1問出す（UnderstandingCheck）。
// これは総まとめ試験とは別の補助評価で、合否・章クリアには使わない。

type Props = {
  examId: string;
  themeSlug: string;
  themeTitle: string;
  passRate: number;
  questions: ThemeExamQuestionView[];
};

/**
 * 画面での記号。データ上の記号（A〜D）ではなく、並び替えた後の位置で決める。
 * データは正答がすべて A なので、データ側の記号を出すと「ア」が常に正解になる。
 */
const POSITION_LABELS = ["ア", "イ", "ウ", "エ"] as const;

function shownLabel(choices: ThemeExamQuestionView["choices"], key: ChoiceKey): string {
  return POSITION_LABELS[choices.findIndex((c) => c.key === key)] ?? "";
}

type ThemeFinalizationBase = {
  appState: AppState | null;
  examId: string;
  themeSlug: string;
};

type ThemeFinalizationNext = { appState: AppState | null };
type ThemePendingFinalization = PendingAssessmentFinalization<
  ThemeFinalizationBase,
  ThemeFinalizationNext,
  ThemeExamResult
>;

function isThemePendingFinalization(
  value: PendingAssessmentFinalization<unknown, unknown, unknown>,
  examId: string,
): value is ThemePendingFinalization {
  if (value.source !== "summary") return false;
  if (typeof value.baseState !== "object" || value.baseState === null) return false;
  return (value.baseState as { examId?: unknown }).examId === examId;
}

function isValidThemeFrozenFinalization(
  value: ThemePendingFinalization,
  expectedExamId: string,
  expectedThemeSlug: string,
  questions: readonly ThemeExamQuestionView[],
  passRate: number,
): boolean {
  const baseState = value.baseState;
  if (
    baseState.examId !== expectedExamId
    || baseState.themeSlug !== expectedThemeSlug
    || (baseState.appState !== null && !isValidAssessmentAppState(baseState.appState))
  ) return false;
  const canonical = rebuildThemeExamResult(value, questions, passRate);
  if (canonical === null || !isSameJson(value.result, canonical)) return false;
  if (!Object.hasOwn(value, "nextState")) return true;
  const nextState = value.nextState;
  return nextState !== undefined
    && (nextState.appState === null || isValidAssessmentAppState(nextState.appState));
}

function rebuildThemeExamResult(
  value: Pick<ThemePendingFinalization, "sessionId" | "attempts" | "completion" | "baseState">,
  questions: readonly ThemeExamQuestionView[],
  passRate: number,
): ThemeExamResult | null {
  const attemptsByQuestionId = new Map(value.attempts.map((attempt) => [attempt.questionId, attempt]));
  const completionByQuestionId = new Map(value.completion.answers.map((answer) => [
    answer.canonicalQuestionId,
    answer,
  ]));
  if (
    attemptsByQuestionId.size !== questions.length
    || completionByQuestionId.size !== value.completion.answers.length
    || !Number.isFinite(passRate)
  ) return null;

  const answers: Record<number, ChoiceKey | null> = {};
  for (const question of questions) {
    const attempt = attemptsByQuestionId.get(question.id);
    if (
      attempt === undefined
      || attempt.questionType !== "theme_exam"
      || attempt.topicId !== question.topicId
      || !isChoiceOrNull(attempt.selectedAnswer)
      || !isStrictOffsetIsoTimestamp(attempt.answeredAt)
    ) return null;
    const selected = attempt.selectedAnswer;
    const isCorrect = selected !== null && selected === question.correctChoice;
    if (attempt.isCorrect !== isCorrect) return null;
    const completion = completionByQuestionId.get(question.id);
    if (selected === null) {
      if (completion !== undefined) return null;
    } else if (
      completion?.idempotencyKey !== assessmentAnswerIdempotencyKey(value.sessionId, question.id)
      || completion.topicId !== question.topicId
      || completion.isCorrect !== isCorrect
      || completion.answeredAt !== attempt.answeredAt
    ) return null;
    answers[question.questionNumber] = selected;
  }
  if (completionByQuestionId.size !== Object.values(answers).filter((answer) => answer !== null).length) {
    return null;
  }
  return gradeThemeExam({
    sessionId: value.sessionId,
    themeSlug: value.baseState.themeSlug,
    questions: [...questions],
    answers,
    passRate,
  });
}

function isChoice(value: unknown): value is ChoiceKey {
  return value === "A" || value === "B" || value === "C" || value === "D";
}

function isChoiceOrNull(value: unknown): value is ChoiceKey | null {
  return value === null || isChoice(value);
}

function isSameJson(left: unknown, right: unknown): boolean {
  return JSON.stringify(left) === JSON.stringify(right);
}

/** 合格に必要な最少正答数。採点と同じ丸め（percentage）で判定する。 */
function correctNeededToPass(total: number, passRate: number): number {
  for (let correct = 0; correct <= total; correct += 1) {
    if (percentage(correct, total) >= passRate) return correct;
  }
  return total;
}

/** 選択肢の並びを問題ごとに1度だけ決める（表示のたびに変わらないようにする）。 */
function shuffledChoices(q: ThemeExamQuestionView) {
  const shuffled = [...q.choices];
  for (let i = shuffled.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled;
}

export default function ThemeExamRunner({
  examId,
  themeSlug,
  themeTitle,
  passRate,
  questions,
}: Props) {
  const [appState, setAppState] = useAppState();
  const [phase, setPhase] = useState<"intro" | "running" | "result">("intro");
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<number, ChoiceKey | null>>({});
  const [result, setResult] = useState<ThemeExamResult | null>(null);
  const [starting, setStarting] = useState(false);
  // 未ログインでも試験は完遂できる。認証の有無は開始時に一度だけ決める。
  const [assessmentMode, setAssessmentMode] = useState<AssessmentMode>("authenticated");
  const [submitting, setSubmitting] = useState(false);
  const [completionFrozen, setCompletionFrozen] = useState(false);
  const [confirmingUnanswered, setConfirmingUnanswered] = useState(false);
  const [persistenceError, setPersistenceError] = useState<string | null>(null);
  const [pendingFinalization, setPendingFinalization] = useState<ThemePendingFinalization | null>(null);

  // この演習1回を識別するID。question_attempts の attempt_group_id に使う。
  const sessionIdRef = useRef<string>("");
  const startedAtRef = useRef<number>(0);
  const questionStartedAtRef = useRef<number>(0);
  // 問題ごとに費やした秒数。戻って解き直した場合は累計する。
  const timeSpentRef = useRef<Record<number, number>>({});
  const submittedRef = useRef(false);
  const pendingFinalizationRef = useRef<ThemePendingFinalization | null>(null);
  const finalizingRef = useRef(false);

  // 選択肢の並びは開始時に1度だけ決める。表示のたびに入れ替わると見直しができない。
  const order = useMemo(
    () => new Map(questions.map((q) => [q.questionNumber, shuffledChoices(q)])),
    [questions],
  );

  const current = questions[index];
  const answeredCount = Object.values(answers).filter((v) => v !== null).length;
  const unansweredCount = questions.length - answeredCount;

  /** 現在の問題に費やした時間を積み上げてから、次の問題へ移る。 */
  const commitElapsed = useCallback(() => {
    if (questionStartedAtRef.current === 0) return;
    const seconds = Math.round((Date.now() - questionStartedAtRef.current) / 1000);
    const number = questions[index].questionNumber;
    timeSpentRef.current[number] = (timeSpentRef.current[number] ?? 0) + seconds;
    questionStartedAtRef.current = Date.now();
  }, [index, questions]);

  const start = async () => {
    if (starting || pendingFinalizationRef.current !== null) return;
    setStarting(true);
    setPersistenceError(null);
    submittedRef.current = false;
    if (sessionIdRef.current === "") sessionIdRef.current = createAssessmentSessionId();
    if (startedAtRef.current === 0) startedAtRef.current = Date.now();
    try {
      // 未ログインなら匿名モードで続行する（試験の失敗として見せない）。
      setAssessmentMode(await beginAssessmentSession({
        action: "start",
        sessionId: sessionIdRef.current,
        source: "summary",
        mode: "exam",
        startedAt: new Date(startedAtRef.current).toISOString(),
        questionCount: questions.length,
      }));
      questionStartedAtRef.current = Date.now();
      setPhase("running");
    } catch {
      setPersistenceError("評価セッションを開始できませんでした。もう一度お試しください。");
    } finally {
      setStarting(false);
    }
  };

  const move = (to: number) => {
    commitElapsed();
    setConfirmingUnanswered(false);
    setIndex(Math.min(Math.max(to, 0), questions.length - 1));
  };

  const resumeFinalization = useCallback(async (
    pending: ThemePendingFinalization,
    isActive: () => boolean = () => true,
  ) => {
    if (finalizingRef.current) return;
    finalizingRef.current = true;
    pendingFinalizationRef.current = pending;
    setPendingFinalization(pending);
    submittedRef.current = true;
    setSubmitting(true);
    setCompletionFrozen(true);
    setPersistenceError(null);
    // 認証あり/なしの両方で同じ導出を使う。
    const rederiveResult = ({ baseState, attempts, completion, sessionId }: {
      baseState: ThemePendingFinalization["baseState"];
      attempts: ThemePendingFinalization["attempts"];
      completion: ThemePendingFinalization["completion"];
      sessionId: string;
    }) => {
      const result = rebuildThemeExamResult(
        { baseState, attempts, completion, sessionId },
        questions,
        passRate,
      );
      if (result === null) throw new Error("Assessment finalization result is inconsistent");
      return result;
    };
    const deriveNextState = ({ baseState, completion, exposureResult, result: graded }: {
      baseState: ThemePendingFinalization["baseState"];
      completion: ThemePendingFinalization["completion"];
      exposureResult: AssessmentExposureResult;
      result: ThemeExamResult;
    }) => ({
      appState: baseState.appState
        ? recordThemeExamLearningResult(
          baseState.appState,
          graded,
          completion.completedAt,
          exposureResult.exposures,
        )
        : null,
    });
    try {
      if (assessmentMode === "anonymous") {
        // 未ログイン: サーバーの受領証は無い。ローカルだけで確定させる。
        const finalized = finalizeAnonymousAssessment(
          {
            sessionId: pending.sessionId,
            baseState: pending.baseState,
            attempts: pending.attempts,
            completion: pending.completion,
            result: pending.result,
            answers: pending.baseState.appState?.answers ?? [],
          },
          { rederiveResult, deriveNextState },
        );
        if (!isActive()) return;
        if (finalized.nextState.appState !== null) {
          if (!saveAppStateVerified(finalized.nextState.appState)) {
            throw new Error("Assessment finalization local state could not be persisted");
          }
          setAppState(finalized.nextState.appState);
        }
        setResult(finalized.result);
        setPhase("result");
        pendingFinalizationRef.current = null;
        setPendingFinalization(null);
        return;
      }
      const finalized = await resumePendingAssessmentFinalization(pending, {
        validate: (value) => isValidThemeFrozenFinalization(
          value,
          examId,
          themeSlug,
          questions,
          passRate,
        ),
        rederiveResult,
        saveAttempts: saveAssessmentQuestionAttemptsForCurrentSession,
        completeSession: async (completion) => {
          await completeAssessmentSessionForCurrentSession(completion);
        },
        deriveNextState,
        saveProgress: async ({ exposureResult, nextState, sessionId }) => {
          if (nextState.appState === null) return true;
          return saveProgressToDb(exposureResult.userId, nextState.appState.progress, {
            triggerType: "assessment",
            triggerId: sessionId,
          });
        },
      });
      pendingFinalizationRef.current = finalized;
      setPendingFinalization(finalized);
      if (!isActive()) return;
      const nextState = finalized.nextState;
      if (nextState === undefined) throw new Error("Assessment next state was not persisted");
      if (nextState.appState !== null) {
        if (!saveAppStateVerified(nextState.appState)) {
          throw new Error("Assessment finalization local state could not be persisted");
        }
      }
      if (!clearPendingAssessmentFinalization(finalized.sessionId)) {
        throw new Error("Assessment finalization could not be cleared");
      }
      if (nextState.appState !== null) {
        setAppState(nextState.appState);
      }
      setResult(finalized.result);
      setPhase("result");
      pendingFinalizationRef.current = null;
      setPendingFinalization(null);
    } catch {
      if (isActive()) {
        submittedRef.current = false;
        setPersistenceError("採点結果を保存できませんでした。もう一度お試しください。");
      }
    } finally {
      finalizingRef.current = false;
      if (isActive()) setSubmitting(false);
    }
  }, [assessmentMode, examId, passRate, questions, setAppState, themeSlug]);

  useEffect(() => {
    const pending = findPendingAssessmentFinalization(
      "summary",
      (value) => isThemePendingFinalization(value, examId),
    );
    if (pending === null || !isThemePendingFinalization(pending, examId)) return;
    let active = true;
    pendingFinalizationRef.current = pending;
    sessionIdRef.current = pending.sessionId;
    const timer = window.setTimeout(() => {
      if (active) void resumeFinalization(pending, () => active);
    }, 0);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [examId, resumeFinalization]);

  const finish = async () => {
    if (submittedRef.current) return;
    submittedRef.current = true;
    const pending = pendingFinalizationRef.current ?? (() => {
      commitElapsed();
      const graded = gradeThemeExam({
        sessionId: sessionIdRef.current,
        themeSlug,
        questions,
        answers,
        passRate,
      });
      const completedAt = new Date().toISOString();
      return {
        version: 1 as const,
        sessionId: sessionIdRef.current,
        source: "summary" as const,
        attempts: graded.questions.map((question) => ({
          questionId: question.questionId,
          questionType: "theme_exam" as const,
          topicId: question.topicId,
          selectedAnswer: question.selected,
          isCorrect: question.isCorrect,
          timeSpentSeconds: timeSpentRef.current[question.questionNumber] ?? null,
          answeredAt: completedAt,
          attemptGroupId: sessionIdRef.current,
        })),
        completion: {
          action: "complete" as const,
          sessionId: sessionIdRef.current,
          completedAt,
          answers: graded.questions.flatMap((question) => question.isUnanswered ? [] : [{
            idempotencyKey: assessmentAnswerIdempotencyKey(
              sessionIdRef.current,
              question.questionId,
            ),
            canonicalQuestionId: question.questionId,
            topicId: question.topicId,
            isCorrect: question.isCorrect,
            answeredAt: completedAt,
          }]),
        },
        baseState: { appState: appState ?? null, examId, themeSlug },
        result: graded,
      };
    })();
    pendingFinalizationRef.current = pending;
    await resumeFinalization(pending);
  };

  const retry = () => {
    submittedRef.current = false;
    setConfirmingUnanswered(false);
    setAnswers({});
    setIndex(0);
    setResult(null);
    setPersistenceError(null);
    setSubmitting(false);
    sessionIdRef.current = "";
    startedAtRef.current = 0;
    pendingFinalizationRef.current = null;
    setPendingFinalization(null);
    setCompletionFrozen(false);
    timeSpentRef.current = {};
    setPhase("intro");
  };

  const retryFinalization = () => {
    const pending = pendingFinalization;
    if (pending !== null) void resumeFinalization(pending);
  };

  // AI理解チェックの結果は補助シグナルとしてだけ残す（合否・Mastery・復習キューは触らない）。
  const recordUnderstanding = (pick: UnderstandingCheckPick, graded: GradeResult, checkedAt: string) => {
    if (!appState) return;
    const level = understandingLevelFor(graded);
    const withSignal = recordUnderstandingSignal(appState.progress, {
      topicId: pick.topicId,
      questionId: pick.question.id,
      themeSlug,
      level,
      missingPoints: graded.missingPoints,
      checkedAt,
    });
    const next: AppState = {
      ...appState,
      progress: recordUnderstandingCheck(withSignal, {
        questionId: pick.question.id,
        themeSlug,
        topicId: pick.topicId,
        level,
        checkedAt,
      }),
    };
    saveAppState(next);
    setAppState(next);
    const userId = getUserId();
    if (userId) void saveProgressToDb(userId, next.progress);
  };

  // --- 開始前 ---------------------------------------------------------------
  if (phase === "intro") {
    return (
      <Card as="section" className="p-5">
        <h2 className="text-base font-bold text-gray-900">{themeTitle}の総まとめ試験</h2>
        <p className="mt-2 text-sm leading-relaxed text-gray-600">
          この章の内容を横断して、本試験に近い形式で{questions.length}問を出題します。
          途中で正誤は表示しません。最後まで解いてから採点します。
        </p>
        <ul className="mt-4 space-y-1.5 text-sm text-gray-700">
          <li>・全{questions.length}問／合格ライン {passRate}%</li>
          <li>・前後の問題へ移動して見直せます</li>
          <li>・組合せ型・計算・資料の読み取りを含みます</li>
        </ul>
        {persistenceError && (
          <p role="alert" className="mt-4 rounded-xl bg-rose-50 px-3 py-2 text-sm font-semibold text-rose-700">
            {persistenceError}
          </p>
        )}
        {persistenceError && pendingFinalization !== null && (
          <button
            type="button"
            onClick={retryFinalization}
            className={buttonClass("secondary", "md", "mt-3 w-full")}
          >
            保存を再試行する
          </button>
        )}
        <button
          type="button"
          onClick={() => void start()}
          disabled={starting || pendingFinalization !== null}
          className={buttonClass("primary", "lg", "mt-5 w-full")}
        >
          {starting ? "準備中…" : "試験を始める"}
        </button>
      </Card>
    );
  }

  // --- 実施中 ---------------------------------------------------------------
  if (phase === "running" && current) {
    const choices = order.get(current.questionNumber) ?? current.choices;
    const selected = answers[current.questionNumber] ?? null;
    const isLast = index === questions.length - 1;

    return (
      <div className="space-y-4">
        {persistenceError && (
          <p role="alert" className="rounded-xl bg-rose-50 px-3 py-2 text-sm font-semibold text-rose-700">
            {persistenceError}
          </p>
        )}
        {persistenceError && pendingFinalization !== null && (
          <button
            type="button"
            onClick={retryFinalization}
            disabled={submitting}
            className={buttonClass("secondary", "md", "w-full")}
          >
            保存を再試行する
          </button>
        )}
        <Card as="section" className="p-4">
          <div className="flex items-center justify-between text-xs text-gray-600">
            <span className="font-semibold text-gray-900">
              問 {current.questionNumber} / {questions.length}
            </span>
            <span>回答済み {answeredCount}問</span>
          </div>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-gray-100">
            <div
              className="h-full rounded-full bg-brand-600 transition-all"
              style={{ width: `${((index + 1) / questions.length) * 100}%` }}
            />
          </div>

          <Exam2027Badge id={current.id} className="mt-4" />
          {/* 資料や選択肢の並びを含む問題文は改行を保つ。 */}
          <p className="mt-4 whitespace-pre-wrap text-sm leading-relaxed text-gray-900">
            {current.prompt}
          </p>

          <ul className="mt-4 space-y-2">
            {choices.map((choice, position) => {
              const isSelected = selected === choice.key;
              return (
                <li key={choice.key}>
                  <button
                    type="button"
                    disabled={submitting || completionFrozen}
                    onClick={() => {
                      if (pendingFinalizationRef.current !== null) return;
                      setAnswers((prev) => ({
                        ...prev,
                        [current.questionNumber]: isSelected ? null : choice.key,
                      }));
                    }}
                    aria-pressed={isSelected}
                    className={[
                      "flex w-full items-start gap-2.5 rounded-lg border px-3 py-2.5 text-left text-sm transition",
                      isSelected
                        ? "border-brand-600 bg-brand-50 text-brand-900"
                        : "border-gray-200 bg-white text-gray-800 hover:bg-gray-50",
                    ].join(" ")}
                  >
                    <span
                      className={[
                        "mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-xs font-bold",
                        isSelected ? "bg-brand-600 text-white" : "bg-gray-100 text-gray-600",
                      ].join(" ")}
                    >
                      {POSITION_LABELS[position]}
                    </span>
                    <span className="whitespace-pre-wrap leading-relaxed">{choice.text}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </Card>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => move(index - 1)}
            disabled={index === 0 || submitting || completionFrozen}
            className={buttonClass("secondary", "md", "flex-1")}
          >
            前へ
          </button>
          {isLast ? (
            <button
              type="button"
              onClick={() => {
                // 押し間違いで白紙のまま採点しないよう、未回答があるときだけ確かめる。
                if (unansweredCount > 0 && pendingFinalizationRef.current === null) {
                  setConfirmingUnanswered(true);
                } else void finish();
              }}
              disabled={submitting}
              className={buttonClass("primary", "md", "flex-1")}
            >
              {submitting ? "保存中…" : "採点する"}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => move(index + 1)}
              disabled={submitting || completionFrozen}
              className={buttonClass("primary", "md", "flex-1")}
            >
              次へ
            </button>
          )}
        </div>

        {unansweredCount > 0 && (confirmingUnanswered && isLast && !submitting && !completionFrozen ? (
          <Card as="section" className="p-4">
            <p role="alert" className="text-sm font-semibold text-gray-900">
              未回答が{unansweredCount}問あります。このまま採点しますか？
            </p>
            <p className="mt-1 text-xs text-gray-600">
              未回答は、点数では不正解になります（習熟度や復習には入りません）。
            </p>
            <div className="mt-3 flex flex-col gap-2 sm:flex-row">
              <button
                type="button"
                onClick={() => move(questions.findIndex((q) => !answers[q.questionNumber]))}
                className={buttonClass("primary", "md", "flex-1")}
              >
                未回答の問題に戻る
              </button>
              <button
                type="button"
                onClick={() => void finish()}
                className={buttonClass("secondary", "md", "flex-1")}
              >
                このまま採点する
              </button>
            </div>
          </Card>
        ) : (
          <p className="text-center text-xs text-gray-500">
            未回答が{unansweredCount}問あります。最後の問題から採点できます。
          </p>
        ))}
      </div>
    );
  }

  // --- 結果 -----------------------------------------------------------------
  if (phase === "result" && result) {
    const needed = correctNeededToPass(result.total, passRate);
    return (
      <div className="space-y-4">
        <Card as="section" className="p-5" aria-labelledby="theme-exam-result-title">
          <p className="text-xs font-semibold text-gray-500">{themeTitle}の総まとめ試験</p>
          <p className="mt-2 text-3xl font-bold tabular-nums text-gray-900">
            {result.correct} / {result.total}
            <span className="ml-1 text-base font-semibold text-gray-600">問正解</span>
          </p>
          <p className="mt-0.5 text-sm tabular-nums text-gray-600">正答率 {result.rate}%</p>
          <div
            className={[
              "mt-4 flex items-center gap-2 rounded-xl px-4 py-3",
              result.passed ? "bg-emerald-50 text-emerald-800" : "bg-accent-50 text-accent-800",
            ].join(" ")}
          >
            <Icon name={result.passed ? "circle-check" : "target"} className="h-6 w-6 shrink-0" />
            <div>
              <p id="theme-exam-result-title" className="text-xl font-bold">
                {result.passed ? "合格！" : "もう一歩"}
              </p>
              <p className="text-sm tabular-nums">
                合格ライン {passRate}%
                {!result.passed && `（${needed}問正解で合格・あと${needed - result.correct}問）`}
              </p>
            </div>
          </div>
          {result.unanswered > 0 && (
            <p className="mt-2 text-xs text-gray-500">未回答 {result.unanswered}問</p>
          )}
        </Card>

        <UnderstandingCheck
          themeSlug={themeSlug}
          progress={appState?.progress}
          onGraded={recordUnderstanding}
        />

        {result.reviewTopics.length > 0 && (
          <Card as="section" className="p-5">
            <h3 className="text-sm font-bold text-gray-900">復習するトピック</h3>
            <p className="mt-1 text-xs text-gray-600">誤答が多い順に並べています。</p>
            <ul className="mt-3 space-y-2">
              {result.reviewTopics.map((t) => (
                <li key={t.topicId}>
                  <Link
                    href={getLessonHref(t.topicId)}
                    className="flex items-center justify-between rounded-lg border border-gray-200 px-3 py-2.5 text-sm text-gray-800 hover:bg-gray-50"
                  >
                    <span>{t.topicTitle}</span>
                    <span className="text-xs font-semibold text-accent-700">
                      {t.incorrectCount}問
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </Card>
        )}

        <Card as="section" className="p-5">
          <h3 className="text-sm font-bold text-gray-900">解答と解説</h3>
          <ol className="mt-3 space-y-4">
            {questions.map((q) => {
              const r = result.questions.find((x) => x.questionId === q.id);
              if (!r) return null;
              const choices = order.get(q.questionNumber) ?? q.choices;
              return (
                <li key={q.id} className="border-t border-gray-100 pt-4 first:border-t-0 first:pt-0">
                  <div className="flex items-center gap-2 text-xs">
                    <span className="font-semibold text-gray-900">問 {q.questionNumber}</span>
                    <span
                      className={
                        r.isCorrect
                          ? "font-bold text-emerald-700"
                          : "font-bold text-accent-700"
                      }
                    >
                      {r.isCorrect ? "正解" : r.isUnanswered ? "未回答" : "不正解"}
                    </span>
                    <Exam2027Badge id={q.id} />
                  </div>
                  <p className="mt-1.5 whitespace-pre-wrap text-sm leading-relaxed text-gray-900">
                    {q.prompt}
                  </p>
                  {/* 解説は「イは…」のように他の選択肢にも触れるので、4つとも見せる。 */}
                  <ul className="mt-2 space-y-1 text-sm">
                    {choices.map((choice, position) => {
                      const isCorrectChoice = choice.key === q.correctChoice;
                      const isSelected = choice.key === r.selected;
                      return (
                        <li
                          key={choice.key}
                          className={[
                            "flex items-start gap-2 leading-relaxed",
                            isCorrectChoice ? "font-semibold text-gray-900" : "text-gray-600",
                          ].join(" ")}
                        >
                          <span className="shrink-0">{POSITION_LABELS[position]}</span>
                          <span className="min-w-0 flex-1 whitespace-pre-wrap">{choice.text}</span>
                          {isCorrectChoice && (
                            <span className="shrink-0 text-xs font-bold leading-relaxed text-emerald-700">正答</span>
                          )}
                          {isSelected && (
                            <span
                              className={[
                                "shrink-0 text-xs font-bold leading-relaxed",
                                isCorrectChoice ? "text-emerald-700" : "text-accent-700",
                              ].join(" ")}
                            >
                              あなたの回答
                            </span>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                  <p className="mt-2 text-sm leading-relaxed text-gray-600">
                    {relabelChoiceReferences(q, q.explanation, (key) => `「${shownLabel(choices, key)}」`)}
                  </p>
                </li>
              );
            })}
          </ol>
        </Card>

        <Card as="section" className="p-5">
          <h3 className="text-base font-bold text-gray-900">
            {result.passed ? "章の学習完了" : "章の学習、おつかれさまでした"}
          </h3>
          <p className="mt-1 text-sm leading-relaxed text-gray-600">
            {result.passed
              ? "総まとめ試験に合格しました。合格の記録は章の一覧に残ります。"
              : "結果は章の一覧に残ります。復習してから、何度でも挑戦できます。"}
          </p>
          <div className="mt-4 flex gap-2">
            <button type="button" onClick={retry} className={buttonClass("secondary", "md", "flex-1")}>
              もう一度解く
            </button>
            <Link
              href={`/learn/${themeSlug}`}
              className={buttonClass("primary", "md", "flex-1")}
              data-exam-id={examId}
            >
              この章へ戻る
            </Link>
          </div>
        </Card>
      </div>
    );
  }

  return null;
}
