'use client';

import { useState, type CSSProperties, type ReactNode } from 'react';

// 損益分岐点のミニ教材。出店料1万円・売価500円・仕入れ300円で、50個が分岐点。
const FIXED = 10_000;
const PRICE = 500;
const COST = 300;
const EVEN = FIXED / (PRICE - COST);
const MAX = 100;

const x = (q: number) => 44 + q * 2.6;
const y = (v: number) => 196 - v * 0.0036;
const yen = (n: number) => `${n.toLocaleString('ja-JP')}円`;

/** 損益（赤字は負）。touched は、まだ一度も動かしていないかどうか。 */
export type BreakEvenState = { profit: number; touched: boolean };

export default function BreakEven({ talk }: { talk?: (s: BreakEvenState) => ReactNode }) {
  const [qty, setQty] = useState(20);
  const [touched, setTouched] = useState(false);
  const sales = qty * PRICE;
  const cost = FIXED + qty * COST;
  const profit = sales - cost;
  const state = profit < 0 ? 'loss' : profit > 0 ? 'gain' : 'even';

  return (
    <>
      {talk?.({ profit, touched })}
      <div className="sim" data-pl={state}>
        <svg
          className="chart"
          viewBox="0 0 330 224"
          role="img"
          aria-label={`売上と総費用のグラフ。${EVEN}個で2本の線が交わる`}
        >
          <path className="ax" d="M44 10V196H312" />
          <path className="z-loss" d={`M${x(0)} ${y(0)}L${x(EVEN)} ${y(EVEN * PRICE)}L${x(0)} ${y(FIXED)}Z`} />
          <path
            className="z-gain"
            d={`M${x(EVEN)} ${y(EVEN * PRICE)}L${x(MAX)} ${y(MAX * PRICE)}L${x(MAX)} ${y(FIXED + MAX * COST)}Z`}
          />
          <path className="ln fix" d={`M${x(0)} ${y(FIXED)}H${x(MAX)}`} />
          <path className="ln cost" d={`M${x(0)} ${y(FIXED)}L${x(MAX)} ${y(FIXED + MAX * COST)}`} />
          <path className="ln sales" d={`M${x(0)} ${y(0)}L${x(MAX)} ${y(MAX * PRICE)}`} />
          <path className="bep" d={`M${x(EVEN)} ${y(EVEN * PRICE)}V196`} />
          <text x={x(0)} y="212" textAnchor="middle">0</text>
          <text x={x(EVEN)} y="212" textAnchor="middle">{EVEN}個</text>
          <text x={x(MAX)} y="212" textAnchor="middle">{MAX}</text>
          <text x="38" y={y(10_000) + 4} textAnchor="end">1万</text>
          <text x="38" y={y(40_000) + 4} textAnchor="end">4万</text>
          <text className="tl-s" x={x(74)} y={y(44_500)} textAnchor="end">売上</text>
          <text className="tl-c" x={x(86)} y={y(29_000)}>総費用</text>
          <path className="cur" d={`M${x(qty)} 10V196`} />
          <path className="gap" d={`M${x(qty)} ${y(sales)}V${y(cost)}`} />
          <circle className="d-c" cx={x(qty)} cy={y(cost)} r="5" />
          <circle className="d-s" cx={x(qty)} cy={y(sales)} r="5" />
        </svg>
        <label className="slider">
          <span>
            売れた数 <output>{qty}個</output>
          </span>
          <input
            type="range"
            min="0"
            max={MAX}
            value={qty}
            aria-label="売れた数"
            aria-valuetext={`${qty}個`}
            style={{ '--p': `${qty}%` } as CSSProperties}
            onChange={(e) => {
              setQty(Number(e.target.value));
              setTouched(true);
            }}
          />
        </label>
        <dl className="readout">
          <div>
            <dt>売上</dt>
            <dd>{yen(sales)}</dd>
          </div>
          <div>
            <dt>総費用</dt>
            <dd>{yen(cost)}</dd>
          </div>
          <div className="pl">
            <dt>{profit < 0 ? '赤字' : profit > 0 ? '黒字' : '損益'}</dt>
            <dd>{`${profit > 0 ? '+' : profit < 0 ? '−' : ''}${yen(Math.abs(profit))}`}</dd>
          </div>
        </dl>
        <p className="verdict" aria-live="polite">
          {profit < 0
            ? `まだ赤字。あと${EVEN - qty}個売ると、出店料1万円を回収できます。`
            : profit === 0
              ? 'ここが損益分岐点。売上と費用がぴったり同じです。'
              : `黒字。${EVEN}個を超えると、1個ごとに${PRICE - COST}円ずつ利益が増えます。`}
        </p>
      </div>
    </>
  );
}
