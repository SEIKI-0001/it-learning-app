"use client";

import { useState } from "react";
import { Lead, PointsPanel } from "./diagram/DiagramParts";
import { Panel, SectionTitle } from "./ui";
import Icon, { type IconName } from "@/components/ui/Icon";

// 「プロジェクトのコミュニケーション管理」。
//   ① コミュニケーション計画：誰に・何を・いつ・どの手段で、を1枚の表にする
//   ② 通信経路：人数を増やすと線（1対1の組）がどう増えるか。n(n−1)/2 の ÷2 の意味も図で確かめる
//   ③ 増えすぎた経路の減らし方：窓口（ハブ）と共有の場所
//   ④ 試験ポイント

export default function ProjectCommunicationExperience() {
  return (
    <div className="space-y-5">
      <Lead>
        プロジェクトの失敗には「聞いていない」「知らなかった」がつきものです。<b>必要な人に、必要な情報が届く道</b>を先に決めておくのが、コミュニケーション管理です。
      </Lead>
      <PlanPanel />
      <ChannelPanel />
      <HubPanel />
      <PointsPanel
        step={4}
        points={[
          <>コミュニケーション計画＝<b>誰に・何を・いつ・どの手段で</b>伝えるかを決める</>,
          <>通信経路の数＝<b>n×(n−1)÷2</b>。6人なら 6×5÷2＝<b>15本</b></>,
          <>承認された変更は、<b>影響を受ける人すべて</b>に、内容・理由・時期を共有する</>,
        ]}
        traps={[
          ["6人なら、経路は6本", "人数ではなく**2人組の数**を数えるので15本"],
          ["6人なら 6×5＝30本", "AからBとBからAは**同じ1本**。二重に数えた分を**2で割る**"],
          ["変更した内容は、担当者だけが知っていればよい", "テストや運用など、**影響を受ける人**にも伝える"],
        ]}
      />
    </div>
  );
}

// ---------------------------------------------------------------------------
// ① コミュニケーション計画
// ---------------------------------------------------------------------------

const PLAN: { who: string; icon: IconName; what: string; when: string; how: string }[] = [
  { who: "経営層", icon: "briefcase", what: "進み具合と費用の要点", when: "月1回", how: "報告書" },
  { who: "利用部門", icon: "monitor", what: "仕様の確認、変更の相談", when: "週1回", how: "定例会議" },
  { who: "開発者", icon: "laptop", what: "今日の作業と困りごと", when: "毎日", how: "短い朝会・チャット" },
  { who: "全員", icon: "users", what: "承認された変更", when: "決まったらすぐ", how: "課題管理表＋通知" },
];

