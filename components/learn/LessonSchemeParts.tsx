"use client";

import Link from "next/link";
import Icon from "@/components/ui/Icon";
import { examSchemeOnScreen, type ExamScheme } from "@/lib/examScheme";
import { useAppState } from "@/lib/useAppState";

// レッスン画面のうち、受ける試験（現行・新試験）で変わる部分。
// 試験日はブラウザ側にしか無いので、サーバーで両方を用意し、ここで選ぶ。

export type ByScheme<T> = Record<ExamScheme, T>;
export type LessonLink = { title: string; href: string };

const LINK_CLASS =
  "rounded-xl border border-gray-200 bg-white p-4 text-sm font-bold text-gray-700 hover:border-brand-200 hover:text-brand-700";

/** この章の中で何レッスン目か。範囲外のレッスンでは出さない。 */
export function LessonPosition({ positions }: { positions: ByScheme<{ number: number; total: number }> }) {
  const [state] = useAppState();
  const { number, total } = positions[examSchemeOnScreen(state)];
  if (number === 0) return null;
  return (
    <>
      <span aria-hidden className="shrink-0 text-gray-400">・</span>
      <span className="shrink-0 tabular-nums">
        {number}/{total}
      </span>
    </>
  );
}

/** 新試験を受ける人が、出題されないレッスンを開いたときの説明。 */
export function OutOfScopeNotice() {
  const [state] = useAppState();
  if (examSchemeOnScreen(state) !== "2027") return null;
  return (
    <div
      role="note"
      className="mb-4 rounded-lg border border-gray-200 bg-gray-50 px-3 py-2.5 text-sm leading-relaxed text-gray-700"
    >
      <p className="font-semibold text-gray-900">あなたが受ける新試験では出題されない内容です</p>
      <p className="mt-0.5">2027年4月からの試験の範囲に入らないので、学習計画と模試には含めていません。</p>
    </div>
  );
}

/** 前後のレッスンへの移動。受ける試験の範囲外のレッスンは飛ばす。 */
export function LessonPager({
  links,
  themeHref,
}: {
  links: ByScheme<{ previous?: LessonLink; next?: LessonLink }>;
  themeHref: string;
}) {
  const [state] = useAppState();
  const { previous, next } = links[examSchemeOnScreen(state)];
  return (
    <nav aria-label="レッスン間の移動" className="grid gap-3 border-t border-gray-200 pt-6 sm:grid-cols-3">
      {previous ? (
        <Link href={previous.href} className={LINK_CLASS}>
          <span className="flex items-center gap-0.5 text-xs text-gray-500">
            <Icon name="chevron-left" className="h-3.5 w-3.5" />
            前のレッスン
          </span>
          <span className="mt-1 block">{previous.title}</span>
        </Link>
      ) : <div className="hidden sm:block" />}
      <Link href={themeHref} className={`${LINK_CLASS} text-center`}>
        テーマに戻る
      </Link>
      {next ? (
        <Link href={next.href} className={`${LINK_CLASS} text-right`}>
          <span className="block text-xs text-gray-400">次のレッスン →</span>
          <span className="mt-1 block">{next.title}</span>
        </Link>
      ) : null}
    </nav>
  );
}
