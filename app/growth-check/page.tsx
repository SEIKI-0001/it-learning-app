"use client";

// 成長確認（踊り場・GF-P0-003）。
//
// 主役は「ここまでの成長」の可視化で、既存の学習・復習履歴から導出する。
// 新しく問題を出すのは、比較材料が足りないときの任意ミニチャレンジだけ。
//
// 守る境界:
//   - 復習を常に優先する。復習キュー・期限切れ・高severity弱点のトピックは
//     ミニチャレンジから除外される（lib/growthChallenge が母集団から外す）。
//   - completeStudySession は呼ばない。XP・バッジ・宝箱・ストリーク・
//     デイリーミッション・CP進行を一切動かさない。
//   - ミニチャレンジの記録は既存の保存経路のみ。初見判定は自前で持たない。
//   - CPごとに1回だけ表示する（表示できた時点で記録する）。

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { AppState, UserAnswer } from "@/types";
import { useAppState } from "@/lib/useAppState";
import { saveAppState } from "@/lib/storage";
import { buildCheckpointGate, getCheckpointProgress } from "@/lib/checkpoints";
import {
  buildGrowthEvidence,
  hasSufficientEvidence,
  markGrowthCheckShown,
  type GrowthEvidence,
} from "@/lib/growthCheck";
import {
  buildGrowthChallenge,
  buildGrowthComparison,
  type GrowthChallengeItem,
  type GrowthComparison,
} from "@/lib/growthChallenge";
import {
  getUserId,
  saveProgressToDb,
  saveQuestionAttemptsForCurrentSession,
  type QuestionAttemptInput,
} from "@/lib/userSession";
import TopicQuiz from "@/components/learn/TopicQuiz";
import GrowthEvidenceList from "@/components/growth/GrowthEvidenceList";
import GrowthComparisonResult from "@/components/growth/GrowthComparisonResult";
import { LoadFailedPanel } from "@/components/LoadingPanel";
import LoadingScreen from "@/components/LoadingScreen";
import { loadExamTopics } from "@/lib/examTopicsLoader";
import { useLoader } from "@/lib/useLoader";
import type { ExamTopic } from "@/types/content";
import PageHeader from "@/components/ui/PageHeader";
import { buttonClass } from "@/components/ui/Button";
import Icon from "@/components/ui/Icon";

/** 成長確認の表示内容。evidence も challenge も空なら「比較材料なし」。 */
export type GrowthCheckView = {
  evidence: GrowthEvidence[];
  challenge: GrowthChallengeItem[];
};

/**
 * 表示内容を組み立てる（純関数）。
 * 材料が十分なら出題しない。足りないときだけ任意ミニチャレンジを添える。
 */
function buildEvidence(state: AppState): GrowthEvidence[] {
  const gate = buildCheckpointGate(state, getCheckpointProgress(state).currentCheckpointId);
  return buildGrowthEvidence({ state, gate });
}

function buildGrowthCheckView(
  state: AppState,
  evidence: GrowthEvidence[],
  topics: ExamTopic[],
): GrowthCheckView {
  const challenge = hasSufficientEvidence(evidence) ? [] : buildGrowthChallenge({ state, topics });
  return { evidence, challenge };
}

const NO_TOPICS: ExamTopic[] = [];

