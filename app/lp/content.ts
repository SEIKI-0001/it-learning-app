import type { Metadata } from 'next';
import { GUIDE_FACTS } from '@/lib/guide/facts';
import { getWordlistCount } from '@/lib/wordlist';
import { themeExams } from '@/data/themeExams';
import { MOCK_EXAM_RULE } from '@/lib/mockExam';
import {
  BILLING_PLANS,
  DAILY_LIMITS,
  FREE_RECORDING_DAYS,
  type BillingPlanKey,
} from '@/lib/billing/constants';
import type { CompareRow } from './CompareTable';

// LP の中身（収録数・料金・FAQ・比較・構造化データ）。
// 現行の LP（app/lp/page.tsx）と、ABテストの3案（app/lp/v/*）が同じ値を使う。

export const SITE_URL = 'https://shikaku-mochit.com';

export const N = {
  topics: GUIDE_FACTS.topicCount,
  checkQuestions: GUIDE_FACTS.checkQuestionCount,
  official: GUIDE_FACTS.officialQuestionCount,
  officialRange: GUIDE_FACTS.officialYearRange,
  words: getWordlistCount(),
  mock: MOCK_EXAM_RULE.questionCount,
  themeExamQuestions: themeExams.reduce((s, e) => s + e.questionIds.length, 0),
  freeDays: FREE_RECORDING_DAYS,
  freeGrading: DAILY_LIMITS.free,
  proGrading: DAILY_LIMITS.pro,
};

export const yen = (n: number) => `¥${n.toLocaleString('ja-JP')}`;
export const plan = (key: BillingPlanKey) => BILLING_PLANS.find((p) => p.key === key)!;
export const MONTHLY = plan('sub_monthly');
export const LOWEST_PRICE = Math.min(...BILLING_PLANS.map((p) => p.totalJpy));

// title・description は「ITパスポート 勉強 アプリ」「過去問 アプリ」「学習計画」で探す人に向けて、
// 検索語を先頭に置く。キャッチコピー（さわって理解）は検索されない言葉なので本文の h1 に任せる。
export const LP_TITLE = `ITパスポートの勉強アプリ｜公式過去問${N.official}問と学習計画、無料で始められる`;
export const LP_DESCRIPTION = `ITパスポート試験の勉強アプリ。IT初心者が独学で続けられるよう、全${N.topics}トピックを操作しながら学び、公式過去問${N.official}問（${N.officialRange}）で本番に慣れます。試験日から逆算した学習計画で「今日やること」を毎日提示。スマホのブラウザで使え、教材と過去問は無料です。`;

