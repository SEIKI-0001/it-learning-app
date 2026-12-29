"use client";

import type { ReactNode } from "react";
import { DivisionCompanyPanel, GovernancePanel } from "./corporation/CorpExamPanels";
import OrgFormsPanel from "./corporation/OrgFormsPanel";
import { Arrow, Box, Caption, Lead, PointsPanel } from "./diagram/DiagramParts";
import { Panel, SectionTitle } from "./ui";
import { InlineIcon } from "@/components/ui/Pictogram";

// 「株式会社のしくみと組織形態」。関係・構造が本質なので静的な図解だけで見せる（動きは付けない）。
//   ① 所有と経営：株主 → 株主総会 → 取締役会 → 業務執行 の縦の関係図（左帯で「所有／経営」を分ける）
//   ② 経営陣の役割（CxO）：CEO・COO・CFO・CIO・CTO が何に責任をもつか（静的な表）
//   ③ 会社の目的を示す言葉：経営理念 → ミッション → ビジョン → 経営目標 の積み上げ
//   ④ 4つの組織形態：同じ4人をタブで組み替え、佐藤さんの上司が誰になるかで比べる（corporation/OrgFormsPanel）
//   ⑤ 見分ける順番：期間限定？ → 上司が2人？ → 何で分ける？ の判定フロー
//   ⑥ コーポレートガバナンス／⑦ 事業部制の具体とカンパニー制・人材のIT … 過去問の出題に合わせて追加（corporation/CorpExamPanels）
//   ⑧ 試験ポイント

export default function CorporationOrganizationExperience() {
  return (
    <div className="space-y-5">
      <Lead>
        会社の<b>「持ち主」と「動かす人」は別</b>です。まず上から下への関係を見て、そのあと部署の分け方（組織形態）を並べて比べます。
      </Lead>
      <OwnershipPanel />
      <CxoPanel />
      <PurposePanel />
      <OrgFormsPanel step={4} />
      <OrgDecisionPanel />
      <GovernancePanel step={6} />
      <DivisionCompanyPanel step={7} />
      <PointsPanel
        step={8}
        points={[
          <>取締役を<b>選ぶ</b>のは株主総会、経営の重要事項を<b>決めて監督</b>するのは取締役会</>,
          <>所有（株主）と経営（取締役・経営者）を分ける＝<b>所有と経営の分離</b></>,
          <>CIO＝<b>情報（IT）</b>戦略、CTO＝<b>技術</b>戦略、CFO＝<b>財務</b>の責任者。真ん中の1文字で見分ける</>,
          <>2つの軸が交差＝<b>マトリックス</b>、目的のための期間限定チーム＝<b>プロジェクト</b></>,
          <>独立採算の社内会社＝<b>カンパニー制</b>、経営者への監視・監督＝<b>ガバナンス</b></>,
        ]}
        traps={[
          ["株主が日々の業務を直接指揮する", "株主は株主総会で**取締役を選ぶ**。業務は**経営者**が執行する"],
          ["取締役会が取締役を選任する", "取締役を選任するのは**株主総会**"],
          ["情報システム戦略の責任者はCTO", "情報（**I**nformation）＝**CIO**。CTOは技術（Technology）戦略の責任者"],
          ["マトリックス組織とプロジェクト組織は同じ", "マトリックス＝**上司2人の常設組織**／プロジェクト＝**期間限定**チーム"],
        ]}
      />
    </div>
  );
}

// ---------------------------------------------------------------------------
// ① 所有と経営
// ---------------------------------------------------------------------------