export default function GrowthCheckPage() {
  const router = useRouter();
  const [state, setState] = useAppState();
  const [comparison, setComparison] = useState<GrowthComparison | null>(null);
  const [challengeStarted, setChallengeStarted] = useState(false);
  const shownRecordedRef = useRef(false);

  useEffect(() => {
    if (state === null) router.replace("/onboarding");
  }, [router, state]);

  // 表示内容は AppState が読めた最初の1回だけ確定させ、以後は入れ替えない
  // （閲覧中に出題が差し替わらないようにする）。
  //
  // useState の初期化関数で組み立ててはいけない。useAppState は必ず undefined から
  // 始まり effect で値を入れるため、初期化関数が走る初回レンダーでは state が無く、
  // null が「二度と再計算されない初期値」として固定されてしまう（永久 Loading）。
  // AppState が読めたら組み立てる。依存は「読めたかどうか」だけにして、閲覧中に
  // state が更新されても（表示済みの記録など）出題が入れ替わらないようにする。
  const loaded = state !== undefined && state !== null;
  const evidenceAtLoad = useMemo(
    () => (state ? buildEvidence(state) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [loaded],
  );
  // 出題の候補（材料が足りず、まちがえた記録がある）があるときだけ、確認問題を読み込む。
  const needsChallenge = useMemo(
    () =>
      evidenceAtLoad !== null &&
      !hasSufficientEvidence(evidenceAtLoad) &&
      (state?.answers ?? []).some((answer) => !answer.isCorrect),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [evidenceAtLoad],
  );
  const examTopics = useLoader(needsChallenge ? "exam-topics" : null, loadExamTopics);
  const topics = needsChallenge ? examTopics.data : NO_TOPICS;
  const view = useMemo<GrowthCheckView | null>(
    () =>
      state && evidenceAtLoad && topics
        ? buildGrowthCheckView(state, evidenceAtLoad, topics)
        : null,
    // state を依存に入れない意図的な選択。入れると閲覧中の state 更新で
    // ミニ確認の問題が差し替わり、解答途中の内容が失われる。
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [loaded, evidenceAtLoad, topics],
  );

  // 実際に成長確認を見せられたCPだけを「表示済み」にする
  // （/today にカードが出ただけでは消費させない）。
  useEffect(() => {
    if (!state || !view || shownRecordedRef.current) return;
    if (view.evidence.length === 0 && view.challenge.length === 0) return;
    shownRecordedRef.current = true;

    const checkpointId = getCheckpointProgress(state).currentCheckpointId;
    const next = markGrowthCheckShown(state, checkpointId);
    if (next === state) return;
    saveAppState(next);
    setState(next);
    const userId = getUserId();
    if (userId) saveProgressToDb(userId, next.progress);
  }, [setState, state, view]);

  // 読み込み中（state 未確定 or 確定直後で view 組み立て前）。
  // 「比較データなし」は view が確定したうえで evidence/challenge が空の状態であり、
  // ここではなく下の空表示で扱う。
  if (examTopics.failed) {
    return (
      <main className="page-body py-10">
        <LoadFailedPanel onRetry={examTopics.retry} />
      </main>
    );
  }
  if (state === undefined || state === null || view === null) return <LoadingScreen />;

  const { evidence, challenge } = view;

  async function handleComplete(answers: UserAnswer[]) {
    const topicByQuestionId = new Map(challenge.map((item) => [item.questionId, item.topicId]));
    const tagged: UserAnswer[] = answers.map((answer) => ({
      ...answer,
      topicId: topicByQuestionId.get(answer.questionId) ?? answer.topicId,
    }));

    // 比較結果は保存の成否に依らず先に見せる（体験を止めない）。
    setComparison(buildGrowthComparison(challenge, tagged));

    const attempts: QuestionAttemptInput[] = tagged.map((answer) => ({
      questionId: answer.questionId,
      questionType: "topic_quiz",
      topicId: topicByQuestionId.get(answer.questionId) ?? answer.topicId ?? "",
      selectedAnswer: answer.selectedChoice ?? null,
      isCorrect: answer.isCorrect,
      answeredAt: answer.answeredAt,
      timeSpentSeconds: answer.timeSpentSeconds ?? null,
    }));
    // 既存の保存経路をそのまま通す。初見判定(is_first_attempt)はサーバー側で
    // 原子的に決まるため、既出問題がここで初見に戻ることはない。
    try {
      await saveQuestionAttemptsForCurrentSession(attempts, state!.answers);
    } catch {
      // 記録に失敗しても成長確認の体験自体は成立させる。
    }
  }

  // 比較材料が何も無い場合。
  if (evidence.length === 0 && challenge.length === 0) {
    return (
      <main>
        <PageHeader
          back={{ href: "/today", label: "今日の学習へ" }}
          title="ここまでの成長"
          description="これまでの学習記録から、以前と現在をくらべます。"
        />
        <div className="page-body py-6">
          <div className="rounded-xl border border-gray-200 bg-white p-6 text-center">
            <Icon name="clock" className="mx-auto h-7 w-7 text-gray-400" />
            <p className="mt-3 text-base font-semibold text-gray-900">
              まだ比べられる記録がありません
            </p>
            <p className="mt-1 text-sm leading-relaxed text-gray-500">
              学習と復習を続けると、当時との違いをここに出せるようになります。
            </p>
            <Link href="/today" className={buttonClass("primary", "lg", "mt-4")}>
              今日の学習へ
            </Link>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main>
      <PageHeader
        back={{ href: "/today", label: "今日の学習へ" }}
        title="ここまでの成長"
        description="これまでの学習記録から、以前と現在をくらべます。"
      />
      <div className="page-body space-y-6 py-6">
        <GrowthEvidenceList evidence={evidence} />

        {comparison && <GrowthComparisonResult comparison={comparison} />}

        {/* 材料が足りないときだけの任意ミニチャレンジ。スキップを同格に置く。 */}
        {challenge.length > 0 && !comparison && (
          <section aria-labelledby="growth-challenge-heading">
            <h2 id="growth-challenge-heading" className="text-base font-semibold text-gray-900">
              もう少し確かめる
            </h2>
            <p className="mt-1 text-sm leading-relaxed text-gray-600">
              以前つまずいた{challenge.length}問です。任意なので、スキップしても構いません。
            </p>
            {challengeStarted ? (
              <div className="mt-4">
                <TopicQuiz
                  topicId={challenge[0].topicId}
                  topicIdForQuestion={(question) =>
                    challenge.find((item) => item.questionId === question.id)?.topicId ??
                    challenge[0].topicId
                  }
                  questions={challenge.map((item) => item.question)}
                  onComplete={handleComplete}
                  completeLabel="結果をみる"
                />
              </div>
            ) : (
              <div className="mt-4 flex flex-col gap-2">
                <button
                  type="button"
                  onClick={() => setChallengeStarted(true)}
                  className={buttonClass("primary", "lg")}
                >
                  {challenge.length}問を解いてみる
                </button>
                <Link href="/today" className={buttonClass("secondary", "lg")}>
                  スキップして今日の学習へ
                </Link>
              </div>
            )}
          </section>
        )}

        {(comparison || challenge.length === 0) && (
          <div className="flex flex-col gap-2">
            <Link href="/today" className={buttonClass("primary", "lg")}>
              今日の学習に戻る
            </Link>
            <Link href="/review" className={buttonClass("secondary", "lg")}>
              復習リストを見る
            </Link>
          </div>
        )}

        <p className="text-center text-xs leading-relaxed text-gray-500">
          成長確認は記録をふりかえる機能です。
          チェックポイントの達成条件は、通常の学習と復習で進みます。
        </p>
      </div>
    </main>
  );
}
