import type { Metadata } from 'next';
import Link from 'next/link';
import {
  CMP_ROWS,
  FAQS,
  LOWEST_PRICE,
  LP_METADATA,
  N,
  PLANS,
  START_HREF,
  STATS,
  STRUCTURED_DATA,
  TRY_HREF,
  plan,
  yen,
} from './content';
import CompareTable from './CompareTable';
import Reveal from './Reveal';
import { ph } from './ph';
import AppOverview from './AppOverview';
import './lp.css';

// ============================================================================
// ランディングページ（未ログインでも閲覧可。proxy.ts の PUBLIC_PREFIXES に登録）。
// 購入検討ユーザーの疑問に順に答える構成:
//   誰向けか → 何をどう解決するか → 他の勉強法との違い → 料金 → FAQ → CTA
// スタイルは app/lp/lp.css（全セレクタ .lp スコープ）に閉じる。
// 収録数・料金・回数はベタ書きせず、教材データと課金定数から読む（数字だけ古くなるのを防ぐ）。
// ============================================================================

// 検索結果・SNS共有（X/LINE/Facebook）のカード表示用。OG画像は public/og/lp.png（1200x630）。
export const metadata: Metadata = {
  ...LP_METADATA,
  robots: { index: true, follow: true },
  alternates: { canonical: '/lp' },
};

function Check() {
  return (
    <svg className="ck" viewBox="0 0 16 16" aria-hidden="true">
      <path d="M3.5 8.5l3 3 6-7" />
    </svg>
  );
}