// 検索結果・SNS共有（X/LINE/Facebook）のカード表示用。OG画像は public/og/lp.png（1200x630）。
export const LP_METADATA: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: LP_TITLE,
  description: LP_DESCRIPTION,
  openGraph: {
    type: 'website',
    locale: 'ja_JP',
    url: '/lp',
    siteName: 'ITパスポート学習コーチ',
    title: LP_TITLE,
    description: LP_DESCRIPTION,
    images: [{ url: '/og/lp.png', width: 1200, height: 630, alt: '「読んで暗記」から「さわって理解」へ。ITパスポート学習コーチ' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: LP_TITLE,
    description: LP_DESCRIPTION,
    images: ['/og/lp.png'],
  },
};

// FAQ は本文表示と構造化データ（FAQPage）の両方に使う。a は [前半, 太字, 後半] で持つ。
// q の「|」は表示時の折り返し位置（ph）で、構造化データでは取り除く。
export const FAQS: { q: string; a: [string, string, string] }[] = [
  {
    q: 'ITの知識が|ゼロでも|大丈夫ですか？',
    a: [
      'はい、',
      'むしろゼロの人のために作られています',
      `。全トピックが「まず操作してみる→画面の変化で気づく」の順で進むので、前提知識なしで始められます。カタカナ用語は英略語の単語帳${N.words}語でフォローします。`,
    ],
  },
  {
    q: '1日どれくらい|勉強すれば|合格できますか？',
    a: [
      '試験日と1日に使える時間を入れると、アプリが毎日の分量を自動で配分します。平日は',
      '1日10分から',
      '計画でき、余裕がない日はその日だけ「5分」に減らすこともできます。忙しい週が続いても、立て直し案で計画を引き直せます。',
    ],
  },
  {
    q: 'スマホだけで|使えますか？|アプリの|インストールは？',
    a: [
      'スマホのブラウザでそのまま動きます。',
      'インストールは不要',
      'です。通勤・通学の空き時間で完結するように作られています。LINEと連携すると、毎日の合図をLINEで受け取れます。',
    ],
  },
  {
    q: '過去問アプリ|としても|使えますか？',
    a: [
      'はい。過去問は入っており、IPAが公開している',
      `${N.officialRange}の公式過去問${N.official}問`,
      `を、年度ごとに本番の並びのまま解けます。解説はアプリが独自に作成したものです。仕上げには本番形式の${N.mock}問模試も使えます。`,
    ],
  },
  {
    q: '無料期間が|終わったら|どうなりますか？',
    a: [
      `教材（${N.topics}トピックの体験・解説）と公式過去問は`,
      '無料のまま学習を続けられます',
      `。AI採点も1日${N.freeGrading}回まで無料です。解答結果や進捗を記録し続け、合格準備度や計画に反映させたい場合だけ、${yen(LOWEST_PRICE)}からのプランを選んでください。`,
    ],
  },
  {
    q: '解約は|かんたんに|できますか？',
    a: [
      '買い切りプランは',
      'そもそも解約が不要',
      'です（自動更新がありません）。月額プランは設定画面からいつでも解約でき、解約しても期間の終わりまではそのまま使えます。',
    ],
  },
  {
    q: '2027年4月からの|新制度に|対応していますか？',
    a: [
      '教材・過去問は、',
      '2027年3月までの現行試験の範囲',
      'に沿っています。2027年4月以降の試験は、出題分野が「ビジネス系」「テクノロジ系」「セキュリティ・倫理系」に変わる予定です。試験日を4月以降に設定すると、学習計画と模試は新試験の範囲と分野別の出題数に合わせます。新しく加わる内容の教材は、まだありません。',
    ],
  },
];

// 本文と一致するアプリ情報・FAQ。FAQの検索リッチリザルト表示は前提にしない。
export const STRUCTURED_DATA = [
  {
    '@context': 'https://schema.org',
    '@type': 'WebApplication',
    name: 'ITパスポート学習コーチ',
    alternateName: 'ITパスポートの勉強アプリ',
    url: `${SITE_URL}/lp`,
    description: LP_DESCRIPTION,
    applicationCategory: 'EducationalApplication',
    operatingSystem: 'Web',
    inLanguage: 'ja',
    offers: { '@type': 'Offer', price: '0', priceCurrency: 'JPY', description: `教材と公式過去問は無料。学習記録の保存は登録から${N.freeDays}日間無料。無料プランのAI採点は1日${N.freeGrading}回` },
  },
  {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: FAQS.map(({ q, a }) => ({
      '@type': 'Question',
      name: q.replaceAll('|', ''),
      acceptedAnswer: { '@type': 'Answer', text: a.join('') },
    })),
  },
];

export const START_HREF = '/login';
export const TRY_HREF = '/lp/try';

export const STATS: { value: number; unit: string; label: string }[] = [
  { value: N.topics, unit: 'トピック', label: '操作して学ぶ教材' },
  { value: N.official, unit: '問', label: `公式過去問|（${N.officialRange}）` },
  { value: N.checkQuestions, unit: '問', label: 'トピックごとの|確認問題' },
  { value: N.words, unit: '語', label: '英略語の単語帳' },
];

export const PLANS: { key: BillingPlanKey; name: string; desc: string; reco?: boolean }[] = [
  { key: 'one_1m', name: '買い切り 1ヶ月', desc: '直前の|追い込みに。|自動更新なし・|解約手続き不要。' },
  { key: 'one_3m', name: '買い切り 3ヶ月', desc: '標準的な|学習期間に|あわせて。|自動更新なし。' },
  { key: 'one_6m', name: '買い切り 6ヶ月', desc: 'じっくり確実に。|自動更新なし・|解約手続き不要。', reco: true },
  { key: 'sub_monthly', name: '月額プラン', desc: '期間を|決めかねている|人に。|いつでも|解約できます。' },
];

// 比較表の中身（表示は CompareTable）。「|」は ph の折り返し位置。
export const CMP_ROWS: CompareRow[] = [
  { label: '理解の|しかた', you: 'さわって|体験する', others: ['読む', '解くだけ', '視聴する'] },
  { label: '学習計画', you: '試験日から|自動で毎日組む', others: ['自分で|立てる', 'なし', '固定|カリキュラム'] },
  {
    label: '本番形式の|演習',
    you: `公式過去問|${N.official}問＋|${N.mock}問模試`,
    others: ['巻末の|模擬問題', '過去問を|解ける', '講座に|よる'],
  },
  { label: '合格ライン|との距離', you: '合格準備度|スコアで可視化', others: ['分からない', '正答率のみ', '分からない'] },
  { label: '続ける|仕組み', you: 'LINEの合図・|遅れたら|立て直し案', others: ['意志力しだい', '意志力しだい', '意志力しだい'] },
  {
    label: '費用の|めやす',
    you: `無料〜月${yen(MONTHLY.perMonthJpy)}`,
    plain: true,
    others: ['1,500〜|2,000円', '無料', '数千〜|数万円'],
  },
];
