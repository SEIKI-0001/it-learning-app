'use client';

import { useState, type CSSProperties } from 'react';

const MIN = 21;
const MAX = 180;

/** 最後の1割を総仕上げ、その前の3割を過去問、残りを理解にあてた目安。 */
export function splitDays(days: number) {
  const finish = Math.max(3, Math.round(days * 0.1));
  const exam = Math.round(days * 0.3);
  return { learn: days - finish - exam, exam, finish };
}

/** 試験までの日数を動かすと、合格までの配分が変わる路線図。 */
export default function ExamLine({ topics, questions, mock }: { topics: number; questions: number; mock: number }) {
  const [days, setDays] = useState(90);
  const { learn, exam, finish } = splitDays(days);
  const perDay = topics / learn;
  return (
    <>
      <div className="ctl">
        <label htmlFor="lpc-days">
          <span>試験まであと何日？</span>
          <output>{days}日</output>
        </label>
        <input
          id="lpc-days"
          type="range"
          min={MIN}
          max={MAX}
          value={days}
          aria-valuetext={`${days}日`}
          style={{ '--p': `${((days - MIN) / (MAX - MIN)) * 100}%` } as CSSProperties}
          onChange={(e) => setDays(Number(e.target.value))}
        />
      </div>
      <ol className="line">
        <li className="here">
          <i />
          <h3>今日</h3>
          <p>まず1トピック、さわってみる</p>
        </li>
        <li>
          <i />
          <h3>理解する</h3>
          <p>
            <b>{learn}</b>日間・1日 約<b>{perDay < 1 ? 1 : perDay.toFixed(1)}</b>トピック
          </p>
        </li>
        <li>
          <i />
          <h3>過去問で慣れる</h3>
          <p>
            <b>{exam}</b>日間・1日 約<b>{Math.ceil(questions / exam)}</b>問
          </p>
        </li>
        <li>
          <i />
          <h3>総仕上げ</h3>
          <p>
            <b>{finish}</b>日間・{mock}問模試と弱点の復習
          </p>
        </li>
        <li className="last">
          <i />
          <h3>試験日</h3>
          <p>
            あと<b>{days}</b>日
          </p>
        </li>
      </ol>
    </>
  );
}
