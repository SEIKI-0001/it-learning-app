"use client";

import { useState } from "react";
import { LaborRelationDiagram } from "./labor/RelationDiagram";
import { OfficeScene, type LaborMode, type Scenario } from "./labor/OfficeScene";
import { useInView } from "./scene/useInView";
import { useReducedMotion } from "./scene/useReducedMotion";
import { Panel, SectionTitle } from "./ui";

// ============================================================================
// 「労働・取引関連法規（派遣と請負）」専用の体験。
//   ① 同じオフィスの 2.5D 模型で、派遣／請負の「指示の矢印」の通り道を見比べる。
//      請負では注文主が作業者へ直接指示してみる → 責任者を飛び越える赤い矢印＋指揮命令関係の警告
//   ② 指示してよい？ ○×クイズ（偽装請負に注意）
//   ③ 契約の3つの形（派遣・請負・準委任）
//   ④ 取適法（旧 下請法）と労働基準法
// ============================================================================

const CONTRACTS = [
  { k: "派遣", promise: "労働力の提供", cmd: "できる", done: "―" },
  { k: "請負", promise: "仕事の完成", cmd: "できない", done: "負う" },
  { k: "準委任", promise: "業務の遂行", cmd: "できない", done: "負わない" },
];

function ContractTable() {
  return (
    <Panel>
      <SectionTitle step={4}>もう1つの形「準委任」と並べる</SectionTitle>
      <p className="mt-2 text-sm leading-relaxed text-gray-600">
        <b className="text-gray-900">準委任</b>は、システム運用の支援や調査のように、<b className="text-gray-900">仕事を適切に行うこと</b>を約束する契約です。
      </p>
      <div className="mt-3 overflow-hidden rounded-xl ring-1 ring-gray-300" data-testid="labor-contracts">
        <table className="w-full text-[13px] leading-snug">
          <thead>
            <tr className="bg-gray-100 text-gray-700">
              <th className="px-2 py-2 text-left font-bold">契約</th>
              <th className="px-2 py-2 text-center font-bold">約束すること</th>
              <th className="px-2 py-2 text-center font-bold">頼む側の直接指示</th>
              <th className="px-2 py-2 text-center font-bold">完成の責任</th>
            </tr>
          </thead>
          <tbody>
            {CONTRACTS.map((c) => (
              <tr key={c.k} className="border-t border-gray-200 bg-white text-gray-700">
                <td className="whitespace-nowrap px-2 py-2.5 font-bold text-gray-900">{c.k}</td>
                <td className="px-2 py-2.5 text-center">{c.promise}</td>
                <td className={`px-2 py-2.5 text-center font-bold ${c.cmd === "できる" ? "text-emerald-700" : "text-rose-700"}`}>{c.cmd}</td>
                <td className="px-2 py-2.5 text-center">{c.done}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-3 text-sm leading-relaxed text-gray-700">
        直接指示できるのは<b className="text-gray-900">派遣だけ</b>。請負と準委任の違いは<b className="text-gray-900">完成を約束するか</b>です。
      </p>
    </Panel>
  );
}

const TORITEKI = [
  ["呼び名", "親事業者・下請事業者", "委託事業者・中小受託事業者"],
  ["対象の決め方", "資本金の基準", "資本金に加えて、従業員数の基準"],
  ["支払い", "手形が使われていた", "手形払は禁止"],
  ["代金の決定", "買いたたきを禁止", "協議に応じず一方的に決めることも禁止"],
];

function ToritekiPanel() {
  return (
    <Panel>
      <SectionTitle step={5}>取適法 ― 仕事を受ける中小の会社を守る</SectionTitle>
      <p className="mt-2 text-sm leading-relaxed text-gray-600">
        <b className="text-gray-900">中小受託取引適正化法（取適法）</b>は、以前の<b className="text-gray-900">下請法</b>が改正され、2026年1月に施行された法律です。
        発注側が強い立場を使って、支払いを遅らせたり代金を値切ったりするのを防ぎます。
      </p>
      <div className="mt-3 overflow-hidden rounded-xl ring-1 ring-gray-300" data-testid="labor-toriteki">
        <table className="w-full table-fixed text-[13px] leading-snug [word-break:auto-phrase]">
          <thead>
            <tr className="bg-gray-100 text-gray-700">
              <th className="w-[5.2rem] px-2 py-2 text-left font-bold">変わった点</th>
              <th className="px-2 py-2 text-left font-bold">下請法</th>
              <th className="px-2 py-2 text-left font-bold text-brand-800">取適法</th>
            </tr>
          </thead>
          <tbody>
            {TORITEKI.map(([k, before, after]) => (
              <tr key={k} className="border-t border-gray-200 bg-white">
                <td className="px-2 py-2.5 font-bold text-gray-900">{k}</td>
                <td className="px-2 py-2.5 text-gray-600">{before}</td>
                <td className="px-2 py-2.5 font-bold text-gray-900">{after}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-3 text-[13px] leading-relaxed text-gray-600">「下請法」で出てきたら、取適法の古い呼び名だと考えます。</p>
    </Panel>
  );
}

function Basics() {
  return (
    <Panel>
      <SectionTitle step={6}>労働基準法＝働く人を守る基本ルール</SectionTitle>
      <p className="mt-2 text-sm leading-relaxed text-gray-600">
        <b className="text-gray-800">労働基準法</b>は、労働時間・休日・賃金などの最低限のルールを定め、
        働く人を守る基本の法律です。
      </p>
      <div className="mt-3 grid grid-cols-3 gap-2 text-center">
        {["労働時間", "休日・休暇", "賃金"].map((t) => (
          <div key={t} className="rounded-xl bg-gray-50 px-2 py-3 text-sm font-bold text-gray-800 ring-1 ring-gray-200">
            {t}
          </div>
        ))}
      </div>
    </Panel>
  );
}

function RelationPanel() {
  return (
    <Panel>
      <SectionTitle step={1}>派遣と請負：3者の関係</SectionTitle>
      <p className="mt-2 text-sm leading-relaxed text-gray-600">
        上段が契約を結ぶ2つの会社、下段が実際に働く人。<b className="text-gray-800">右上の会社から働く人への線</b>だけを見比べてください。
      </p>
      <LaborRelationDiagram />
      <dl className="mt-4 divide-y divide-gray-200 border-y border-gray-200 text-sm">
        <div className="grid grid-cols-[4.5rem_1fr] gap-2 py-2.5">
          <dt className="font-bold text-gray-900">派遣</dt>
          <dd className="text-gray-700">
            雇うのは<b className="text-gray-900">派遣元</b>、仕事の指示（指揮命令）を出すのは<b className="text-gray-900">派遣先</b>。
          </dd>
        </div>
        <div className="grid grid-cols-[4.5rem_1fr] gap-2 py-2.5">
          <dt className="font-bold text-gray-900">請負</dt>
          <dd className="text-gray-700">
            雇うのも指示するのも<b className="text-gray-900">請負会社</b>。発注元は<b className="text-gray-900">作業者へ直接指示しない</b>（仕事の完成を会社に頼むだけ）。
          </dd>
        </div>
      </dl>
    </Panel>
  );
}

type Tab = { mode: LaborMode; label: string };
const TABS: Tab[] = [
  { mode: "haken", label: "派遣" },
  { mode: "ukeoi", label: "請負" },
];

function InstructionOffice() {
  const reducedMotion = useReducedMotion();
  const [ref, inView] = useInView<HTMLDivElement>();
  const [mode, setMode] = useState<LaborMode>("haken");
  const [scenario, setScenario] = useState<Scenario>("haken");
  const [runKey, setRunKey] = useState(0);
  const gisou = scenario === "gisou";

  const play = (next: Scenario) => {
    setScenario(next);
    setRunKey((k) => k + 1);
  };
  const choose = (m: LaborMode) => {
    setMode(m);
    play(m);
  };

  return (
    <Panel>
      <SectionTitle step={2}>作業者に指示を出すのは、派遣なら派遣先、請負なら請負会社</SectionTitle>
      <p className="mt-2 text-sm leading-relaxed text-gray-600">
        同じオフィスで、<b className="text-gray-800">指示の矢印がどこを通るか</b>を見比べよう。
        <span className="text-[11px] text-gray-500">（シャツの色＝雇っている会社）</span>
      </p>

      <div className="mt-3 grid grid-cols-2 gap-1.5 rounded-xl bg-gray-100 p-1" role="tablist" aria-label="契約の形">
        {TABS.map((t) => (
          <button
            key={t.mode}
            type="button"
            role="tab"
            aria-selected={mode === t.mode}
            onClick={() => choose(t.mode)}
            className={`rounded-lg py-2 text-sm font-bold transition active:scale-95 ${
              mode === t.mode ? "bg-brand-600 text-white" : "text-gray-500"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div ref={ref} className="mx-auto mt-3 max-w-[420px]">
        <OfficeScene key={`${scenario}-${runKey}`} mode={mode} scenario={scenario} reducedMotion={reducedMotion} active={inView} />
      </div>

      {mode === "ukeoi" && (
        <div className="mt-2 flex gap-1.5">
          {!gisou ? (
            <button
              type="button"
              onClick={() => play("gisou")}
              className="flex-1 rounded-xl bg-white py-2.5 text-sm font-bold text-rose-700 ring-2 ring-rose-300 transition active:scale-95"
            >
              注文主が、作業者へ直接指示する
            </button>
          ) : (
            <button
              type="button"
              onClick={() => play("ukeoi")}
              className="flex-1 rounded-xl bg-white py-2.5 text-sm font-bold text-gray-700 ring-1 ring-gray-300 transition active:scale-95"
            >
              ↺ 本来の流れに戻す
            </button>
          )}
        </div>
      )}
    </Panel>
  );
}

const QUIZ: { t: string; ans: "OK" | "NG"; why: string }[] = [
  {
    t: "【派遣】派遣先の社員が、来てもらった派遣スタッフに直接作業の指示を出した。",
    ans: "OK",
    why: "派遣では派遣先が作業者に直接指示できる。正しい。",
  },
  {
    t: "【請負】注文した会社が、請負会社の作業者に毎日直接こまかく指示を出した。",
    ans: "NG",
    why: "請負では作業者への指示は請負会社が行う。注文主が日々直接指示していると、実態によっては偽装請負と判断されるおそれがある。",
  },
  {
    t: "【請負】仕事のやり方や進め方は、請負会社が自分たちで決めて進めた。",
    ans: "OK",
    why: "請負では受注した会社が作業を指揮する。正しい。",
  },
];

function Quiz() {
  const [answers, setAnswers] = useState<Record<number, string>>({});
  return (
    <Panel>
      <SectionTitle step={3}>その指示、OK？　NG？</SectionTitle>
      <ul className="mt-3 space-y-2.5">
        {QUIZ.map((q, i) => {
          const chosen = answers[i];
          const correct = chosen === q.ans;
          return (
            <li key={i} className="rounded-xl bg-gray-50 p-3 ring-1 ring-gray-200">
              <div className="text-sm font-bold text-gray-800">{q.t}</div>
              <div className="mt-2 flex gap-1.5">
                {(["OK", "NG"] as const).map((opt) => {
                  const picked = chosen === opt;
                  const tone = !chosen
                    ? "text-gray-600 ring-1 ring-gray-300"
                    : picked
                      ? opt === q.ans
                        ? "bg-emerald-500 text-white"
                        : "bg-rose-500 text-white"
                      : opt === q.ans
                        ? "ring-2 ring-emerald-400 text-emerald-700"
                        : "text-gray-400 ring-1 ring-gray-200";
                  return (
                    <button
                      key={opt}
                      onClick={() => setAnswers((p) => ({ ...p, [i]: opt }))}
                      className={`flex-1 rounded-lg px-3 py-1.5 text-sm font-bold transition active:scale-95 ${tone}`}
                    >
                      {opt === "OK" ? "問題なし" : "問題あり"}
                    </button>
                  );
                })}
              </div>
              {chosen && (
                <p className={`mt-2 text-xs font-medium ${correct ? "text-emerald-700" : "text-rose-600"}`}>
                  {correct ? "正解！ " : `正解は「${q.ans === "OK" ? "問題なし" : "問題あり"}」。 `}
                  {q.why}
                </p>
              )}
            </li>
          );
        })}
      </ul>
    </Panel>
  );
}

export default function LaborLawsExperience() {
  return (
    <div className="space-y-5">
      <div className="border-l-[3px] border-gray-900 py-0.5 pl-4 text-[15px] leading-[1.8] text-gray-700 [&_b]:font-bold [&_b]:text-gray-900">
        派遣と請負は、どちらも「よその会社の人に仕事をしてもらう」形。違いは<b>だれが作業者に指示を出すか</b>です。
        まず3者の関係図で違いをつかみ、次にオフィスの模型で確かめます。
      </div>

      <RelationPanel />
      <InstructionOffice />
      <Quiz />
      <ContractTable />
      <ToritekiPanel />
      <Basics />
    </div>
  );
}
