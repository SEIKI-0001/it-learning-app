"use client";

import { useState } from "react";
import { Panel, SectionTitle } from "./ui";
import Icon, { type IconName } from "@/components/ui/Icon";
import { InlineIcon } from "@/components/ui/Pictogram";

// ============================================================================
// 「情報セキュリティ関連法規」専用の体験。
//   ① ログインを試してみる … シナリオを選ぶとドアの図で OK/違法 が変わる
//   ② 不正アクセス禁止法で禁止されている？ ○×クイズ（取得・保管は目的で決まる）
//   ③ ウイルス作成などの罪（刑法）：3つの条件がそろったとき
//   ④ 関連法規の早見
// ============================================================================

// ---------------------------------------------------------------------------
// ① シナリオセレクタ: 誰の鍵でどう入るかを選ぶ → 判定と理由が変わる
// ---------------------------------------------------------------------------
const SCENARIOS = [
  {
    id: "own",
    label: "自分のIDでログイン",
    icon: "key",
    door: "door",
    ok: true,
    verdict: "OK（正当な利用）",
    why: "自分の鍵で自分の家に入るのと同じ。何の問題もありません。",
  },
  {
    id: "steal",
    label: "他人のIDで無断ログイン",
    icon: "attacker",
    door: "alert",
    ok: false,
    verdict: "違法（不正アクセス）",
    why: "他人の鍵を勝手に使って入るのと同じ。中身を見なくても、ログインした時点でアウトです。",
  },
  {
    id: "keep",
    label: "無断ログインに使うため、他人のパスワードを入手・保管",
    icon: "clipboard",
    door: "key",
    ok: false,
    verdict: "違法（不正ログインに使う目的の取得・保管）",
    why: "忍び込むために合鍵を作って持っているのと同じ。まだログインしていなくても、不正アクセスに使う目的の取得・保管は禁止されています。",
  },
  {
    id: "hole",
    label: "セキュリティの穴を突いて侵入",
    icon: "unlock",
    door: "unlock",
    ok: false,
    verdict: "違法（不正アクセス）",
    why: "鍵を使わず窓から入るのと同じ。認証を回避した侵入も不正アクセスです。",
  },
] as const;

function LoginSimulator() {
  const [sel, setSel] = useState<number | null>(null);
  const s = sel !== null ? SCENARIOS[sel] : null;

  return (
    <Panel>
      <SectionTitle step={1}>ログインを試してみる</SectionTitle>
      <p className="mt-2 text-sm leading-relaxed text-gray-600">
        IDとパスワードは<b className="text-gray-800">「家の鍵」</b>。
        どの入り方が法律違反になるか、試して確かめよう。
      </p>

      <div className="mt-3 grid grid-cols-2 gap-2">
        {SCENARIOS.map((sc, i) => {
          const on = sel === i;
          return (
            <button
              key={sc.id}
              onClick={() => setSel(i)}
              className={`rounded-xl p-2.5 text-left text-xs font-bold leading-relaxed ring-2 transition active:scale-95 ${
                on ? "bg-brand-600 text-white ring-brand-600" : "bg-brand-50 text-brand-800 ring-brand-200"
              }`}
            >
              <Icon name={sc.icon} className="mr-1 inline-block h-4 w-4 align-middle" />
              {sc.label}
            </button>
          );
        })}
      </div>

      {/* 判定表示 */}
      <div
        className={`mt-3 min-h-[7em] rounded-xl px-4 py-3 ring-1 transition-colors ${
          !s
            ? "bg-gray-50 ring-gray-200"
            : s.ok
              ? "bg-emerald-50 ring-emerald-200"
              : "bg-rose-50 ring-rose-200"
        }`}
      >
        {!s ? (
          <p className="text-sm text-gray-400">上のボタンから入り方を選んでね。</p>
        ) : (
          <div>
            <div className="flex items-center gap-3">
              <Icon name={s.door} className={`h-8 w-8 ${s.ok ? "text-emerald-600" : "text-rose-600"}`} />
              <span className={`text-sm font-bold ${s.ok ? "text-emerald-700" : "text-rose-700"}`}>
                <Icon name={s.ok ? "check" : "ban"} className="mr-1 inline-block h-4 w-4 align-middle" />{s.verdict}
              </span>
            </div>
            <p className={`mt-2 text-sm leading-relaxed ${s.ok ? "text-emerald-800" : "text-rose-800"}`}>{s.why}</p>
          </div>
        )}
      </div>

      <div className="mt-3 rounded-xl bg-amber-50 px-4 py-3 text-sm leading-relaxed text-amber-900 ring-1 ring-amber-200">
        <InlineIcon name="lightbulb" />ポイントは<b>「実害がなくてもアウト」</b>。無断ログイン・不正アクセス目的の取得や保管は、
        中身を見たかどうかに関係なく<b>不正アクセス禁止法</b>で禁じられています。
      </div>
    </Panel>
  );
}

