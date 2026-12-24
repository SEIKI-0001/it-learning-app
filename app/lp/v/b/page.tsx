import localFont from 'next/font/local';
import CompareTable from '../../CompareTable';
import AppOverview from '../../AppOverview';
import { CMP_ROWS, N, STATS } from '../../content';
import { ph } from '../../ph';
import { Ctas, FEATURES, FREE_POINTS, Faq, LEAD, Plans, VARIANT_METADATA, VariantShell } from '../shared';
import MochitHero from './MochitHero';
import MochitSim from './MochitSim';
import { Mochit, type Face } from './Mochit';
import './b.css';

// 案B モチットと一緒：相棒のモチットが話しかける見た目（lib/growth/lpExperiment.ts）。

export const metadata = VARIANT_METADATA;

const maru = localFont({
  src: [
    { path: '../fonts/b-body.woff2', weight: '500' },
    { path: '../fonts/b-head.woff2', weight: '900' },
  ],
  display: 'swap',
  fallback: ['Hiragino Maru Gothic ProN', 'Yu Gothic', 'sans-serif'],
  variable: '--lpb-face',
});

const FACES: Face[] = ['thinking', 'normal', 'cheering', 'happy'];

const WORRIES = [
  {
    label: '参考書が途中で止まった',
    face: 'cheering' as const,
    answer: `それなら、読むのはいったんお休み。スライダーを動かしたりボタンを押したりして、しくみを先につかもう。教材は${N.topics}トピック、ぜんぶさわれるよ。`,
  },
  {
    label: '何からやればいいか不明',
    face: 'thinking' as const,
    answer:
      '試験日だけ教えて。1日の時間に合わせて「今日やること」は、ぼくが毎日ならべておくね。遅れても、立て直し案を出すから大丈夫。',
  },
  {
    label: '受かるか自信がない',
    face: 'happy' as const,
    answer: `合格準備度を100点満点で出すよ。弱い分野と、次にやることも一緒に。公式過去問${N.official}問と${N.mock}問模試で、本番の練習もできるよ。`,
  },
];

export default function LpVariantB() {
  return (
    <VariantShell variant="b" fonts={maru.variable}>
      <main>
        <section className="hero">
          <div className="hero-title">
            <p className="kicker">ITパスポートの勉強アプリ</p>
            <h1>{ph('ITの勉強、|ひとりにしないよ。')}</h1>
          </div>
          <MochitHero worries={WORRIES} />
          <div className="hero-foot">
            <Ctas place="hero" />
            <ul className="free">
              {FREE_POINTS.map((t) => (
                <li key={t}>{t}</li>
              ))}
            </ul>
          </div>
        </section>

        <section className="sec white">
          <div className="wrap">
            <h2>{ph('さわれるもの、|こんなにあるよ')}</h2>
            <ul className="bubbles">
              {STATS.map((s) => (
                <li key={s.label}>
                  <b>
                    {s.value.toLocaleString('ja-JP')}
                    <small>{s.unit}</small>
                  </b>
                  <p>{ph(s.label)}</p>
                </li>
              ))}
            </ul>
            <p className="lead">{LEAD}</p>
          </div>
        </section>

        <section className="sec">
          <div className="wrap">
            <h2>{ph('ためしに、|動かしてみて')}</h2>
            <MochitSim />
          </div>
        </section>

        <section className="sec white">
          <div className="wrap">
            <h2>{ph('合格まで、|一緒にやること')}</h2>
            <ul className="talk">
              {FEATURES.map((f, i) => (
                <li key={f.name}>
                  <Mochit face={FACES[i]} />
                  <div className="say">
                    <b>{f.name}</b>
                    <h3>{f.title}</h3>
                    <p>{f.body}</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <AppOverview />

        <section className="sec white">
          <div className="wrap">
            <h2>{ph('ほかの勉強法と|くらべると')}</h2>
            <CompareTable rows={CMP_ROWS} />
            <p className="fine">参考書・過去問サイト・動画講座は一般的なサービスの傾向です。併用も有効です。</p>
          </div>
        </section>

        <section className="sec" id="price">
          <div className="wrap">
            <h2>料金</h2>
            <Plans />
          </div>
        </section>

        <section className="sec white">
          <div className="wrap narrow">
            <h2>よくある質問</h2>
            <Faq />
            <Ctas place="last" tryLabel="教材を体験する" />
          </div>
        </section>
      </main>
    </VariantShell>
  );
}
