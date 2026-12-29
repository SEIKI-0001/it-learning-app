"use client";

// /today のヒーロー。「あと何分で今日のぶんが終わるか」と、分の定規で今日の予定を示す。
// 区間の長さ＝所要時間、塗り＝完了。学習量（おまかせ／5／15／30分）もここで選ぶ。
// 試験日から逆算したペース（今日の量で間に合うか）は1行だけここに出す。
// 合格準備度・ストリークなどの進捗情報は /progress に任せる。

import type { ReactNode } from "react";
import Link from "next/link";
import { examDateNotice } from "@/lib/examReform";
import { STUDY_AMOUNT_OPTIONS, type StudyAmountOption } from "@/lib/studyAmount";
import MochitGuide from "@/components/mochit/MochitGuide";
import type { PaceBudget } from "@/types/checkpoint";
import type { TodaySlot } from "./todaySlots";
import s from "./todayView.module.css";

export default function TodayHero({
  dateLabel,
  slots,
  selectedMinutes,
  defaultMinutes,
  onSelectMinutes,
  onClearMinutes,
  pace,
  provisionalExam,
  examDate,
  start,
}: {
  dateLabel: string;
  slots: TodaySlot[];
  /** 選択中の学習量。おまかせなら null。 */
  selectedMinutes: number | null;
  /** おまかせのときに使われる分量。 */
  defaultMinutes: number;
  onSelectMinutes: (minutes: StudyAmountOption) => void;
  onClearMinutes: () => void;
  /** 今日の逆算ペース。試験日が無ければ null。 */
  pace: PaceBudget | null;
  /** 試験日が仮（「未定」を選んだ人。選んだ日の3か月後）。 */
  provisionalExam: boolean;
  /** 試験日（"YYYY-MM-DD"）。新制度の試験になる日と休止期間の日には、1行の注記を添える。 */
  examDate?: string;
  /** 次にやる1件への入口（配色「モチット」で見出しの中に出す）。 */
  start?: { href: string; label: string } | null;
}) {
  const examNotice = examDateNotice(examDate);
  const newScheme = examNotice === "new-scheme";
  const total = slots.reduce((sum, slot) => sum + slot.minutes, 0);
  const doneSlots = slots.filter((slot) => slot.state === "done");
  const doneMinutes = doneSlots.reduce((sum, slot) => sum + slot.minutes, 0);
  const remaining = total - doneMinutes;
  const current = slots.find((slot) => slot.state === "now") ?? null;
  const hasPlan = slots.length > 0 && total > 0;
  const allDone = hasPlan && remaining === 0;

  // 目盛りラベル: 5分おき＋終点。終点と近すぎる目盛りは省く。
  const tickLabels: number[] = [];
  for (let m = 0; m < total; m += 5) {
    if (m === 0 || total - m >= 3) tickLabels.push(m);
  }
  if (hasPlan) tickLabels.push(total);

  return (
    <header className="mochit-band">
      <div className={s.inner}>
      <div className={`mochit-panel ${s.hero}`}>
        <div className={`mochit-head ${s.heroGroup}`}>
        {/* ページの見出しは「今日の学習」。大きな一文は状況を伝える本文として置く */}
        <div className={s.eyebrow}>
          <h1 className={`mochit-title ${s.eyebrowTitle}`}>今日の学習</h1>
          <span className={s.eyebrowDate}>{dateLabel}</span>
        </div>

        <MochitGuide face={allDone ? "happy" : "cheering"} />
        <div className={`mochit-say ${s.heroGroup}`}>
        <p className={s.headline} aria-live="polite">
          {!hasPlan ? (
            <>今日の新しい学習は、ひと段落です。</>
          ) : allDone ? (
            <>今日のぶんは、ぜんぶ終わりました。</>
          ) : (
            <>
              あと<span className={s.headlineNum}>{remaining}</span>分で、
              <br className={s.mobileBreak} />
              今日のぶんが終わります。
            </>
          )}
        </p>
        {/* 試験日はあるのにペースが無いのは、当日か過ぎた後。過ぎた人への案内は ExamPassedCard が出す。 */}
        {(pace || !examDate) && (
          <PaceLine
            pace={pace}
            provisionalExam={provisionalExam}
            chosenMinutes={selectedMinutes}
            newScheme={newScheme}
          />
        )}
        {newScheme && (
          <p className={s.subline}>
            4月以降の試験は新制度の出題になる予定です。教材は現行試験の範囲です。
            <Link href="/guide/exam-changes-2027" className={s.paceLink}>変更点を見る</Link>
          </p>
        )}
        {examNotice === "paused" && (
          <p className={s.subline}>
            この試験日は、試験が休止される期間（2026年12月28日〜2027年1月18日の予定）に入っています。
            <Link href="/settings" className={s.paceLink}>試験日を見直す</Link>
          </p>
        )}
        <p className={s.subline}>
          {hasPlan ? (
            <>
              <span className={s.mono}>{slots.length}</span>件のうち
              <span className={s.mono}>{doneSlots.length}</span>件完了
              <span className={s.dot} aria-hidden>
                ・
              </span>
              予定 <span className={s.mono}>{total}</span>分
            </>
          ) : (
            "復習やテーマ一覧から、気になるレッスンを選べます。"
          )}
        </p>
        </div>
        </div>

        {/* 配色「モチット」では、分の定規の代わりに、次の1つを大きなボタンで出す（予定の順番は下の進行表にある） */}
        {start && (
          <Link href={start.href} className={`mochit-only mochit-cta ${s.heroStart}`}>
            {start.label}
          </Link>
        )}

        {hasPlan && (
          <figure className={s.ruler} aria-label={`予定${total}分のうち${doneMinutes}分完了`}>
            <div className={s.track} style={{ ["--total" as string]: total }}>
              {slots.map((slot, i) => (
                <div
                  key={slot.id}
                  className={s.segment}
                  data-kind={slot.kind}
                  data-state={slot.state}
                  style={{
                    left: `${(slot.start / total) * 100}%`,
                    width: `${(slot.minutes / total) * 100}%`,
                    ["--i" as string]: i,
                  }}
                  title={`${slot.title}（${slot.minutes}分）`}
                >
                  <span className={s.segmentFill} />
                  <span className={s.segmentLabel}>{slot.title}</span>
                </div>
              ))}
              {current && (
                <span
                  className={s.caret}
                  style={{ left: `${(current.start / total) * 100}%` }}
                  aria-hidden
                >
                  いまここ
                </span>
              )}
            </div>
            <div className={s.ticks} aria-hidden>
              {tickLabels.map((m) => (
                <span
                  key={m}
                  className={s.tickLabel}
                  style={{ left: `${(m / total) * 100}%` }}
                  data-edge={m === 0 ? "start" : m === total ? "end" : undefined}
                >
                  {m}
                </span>
              ))}
            </div>
            <figcaption className={s.legend}>
              <span className={s.legendItem} data-kind="new">
                新規
              </span>
              <span className={s.legendItem} data-kind="review">
                復習
              </span>
              {slots.some((slot) => slot.kind === "vocab") && (
                <span className={s.legendItem} data-kind="vocab">
                  用語
                </span>
              )}
              {slots.some((slot) => slot.kind === "exam") && (
                <span className={s.legendItem} data-kind="exam">
                  過去問
                </span>
              )}
            </figcaption>
          </figure>
        )}

        {/* 学習量は任意。既定の「おまかせ」が最初から選ばれている。 */}
        <div className={s.budget} role="group" aria-label="今日の学習量" data-guide="today-budget">
          <span className={s.budgetLabel}>学習量</span>
          <span className={s.budgetTrack}>
            <button
              type="button"
              className={s.chip}
              aria-pressed={selectedMinutes === null}
              onClick={onClearMinutes}
            >
              おまかせ <span className={s.mono}>{defaultMinutes}</span>分
            </button>
            {STUDY_AMOUNT_OPTIONS.map((minutes) => (
              <button
                key={minutes}
                type="button"
                className={s.chip}
                aria-pressed={selectedMinutes === minutes}
                onClick={() => onSelectMinutes(minutes)}
              >
                <span className={s.mono}>{minutes}</span>分
              </button>
            ))}
          </span>
        </div>
      </div>
      </div>
    </header>
  );
}