// ---------------------------------------------------------------------------
// ② ○×クイズ
// ---------------------------------------------------------------------------
const ITEMS: { t: string; ok: boolean; why: string }[] = [
  { t: "他人のIDとパスワードを無断で使ってログインする", ok: true, why: "典型的な不正アクセス。許可なくログインはNG。" },
  { t: "無断ログインに使うつもりで、他人のパスワードを入手して保管しておく", ok: true, why: "ログインする前でも、不正アクセスに使う目的の取得・保管は禁止。" },
  { t: "自分のアカウントに自分でログインする", ok: false, why: "正当な利用。不正アクセスではない。" },
  { t: "管理者の承認を受け、業務で必要なアカウント情報を保管する", ok: false, why: "正当な業務のための保管。不正アクセスに使う目的がないので対象外。" },
  { t: "セキュリティの穴を突いて許可なくシステムに侵入する", ok: true, why: "認証を回避した侵入も不正アクセスにあたる。" },
];

function Quiz() {
  const [answers, setAnswers] = useState<Record<number, boolean>>({});
  return (
    <Panel>
      <SectionTitle step={2}>不正アクセス禁止法で禁止されている？</SectionTitle>
      <p className="mt-2 text-sm leading-relaxed text-gray-600">
        ポイント：<b className="text-gray-800">実際に中身を見なくても</b>、無断ログインはNG。ID・パスワードの取得や保管は<b className="text-gray-800">目的</b>で決まります。
      </p>
      <ul className="mt-3 space-y-2.5">
        {ITEMS.map((it, i) => {
          const chosen = answers[i];
          const answered = chosen !== undefined;
          const correct = chosen === it.ok;
          return (
            <li key={i} className="rounded-xl bg-gray-50 p-3 ring-1 ring-gray-200">
              <p className="text-sm font-bold text-gray-800">{it.t}</p>
              <div className="mt-2 flex gap-2">
                {[
                  { v: true, label: "禁止" },
                  { v: false, label: "禁止ではない" },
                ].map((opt) => {
                  const picked = chosen === opt.v;
                  const tone = !answered
                    ? "text-gray-600 ring-1 ring-gray-300"
                    : picked
                      ? opt.v === it.ok
                        ? "bg-emerald-500 text-white"
                        : "bg-rose-500 text-white"
                      : opt.v === it.ok
                        ? "ring-2 ring-emerald-400 text-emerald-700"
                        : "text-gray-400 ring-1 ring-gray-200";
                  return (
                    <button
                      key={String(opt.v)}
                      onClick={() => setAnswers((p) => ({ ...p, [i]: opt.v }))}
                      className={`flex-1 rounded-lg px-2 py-1.5 text-sm font-bold transition active:scale-95 ${tone}`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
              {answered && (
                <p className={`mt-2 text-xs font-medium ${correct ? "text-emerald-700" : "text-rose-600"}`}>
                  {correct ? "正解！ " : "残念。 "}
                  {it.why}
                </p>
              )}
            </li>
          );
        })}
      </ul>
    </Panel>
  );
}

// ---------------------------------------------------------------------------
// ③ 不正指令電磁的記録に関する罪（刑法168条の2・168条の3）
// ---------------------------------------------------------------------------
const VIRUS_CONDITIONS = [
  { t: "正当な理由がない", ng: "許可を受けた隔離環境での研究なら、正当な理由がある" },
  { t: "他人のコンピュータで実行させる目的", ng: "自分の端末だけで動かす学習用なら、あてはまらない" },
  { t: "利用者の意図に反する動きをさせる、不正な指令", ng: "説明どおりに動く普通のソフトなら、あてはまらない" },
];

function VirusCrimePanel() {
  return (
    <Panel>
      <SectionTitle step={3}>ウイルスを作る・渡すのは「刑法」の罪</SectionTitle>
      <p className="mt-2 text-sm leading-relaxed text-gray-600">
        <b className="text-gray-900">不正指令電磁的記録に関する罪</b>（いわゆるウイルス作成罪）は、次の条件が<b className="text-gray-900">そろったとき</b>の作成や提供などを罰します。
      </p>
      <ol className="mt-3 divide-y divide-gray-200 border-y border-gray-200" data-testid="virus-conditions">
        {VIRUS_CONDITIONS.map((c, i) => (
          <li key={c.t} className="flex items-start gap-3 py-3">
            <span aria-hidden className="grid h-6 w-6 flex-none place-items-center rounded-full bg-brand-600 text-xs font-bold text-white">{i + 1}</span>
            <div className="text-sm leading-relaxed">
              <p className="font-bold text-gray-900">{c.t}</p>
              <p className="text-gray-600">{c.ng}</p>
            </div>
          </li>
        ))}
      </ol>
      <p className="mt-3 text-sm leading-relaxed text-gray-700">
        不正アクセス禁止法は<b className="text-gray-900">「入る」</b>行為、この罪は<b className="text-gray-900">「ウイルスを作る・渡す」</b>行為。法律が違います。
      </p>
    </Panel>
  );
}

// ---------------------------------------------------------------------------
// ④ 関連法規の早見: 「困りごと」から法律を引ける形に
// ---------------------------------------------------------------------------
function LawList() {
  const laws = [
    { icon: "unlock" as IconName, scene: "他人のIDで無断ログインされた", name: "不正アクセス禁止法", d: "無断ログインや、そのためのID・パスワードの取得などを禁止" },
    { icon: "alert" as IconName, scene: "ウイルスを作って、他人に送りつけた", name: "不正指令電磁的記録に関する罪（刑法）", d: "正当な理由のないウイルスの作成・提供などを罰する" },
    { icon: "user" as IconName, scene: "個人情報が勝手に使われた", name: "個人情報保護法", d: "個人情報の適切な取り扱いを定める" },
    { icon: "shield" as IconName, scene: "国全体でセキュリティを強くしたい", name: "サイバーセキュリティ基本法", d: "国の対策の基本方針を定める" },
  ];
  return (
    <Panel>
      <SectionTitle step={4}>場面から法律を引く</SectionTitle>
      <div className="mt-3 space-y-2">
        {laws.map((l) => (
          <div key={l.name} className="rounded-xl bg-gray-50 p-3 ring-1 ring-gray-200">
            <div className="text-[13px] text-gray-600">「{l.scene}」→</div>
            <div className="mt-1 flex items-center gap-2">
              <Icon name={l.icon} className="h-5 w-5 flex-none text-gray-700" />
              <div>
                <div className="text-sm font-bold text-gray-800">{l.name}</div>
                <div className="text-[13px] leading-snug text-gray-600">{l.d}</div>
              </div>
            </div>
          </div>
        ))}
      </div>
      <div className="mt-3 rounded-xl bg-sky-50 px-4 py-3 text-sm leading-relaxed text-sky-900 ring-1 ring-sky-200">
        <InlineIcon name="flag" />「無断ログイン」と聞いたら<b>不正アクセス禁止法</b>、と結びつけて覚えると解きやすい。
      </div>
    </Panel>
  );
}

export default function SecurityLawsExperience() {
  return (
    <div className="space-y-5">
      <div className="border-l-[3px] border-gray-900 py-0.5 pl-4 text-[15px] leading-[1.8] text-gray-700 [&_b]:font-bold [&_b]:text-gray-900">
        IT利用にはルールを定めた法律があります。代表が<b>不正アクセス禁止法</b>。
        他人のID・パスワードを無断で使うような行為を禁じます。
      </div>

      <LoginSimulator />
      <Quiz />
      <VirusCrimePanel />
      <LawList />
    </div>
  );
}
