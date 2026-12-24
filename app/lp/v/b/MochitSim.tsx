'use client';

import BreakEven, { type BreakEvenState } from '../BreakEven';
import { Mochit } from './Mochit';

function line({ profit, touched }: BreakEvenState): string {
  if (!touched) return 'フリマで1個500円のグッズを売るよ。出店料は1万円、仕入れは300円。何個で元が取れるかな？';
  if (profit < 0) return 'うーん、まだ赤字。もうちょっと売ってみよう。';
  if (profit === 0) return 'ぴったり！ここが損益分岐点だよ。';
  return '黒字になった！50個を超えたら、ずっともうかるね。';
}

export default function MochitSim() {
  return (
    <div className="mochit-sim">
      <BreakEven
        talk={(s) => (
          <div className="talkline">
            <Mochit face={s.touched && s.profit >= 0 ? 'happy' : 'thinking'} />
            <p className="say">{line(s)}</p>
          </div>
        )}
      />
    </div>
  );
}