function OwnershipPanel() {
  return (
    <Panel>
      <SectionTitle step={1}>所有と経営 ― 誰が誰を選ぶ？</SectionTitle>
      <p className="mt-2 text-sm leading-relaxed text-gray-600">矢印は「上が下を選ぶ・任せる」。左の帯が、会社を<b className="text-gray-800">持つ側</b>と<b className="text-gray-800">動かす側</b>です。</p>

      <div className="mt-3 grid grid-cols-[2.25rem_1fr] gap-x-2" data-testid="corp-ownership">
        {/* 所有 */}
        <Band tone="own" rows="row-span-3">所有</Band>
        <Box tone="soft" sub="お金を出した会社の持ち主">株主</Box>
        <Arrow label="集まって議決する" />
        <Box tone="soft" sub="取締役の選任・定款変更など基本事項を決める">株主総会</Box>

        {/* 経営 */}
        <Band tone="run" rows="row-span-5">経営</Band>
        <Arrow tone="brand" label="取締役を選任する" />
        <Box tone="brand" sub="経営の重要事項を決め、執行を監督する">取締役会</Box>
        <div className="flex items-center justify-center gap-5 py-0.5 text-[11px] font-bold text-gray-500" aria-hidden>
          <span><span className="text-base text-brand-500">↓</span> 業務を任せる</span>
          <span><span className="text-base text-brand-500">↑</span> 報告・監督</span>
        </div>
        <Box sub="代表取締役など。方針に沿って事業を動かす">経営者（業務執行）</Box>
        <Arrow label="指示" />

        <div />
        <Box tone="muted" sub="営業・製造・開発…">社員・各部門の日々の業務</Box>
      </div>

      <div className="mt-3 rounded-xl bg-rose-50 px-3 py-2 text-[13px] leading-relaxed text-rose-800 ring-1 ring-rose-200">
        ✕ 株主が現場へ直接「こうしろ」と指示する線は<b>ありません</b>。株主が口を出せるのは株主総会での議決（取締役を選ぶなど）です。
      </div>
      <p className="mt-2 text-[13px] leading-relaxed text-gray-600">
        <InlineIcon name="lightbulb" />持ち主（所有）と、経営のプロ（経営）を分ける＝<b className="text-gray-800">所有と経営の分離</b>。
      </p>
    </Panel>
  );
}

function Band({ children, tone, rows }: { children: ReactNode; tone: "own" | "run"; rows: string }) {
  return (
    <div
      className={`${rows} grid place-items-center rounded-lg text-xs font-bold [writing-mode:vertical-rl] ${
        tone === "own" ? "bg-brand-50 text-brand-700 ring-1 ring-brand-200" : "bg-brand-600 text-white"
      }`}
    >
      {children}
    </div>
  );
}

// ---------------------------------------------------------------------------
// ② 経営陣の役割（CxO）
// ---------------------------------------------------------------------------

const CXO = [
  { code: "CEO", key: "Executive", name: "最高経営責任者", role: "経営全体の最終責任者" },
  { code: "COO", key: "Operating", name: "最高執行責任者", role: "日々の業務の執行を統括" },
  { code: "CFO", key: "Financial", name: "最高財務責任者", role: "財務・資金調達・会計" },
  { code: "CIO", key: "Information", name: "最高情報責任者", role: "経営戦略に沿った情報システム戦略・IT投資" },
  { code: "CTO", key: "Technology", name: "最高技術責任者", role: "技術戦略・研究開発（技術経営）" },
];

function CxoPanel() {
  return (
    <Panel>
      <SectionTitle step={2}>経営陣の役割 ― CEO・CIO・CTO…</SectionTitle>
      <p className="mt-2 text-sm leading-relaxed text-gray-600">
        経営者の中で、担当分野ごとに最高責任者を置きます。<b className="text-gray-800">C○O の真ん中の1文字</b>が担当分野です。
      </p>
      <div className="mt-3 space-y-1.5" data-testid="corp-cxo">
        {CXO.map((c) => (
          <div key={c.code} className="flex items-stretch gap-2">
            <span className="grid w-14 flex-none place-items-center rounded-lg bg-brand-600 text-sm font-bold text-white">{c.code}</span>
            <div className="flex-1 rounded-lg bg-white px-2.5 py-1.5 ring-1 ring-gray-200">
              <div className="text-[13px] font-bold text-gray-800">
                {c.name}
                <span className="ml-1.5 text-[11px] font-normal text-gray-500">Chief <b className="font-bold text-brand-700">{c.key}</b> Officer</span>
              </div>
              <div className="text-[12px] text-gray-600">{c.role}</div>
            </div>
          </div>
        ))}
      </div>
      <p className="mt-3 text-[13px] leading-relaxed text-gray-600">
        <InlineIcon name="lightbulb" />取り違えやすいのは <b className="text-gray-800">CIO（情報）</b> と <b className="text-gray-800">CTO（技術）</b>。IT投資や情報システムならCIO、製品の技術や研究開発ならCTOです。
      </p>
    </Panel>
  );
}

