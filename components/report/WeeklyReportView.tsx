"use client";

// 週間レポート本体。/progress と同じカードに載せ、4テーマの配色・線・書体にそのまま従う。
// 読み順: 今週の意味 → 数字 → 成長 → 気づき → うまくいかなかったこと → 来週 → モチットより。
// 色トークンは <main> に付けた todayView.module.css の .view から受け取る（使う画面で必ず付ける）。

import Link from "next/link";
import type { ReactNode } from "react";
import type { NextAction, WeeklyReportFacts } from "@/lib/weeklyReportFacts";
import type { NarrativeItem, WeeklyNarrative } from "@/lib/weeklyReportNarrative";
import { useWeeklyNarrative } from "@/lib/useWeeklyNarrative";
import { getLessonHref } from "@/lib/learningCatalog";
import { buttonClass } from "@/components/ui/Button";
import Icon, { type IconName } from "@/components/ui/Icon";
import PageActions from "@/components/ui/PageActions";
import Mochit from "@/components/mochit/Mochit";
import t from "@/components/today/todayView.module.css";
import c from "@/components/progress/progressCompact.module.css";
import styles from "./weeklyReport.module.css";

export default function WeeklyReportView({
  facts,
  savedNarrative,
  studyTime,
  studyTimeNote,
}: {
  facts: WeeklyReportFacts;
  savedNarrative?: WeeklyNarrative;
  /** 保存済みの記録だけが持つ学習時間（表示用の文字列） */
  studyTime?: string;
  studyTimeNote?: string;
}) {
  const { narrative, status } = useWeeklyNarrative(facts, savedNarrative);
  const loading = status === "loading";
  const zero = facts.volume === "none";

  return (
    <article className={styles.columns} aria-label="今週のふりかえり">
      <div className={styles.column}>
        {/* 1. 今週のあなた（意味 → 数字） */}
        <section className={c.card} aria-labelledby="wr-you">
          <div className={c.head}>
            <h2 id="wr-you" className={c.title}>
              今週のあなた
            </h2>
            <time className={c.headMeta} dateTime={facts.period.end}>
              {formatPeriod(facts)}
            </time>
          </div>
          {loading ? (
            <Writing />
          ) : (
            <>
              <p className={styles.headline}>{narrative.headline}</p>
              <p className={styles.lead}>{narrative.summary}</p>
            </>
          )}
          {!zero && <Numbers facts={facts} studyTime={studyTime} studyTimeNote={studyTimeNote} />}
          <WeekDays facts={facts} />
        </section>

        {/* 2. 今週できるようになったこと */}
        {!zero && (
          <ReportCard id="wr-growth" title="今週できるようになったこと">
            {loading ? <Writing /> : <ItemList items={narrative.growth} icon="circle-check" tone="good" />}
          </ReportCard>
        )}

        {/* 3. 気づいたこと（AI） */}
        {!zero && (
          <ReportCard id="wr-insight" title="気づいたこと">
            {loading ? (
              <Writing />
            ) : narrative.insights.length > 0 ? (
              <ItemList items={narrative.insights} icon="lightbulb" tone="ok" />
            ) : (
              <p className={c.note}>
                傾向を読み取るには、まだデータが少ない週でした。来週も解いていくと、得意・苦手のくせが見えてきます。
              </p>
            )}
          </ReportCard>
        )}

        {/* 4. うまくいかなかったこと（課題がない週は書かない） */}
        {!zero && narrative.struggle && (
          <ReportCard id="wr-struggle" title="うまくいかなかったこと">
            {loading ? <Writing /> : <ItemList items={[narrative.struggle]} icon="rotate" tone="weak" />}
          </ReportCard>
        )}
      </div>

      <div className={styles.column}>
        {/* 5. 来週はこれだけ */}
        <NextWeek facts={facts} note={loading ? null : narrative.nextActionNote} zero={zero} />

        {/* 6. モチットより */}
        <section className={c.card} aria-labelledby="wr-mochit">
          <h2 id="wr-mochit" className={c.title}>
            モチットからひとこと
          </h2>
          <div className={styles.mochit}>
            <div className="shrink-0">
              <Mochit size="small" state={zero ? "normal" : "happy"} animation="idle" />
            </div>
            {loading ? <Writing /> : <p className={`${styles.lead} min-w-0 flex-1`}>{narrative.mochit}</p>}
          </div>
          {!loading && (
            <p className={c.footnote}>
              {narrative.source === "ai"
                ? "文章はAIが今週の学習記録をもとに書いています。数字はアプリが集計したものです。"
                : "今週の学習記録から自動でまとめています。"}
            </p>
          )}
        </section>
      </div>
    </article>
  );
}

