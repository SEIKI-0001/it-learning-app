import localFont from 'next/font/local';
import CompareTable from '../../CompareTable';
import AppOverview from '../../AppOverview';
import { CMP_ROWS, STATS } from '../../content';
import { ph } from '../../ph';
import BreakEven from '../BreakEven';
import { Ctas, FEATURES, FREE_POINTS, Faq, LEAD, Plans, VARIANT_METADATA, VariantShell } from '../shared';
import './a.css';

// 案A 赤ペンノート：方眼ノートに赤ペンで書き込む見た目（lib/growth/lpExperiment.ts）。

export const metadata = VARIANT_METADATA;

const mincho = localFont({ src: '../fonts/a-head.woff2', weight: '800', display: 'swap', fallback: ['Hiragino Mincho ProN', 'Yu Mincho', 'serif'], variable: '--lpa-head' });
const klee = localFont({ src: '../fonts/a-hand.woff2', weight: '600', display: 'swap', fallback: ['Klee', 'Hiragino Sans', 'cursive'], variable: '--lpa-hand' });

const NOTES = ['暗記の前に、まず動かす。', '遅れたら、計画のほうを直す。', '解説は、ぜんぶ書き下ろし。', '点数より「次の一歩」を見る。'];

export default function LpVariantA() {
  return (
    <VariantShell variant="a" fonts={`${mincho.variable} ${klee.variable}`}>
      <main>
        <section className="hero">
          <p className="kicker">ITパスポートの勉強アプリ</p>
          <h1>
            <span className="mark">
              読んで暗記
              <svg className="strike" viewBox="0 0 100 20" preserveAspectRatio="none" aria-hidden="true">
                <path vectorEffect="non-scaling-stroke" d="M0 12C30 6 66 14 100 7" />
              </svg>
            </span>
            <br />
            <span className="mark">
              さわって理解
              <svg className="circle" viewBox="0 0 200 60" preserveAspectRatio="none" aria-hidden="true">
                <path
                  vectorEffect="non-scaling-stroke"
                  d="M168 8C110-3 20 0 6 26C-6 50 70 58 120 57C172 55 200 42 196 26C192 11 150 5 118 5"
                />
              </svg>
            </span>
          </h1>
          <p className="hand">{ph('参考書が止まったのは、|あなたのせいじゃない。')}</p>
          <p className="lead">{LEAD}</p>
          <Ctas place="hero" />
          <ul className="ticks">
            {FREE_POINTS.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
        </section>

        <ul className="facts" aria-label="収録内容">
          {STATS.map((s) => (
            <li key={s.label}>
              <b>{s.value.toLocaleString('ja-JP')}</b>
              <small>{s.unit}</small>
              <p>{ph(s.label)}</p>
            </li>
          ))}
        </ul>

        <section className="sec pale">
          <div className="wrap trial">
            <div>
              <h2>{ph('つまみを動かすと、|わかる。')}</h2>
              <p>
                フリマに出店して、手作りグッズを売る場面です。出店料は1万円、売価は500円、仕入れは300円。何個売れば赤字を抜けるでしょうか。
              </p>
              <p className="hand">2本の線が交わるところを探して。</p>
            </div>
            <div className="simcard">
              <BreakEven />
            </div>
          </div>
        </section>

        <section className="sec">
          <div className="wrap">
            <h2>{ph('「理解する」から|「本番で解ける」まで')}</h2>
            {FEATURES.map((f, i) => (
              <article key={f.name} className="note">
                <h3>{f.name}</h3>
                <div>
                  <p>
                    <b>{f.title}</b>
                  </p>
                  <p>{f.body}</p>
                </div>
                <p className="hand">{NOTES[i]}</p>
              </article>
            ))}
          </div>
        </section>

        <div className="pale">
          <AppOverview />
        </div>

        <section className="sec">
          <div className="wrap">
            <h2>{ph('ほかの勉強法と|くらべると')}</h2>
            <CompareTable rows={CMP_ROWS} />
            <p className="fine">参考書・過去問サイト・動画講座は一般的なサービスの傾向です。併用も有効です。</p>
          </div>
        </section>

        <section className="sec pale" id="price">
          <div className="wrap">
            <h2>料金</h2>
            <Plans />
          </div>
        </section>

        <section className="sec">
          <div className="wrap">
            <h2>よくある質問</h2>
            <Faq />
            <Ctas place="last" tryLabel="教材を体験する" />
          </div>
        </section>
      </main>
    </VariantShell>
  );
}