// ---------------------------------------------------------------------------
// ③ 経営理念・ミッション・ビジョン
// ---------------------------------------------------------------------------

const PURPOSE = [
  { name: "経営理念", what: "大切にする根本の考え方", ex: "「地域の毎日においしさを」" },
  { name: "ミッション", what: "社会で果たす使命・存在意義", ex: "「焼きたてを毎朝届ける」" },
  { name: "ビジョン", what: "実現したい将来像", ex: "「5年後、市内で一番通われる店」" },
  { name: "経営目標", what: "数字で測れる到達点", ex: "「来年の売上 1.2倍」" },
];

function PurposePanel() {
  return (
    <Panel>
      <SectionTitle step={3}>会社の「目的」を示す言葉</SectionTitle>
      <p className="mt-2 text-sm leading-relaxed text-gray-600">パン屋を例に、<b className="text-gray-800">土台（考え方）から具体（数字）へ</b>積み上げます。</p>
      <div className="mt-3 space-y-1" data-testid="corp-purpose">
        {PURPOSE.map((p, i) => (
          <div key={p.name} className="flex items-stretch gap-2">
            <div
              className={`grid w-24 flex-none place-items-center rounded-lg px-1 py-2 text-[13px] font-bold ${
                i === 0 ? "bg-brand-700 text-white" : i === 1 ? "bg-brand-500 text-white" : i === 2 ? "bg-brand-200 text-brand-900" : "bg-gray-100 text-gray-700"
              }`}
            >
              {p.name}
            </div>
            <div className="flex-1 rounded-lg bg-white px-2.5 py-1.5 ring-1 ring-gray-200">
              <div className="text-[13px] font-bold text-gray-800">{p.what}</div>
              <div className="text-[12px] text-gray-500">例：{p.ex}</div>
            </div>
          </div>
        ))}
      </div>
      <div className="mt-1 flex justify-between px-1 text-[11px] font-bold text-gray-500" aria-hidden>
        <span>↑ 変わりにくい・抽象的</span>
        <span>具体的・数字 ↓</span>
      </div>
      <p className="mt-2 text-[13px] leading-relaxed text-gray-600"><InlineIcon name="lightbulb" />「使命・存在意義」なら<b className="text-gray-800">ミッション</b>、「将来こうなりたい姿」なら<b className="text-gray-800">ビジョン</b>。</p>
    </Panel>
  );
}

// ---------------------------------------------------------------------------
// ⑤ 見分ける順番
// ---------------------------------------------------------------------------

function Question({ children }: { children: ReactNode }) {
  return <div className="rounded-lg bg-white px-2 py-1.5 text-center text-[13px] font-bold text-gray-800 ring-2 ring-brand-300">{children}</div>;
}

function Yes({ children }: { children: ReactNode }) {
  return (
    <div className="flex items-center gap-1.5">
      <span className="flex-none text-[11px] font-bold text-emerald-700">はい →</span>
      <Box tone="ok" className="flex-1">
        {children}
      </Box>
    </div>
  );
}

function OrgDecisionPanel() {
  return (
    <Panel>
      <SectionTitle step={5}>問題文から見分ける順番</SectionTitle>
      <p className="mt-2 text-sm leading-relaxed text-gray-600">上から順に3つ聞けば、どの形態かが1つに決まります。</p>
      <div className="mt-3 space-y-1.5" data-testid="corp-decision">
        <Question>① 目的のための<b>期間限定</b>チーム？</Question>
        <Yes>プロジェクト組織</Yes>
        <Arrow label="いいえ" />
        <Question>② <b>上司（指揮系統）が2つ</b>ある？</Question>
        <Yes>マトリックス組織</Yes>
        <Arrow label="いいえ" />
        <Question>③ 何で分けている？</Question>
        <div className="grid grid-cols-2 gap-1.5">
          <div>
            <Caption className="mb-0.5 text-center">営業・製造など仕事の種類</Caption>
            <Box tone="ok">職能別組織</Box>
          </div>
          <div>
            <Caption className="mb-0.5 text-center">製品・地域</Caption>
            <Box tone="ok">事業部制組織</Box>
          </div>
        </div>
      </div>
    </Panel>
  );
}
