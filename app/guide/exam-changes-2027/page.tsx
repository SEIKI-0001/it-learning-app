import Link from "next/link";
import { getGuide, guidePath } from "@/lib/guide/guides";
import { buildGuideMetadata } from "@/lib/guide/seo";
import GuideArticle from "@/components/guide/GuideArticle";
import {
  EXAM_REFORM_SOURCES,
  GuideTable,
  IPA_SOURCES,
  type GuideSource,
} from "@/components/guide/GuideParts";

// 2027年4月からの新試験制度の解説。事実は IPA の公表内容だけに基づく（2026年12月24日確認）。
// 公表物の区分を混ぜない:
//   - 試験要綱 Ver.2.1.0 … 正式版（2026年12月22日掲載）。分野・出題数・合格基準の根拠
//   - ITパスポート シラバス Ver.2.0.2 … 案。正式版 Ver.2.1.0 は2027年1月上旬頃の掲載予定
//   - 試験再開日・申込開始日・新制度の開始時期 … IPA が「予定」としているもの
// IPA が更新したら、本文と lib/guide/guides.ts の dateModified を直す。
// 根拠の一覧は docs/content/ipa-exam-reform-2027.md。

const guide = getGuide("exam-changes-2027");
export const metadata = buildGuideMetadata(guide);

const SOURCES: GuideSource[] = [
  EXAM_REFORM_SOURCES.system,
  EXAM_REFORM_SOURCES.outline,
  EXAM_REFORM_SOURCES.schedule,
  EXAM_REFORM_SOURCES.syllabus,
  {
    label: "IPA「ITパスポート試験 シラバス（案）Ver.2.0.2」（2026年12月22日掲載）",
    url: "https://www.ipa.go.jp/shiken/syllabus/dbu78f0000005zu1-att/syllabus_ip_ver2_0_2.pdf",
  },
  {
    label: "IPA「新試験制度のサンプル問題について」（2026年12月22日更新）",
    url: "https://www.ipa.go.jp/shiken/syllabus/henkou/2026/20260622.html",
  },
  ...IPA_SOURCES,
];

