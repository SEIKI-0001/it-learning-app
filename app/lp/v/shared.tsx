import type { Metadata } from 'next';
import Link from 'next/link';
import type { ReactNode } from 'react';
import type { LpVariant } from '@/lib/growth/lpExperiment';
import {
  FAQS,
  LP_METADATA,
  N,
  PLANS,
  START_HREF,
  STRUCTURED_DATA,
  TRY_HREF,
  plan,
  yen,
} from '../content';
import { ph } from '../ph';
import LpExposure from './LpExposure';
import './variants.css';

// ABテストの3案（lib/growth/lpExperiment.ts）で共通の部品。
// 事実（収録数・料金・FAQ）は ../content から読み、見た目は各案の CSS が決める。

/** /lp に出る中身なので検索の設定は /lp と同じ。/lp/v/* の正規URLも /lp にまとめる。 */
export const VARIANT_METADATA: Metadata = {
  ...LP_METADATA,
  robots: { index: true, follow: true },
  alternates: { canonical: '/lp' },
};

export const LEAD = `ITパスポートの勉強アプリ。全${N.topics}トピックを操作しながら学び、公式過去問${N.official}問で本番に慣れる。試験日から逆算した「今日やること」を、アプリが毎日組み立てます。`;

export const FREE_POINTS = [
  '教材と公式過去問はずっと無料',
  `学習記録も最初の${N.freeDays}日間無料`,
  'インストール不要・カード登録不要',
];

export const FEATURES = [
  {
    name: '理解する',
    title: `全${N.topics}トピックが、操作して学ぶ教材`,
    body: `スライダーを動かし、ボタンを押し、画面の変化で仕組みをつかみます。仕上げはトピックごとの確認問題（計${N.checkQuestions}問）と、英略語の単語帳${N.words}語。`,
  },
  {
    name: '続ける',
    title: '毎日の計画は、アプリが立てる',
    body: '試験日と1日に使える時間から「今日やること」を自動で組みます。間違えた問題は復習に戻り、遅れたら現実的な立て直し案を出します。',
  },
  {
    name: '本番で解ける',
    title: `公式過去問${N.official}問と、${N.mock}問模試`,
    body: `IPAが公開している${N.officialRange}の問題を、本番の並びのまま解けます。解説はすべてアプリ独自の書き下ろし。`,
  },
  {
    name: '合格に近づく',
    title: '「今の自分は受かるのか」に、数字で答える',
    body: '問題への回答と定着から合格準備度スコアを出し、弱い分野と次の一歩を示します。自分の言葉で説明すると、AIが採点します。',
  },
];

export function VariantShell({
  variant,
  fonts = '',
  children,
}: {
  variant: LpVariant;
  fonts?: string;
  children: ReactNode;
}) {
  return (
    <div className={`lpv lpv-${variant} ${fonts}`}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(STRUCTURED_DATA) }} />
      <LpExposure variant={variant} />
      <header className="top">
        <p className="logo">ITパスポート学習コーチ</p>
        <a href={START_HREF} data-funnel="lp_top_start">
          無料で始める
        </a>
      </header>
      {children}
      <Footer />
    </div>
  );
}

export function Ctas({ place, tryLabel = '登録なしで教材を体験する' }: { place: string; tryLabel?: string }) {
  return (
    <div className="cta">
      <a className="btn" href={TRY_HREF} data-funnel={`lp_${place}_try`}>
        {tryLabel}
      </a>
      <a className="btn2" href={START_HREF} data-funnel={`lp_${place}_start`}>
        無料登録して始める
      </a>
    </div>
  );
}

export function Plans() {
  return (
    <>
      <ul className="plans">
        <li className="free">
          <h3>無料</h3>
          <p className="price">¥0</p>
          <p>
            {ph(`全${N.topics}トピックと|公式過去問${N.official}問。|AI採点は1日${N.freeGrading}回。|学習記録の保存は|登録から${N.freeDays}日間。`)}
          </p>
        </li>
        {PLANS.map(({ key, name, desc }) => {
          const p = plan(key);
          const sub = p.kind === 'subscription';
          return (
            <li key={key}>
              <h3>{name}</h3>
              <p className="price">
                {yen(p.totalJpy)}
                {sub && <small>/月</small>}
              </p>
              {sub ? (
                <p>{ph(`初月20%オフ|（${yen(Math.round(p.totalJpy * 0.8))}）`)}</p>
              ) : p.months > 1 ? (
                <p>月あたり{yen(p.perMonthJpy)}</p>
              ) : null}
              <p>{ph(desc)}</p>
            </li>
          );
        })}
      </ul>
      <p className="fine">
        有料プランでは、学習記録を期間中ずっと保存でき、AI採点が高精度のPro採点（1日{N.proGrading}回）になります。買い切りプランに自動更新はありません。
      </p>
    </>
  );
}

export function Faq() {
  return (
    <div className="faq">
      {FAQS.map(({ q, a }) => (
        <details key={q}>
          <summary>
            <span>{ph(q)}</span>
          </summary>
          <p>{a.join('')}</p>
        </details>
      ))}
    </div>
  );
}

function Footer() {
  return (
    <footer className="foot">
      <div className="wrap">
        <p>ITパスポート学習コーチ（資格もちっと）</p>
        <nav aria-label="無料で読める解説">
          <a href="/guide">学習ガイド</a>
          <Link href="/kaisetsu">テーマ別解説</Link>
          <Link href="/kakomon">過去問解説</Link>
          <Link href="/words">英略語一覧</Link>
        </nav>
        <nav aria-label="サービス">
          <a href={START_HREF}>ログイン</a>
          <a href="/legal/tokusho">特定商取引法に基づく表示</a>
          <a href="/privacy">プライバシーポリシー</a>
        </nav>
      </div>
    </footer>
  );
}