export default function LandingPage() {
  return (
    <div className="lp">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(STRUCTURED_DATA) }}
      />
      <Reveal />

      <header className="top">
        <div className="col top-in">
          <a className="logo" href="#top">
            ITパスポート学習コーチ
          </a>
          <nav className="top-nav" aria-label="ページ内">
            <a href="#pain">こんな人向け</a>
            <a href="#solve">できること</a>
            <a href="#diff">他との違い</a>
            <a href="#price">料金</a>
            <a href="#faq">FAQ</a>
          </nav>
          <a className="btn small" href={START_HREF}>
            無料で始める
          </a>
        </div>
      </header>

      <main id="top">
        {/* ヒーロー */}
        <section className="hero">
          <div className="col hero-grid">
            <div className="hero-txt">
              {/* 検索語「ITパスポートの勉強アプリ」を h1 に含める。見た目は従来の小見出しのまま */}
              <h1>
                <span className="eyebrow">ITパスポートの勉強アプリ</span>
                <span className="ph">「読んで暗記」から、</span>
                <br />
                <span className="ph">
                  <span className="marked">
                    「さわって理解」
                    <svg viewBox="0 0 100 40" aria-hidden="true" preserveAspectRatio="none">
                      <ellipse cx="50" cy="20" rx="48" ry="17" pathLength="100" />
                    </svg>
                  </span>
                  へ。
                </span>
              </h1>
              <p className="hero-lead">
                参考書が途中で止まってしまう人のための試験対策。全{N.topics}トピックを操作しながら学び、公式過去問{N.official}問で本番に慣れる。試験日から逆算した「今日やること」を、アプリが毎日組み立てます。
              </p>
              <div className="hero-cta">
                <a className="btn" href={TRY_HREF}>
                  登録なしで教材を体験する
                </a>
                <a className="btn ghost" href={START_HREF}>
                  無料登録して始める
                </a>
              </div>
              <ul className="hero-points">
                <li>
                  <Check />
                  教材と公式過去問はずっと無料
                </li>
                <li>
                  <Check />
                  学習記録も最初の{N.freeDays}日間無料
                </li>
                <li>
                  <Check />
                  インストール不要・カード登録不要
                </li>
              </ul>
            </div>

            <figure className="hero-media">
              <video
                className="story-video"
                controls
                playsInline
                preload="none"
                poster="/lp/story/story-v5-poster.webp"
                width={1920}
                height={1080}
                aria-label="理解する・測る・次を決める：約1分のサービス紹介動画"
                aria-describedby="story-note"
              >
                <source src="/lp/story/story-v5.mp4" type="video/mp4" />
                <track
                  kind="captions"
                  src="/lp/story/story-v5.ja.vtt"
                  srcLang="ja"
                  label="日本語"
                />
                <a href="/lp/story/story-v5.mp4">紹介動画を再生する</a>
              </video>
              <figcaption>
                <span className="cap-title">約1分でわかる、新しい勉強の進め方</span>
                <span id="story-note" className="story-note">
                  {ph('日本語音声・字幕付き|（音声：Gemini 3.8 Flash TTS）。|画面内の学習データは|撮影用の一例です。')}
                </span>
              </figcaption>
            </figure>
          </div>

          <div className="col">
            <dl className="stats" aria-label="収録内容">
              {STATS.map((s) => (
                <div key={s.label}>
                  <dt>{ph(s.label)}</dt>
                  <dd>
                    {s.value.toLocaleString('ja-JP')}
                    <small>{s.unit}</small>
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        <AppOverview />

        {/* 困りごと */}
        <section className="wash" id="pain">
          <div className="col reveal">
            <p className="eyebrow">ITパスポートの独学で、こんな悩みはありませんか</p>
            <h2 className="sec-title">{ph('参考書で|挫折したのは、|あなたのせいでは|ありません。')}</h2>
            <p className="sec-lead">
              ITパスポートは半分以上がカタカナ用語と抽象概念。文章を読むだけで理解するのは、IT未経験者にはそもそも難しい試験です。
            </p>
            <div className="pains">
              <figure className="pain">
                <blockquote className="q">
                  参考書を買ったけど、<em>3章あたりで止まった</em>。カタカナ用語が右から左へ抜けていく。
                </blockquote>
                <figcaption className="who">文系の大学3年生。就活で資格欄を埋めたい</figcaption>
              </figure>
              <figure className="pain">
                <blockquote className="q">
                  <em>何をどの順番で、どれだけ</em>やればいいのか分からない。計画を立てた時点で疲れる。
                </blockquote>
                <figcaption className="who">事務職2年目。会社に取得を勧められた</figcaption>
              </figure>
              <figure className="pain">
                <blockquote className="q">
                  過去問サイトを開いてみたけど、<em>今の自分が合格に近いのか遠いのか</em>すら分からない。
                </blockquote>
                <figcaption className="who">転職準備中。IT業界に足がかりが欲しい</figcaption>
              </figure>
            </div>
            <p className="pain-note">※ よくある悩みを、利用者像ごとにまとめた例です。</p>
          </div>
        </section>

        {/* 解決 */}
        <section id="solve">
          <div className="col">
            <div className="reveal">
              <p className="eyebrow">ITパスポート勉強アプリでできること</p>
              <h2 className="sec-title">{ph('「理解する」から|「本番で解ける」まで、|この1つで。')}</h2>
            </div>

            <div className="solve reveal">
              <div className="txt">
                <p className="k">
                  <span className="no">01</span>理解する
                </p>
                <h3>{ph(`全${N.topics}トピックが、|操作して学ぶ教材`)}</h3>
                <p className="d">
                  スライダーを動かし、ボタンを押し、画面の変化で仕組みをつかみます。2進数・SQL・損益分岐点・公開鍵暗号——文章では入ってこなかった単元が、手を動かすと腑に落ちる。仕上げは
                  <b>トピックごとの確認問題（計{N.checkQuestions}問）</b>と<b>英略語の単語帳{N.words}語</b>。
                </p>
                <a className="more" href={TRY_HREF}>
                  教材をひとつ体験してみる
                </a>
              </div>
              <div className="mock" aria-hidden="true">
                <div className="mock-head">
                  体験でまなぶ「IPアドレスとDNS」<span className="date">10分</span>
                </div>
                <div className="dns">
                  <span className="node">example.com</span>
                  <span className="arrow">DNSに問い合わせ</span>
                  <span className="node ip">93.184.216.34</span>
                </div>
                <div className="insight">
                  <b>気づき</b>
                  ドメイン名は人間用のあだ名。機械は番号で会話している
                </div>
              </div>
            </div>

            <div className="solve flip reveal">
              <div className="txt">
                <p className="k">
                  <span className="no">02</span>続ける
                </p>
                <h3>{ph('毎日の計画は、|アプリが立てる')}</h3>
                <p className="d">
                  試験日を入れるだけで、あなたの1日の学習時間に合わせて「今日やること」を自動で組みます。LINEと連携すれば毎日の合図も届くので、開く習慣づくりもアプリまかせ。間違えた問題は復習リストに自動で戻り、遅れても責めません——
                  <b>現実的な立て直し案</b>を提案して計画を引き直します。チェックポイントを越えるたびにバッジが増え、相棒のモチットも育ちます。
                </p>
              </div>
              <div className="mock" aria-hidden="true">
                <div className="mock-head">
                  今日やること<span className="date">試験まで62日</span>
                </div>
                <div className="tasks">
                  <div className="task done">
                    <span className="box">
                      <Check />
                    </span>
                    <span className="t">体験でまなぶ「損益分岐点」</span>
                    <span className="min">10分</span>
                  </div>
                  <div className="task">
                    <span className="box" />
                    <span className="t">確認問題 4問</span>
                    <span className="min">5分</span>
                  </div>
                  <div className="task">
                    <span className="box" />
                    <span className="t">{ph('英略語カード 5語|（BCP、SLA…）')}</span>
                    <span className="min">3分</span>
                  </div>
                </div>
                <div className="mock-foot">
                  今週の進み具合: <b>順調</b>。{ph('この配分なら|試験1週間前に|総仕上げに入れます。')}
                </div>
              </div>
            </div>

            <div className="solve reveal">
              <div className="txt">
                <p className="k">
                  <span className="no">03</span>本番で解ける
                </p>
                <h3>{ph(`公式過去問${N.official}問と|${N.mock}問模試で、|本番に慣れる`)}</h3>
                <p className="d">
                  IPAが公開している<b>{N.officialRange}の公式過去問{N.official}問</b>を、本番の並びのまま解けます。解説はすべてアプリ独自の書き下ろし。さらに3分野をバランスよく出す<b>本番形式の{N.mock}問模試</b>と、章の内容を横断して解く<b>総まとめ試験{N.themeExamQuestions}問</b>で、「分かる」を「本番で解ける」に変えます。
                </p>
                <Link className="more" href="/kakomon">
                  過去問の解説を見てみる
                </Link>
              </div>
              <div className="mock" aria-hidden="true">
                <div className="mock-head">
                  本番形式で解く<span className="date">公式問題・独自解説付き</span>
                </div>
                <div className="tasks">
                  <div className="task done">
                    <span className="box">
                      <Check />
                    </span>
                    <span className="t">公式過去問 令和7年度</span>
                    <span className="min">100問</span>
                  </div>
                  <div className="task">
                    <span className="box" />
                    <span className="t">本番形式 {N.mock}問模試</span>
                    <span className="min">3分野</span>
                  </div>
                  <div className="task">
                    <span className="box" />
                    <span className="t">総まとめ試験「ネットワーク」</span>
                    <span className="min">10問</span>
                  </div>
                </div>
                <div className="mock-foot">
                  模試の結果から、<b>強化が必要なトピック</b>と次にやることを示します。
                </div>
              </div>
            </div>

            <div className="solve flip reveal">
              <div className="txt">
                <p className="k">
                  <span className="no">04</span>合格に近づく
                </p>
                <h3>{ph('「今の自分は|受かるのか」に、|数字で答える')}</h3>
                <p className="d">
                  実際の問題への回答と定着から判定する<b>合格準備度スコア</b>
                  で、弱い分野と次の一歩まで示します。さらにAI採点で「クラウドとは？」を自分の言葉で説明してみる——
                  <b>説明できれば、本番で選択肢に迷いません</b>。
                </p>
              </div>
              <div className="mock" aria-hidden="true">
                <div className="gaugerow">
                  <div className="gauge">
                    <div>
                      <span className="pct">68/100</span>
                      <span className="cap">合格準備度</span>
                      <span className="cap">あと一歩</span>
                    </div>
                  </div>
                  <p className="advice">
                    <b>次の一歩：「経営のことば」を優先しましょう。</b>
                    {ph('テクノロジ系は|仕上げ段階です。')}
                  </p>
                </div>
                <div className="chat">
                  <div className="bubble user">
                    <span className="who">あなたの説明</span>
                    クラウドとは、自分でサーバーを持たずにネット経由で借りて使う仕組み……
                  </div>
                  <div className="bubble ai-b">
                    <span className="who">AI採点</span>
                    <span className="score">85点。</span>
                    「必要な分だけ使える（従量課金）」の観点が書ければ満点です。
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 比較 */}
        <section className="wash" id="diff">
          <div className="col reveal">
            <p className="eyebrow">ITパスポートの勉強法・アプリの比較</p>
            <h2 className="sec-title">{ph('「教材」ではなく、|計画と進捗まで持つ|「コーチ」です。')}</h2>
            <p className="sec-lead">
              参考書にも過去問サイトにも良さがあります。違いは、理解のさせ方と、合格までの道のりを誰が管理するかです。
            </p>
            <p className="sec-lead">
              勉強アプリを選ぶときは、<b>用語を自分の言葉で理解できるか</b>・<b>公式過去問を本番の形式で解けるか</b>・<b>試験日までの計画と進み具合を見てくれるか</b>の3点で比べると、合う道具が見つかります。
            </p>
            <CompareTable rows={CMP_ROWS} />
            <p className="tbl-note">
              ※ 参考書・過去問サイト・動画講座は一般的なサービスの傾向です。併用ももちろん有効です。
            </p>
          </div>
        </section>

        {/* 料金 */}
        <section id="price">
          <div className="col reveal">
            <p className="eyebrow">料金</p>
            <h2 className="sec-title">{ph(`まず${N.freeDays}日間、|全部無料で。|合わなければ|そのままで大丈夫。`)}</h2>

            <div className="tiers">
              <div className="tier">
                <p className="tier-name">無料のまま使えるもの</p>
                <p className="tier-price">
                  ¥0<small>・カード登録不要</small>
                </p>
                <ul>
                  <li>
                    <Check />
                    <span>{ph(`全${N.topics}トピックの|体験教材と解説`)}</span>
                  </li>
                  <li>
                    <Check />
                    <span>{ph(`公式過去問${N.official}問|（独自解説付き）`)}</span>
                  </li>
                  <li>
                    <Check />
                    AI採点 1日{N.freeGrading}回
                  </li>
                  <li>
                    <Check />
                    <span>
                      <span className="ph">学習記録の保存は</span>
                      <b className="ph">登録から{N.freeDays}日間</b>
                    </span>
                  </li>
                </ul>
              </div>
              <div className="tier pro">
                <p className="tier-name">Proで増えること</p>
                <p className="tier-price">
                  {yen(LOWEST_PRICE)}
                  <small>から</small>
                </p>
                <ul>
                  <li>
                    <Check />
                    学習記録を期間中ずっと保存
                  </li>
                  <li>
                    <Check />
                    <span>{ph('記録が合格準備度と|毎日の計画に|反映され続ける')}</span>
                  </li>
                  <li>
                    <Check />
                    <span>{ph(`AI採点が高精度の|Pro採点に|（1日${N.proGrading}回）`)}</span>
                  </li>
                </ul>
              </div>
            </div>

            <div className="plans">
              {PLANS.map(({ key, name, desc, reco }) => {
                const p = plan(key);
                const sub = p.kind === 'subscription';
                return (
                  <div key={key} className={reco ? 'plan reco' : 'plan'}>
                    {reco && <span className="flag">いちばんお得</span>}
                    <p className="pname">{name}</p>
                    <p className="pprice">
                      {yen(p.totalJpy)}
                      {sub && <small>/月</small>}
                    </p>
                    {sub ? (
                      <p className="permo">{ph(`初月20%オフ|（${yen(Math.round(p.totalJpy * 0.8))}）`)}</p>
                    ) : p.months > 1 ? (
                      <p className="permo">月あたり{yen(p.perMonthJpy)}</p>
                    ) : null}
                    <p className="pdesc">{ph(desc)}</p>
                  </div>
                );
              })}
            </div>

            <p className="pay-note">
              <b>教材は現行試験（2027年3月まで）の範囲です。</b>
              4月以降は新制度の出題になる予定です。
              <a href="/guide/exam-changes-2027">試験の変更点</a>
            </p>
            <p className="pay-note">
              <b>買い切りプランに自動更新はありません。</b>
              期間が終わると自動で無料の状態に戻るだけなので、解約を忘れる心配がありません。
            </p>
          </div>
        </section>

        {/* FAQ */}
        <section className="wash" id="faq">
          <div className="narrow reveal">
            <p className="eyebrow">よくある質問</p>
            <h2 className="sec-title">{ph('はじめる前の|疑問に答えます。')}</h2>
            <div className="faq">
              {FAQS.map(({ q, a: [before, bold, after] }) => (
                <details key={q}>
                  <summary>
                    <span>{ph(q)}</span>
                  </summary>
                  <p className="a">
                    {before}
                    <b>{bold}</b>
                    {after}
                  </p>
                </details>
              ))}
            </div>
          </div>
        </section>

        {/* 最後のCTA */}
        <section className="last">
          <div className="col">
            <div className="last-panel reveal">
              <h2>{ph('今日の10分から、|合格までの計画が|始まります。')}</h2>
              <p>
                {ph('試験日を入れれば、|今日やることは|アプリが決めます。')}
                <br />
                {ph('あなたは開いて、|さわるだけ。')}
              </p>
              <div className="last-cta">
                <a className="btn on-dark" href={START_HREF}>
                  {N.freeDays}日間無料で始める
                </a>
                <a className="btn line" href={TRY_HREF}>
                  先に教材を体験する
                </a>
              </div>
              <span className="last-note">
                {ph('クレジットカード不要・|GoogleかLINEで登録・|買い切りプランは自動更新なし')}
              </span>
            </div>
          </div>
        </section>
      </main>

      <footer>
        <div className="col foot-in">
          <div className="foot-brand">
            <p className="logo">ITパスポート学習コーチ</p>
            <p>さわって理解する、ITパスポート試験の学習アプリ。</p>
          </div>
          <nav className="foot-nav" aria-label="無料で読める解説">
            <p className="foot-h">無料で読める解説</p>
            <a href="/guide">ITパスポート学習ガイド</a>
            <Link href="/kaisetsu">テーマ別解説</Link>
            <Link href="/kakomon">過去問解説</Link>
            <Link href="/words">英略語一覧</Link>
          </nav>
          <nav className="foot-nav" aria-label="サービス">
            <p className="foot-h">サービス</p>
            <a href={START_HREF}>ログイン / 無料登録</a>
            <a href="/legal/tokusho">{ph('特定商取引法に|基づく表示')}</a>
            <a href="/privacy">プライバシーポリシー</a>
          </nav>
        </div>
      </footer>
    </div>
  );
}