export default function ExamChanges2027Guide() {
  return (
    <GuideArticle
      guide={guide}
      lead={[
        <>
          ITパスポート試験は、<strong>2027年4月以降に実施する試験から新制度の出題</strong>になる予定です。出題分野は「ストラテジ系・マネジメント系・テクノロジ系」から
          <strong>「ビジネス系」「テクノロジ系」「セキュリティ・倫理系」</strong>に変わります。
        </>,
        <>
          現行制度で受けたい人は<strong>2027年3月までに受験</strong>する必要があります。試験時間120分・100問と、総合600点以上・各分野300点以上という基準点は同じです（2026年12月24日に確認したIPAの公表内容）。
        </>,
      ]}
      points={[
        { id: "compare", label: "現行試験と新試験の違い（比較表）" },
        { id: "added", label: "新しく加わる内容と、範囲から外れる内容" },
        { id: "schedule", label: "現行試験はいつまで受けられるか" },
        { id: "decide", label: "現行試験で受けるか、新試験で受けるか" },
        { id: "study", label: "新試験に向けて今からできる勉強" },
        { id: "status", label: "決まっていること・まだ決まっていないこと" },
      ]}
      service={<Service />}
      sources={SOURCES}
    >
      <h2 id="compare">現行試験と新試験の違い（比較表）</h2>
      <p>
        2026年12月22日に、新制度の<strong>試験要綱（Ver.2.1.0）</strong>
        が公表されました。分野ごとの出題数と合格基準はこの要綱で示されています。
      </p>
      <GuideTable caption="ITパスポート試験の現行制度と新制度">
        <thead>
          <tr>
            <th scope="col">項目</th>
            <th scope="col">現行試験（2027年3月まで）</th>
            <th scope="col">新試験（2027年4月から・予定）</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <th scope="row">出題分野と出題数</th>
            <td>ストラテジ系35問程度・マネジメント系20問程度・テクノロジ系45問程度</td>
            <td>ビジネス系45問・テクノロジ系25問・セキュリティ・倫理系30問</td>
          </tr>
          <tr>
            <th scope="row">試験時間・出題数</th>
            <td>120分・100問（四肢択一）</td>
            <td>変更なし</td>
          </tr>
          <tr>
            <th scope="row">総合評価点</th>
            <td>1,000点満点中600点以上</td>
            <td>変更なし</td>
          </tr>
          <tr>
            <th scope="row">分野別評価点</th>
            <td>ストラテジ系・マネジメント系・テクノロジ系がそれぞれ300点以上</td>
            <td>ビジネス系・テクノロジ系・セキュリティ・倫理系がそれぞれ300点以上</td>
          </tr>
          <tr>
            <th scope="row">実施方式</th>
            <td>CBT方式・随時実施</td>
            <td>CBT方式・随時実施</td>
          </tr>
        </tbody>
      </GuideTable>
      <p>
        点数の基準は同じでも、<strong>足切りの対象になる分野が変わります</strong>
        。新試験では、セキュリティ・倫理だけで1つの分野になり、ここが300点に届かないと総合点が高くても不合格です。
      </p>

      <h2 id="added">新しく加わる内容と、範囲から外れる内容</h2>
      <GuideTable caption="新試験の3分野と主な内容（試験要綱 Ver.2.1.0）">
        <thead>
          <tr>
            <th scope="col">分野</th>
            <th scope="col">主な内容</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <th scope="row">ビジネス系</th>
            <td>
              ビジネス変革、経営戦略、サービスマネジメント、プロジェクトマネジメント、マインド・スタンス、データマネジメント、データ分析、AI利活用、経営・組織論、監査
            </td>
          </tr>
          <tr>
            <th scope="row">テクノロジ系</th>
            <td>デジタルサービス・ツール、システムの種類・構成、クラウド、ネットワーク、データベース、AI技術、情報デザイン</td>
          </tr>
          <tr>
            <th scope="row">セキュリティ・倫理系</th>
            <td>情報セキュリティの脅威・管理・対策、情報倫理・AI倫理、ビジネス・プライバシー・セキュリティの関連法規</td>
          </tr>
        </tbody>
      </GuideTable>
      <h3>加わる・強化される内容</h3>
      <ul>
        <li>
          <strong>DXで求められるマインド・スタンス</strong>：変化への適応、協働、小さく試して見直す進め方など
        </li>
        <li>
          <strong>データマネジメントの基礎</strong>：データを管理し、業務で使える状態に保つための考え方
        </li>
        <li>
          <strong>AI時代に対応したセキュリティ・倫理</strong>：生成AIを使うときの注意点、AI倫理など
        </li>
      </ul>
      <h3>ITパスポートの範囲から外れる内容</h3>
      <p>
        試験要綱の出題範囲の表では、<strong>「システムの開発・運用」</strong>
        （システムライフサイクルプロセス、開発・運用の方法論、アルゴリズム・プログラミング）は基本情報技術者試験の範囲で、ITパスポートの対象には入っていません。「セキュリティ実装技術・評価」も対象外です。現行試験で出題される
        <a href={guidePath("it-passport-pseudocode")}>擬似言語</a>
        は、2027年3月までに受ける人に必要な内容です。
      </p>
      <p>
        法律は分野が移ります。現行ではストラテジ系に含まれる関連法規が、新試験ではセキュリティ・倫理系に入ります。
      </p>

      <h2 id="schedule">現行試験はいつまで受けられるか</h2>
      <p>
        IPAは、現行制度での受験を検討している人に<strong>2027年3月までの受験</strong>
        を案内しています。試験システムの入れ替えで、年末年始に休止期間があります。
      </p>
      <GuideTable caption="新試験への移行スケジュール（IPA公表・2026年12月23日更新）" compact>
        <thead>
          <tr>
            <th scope="col">時期</th>
            <th scope="col">内容</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <th scope="row" className="nw">2026年12月27日</th>
            <td>休止前の最後の試験日（会場によってはそれより前に終了）</td>
          </tr>
          <tr>
            <th scope="row" className="nw">12月28日〜</th>
            <td>試験の実施を一時休止</td>
          </tr>
          <tr>
            <th scope="row" className="nw">2027年1月12日</th>
            <td>ITパスポート試験の申込受付を開始予定</td>
          </tr>
          <tr>
            <th scope="row" className="nw">1月19日</th>
            <td>試験を再開予定（3月までは現行制度の出題）</td>
          </tr>
          <tr>
            <th scope="row" className="nw">4月以降</th>
            <td>新制度の出題に切り替え</td>
          </tr>
        </tbody>
      </GuideTable>
      <p>
        <strong>申し込むときは試験日の月に注意してください。</strong>
        1月の受付開始時点で4月の試験日も選べる予定ですが、4月以降を選ぶと新制度の試験になります。申込サイトの変更など手続きの注意点は
        <a href={guidePath("it-passport-application")}>申し込みガイド</a>にまとめています。
      </p>

      <h2 id="decide">現行試験で受けるか、新試験で受けるか</h2>
      <p>どちらが良いかは、3月までに使える時間と、今の学習の進み具合で決まります。</p>
      <GuideTable>
        <thead>
          <tr>
            <th scope="col">あなたの状況</th>
            <th scope="col">おすすめ</th>
            <th scope="col">理由</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <th scope="row">すでに勉強を始めている</th>
            <td>現行試験で3月までに受ける</td>
            <td>今の参考書・過去問がそのまま使え、学んだ内容が直接得点につながる</td>
          </tr>
          <tr>
            <th scope="row">これから始めるが、3月までに学習時間を取れる</th>
            <td>現行試験を目指す</td>
            <td>教材と公開過去問が豊富で、対策の方針を立てやすい</td>
          </tr>
          <tr>
            <th scope="row">3月までは時間が取れない</th>
            <td>新試験を前提に準備する</td>
            <td>出題数の配分も範囲も変わるため、新しいシラバスに合わせて計画するほうが無駄が少ない</td>
          </tr>
          <tr>
            <th scope="row">3月に受けて、不合格なら受け直すつもり</th>
            <td>2月までに1回目を受ける</td>
            <td>4月以降の受け直しは新制度になる。3月中に再受験するには日程の余裕が必要</td>
          </tr>
        </tbody>
      </GuideTable>
      <p>
        現行試験を目指す場合は、試験日を先に決めてから逆算するのが近道です。何日前から何をやるかは
        <a href={guidePath("study-plan")}>試験日から逆算する学習計画</a>、必要な時間の見積もりは
        <a href={guidePath("study-time")}>勉強時間の目安</a>で解説しています。
      </p>

      <h2 id="study">新試験に向けて今からできる勉強</h2>
      <p>分野の区切りは変わりますが、両方の試験に共通する内容は多くあります。今の学習がすべて無駄になるわけではありません。</p>
      <ul>
        <li>情報セキュリティ・情報倫理・関連法規は、あわせて30問を占める分野になるため優先して理解する</li>
        <li>ネットワーク・データベース・クラウドなどの基礎は、新試験でもテクノロジ系に残る</li>
        <li>経営戦略・会計・プロジェクトマネジメントは、最も出題数の多いビジネス系の土台になる</li>
        <li>マインド・スタンス、データマネジメント、AI倫理は、IPAのサンプル問題で問われ方をつかむ</li>
      </ul>
      <p>
        公開されている過去問は、すべて現行制度で出題されたものです。新試験の対策に使うときは、範囲から外れる開発・プログラミングの問題を分けて考え、新しく加わる内容を別に補ってください。
      </p>

      <h2 id="status">決まっていること・まだ決まっていないこと</h2>
      <GuideTable caption="公表物の状況（2026年12月24日確認）">
        <thead>
          <tr>
            <th scope="col">区分</th>
            <th scope="col">内容</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <th scope="row">正式に公表</th>
            <td>試験要綱 Ver.2.1.0（分野、出題数、試験時間、合格基準、出題範囲の体系）</td>
          </tr>
          <tr>
            <th scope="row">予定</th>
            <td>2027年4月の新制度開始、1月12日の申込受付開始、1月19日の試験再開</td>
          </tr>
          <tr>
            <th scope="row">案の段階</th>
            <td>ITパスポートのシラバス Ver.2.0.2（細かい用語例）。内容は変わる可能性がある</td>
          </tr>
          <tr>
            <th scope="row">これから公表</th>
            <td>シラバス正式版 Ver.2.1.0 と追加のサンプル問題（2027年1月上旬頃の予定）</td>
          </tr>
          <tr>
            <th scope="row">確認できていない</th>
            <td>新試験の受験手数料、1月からの申込サイトのURL、今の利用者IDを引き継げるか</td>
          </tr>
        </tbody>
      </GuideTable>
      <p className="g-note">
        予定は変わることがあります。申し込む前に、必ず
        <a href={EXAM_REFORM_SOURCES.schedule.url} rel="noopener" target="_blank">
          IPAの最新のお知らせ
        </a>
        を確認してください。
      </p>
    </GuideArticle>
  );
}

function Service() {
  return (
    <>
      <p>
        ITパスポート学習コーチの教材と<Link href="/kakomon">公式過去問</Link>
        は、<strong>現行試験（ストラテジ系・マネジメント系・テクノロジ系）の出題範囲</strong>
        に沿っています。2027年3月までに受ける人は、そのまま使えます。試験日を2027年4月以降に設定すると、学習計画と100問模試は新試験の範囲と分野別出題数に切り替わります。新しく加わる内容の教材は、まだありません。
      </p>
      <ul>
        <li>試験日と1日に使える時間を入れると、残りの日数から「今日やること」を毎日組みます</li>
        <li>予定より遅れても、立て直し案で試験日までの計画を引き直せます</li>
        <li>間違えた問題は、自動で復習リストに戻ります</li>
      </ul>
    </>
  );
}
