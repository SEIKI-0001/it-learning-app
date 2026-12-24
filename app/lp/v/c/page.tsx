import localFont from 'next/font/local';
import CompareTable from '../../CompareTable';
import AppOverview from '../../AppOverview';
import { CMP_ROWS, N, STATS, TRY_HREF } from '../../content';
import { ph } from '../../ph';
import BreakEven from '../BreakEven';
import { Ctas, FEATURES, FREE_POINTS, Faq, LEAD, Plans, VARIANT_METADATA, VariantShell } from '../shared';
import ExamLine from './ExamLine';
import './c.css';

// 案C 合格路線図：試験日から逆算した道のりを、駅のサインの見た目で見せる（lib/growth/lpExperiment.ts）。

export const metadata = VARIANT_METADATA;

const biz = localFont({ src: '../fonts/c-head.woff2', weight: '700', display: 'swap', fallback: ['Hiragino Sans', 'Yu Gothic', 'sans-serif'], variable: '--lpc-head' });
const barlow = localFont({ src: '../fonts/c-num.woff2', weight: '700', display: 'swap', fallback: ['Arial'], variable: '--lpc-num' });

export default function LpVariantC() {
  return (
    <VariantShell variant="c" fonts={`${biz.variable} ${barlow.variable}`}>
      <main>
        <section className="hero">
          <div className="wrap">
            <div>
              <p className="kicker">ITパスポートの勉強アプリ</p>
              <h1>{ph('試験日から|逆算した、|合格までの|路線図。')}</h1>
            </div>
            <div>
              <p className="lead">{LEAD}</p>
              <Ctas place="hero" />
              <ul className="free">
                {FREE_POINTS.map((t) => (
                  <li key={t}>{t}</li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        <section className="plan">
          <div className="wrap">
            <ExamLine topics={N.topics} questions={N.official} mock={N.mock} />
            <p className="fine">
              {N.topics}トピックと公式過去問{N.official}
              問を日数で割った目安です。登録後は、試験日と1日に使える時間から、アプリが「今日やること」を毎日組みます。
            </p>
          </div>
        </section>

        <section className="band">
          <ul className="wrap facts" aria-label="収録内容">
            {STATS.map((s) => (
              <li key={s.label}>
                <b>{s.value.toLocaleString('ja-JP')}</b>
                <small>{s.unit}</small>
                <p>{ph(s.label)}</p>
              </li>
            ))}
          </ul>
        </section>

        <section className="sec">
          <div className="wrap">
            <h2>{ph('合格までに通る、|4つの駅')}</h2>
            <div className="signs">
              {FEATURES.map((f, i) => (
                <article key={f.name} className="sign">
                  <b aria-hidden="true">{i + 1}</b>
                  <div>
                    <h3>{f.name}</h3>
                    <p>
                      <strong>{f.title}</strong>
                    </p>
                    <p>{f.body}</p>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="sec white">
          <div className="wrap">
            <h2>{ph('教材を1つ、|途中下車で体験')}</h2>
            <div className="duo">
              <div>
                <p>
                  フリマの出店料は1万円、売価500円、仕入れ300円。何個売れば赤字を抜けるでしょうか。つまみを動かして、2本の線が交わる「50個」を見つけてください。
                </p>
                <a className="btn" href={TRY_HREF} data-funnel="lp_sim_try">
                  別の教材も体験する
                </a>
              </div>
              <BreakEven />
            </div>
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
