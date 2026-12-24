'use client';

import { useState } from 'react';
import { Mochit, type Face } from './Mochit';

type Worry = { label: string; face: Face; answer: string };

/** 困りごとを選ぶと、モチットが表情を変えて答える。 */
export default function MochitHero({ worries }: { worries: Worry[] }) {
  const [picked, setPicked] = useState<number | null>(null);
  const worry = picked === null ? null : worries[picked];
  return (
    <>
      <Mochit
        key={picked ?? 'first'}
        face={worry?.face ?? 'normal'}
        className={worry ? 'moc hop' : 'moc bob'}
        eager
      />
      <div className="hero-talk">
        <p className="say" aria-live="polite">
          {worry?.answer ??
            'こんにちは、モチットです。ITパスポートの合格まで、となりで一緒に進む相棒だよ。いま、どんなことで困ってる？'}
        </p>
        <div className="pick" role="group" aria-label="困っていることを選ぶ">
          {worries.map((w, i) => (
            <button key={w.label} type="button" aria-pressed={picked === i} onClick={() => setPicked(i)}>
              {w.label}
            </button>
          ))}
        </div>
      </div>
    </>
  );
}
