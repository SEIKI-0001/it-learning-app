"use client";

// /progress のダッシュボード。学習者が知りたい順に4つの問いへ答える:
//   1. 合格できそうか（HeroCard: 合格準備度・判定の確かさ・次にやること）
//   2. 試験日に間に合うか（RoadCard: 試験日・ペース・CP の道のりと残りの条件）
//   3. どこを直せばよいか（StatusCard: 分野・苦手・トピックの到達度・教材の進み）
//   4. 続けられているか（GrowthCard: 今週と先週の同じ時点・週ごとの量・理解したトピック）
// 判定・数値は既存のロジックから受け取り、ここでは見せ方だけを決める。

import { useState, type ReactNode } from "react";
import Link from "next/link";
import Icon from "@/components/ui/Icon";
import { badgeActionHref } from "@/components/badges/BadgeList";
import { STAGE_LABELS, type CheckpointDetail } from "@/lib/checkpointDetail";
import {
  READINESS_BAND_STEPS,
  readinessBandLabel,
  readinessOutlook,
} from "@/lib/examReadiness/presentation";
import { getLessonHref } from "@/lib/learningCatalog";
import type { CheckpointStage } from "@/lib/checkpoints";
import type { WeekBucket, WeekToDate } from "@/lib/progressGrowth";
import type { NextAction } from "@/lib/progressNextAction";
import type { ReferenceReadingOverview } from "@/lib/referenceBook";
import type { CheckpointDef, CheckpointId } from "@/types/checkpoint";
import type { ExamReadinessResult, ReadinessBand, ReadinessFieldScore } from "@/types/examReadiness";
import type { IntegratedLearningStatus } from "@/types/integratedStatus";
import { ReadingDetailBody } from "./ProgressDetailCards";
import t from "@/components/today/todayView.module.css";
import c from "./progressCompact.module.css";

type Tone = "good" | "ok" | "weak" | "none";

const BAND_TONES: Record<ReadinessBand, Tone> = {
  measuring: "none",
  needs_work: "weak",
  approaching: "ok",
  ready: "good",
  stable: "good",
};

/** 分野の状態。回答が少ない分野は、点数があっても得意・要強化と言い切らない。 */
function fieldTone(field: ReadinessFieldScore): { tone: Tone; label: string } {
  if (field.score === null) return { tone: "none", label: "未判定" };
  if (!field.scoreGate.evaluated) return { tone: "none", label: "回答不足" };
  if (field.score >= 75) return { tone: "good", label: "得意" };
  if (field.score >= 60) return { tone: "ok", label: "まずまず" };
  return { tone: "weak", label: "要強化" };
}

function monthDay(isoDate: string): string {
  const [, m, d] = isoDate.split("-").map(Number);
  return `${m}/${d}`;
}

function Delta({ value, unit = "" }: { value: number | null; unit?: string }) {
  if (value === null) return null;
  const sign = value > 0 ? "+" : value < 0 ? "−" : "±";
  return (
    <span className={c.delta} data-dir={value > 0 ? "up" : value < 0 ? "down" : "flat"}>
      先週比 {sign}
      {Math.abs(value)}
      {unit}
    </span>
  );
}

// ───────────────────────── 1. 合格できそうか ─────────────────────────