function PlanPanel() {
  return (
    <Panel>
      <SectionTitle step={1}>誰に・何を・いつ・どの手段で</SectionTitle>
      <p className="mt-2 text-sm leading-relaxed text-gray-600">
        相手によって、知りたいことも頻度も違います。この<b className="text-gray-900">4つ</b>をそろえて決めたものが<b className="text-gray-900">コミュニケーション計画</b>です。
      </p>
      <div className="mt-3 overflow-hidden rounded-xl ring-1 ring-gray-300" data-testid="comm-plan">
        <table className="w-full table-fixed text-[13px] leading-snug [word-break:auto-phrase]">
          <colgroup>
            <col className="w-[23%]" />
            <col className="w-[31%]" />
            <col className="w-[20%]" />
            <col className="w-[26%]" />
          </colgroup>
          <thead>
            <tr className="bg-gray-100 text-gray-700">
              {["誰に", "何を", "いつ", "どの手段で"].map((h) => (
                <th key={h} className="px-2 py-2 text-left font-bold">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {PLAN.map((r) => (
              <tr key={r.who} className="border-t border-gray-200 bg-white align-top text-gray-700">
                <td className="px-2 py-2.5 font-bold text-gray-900">
                  <Icon name={r.icon} className="mb-1 h-6 w-6 text-brand-600" />
                  {r.who}
                </td>
                <td className="px-2 py-2.5">{r.what}</td>
                <td className="px-2 py-2.5">{r.when}</td>
                <td className="px-2 py-2.5">{r.how}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-3 text-sm leading-relaxed text-gray-700">
        全員に全部を送ると、大事な知らせが埋もれます。<b className="text-gray-900">相手に合わせて分ける</b>のがコツです。
      </p>
    </Panel>
  );
}

// ---------------------------------------------------------------------------
// ② 通信経路の数
// ---------------------------------------------------------------------------

const MIN = 2;
const MAX = 8;

/** 全員が1対1で連絡し合うときの経路の数 */
export function channelCount(n: number): number {
  return (n * (n - 1)) / 2;
}

function points(n: number, r = 78, c = 100) {
  return Array.from({ length: n }, (_, i) => {
    const angle = -Math.PI / 2 + (2 * Math.PI * i) / n;
    return { x: Math.round((c + r * Math.cos(angle)) * 10) / 10, y: Math.round((c + r * Math.sin(angle)) * 10) / 10 };
  });
}

function Network({ n, hub = false, label }: { n: number; hub?: boolean; label: string }) {
  const ps = points(n);
  const pairs = ps.flatMap((_, i) => ps.slice(i + 1).map((__, j) => [i, i + 1 + j] as const));
  return (
    <svg viewBox="0 0 200 200" className="mx-auto w-full max-w-[220px]" role="img" aria-label={label}>
      {pairs
        .filter(([a]) => !hub || a === 0)
        .map(([a, b]) => (
          <line
            key={`${a}-${b}`}
            x1={ps[a].x}
            y1={ps[a].y}
            x2={ps[b].x}
            y2={ps[b].y}
            stroke={!hub && b === n - 1 ? "var(--color-brand-600)" : "var(--color-gray-400)"}
            strokeWidth={!hub && b === n - 1 ? 2.4 : 1.6}
            data-channel
          />
        ))}
      {ps.map((p, i) => {
        const strong = hub ? i === 0 : i === n - 1;
        return (
          <g key={i}>
            <circle cx={p.x} cy={p.y} r="13" fill={strong ? "var(--color-brand-600)" : "var(--color-white)"} stroke={strong ? "var(--color-brand-600)" : "var(--color-gray-500)"} strokeWidth="1.6" />
            <text x={p.x} y={p.y + 4.2} textAnchor="middle" fontSize="12" fontWeight="700" fill={strong ? "var(--color-white)" : "var(--color-gray-900)"}>
              {String.fromCharCode(65 + i)}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

function ChannelPanel() {
  const [n, setN] = useState(4);
  const btn =
    "grid h-11 w-11 place-items-center rounded-full bg-white text-xl font-bold text-brand-700 ring-1 ring-gray-300 transition active:scale-95 disabled:opacity-40";
  return (
    <Panel>
      <SectionTitle step={2}>1人増えると、連絡の道は何本増える？</SectionTitle>
      <p className="mt-2 text-sm leading-relaxed text-gray-600">
        全員が1対1で連絡し合うとき、2人を結ぶ線が<b className="text-gray-900">通信経路</b>です。人数を増やしてみましょう。
      </p>
      <div className="mt-3 rounded-xl bg-gray-50 px-3 py-3 ring-1 ring-gray-200" data-testid="comm-channels" data-n={n}>
        <Network n={n} label={`${n}人を1対1で結ぶ線は${channelCount(n)}本`} />
        <div className="mt-1 flex items-center justify-center gap-4">
          <button type="button" className={btn} onClick={() => setN((v) => Math.max(MIN, v - 1))} disabled={n === MIN} aria-label="1人減らす">
            −
          </button>
          <span className="w-16 text-center text-lg font-bold text-gray-900">{n}人</span>
          <button type="button" className={btn} onClick={() => setN((v) => Math.min(MAX, v + 1))} disabled={n === MAX} aria-label="1人増やす">
            ＋
          </button>
        </div>
        <p className="mt-3 text-center text-lg font-bold text-gray-900" aria-live="polite" data-testid="comm-formula">
          {n} × {n - 1} ÷ 2 ＝ <span className="text-brand-700">{channelCount(n)}本</span>
        </p>
        {n > MIN && <p className="mt-0.5 text-center text-[13px] text-gray-600">青い線は、{n}人目が加わって増えた{n - 1}本</p>}
      </div>
      <dl className="mt-4 divide-y divide-gray-200 border-y border-gray-200 text-sm">
        <div className="grid grid-cols-[5rem_1fr] gap-2 py-2.5">
          <dt className="font-bold text-gray-900">n×(n−1)</dt>
          <dd className="text-gray-700">n人それぞれが、自分以外の（n−1）人とつながる</dd>
        </div>
        <div className="grid grid-cols-[5rem_1fr] gap-2 py-2.5">
          <dt className="font-bold text-gray-900">÷2</dt>
          <dd className="text-gray-700">
            「A→B」と「B→A」は<b className="text-gray-900">同じ1本</b>。2回数えた分を半分に戻す
          </dd>
        </div>
      </dl>
    </Panel>
  );
}

// ---------------------------------------------------------------------------
// ③ 経路の減らし方
// ---------------------------------------------------------------------------

function HubPanel() {
  return (
    <Panel>
      <SectionTitle step={3}>増えすぎた道は、窓口でまとめる</SectionTitle>
      <p className="mt-2 text-sm leading-relaxed text-gray-600">
        人数が増えると、経路は<b className="text-gray-900">人数より速く</b>増え、伝え漏れや食い違いが起きやすくなります。そこで<b className="text-gray-900">報告の窓口</b>と<b className="text-gray-900">共有の場所</b>を決めます。
      </p>
      <div className="mt-3 grid grid-cols-2 gap-3" data-testid="comm-hub">
        <figure className="rounded-xl bg-gray-50 p-2 ring-1 ring-gray-200">
          <Network n={6} label="6人全員が直接つながる図。15本" />
          <figcaption className="text-center text-[13px] leading-snug text-gray-700">
            全員が直接
            <span className="block text-base font-bold text-gray-900">15本</span>
          </figcaption>
        </figure>
        <figure className="rounded-xl bg-gray-50 p-2 ring-1 ring-gray-200">
          <Network n={6} hub label="6人のうちAを窓口にした図。5本" />
          <figcaption className="text-center text-[13px] leading-snug text-gray-700">
            Aを窓口にする
            <span className="block text-base font-bold text-brand-700">5本</span>
          </figcaption>
        </figure>
      </div>
      <p className="mt-3 text-sm leading-relaxed text-gray-700">
        決まったことは<b className="text-gray-900">議事録や課題管理表</b>に残し、だれでも同じ情報を見られるようにします。
      </p>
    </Panel>
  );
}
