"use client";

import Image from "next/image";
import { usePathname } from "next/navigation";
import Icon from "@/components/ui/Icon";
import { buttonClass } from "@/components/ui/Button";

// ゲームのロード画面風の読み込み中表示。モチットが合格の旗へ向かって進む。
// 動きはすべて CSS（globals.css の .loading-*）。JS の起動を待つ間にも HTML だけで
// 動かすため、タイマーや state は使わない。進み具合は測れないので % は出さない。
// 色はテーマ変数（brand / gray / white）だけを使い、4つの配色すべてに追従させる。

const TIPS = [
  "ITパスポートは100問・120分。総合600点以上、かつ3分野それぞれ300点以上で合格です。",
  "1バイトは8ビット。2進数8桁で256通りの情報を表せます。",
  "情報セキュリティの3要素は「機密性・完全性・可用性」です。",
  "PDCAは Plan → Do → Check → Act。改善をくり返すサイクルです。",
  "公開鍵で暗号化したデータは、ペアの秘密鍵でだけ元に戻せます。",
  "SWOT分析の「強み・弱み」は自社の中、「機会・脅威」は外の環境を見ます。",
] as const;

/** 画面ごとに違う TIPS から始める。乱数だとサーバーとブラウザで表示がずれるため使わない。 */
function firstTip(seed: string): number {
  let sum = 0;
  for (let i = 0; i < seed.length; i += 1) sum += seed.charCodeAt(i);
  return sum % TIPS.length;
}

export default function LoadingPanel({ message = "読み込み中" }: { message?: string }) {
  const offset = firstTip(`${usePathname() ?? ""}${message}`);

  return (
    <div
      role="status"
      aria-live="polite"
      data-loading
      className="loading-appear mx-auto w-full max-w-sm rounded-xl border border-gray-200 bg-white p-5"
    >
      <p aria-hidden className="text-center text-xs font-bold tracking-[0.25em] text-brand-700">
        NOW LOADING
        <span className="loading-dot">.</span>
        <span className="loading-dot [animation-delay:0.2s]">.</span>
        <span className="loading-dot [animation-delay:0.4s]">.</span>
      </p>

      <div aria-hidden className="relative mt-4 h-14">
        <div className="absolute inset-x-1 bottom-1 border-b-2 border-dashed border-gray-300" />
        <span className="absolute bottom-1.5 right-0 grid h-9 w-9 place-items-center rounded-full bg-brand-50 text-brand-600">
          <Icon name="flag" className="h-5 w-5" />
        </span>
        <div className="loading-runner absolute bottom-1.5 left-0 right-10">
          <Image
            src="/characters/mochit/cheering.webp"
            width={512}
            height={512}
            alt=""
            unoptimized
            loading="eager"
            className="loading-hop h-12 w-12"
          />
        </div>
      </div>

      <div aria-hidden className="mt-3 h-2 overflow-hidden rounded-full bg-gray-200">
        <div className="loading-bar h-full rounded-full bg-brand-500" />
      </div>
      <p className="mt-2 text-center text-xs font-semibold text-gray-600">{message}…</p>

      <div aria-hidden className="mt-4 rounded-lg bg-brand-50 px-3.5 py-3">
        <p className="text-[11px] font-bold tracking-wider text-brand-700">TIPS</p>
        <div className="mt-1 grid">
          {TIPS.map((_, i) => (
            <p
              key={i}
              className="loading-tip col-start-1 row-start-1 text-xs leading-relaxed text-gray-700"
              style={{ animationDelay: `${i * 4}s` }}
            >
              {TIPS[(offset + i) % TIPS.length]}
            </p>
          ))}
        </div>
      </div>
    </div>
  );
}

/** 読み込みに失敗したときの表示。通信が戻れば、その場でやり直せる。 */
export function LoadFailedPanel({ onRetry }: { onRetry: () => void }) {
  return (
    <div
      role="alert"
      className="mx-auto w-full max-w-sm rounded-xl border border-gray-200 bg-white p-6 text-center"
    >
      <Image
        src="/characters/mochit/thinking.webp"
        width={512}
        height={512}
        alt=""
        unoptimized
        className="mx-auto h-16 w-16"
      />
      <p className="mt-2 text-base font-semibold text-gray-900">読み込めませんでした</p>
      <p className="mt-1 text-sm leading-relaxed text-gray-600">
        通信状況を確認して、もう一度お試しください。
      </p>
      <button type="button" onClick={onRetry} className={buttonClass("primary", "md", "mt-4")}>
        もう一度読み込む
      </button>
    </div>
  );
}
