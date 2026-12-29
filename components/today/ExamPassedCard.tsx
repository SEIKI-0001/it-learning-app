"use client";

// 試験日を過ぎた人への案内（lib/examPassed.ts）。
// 結果をたずね、合格なら祝い、もう一度受ける人・日程が変わった人は試験日の設定へ送る。
// 答えなくても、今日のルートはいつもどおり進められる。

import Link from "next/link";
import type { ExamPassedNotice } from "@/lib/examPassed";
import Icon from "@/components/ui/Icon";

const CHOICE_CLASS =
  "flex min-h-11 w-full items-center justify-between rounded-lg border border-brand-200 bg-brand-50 px-4 py-2.5 text-left text-sm font-semibold text-brand-800 transition hover:bg-brand-100";

function formatDate(iso: string): string {
  const [, month, day] = iso.split("-").map(Number);
  return `${month}月${day}日`;
}

export default function ExamPassedCard({
  notice,
  onPassed,
}: {
  notice: ExamPassedNotice;
  onPassed: () => void;
}) {
  const congrats = notice.kind === "congrats";
  const provisional = notice.kind === "ask" && notice.provisional;
  const title = congrats
    ? "合格おめでとうございます！"
    : provisional
      ? "仮の試験日を過ぎました"
      : "試験日を過ぎました";
  const body = congrats
    ? "これまでの積み重ねが実りましたね。学んだ内容は、これからもいつでも見直せます。"
    : provisional
      ? `仮の試験日（${formatDate(notice.examDate)}）を過ぎています。試験日を決めると、毎日の量を逆算できます。`
      : `${formatDate(notice.examDate)}の試験はいかがでしたか？これからの進め方を選んでください。`;

  return (
    <section
      aria-labelledby="exam-passed-heading"
      className="rounded-xl border border-gray-200 bg-white p-4"
    >
      <div className="flex items-center gap-2">
        <Icon
          name={congrats ? "award" : "calendar"}
          className="h-4 w-4 shrink-0 text-brand-600"
        />
        <h2 id="exam-passed-heading" className="text-sm font-semibold text-gray-900">
          {title}
        </h2>
      </div>
      <p className="mt-1 text-xs leading-relaxed text-gray-600">{body}</p>

      {congrats ? (
        <Link
          href="/settings"
          className="mt-2 inline-flex min-h-11 items-center text-xs text-brand-700 underline underline-offset-2"
        >
          試験日を変更する
        </Link>
      ) : (
        <div className="mt-3 space-y-2">
          {!provisional && (
            <button type="button" onClick={onPassed} className={CHOICE_CLASS}>
              合格した
              <Icon name="circle-check" className="ml-3 h-4 w-4 shrink-0" />
            </button>
          )}
          {!provisional && (
            <Link href="/settings" className={CHOICE_CLASS}>
              もう一度受ける
              <Icon name="arrow-right" className="ml-3 h-4 w-4 shrink-0" />
            </Link>
          )}
          <Link href="/settings" className={CHOICE_CLASS}>
            {provisional ? "試験日を決める" : "日程が変わった"}
            <Icon name="arrow-right" className="ml-3 h-4 w-4 shrink-0" />
          </Link>
        </div>
      )}
    </section>
  );
}
