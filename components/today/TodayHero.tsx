"use client";

// /today の先頭の面（ページの見出しは PageHeader）。「あと何分で今日のぶんが終わるか」と、分の定規で今日の予定を示す。
// 区間の長さ＝所要時間、塗り＝完了。学習量（おまかせ／5／15／30分）もここで選ぶ。
// 試験日から逆算したペース（今日の量で間に合うか）は1行だけここに出す。
// 合格準備度・ストリークなどの進捗情報は /progress に任せる。

import type { ReactNode } from "react";
import Link from "next/link";
import { examDateNotice } from "@/lib/examReform";
import { STUDY_AMOUNT_OPTIONS, type StudyAmountOption } from "@/lib/studyAmount";
import type { PaceBudget } from "@/types/checkpoint";
import { isAllDone, sumMinutes, type TodaySlot } from "./todaySlots";
import s from "./todayView.module.css";

export default function TodayHero({
  slots: core,
  extraSlots = [],
  selectedMinutes,
  defaultMinutes,
  declaredMinutes = null,
  onSelectMinutes,
  onClearMinutes,
  pace,
  provisionalExam,
  examDate,
}: {
  /** 今日の分。 */
  slots: TodaySlot[];
  /** 余裕があれば進める分（申告した時間を超える分）。 */
  extraSlots?: TodaySlot[];
  /** 選択中の学習量。おまかせなら null。 */
  selectedMinutes: number | null;
  /** おまかせのときに使われる分量。 */
  defaultMinutes: number;
  /** おまかせの量が申告した時間より多い日の、申告した時間。それ以外は null。 */
  declaredMinutes?: number | null;
  onSelectMinutes: (minutes: StudyAmountOption) => void;
  onClearMinutes: () => void;
  /** 今日の逆算ペース。試験日が無ければ null。 */
  pace: PaceBudget | null;
  /** 試験日が仮（「未定」を選んだ人。選んだ日の3か月後）。 */
  provisionalExam: boolean;
  /** 試験日（"YYYY-MM-DD"）。新制度の試験になる日と休止期間の日には、1行の注記を添える。 */
  examDate?: string;
}) {
  const examNotice = examDateNotice(examDate);
  const newScheme = examNotice === "new-scheme";
  const hasExtra = extraSlots.length > 0;
  const coreDone = isAllDone(core);
  // 今日の分が終わるまでは今日の分だけを、終わったら余裕分も含めた全体を定規に出す。
  const slots = coreDone ? [...core, ...extraSlots] : core;
  const total = sumMinutes(slots);
  const doneSlots = slots.filter((slot) => slot.state === "done");
  const doneMinutes = sumMinutes(doneSlots);
  const remaining = total - doneMinutes;
  const current = slots.find((slot) => slot.state === "now") ?? null;
  const hasPlan = slots.length > 0 && total > 0;
  const allDone = hasPlan && remaining === 0;

  // 目盛りラベル: 5分おき（1時間を超える日は15分おき）＋終点。終点と近すぎる目盛りは省く。
  const tickStep = total > 60 ? 15 : 5;
  const tickLabels: number[] = [];
  for (let m = 0; m < total; m += tickStep) {
    if (m === 0 || total - m >= tickStep / 2) tickLabels.push(m);
  }
  if (hasPlan) tickLabels.push(total);

  return (
    <section className={s.hero} aria-label="今日の予定">
      <p className={s.headline} aria-live="polite">
        {!hasPlan ? (
          <>今日の新しい学習は、ひと段落です。</>
        ) : allDone ? (
          <>今日のぶんは、ぜんぶ終わりました。</>
        ) : coreDone ? (
          <>
            今日のぶんは終わりました。
            <br className={s.mobileBreak} />
            続きは、余裕があれば。
          </>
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
          hasExtra={hasExtra}
        />
      )}
      {newScheme && (
        <p className={`${s.subline} ${s.notice}`}>
          4月以降の試験は新制度の出題になる予定です。計画は新試験の範囲に絞っています。新しく加わる内容の教材は、まだありません。
          <Link href="/guide/exam-changes-2027" className={s.paceLink}>変更点を見る</Link>
        </p>
      )}
      {examNotice === "paused" && (
        <p className={`${s.subline} ${s.notice}`}>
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
            {hasExtra && !coreDone && (
              <>
                <span className={s.dot} aria-hidden>
                  ・
                </span>
                余裕があれば、あと<span className={s.mono}>{sumMinutes(extraSlots)}</span>分
              </>
            )}
          </>
        ) : (
          "復習やテーマ一覧から、気になるレッスンを選べます。"
        )}
      </p>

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
            おまかせ{" "}
            <span className={s.mono}>
              {declaredMinutes === null ? defaultMinutes : `${declaredMinutes}〜${defaultMinutes}`}
            </span>
            分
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
    </section>
  );
}

// 責めない・焦らせない（gameful-design-v2）。遅れを数字で責めず、今日の量と次の一手だけを書く。
function PaceLine({
  pace,
  provisionalExam,
  chosenMinutes,
  newScheme,
  hasExtra,
}: {
  pace: PaceBudget | null;
  provisionalExam: boolean;
  chosenMinutes: number | null;
  /** 新制度の試験日。新しく加わる内容の教材がまだ無いので「間に合う」と言い切らない。 */
  newScheme: boolean;
  /** 申告した時間を超える分を「余裕があれば」に分けて見せている。 */
  hasExtra: boolean;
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
      <>いまある教材は、このペースで学び終えられます。</>
    ) : (
      <>このペースで間に合います。</>
    );
  } else if (pace.status === "raised" && chosenMinutes === null) {
    // 分数はメニューの合計（トピック単位で詰めるので少しずれる）と食い違うので書かない。
    const goal = newScheme ? "いまある教材を学び終えるため" : "間に合わせるため";
    body = hasExtra
      ? <>{goal}、「余裕があれば」の分も用意しています。</>
      : <>{goal}、今日は多めにしています。</>;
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