// ---------------------------------------------------------------------------

const WEEKDAY_FULL = ["日", "月", "火", "水", "木", "金", "土"];

function formatPeriod(facts: WeeklyReportFacts): string {
  const parse = (iso: string) => {
    const [y, m, d] = iso.split("-").map(Number);
    return `${m}/${d}（${WEEKDAY_FULL[new Date(y, m - 1, d).getDay()]}）`;
  };
  return `${parse(facts.period.start)}〜${parse(facts.period.end)}`;
}

/** 生成を待つ間の表示。 */
function Writing() {
  return (
    <p className={styles.writing} role="status">
      モチットがレポートを書いています……
    </p>
  );
}

function ReportCard({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section className={c.card} aria-labelledby={id}>
      <h2 id={id} className={c.title}>
        {title}
      </h2>
      {children}
    </section>
  );
}

function ItemList({
  items,
  icon,
  tone,
}: {
  items: NarrativeItem[];
  icon: IconName;
  tone: "good" | "ok" | "weak";
}) {
  return (
    <ul className={styles.items}>
      {items.map((item) => (
        <li key={item.signalId} className={styles.item} data-tone={tone}>
          <Icon name={icon} className={styles.itemIcon} />
          <div className="min-w-0">
            <p className={styles.itemTitle}>{item.title}</p>
            <p className={styles.itemBody}>{item.body}</p>
          </div>
        </li>
      ))}
    </ul>
  );
}

/** 7日間の解答数。今日を右端に置く。 */
function WeekDays({ facts }: { facts: WeeklyReportFacts }) {
  const days = facts.period.days;
  const max = Math.max(1, ...days.map((d) => d.answered));
  return (
    <ol className={`${c.weeks} ${styles.days}`} aria-label="この7日間の学習記録">
      {days.map((d, i) => {
        const last = i === days.length - 1;
        return (
          <li
            key={d.date}
            className={c.week}
            aria-label={`${d.weekday}曜日 ${d.answered > 0 ? `${d.answered}問` : "記録なし"}`}
          >
            <span className={c.weekValue}>{d.answered > 0 ? d.answered : ""}</span>
            <span className={c.weekTrack}>
              <span
                className={c.weekBar}
                data-this={last || undefined}
                style={{ height: `${(d.answered / max) * 100}%` }}
              />
            </span>
            <span className={c.weekLabel}>{d.weekday}</span>
          </li>
        );
      })}
    </ol>
  );
}

// ---------------------------------------------------------------------------
// 数字。重要な項目だけ・先週比は比較できるときだけ
// ---------------------------------------------------------------------------

type Stat = { label: string; value: string; unit: string; delta?: number | null; deltaUnit?: string };