// 責めない・焦らせない（gameful-design-v2）。遅れを数字で責めず、今日の量と次の一手だけを書く。
function PaceLine({
  pace,
  provisionalExam,
  chosenMinutes,
  newScheme,
}: {
  pace: PaceBudget | null;
  provisionalExam: boolean;
  chosenMinutes: number | null;
  /** 新制度の試験日。教材は現行試験の範囲なので「間に合う」と言い切らない。 */
  newScheme: boolean;
}) {
  if (!pace) {
    return (
      <p className={s.pace}>
        試験日を決めると、今日の量を逆算します。
        <Link href="/settings" className={s.paceLink}>試験日を決める</Link>
      </p>
    );
  }

  const days = (
    <>
      試験まであと<span className={s.mono}>{pace.daysRemaining}</span>日。
    </>
  );
  let body: ReactNode;
  if (pace.status === "on_pace") {
    body = newScheme ? (
      <>現行試験の範囲は、このペースで学び終えられます。</>
    ) : (
      <>このペースで間に合います。</>
    );
  } else if (pace.status === "raised" && chosenMinutes === null) {
    // 分数はメニューの合計（トピック単位で詰めるので少しずれる）と食い違うので書かない。
    body = newScheme ? (
      <>現行試験の範囲を学び終えるため、今日は多めにしています。</>
    ) : (
      <>間に合わせるため、今日は多めにしています。</>
    );
  } else if (pace.status === "raised") {
    body = (
      <>
        おまかせなら今日は<span className={s.mono}>{pace.minutes}</span>分です。
      </>
    );
  } else {
    body = (
      <>
        頻出テーマから順に進めています。
        <Link href="/plan" className={s.paceLink}>計画を見直す</Link>
      </>
    );
  }

  return (
    <p className={s.pace}>
      {days}
      {body}
      {provisionalExam && (
        <>
          {" "}
          試験日は仮の日付です。
          <Link href="/settings" className={s.paceLink}>試験日を決める</Link>
        </>
      )}
    </p>
  );
}