export function HeroCard({
  dateLabel,
  readiness,
  loading,
  weekDelta,
  series,
  nextAction,
  className,
}: {
  dateLabel: string;
  readiness: ExamReadinessResult | null;
  /** 判定をまだ一度も受け取っていない（「判定前」と言い切らない） */
  loading: boolean;
  weekDelta: number | null;
  series: { date: string; value: number }[];
  nextAction: NextAction | null;
  className?: string;
}) {
  const score = readiness?.score ?? null;
  const outlook = readinessOutlook(readiness);
  const provisional = outlook.state === "provisional";

  return (
    <section className={`${c.card} ${c.hero} ${className ?? ""}`} aria-labelledby="hero-heading">
      <div data-guide="progress-readiness">
        <div className={c.head}>
          <h2 id="hero-heading" className={c.title}>
            合格準備度
          </h2>
          <span className={c.headMeta}>{dateLabel}</span>
        </div>

        {score === null || readiness === null ? (
          <div className={c.pending}>
            <p className={c.scorePending}>{loading ? "読み込み中" : "判定前"}</p>
            {!loading && <p className={c.note}>問題に答えると、100点満点で判定が始まります</p>}
          </div>
        ) : (
          <>
            <div className={c.heroRow}>
              <div>
                <p className={c.score}>
                  <span className={t.mono}>{score}</span>
                  <span className={c.scoreUnit}>/100</span>
                </p>
                <p className={c.scoreMeta}>
                  <span className={c.chip} data-tone={BAND_TONES[readiness.band]}>
                    {provisional ? "仮の点数" : readinessBandLabel(readiness.band)}
                  </span>
                  <Delta value={weekDelta} />
                </p>
              </div>
              {series.length >= 2 && <Trend series={series} />}
            </div>

            <div className={c.gauge}>
              <div className={c.gaugeTrack} aria-hidden>
                <span className={c.gaugeFill} data-provisional={provisional || undefined} style={{ width: `${score}%` }} />
                {READINESS_BAND_STEPS.map((step) => (
                  <span key={step.from} className={c.gaugeTick} style={{ left: `${step.from}%` }} />
                ))}
              </div>
              <div className={c.gaugeScale} aria-hidden>
                {READINESS_BAND_STEPS.map((step) => (
                  <span key={step.from} style={{ left: `${step.from}%` }}>
                    {step.from}
                  </span>
                ))}
              </div>
              {outlook.note && <p className={c.note}>{outlook.note}</p>}
            </div>

            {outlook.shortages.length > 0 && (
              <div className={c.shortage}>
                <h3 className={c.subhead}>判定に足りないもの</h3>
                <ul className={c.meters}>
                  {outlook.shortages.slice(0, 3).map((item) => (
                    <li key={item.id} className={c.meter}>
                      <span>{item.label}</span>
                      <span className={c.bar} aria-hidden>
                        <span style={{ width: `${item.percent}%` }} />
                      </span>
                      <span className={`${t.mono} ${c.meterValue}`}>{item.value}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </>
        )}
      </div>

      {nextAction ? (
        <Link href={nextAction.href} className={c.next}>
          <span className={c.nextBody}>
            <span className={c.nextLabel}>次にやること</span>
            <span className={c.nextTitle}>{nextAction.label}</span>
            {nextAction.sub && <span className={c.nextSub}>{nextAction.sub}</span>}
          </span>
          <Icon name="chevron-right" className={c.nextChev} />
        </Link>
      ) : (
        <div className={c.nextPlaceholder} aria-hidden />
      )}
    </section>
  );
}

/** 合格準備度の推移（1系列なので凡例なし。始まりの点を文字で添える）。 */
function Trend({ series }: { series: { date: string; value: number }[] }) {
  const w = 140;
  const h = 40;
  const values = series.map((point) => point.value);
  // 変化が見える縦幅にする（ただし最低20点幅。小さな揺れを大げさにしない）
  const lo = Math.min(...values);
  const hi = Math.max(...values);
  const pad = Math.max(0, 20 - (hi - lo)) / 2;
  const min = Math.max(0, lo - pad);
  const max = Math.min(100, hi + pad);
  // 記録の無い日があるので、横は件数でなく日付で取る
  const times = series.map((point) => new Date(`${point.date}T00:00:00`).getTime());
  const last = values.length - 1;
  const span = times[last] - times[0] || 1;
  const x = (i: number) => ((times[i] - times[0]) / span) * (w - 10) + 5;
  const y = (v: number) => h - 5 - ((v - min) / (max - min || 1)) * (h - 10);
  const d = values.map((v, i) => `${i === 0 ? "M" : "L"}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(" ");
  return (
    <figure className={c.trend}>
      <svg viewBox={`0 0 ${w} ${h}`} aria-hidden>
        <path d={d} fill="none" />
        <circle cx={x(last)} cy={y(values[last])} r={4} />
      </svg>
      <figcaption>
        {monthDay(series[0].date)}は <span className={t.mono}>{values[0]}</span>点
      </figcaption>
    </figure>
  );
}

// ───────────────────────── 2. 間に合うか ─────────────────────────

export type PaceView = { label: string; note: string; tone: "good" | "neutral" | "warn" };

export function RoadCard({
  checkpoints,
  stages,
  detail,
  exam,
  pace,
  proposalHref,
  onSelectCheckpoint,
  className,
}: {
  checkpoints: CheckpointDef[];
  stages: Record<CheckpointId, CheckpointStage>;
  /** いま挑戦中の CP の完了条件（lib/checkpointDetail） */
  detail: CheckpointDetail;
  /** daysLeft は試験日が未設定・過ぎたとき null */
  exam: { daysLeft: number | null; date: string | null };
  pace: PaceView;
  proposalHref: string | null;
  onSelectCheckpoint: (id: CheckpointId) => void;
  className?: string;
}) {
  const { checkpoint, gate } = detail;
  const allCleared = checkpoints.every((cp) => stages[cp.id] === "cleared");
  const examReady = gate.finalExamUnlocked && !gate.finalExamPassed;

  // CP達成条件（必須バッジ）と、それ以外のゲート条件（直近正答率など）を1つの一覧にする。
  // 後者を省くと「条件はそろったのに突破試験が開かない」理由が分からなくなる。
  // 分野の条件だけは達成条件とほぼ重なるので、達成条件がそろっても残っているときだけ出す。
  const badgesMet = detail.requiredBadges.every((row) => row.earned);
  const rows = [
    ...detail.requiredBadges.map(({ def, earned, conditionMet, gaps }) => ({
      id: def.id,
      label: def.conditionLabel,
      done: earned,
      // 複数の数値が要る条件は件数だけにし、内訳は CP の詳細シートに任せる
      status: conditionMet ? "次の学習で達成" : gaps.length > 1 ? `あと${gaps.length}項目` : gaps[0] ?? "",
      href: badgeActionHref(def),
    })),
    ...detail.conditions
      .filter(
        (condition) =>
          condition.id === "setup" ||
          condition.id === "recentAccuracy" ||
          (condition.id === "fieldCoverage" && badgesMet && !condition.met),
      )
      .map((condition) => ({
        id: condition.id as string,
        label: condition.label,
        done: condition.met,
        status: condition.detail ?? "",
        href: condition.id === "setup" ? "/settings" : "/today",
      })),
  ].sort((a, b) => Number(a.done) - Number(b.done));
  const doneCount = rows.filter((row) => row.done).length;

  return (
    <section id="gate" className={`${c.card} ${className ?? ""}`} aria-labelledby="road-heading">
      <div className={c.head}>
        <h2 id="road-heading" className={c.title}>
          試験日までの道のり
        </h2>
      </div>

      <div className={c.schedule} data-guide="progress-kpis">
        {exam.daysLeft === null ? (
          <p className={c.days}>
            <Link href="/settings" className={c.inlineLink}>
              試験日を決める
            </Link>
          </p>
        ) : (
          <p className={c.days}>
            あと<span className={c.daysNum}>{exam.daysLeft}</span>日
          </p>
        )}
        <div className={c.pace}>
          <p className={c.paceWord} data-tone={pace.tone}>
            {pace.label}
          </p>
          <p className={c.paceNote}>
            {pace.note}
            {proposalHref && (
              <Link href={proposalHref} className={c.inlineLink}>
                立て直し案を見る
              </Link>
            )}
          </p>
        </div>
      </div>

      <ol
        className={c.road}
        data-guide="progress-road"
        style={{ gridTemplateColumns: `repeat(${checkpoints.length + 1}, minmax(0, 1fr))` }}
      >
        {checkpoints.map((cp) => {
          const stage = stages[cp.id];
          const state = stage === "cleared" ? "done" : stage === "current" ? "now" : "next";
          return (
            <li key={cp.id} className={c.stop} data-state={state}>
              <button
                type="button"
                className={c.stopButton}
                onClick={() => onSelectCheckpoint(cp.id)}
                aria-label={`CP${cp.order}「${cp.title}」（${STAGE_LABELS[stage]}）の完了条件を見る`}
                aria-haspopup="dialog"
              >
                <span className={c.dot} aria-hidden />
                <span className={c.stopCode}>CP{cp.order}</span>
              </button>
            </li>
          );
        })}
        <li className={c.stop} data-state="exam">
          <span className={c.stopButton}>
            <span className={c.dot} aria-hidden />
            <span className={c.stopCode}>{exam.date ? monthDay(exam.date) : "試験"}</span>
          </span>
        </li>
      </ol>

      <div className={c.goal} data-guide="progress-gate">
        <h3 className={c.goalTitle}>
          {allCleared ? (
            "すべてのCPを突破しました"
          ) : (
            <>
              <span className={c.goalCode}>CP{checkpoint.order}</span>
              {checkpoint.title}
            </>
          )}
        </h3>
        {!allCleared && rows.length > 0 && (
          <span className={c.headMeta}>
            条件 <span className={t.mono}>{`${doneCount}/${rows.length}`}</span>
          </span>
        )}
      </div>
      {!allCleared && examReady && (
        <p className={c.roadReady}>条件がそろいました。突破試験に挑戦できます。</p>
      )}
      {!allCleared && !examReady && (
        <ul className={c.todo}>
          {rows.map((row) => (
            <li key={row.id}>
              {row.done ? (
                <span className={c.todoRow} data-done>
                  <span className={c.check} aria-hidden />
                  <span>{row.label}</span>
                  <span className={c.todoSub}>達成</span>
                </span>
              ) : (
                <Link href={row.href} className={c.todoRow}>
                  <span className={c.check} aria-hidden />
                  <span>{row.label}</span>
                  <span className={c.todoSub}>{row.status}</span>
                </Link>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

// ───────────────────────── 3. どこを直すか ─────────────────────────

export function StatusCard({
  readiness,
  status,
  totalTopicCount,
  reading,
  bookTitle,
  className,
}: {
  readiness: ExamReadinessResult | null;
  status: IntegratedLearningStatus | null;
  totalTopicCount: number;
  reading: ReferenceReadingOverview | null;
  bookTitle: string | null;
  className?: string;
}) {
  const [bookOpen, setBookOpen] = useState(false);
  const fields = readiness?.score != null ? readiness.fields : null;

  const examReady = status?.examReadyTopicCount ?? 0;
  const basicOnly = status ? Math.max(0, status.basicUnderstoodTopicCount - examReady) : 0;
  const needsWork = status ? status.reviewNeededTopicCount + status.weakTopicCount : 0;
  const notStarted = Math.max(0, totalTopicCount - examReady - basicOnly - needsWork);
  const share = (n: number) => `${totalTopicCount > 0 ? (n / totalTopicCount) * 100 : 0}%`;
  const weak = status?.weakTopics.slice(0, 3) ?? [];
  const bookPercent = reading ? Math.round(reading.progress.ratio * 100) : 0;
  const nextChapter = reading?.chapters.find((ch) => ch.id === reading.nextChapterId) ?? null;

  return (
    <section className={`${c.card} ${className ?? ""}`} aria-labelledby="status-heading">
      <div className={c.head}>
        <h2 id="status-heading" className={c.title}>
          得意と苦手
        </h2>
      </div>

      {fields && (
        <div data-guide="progress-breakdown">
          <ul className={c.fields}>
            {fields.map((field) => {
              const tone = fieldTone(field);
              return (
                <li key={field.fieldId} className={c.field}>
                  <span>{field.label}</span>
                  <span className={c.bar} data-tone={tone.tone} aria-hidden>
                    <span style={{ width: `${field.score ?? 0}%` }} />
                  </span>
                  <span className={`${t.mono} ${c.meterValue}`}>{field.score ?? "—"}</span>
                  <span className={c.chip} data-tone={tone.tone}>
                    {tone.label}
                  </span>
                </li>
              );
            })}
          </ul>
          <p className={c.footnote}>現行試験（2027年3月まで）の3分野での目安です。</p>
        </div>
      )}

      {weak.length > 0 && (
        <div className={c.block}>
          <div className={c.blockHead}>
            <h3 className={c.subhead}>復習したいトピック</h3>
            {needsWork > weak.length && (
              <Link href="/review" className={c.inlineLink}>
                全{needsWork}件を見る
              </Link>
            )}
          </div>
          <ul className={c.weakList}>
            {weak.map((topic) => (
              <li key={topic.topicId}>
                <Link
                  href={getLessonHref(topic.topicId, {
                    from: "progress",
                    activity: "review",
                    anchor: "lesson-quiz",
                  })}
                  className={c.weakRow}
                >
                  <span className={c.chip} data-tone={topic.stage === "weak" ? "weak" : "none"}>
                    {topic.stage === "weak" ? "苦手" : "要復習"}
                  </span>
                  <span className={c.weakTitle}>{topic.title}</span>
                  <Icon name="chevron-right" className={c.chev} />
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className={c.block}>
        <div className={c.blockHead}>
          <h3 className={c.subhead}>トピックの到達度</h3>
          <span className={c.headMeta}>
            全<span className={t.mono}>{totalTopicCount}</span>
          </span>
        </div>
        {status ? (
          <>
            <div className={c.stack} aria-hidden>
              <span data-tone="good" style={{ width: share(examReady) }} />
              <span data-tone="ok" style={{ width: share(basicOnly) }} />
              <span data-tone="weak" style={{ width: share(needsWork) }} />
            </div>
            <ul className={c.legend}>
              <li data-tone="good">
                本番対応OK<b>{examReady}</b>
              </li>
              <li data-tone="ok">
                基礎理解<b>{basicOnly}</b>
              </li>
              <li data-tone="weak">
                要復習・苦手<b>{needsWork}</b>
              </li>
              <li data-tone="none">
                学習中・これから<b>{notStarted}</b>
              </li>
            </ul>
          </>
        ) : (
          <p className={c.note}>確認問題に答えると、トピックごとの到達度が出ます。</p>
        )}
      </div>

      {(status || (reading && bookTitle)) && (
        <div className={c.block}>
          <h3 className={c.subhead}>教材の進み</h3>
          {reading && bookTitle && (
            <>
              <button
                type="button"
                className={c.material}
                aria-expanded={bookOpen}
                aria-controls="book-detail"
                onClick={() => setBookOpen((v) => !v)}
              >
                <span>参考書</span>
                <span className={c.bar} aria-hidden>
                  <span style={{ width: `${bookPercent}%` }} />
                </span>
                <span className={`${t.mono} ${c.meterValue}`}>{bookPercent}%</span>
                <Icon name="chevron-down" className={`${c.chev} ${bookOpen ? c.chevOpen : ""}`} />
              </button>
              {!bookOpen && nextChapter && <p className={c.materialNote}>次に読む {nextChapter.title}</p>}
              {bookOpen && (
                <div id="book-detail" className={c.bookDetail}>
                  <ReadingDetailBody bookTitle={bookTitle} overview={reading} />
                </div>
              )}
            </>
          )}
          {status && (
            <Link href="/glossary" className={c.material}>
              <span>覚えた単語</span>
              <span className={c.bar} aria-hidden>
                <span style={{ width: `${status.flashcardMasteryRate}%` }} />
              </span>
              <span className={`${t.mono} ${c.meterValue}`}>{Math.round(status.flashcardMasteryRate)}%</span>
              <Icon name="chevron-right" className={c.chev} />
            </Link>
          )}
        </div>
      )}
    </section>
  );
}

// ───────────────────────── 4. 続けられているか ─────────────────────────

export function GrowthCard({
  weeks,
  current,
  streak,
  longestStreak,
  understoodGrowth,
  milestone,
  days,
  className,
}: {
  weeks: WeekBucket[];
  /** 今週（いままで）と、先週の同じ時点との差 */
  current: WeekToDate;
  streak: number;
  longestStreak: number;
  understoodGrowth: { delta: number; since: string } | null;
  /** 次の区切り（理解したトピック数の10刻み）。判定前は null */
  milestone: { target: number; remaining: number } | null;
  /** 開くと出す日ごとの記録 */
  days: ReactNode;
  className?: string;
}) {
  const [daysOpen, setDaysOpen] = useState(false);
  const maxAnswers = Math.max(1, ...weeks.map((w) => w.answers));
  const previousBest = Math.max(0, ...weeks.slice(0, -1).map((w) => w.answers));
  const bestWeek = previousBest > 0 && current.answers > previousBest;
  const total = weeks.reduce((s, w) => s + w.answers, 0);
  // 1週分しか無いグラフは比べるものが無いので出さない
  const showWeeks = weeks.filter((w) => w.answers > 0).length >= 2;

  return (
    <section className={`${c.card} ${className ?? ""}`} aria-labelledby="growth-heading">
      <div className={c.head}>
        <h2 id="growth-heading" className={c.title}>
          学習の積み重ね
        </h2>
        {bestWeek && (
          <span className={c.chip} data-tone="good">
            直近8週で最多
          </span>
        )}
      </div>

      <dl className={c.growthStats}>
        <div>
          <dt>今週解いた問題</dt>
          <dd>
            <span className={c.statNum}>{current.answers}</span>問
          </dd>
          <Delta value={current.answersDelta} />
        </div>
        <div>
          <dt>今週の正答率</dt>
          <dd>
            {current.accuracy === null ? (
              "—"
            ) : (
              <>
                <span className={c.statNum}>{current.accuracy}</span>%
              </>
            )}
          </dd>
          <Delta value={current.accuracyDelta} unit="pt" />
        </div>
        <div>
          <dt>連続学習</dt>
          <dd>
            <span className={c.statNum}>{streak}</span>日
          </dd>
          <span className={c.deltaMuted}>最長 {longestStreak}日</span>
        </div>
      </dl>
      {(current.answersDelta !== null || current.accuracyDelta !== null) && (
        <p className={c.footnote}>先週比は、先週の同じ曜日・時刻までとの差です。</p>
      )}

      {showWeeks && (
        <div className={c.weeks} role="img" aria-label={`直近8週の解いた問題 合計${total}問`}>
          {weeks.map((week, i) => {
            const isThis = i === weeks.length - 1;
            return (
              <div
                key={week.start}
                className={c.week}
                title={`${monthDay(week.start)}の週 ${week.answers}問${week.accuracy !== null ? `・正答率${week.accuracy}%` : ""}`}
              >
                <span className={c.weekValue}>{isThis || week.answers === maxAnswers ? week.answers : ""}</span>
                <span className={c.weekTrack}>
                  <span
                    className={c.weekBar}
                    data-this={isThis || undefined}
                    style={{ height: `${week.answers > 0 ? Math.max(6, (week.answers / maxAnswers) * 100) : 0}%` }}
                  />
                </span>
                <span className={c.weekLabel}>{isThis ? "今週" : i === 0 ? monthDay(week.start) : ""}</span>
              </div>
            );
          })}
        </div>
      )}

      {((understoodGrowth && understoodGrowth.delta > 0) || milestone) && (
        <ul className={c.wins}>
          {understoodGrowth && understoodGrowth.delta > 0 && (
            <li>
              {monthDay(understoodGrowth.since)}から、理解したトピックが
              <b className={t.mono}> +{understoodGrowth.delta}</b>
            </li>
          )}
          {milestone && (
            <li>
              あと<b className={t.mono}> {milestone.remaining} </b>トピックで、理解したトピックが{milestone.target}に
            </li>
          )}
        </ul>
      )}

      {total > 0 && (
        <button
          type="button"
          className={c.moreButton}
          aria-expanded={daysOpen}
          onClick={() => setDaysOpen((v) => !v)}
        >
          {daysOpen ? "日ごとの記録を閉じる" : "日ごとの記録を見る"}
          <Icon name="chevron-down" className={`${c.chev} ${daysOpen ? c.chevOpen : ""}`} />
        </button>
      )}
      {daysOpen && <div className={c.daysDetail}>{days}</div>}
    </section>
  );
}

// ───────────────────────── くわしく見る ─────────────────────────

export function LinkRow({
  links,
  className,
}: {
  links: { id: string; title: string; meta?: string; href: string }[];
  className?: string;
}) {
  return (
    <nav className={`${c.links} ${className ?? ""}`} aria-label="くわしく見る" data-guide="progress-links">
      {links.map((link) => (
        <Link key={link.id} href={link.href} className={c.link}>
          <span>{link.title}</span>
          {link.meta && <span className={c.linkMeta}>{link.meta}</span>}
          <Icon name="chevron-right" className={c.chev} />
        </Link>
      ))}
    </nav>
  );
}