function Numbers({
  facts,
  studyTime,
  studyTimeNote,
}: {
  facts: WeeklyReportFacts;
  studyTime?: string;
  studyTimeNote?: string;
}) {
  const { totals, lastWeek: lw } = facts;
  const stats: Stat[] = [
    { label: "解いた問題", value: String(totals.answered), unit: "問", delta: lw && totals.answered - lw.answered },
    {
      label: "正答率",
      value: totals.accuracy === null ? "—" : String(totals.accuracy),
      unit: totals.accuracy === null ? "" : "%",
      delta: lw && lw.accuracy !== null && totals.accuracy !== null ? totals.accuracy - lw.accuracy : null,
      deltaUnit: "pt",
    },
    { label: "学習した日", value: String(totals.daysStudied), unit: "/7日", delta: lw && totals.daysStudied - lw.daysStudied },
  ];
  if (studyTime) stats.push({ label: "学習時間", value: studyTime, unit: "" });
  if (facts.firstTry.accuracy !== null)
    stats.push({ label: "はじめての問題", value: String(facts.firstTry.accuracy), unit: "%" });
  if (facts.retry.accuracy !== null)
    stats.push({ label: "解き直した問題", value: String(facts.retry.accuracy), unit: "%" });

  return (
    <div className={c.block}>
      <dl className={`${c.growthStats} ${styles.stats}`} style={{ marginTop: 0 }}>
        {stats.map((s) => (
          <div key={s.label}>
            <dt>{s.label}</dt>
            <dd>
              <span className={c.statNum} style={s.value.length > 4 ? { fontSize: 16 } : undefined}>
                {s.value}
              </span>
              {s.unit}
            </dd>
            {typeof s.delta === "number" && (
              <dd className={c.delta} data-dir={s.delta > 0 ? "up" : s.delta < 0 ? "down" : "flat"}>
                先週比 {s.delta > 0 ? "+" : s.delta < 0 ? "−" : "±"}
                {Math.abs(s.delta)}
                {s.deltaUnit}
              </dd>
            )}
          </div>
        ))}
      </dl>
      {facts.volume === "low" && <p className={c.footnote}>今週は数が少なめなので、正答率などは参考値です。</p>}
      {studyTimeNote && <p className={c.footnote}>{studyTimeNote}</p>}
    </div>
  );
}

// ---------------------------------------------------------------------------
// 来週はこれだけ（既存ロジックが選んだ候補だけを出す）
// ---------------------------------------------------------------------------

const ACTION_LABEL: Record<NextAction["kind"], string> = {
  review: "復習",
  weak: "苦手の解き直し",
  new_topic: "次のレッスン",
  comeback: "軽い復習",
};

function NextWeek({ facts, note, zero }: { facts: WeeklyReportFacts; note: string | null; zero: boolean }) {
  const [primary, secondary] = facts.nextActions;
  return (
    <ReportCard id="wr-next" title={zero ? "まずはここから" : "来週はこれだけ"}>
      {primary ? (
        <>
          <p className="mt-3">
            <span className={c.chip} data-tone={primary.kind === "new_topic" ? "ok" : "weak"}>
              {ACTION_LABEL[primary.kind]}
            </span>
          </p>
          <p className={styles.nextTitle}>
            <span className="min-w-0">{primary.title}</span>
            <span className={`${styles.minutes} ${t.mono}`}>約{primary.estimatedMinutes}分</span>
          </p>
          <p className={c.note}>{note ?? primary.reason}</p>
          {secondary && (
            <p className={c.footnote}>
              余裕があれば：{ACTION_LABEL[secondary.kind]}「{secondary.title}」
            </p>
          )}
        </>
      ) : (
        <p className={c.note}>今日のメニューから、いつもどおり進めましょう。</p>
      )}
    </ReportCard>
  );
}

/** 画面右下のボタン。`.page-body` の最後に置く。 */
export function WeeklyReportActions({ facts }: { facts: WeeklyReportFacts }) {
  const primary = facts.nextActions[0];
  const comeback = primary?.kind === "comeback";
  return (
    <PageActions>
      {facts.volume !== "none" && primary && (
        <Link href="/plan" className={buttonClass("secondary", "lg")}>
          学習計画を見る
        </Link>
      )}
      <Link
        href={
          comeback
            ? getLessonHref(primary.topicId, { from: "today", activity: "review", anchor: "lesson-quiz" })
            : "/today"
        }
        className={buttonClass("primary", "lg")}
      >
        {comeback ? "1問だけ解いてみる" : "今日のメニューへ"}
        <Icon name="arrow-right" className="h-5 w-5 shrink-0" />
      </Link>
    </PageActions>
  );
}
