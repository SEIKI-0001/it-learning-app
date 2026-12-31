"use client";

// 画面の中でモチットが話しかけるカード（顔・吹き出し・返事のボタン）。
// 常駐モチットを非表示にしている人も、ここから会話を始められる。
// 相談シートは初期設定が済んだ人にだけ置かれるので、それまでは何も出さない。

import Image from "next/image";
import { useSyncExternalStore, type ReactNode } from "react";
import type { MochitIntent, MochitTalk } from "@/lib/mochitAi/types";
import { getMochitConsultSnapshot, openMochitConsult, subscribeMochitConsult } from "./mochitConsultStore";
import type { MochitFace } from "./MochitGuide";

export type MochitTalkAction = { label: string } & (
  | { talk: MochitTalk; send?: undefined }
  | { send: { message: string; intent: MochitIntent }; talk?: undefined }
);

const useConsultAvailable = () =>
  useSyncExternalStore(subscribeMochitConsult, () => getMochitConsultSnapshot().available, () => false);

/** 押すと、モチットとの会話が始まるボタン。 */
export function MochitTalkButton({ action, primary = false }: { action: MochitTalkAction; primary?: boolean }) {
  if (!useConsultAvailable()) return null;
  return (
    <button
      type="button"
      onClick={() => openMochitConsult(action.talk ? { from: "talk", talk: action.talk } : { from: "talk", send: action.send })}
      className={`min-h-10 rounded-full px-4 py-2 text-sm font-medium ${
        primary
          ? "bg-cta text-white hover:bg-cta-hover"
          : "border border-brand-200 bg-white text-brand-700 hover:bg-brand-50"
      }`}
    >
      {action.label}
    </button>
  );
}

export default function MochitTalkCard({
  label,
  face = "normal",
  children,
  actions,
}: {
  /** 吹き出しの上に小さく出す見出し。領域の名前にもなる。 */
  label: string;
  face?: MochitFace;
  children: ReactNode;
  /** 先頭が主役のボタンになる。 */
  actions: readonly MochitTalkAction[];
}) {
  if (!useConsultAvailable()) return null;
  return (
    <section aria-label={label} data-testid="mochit-talk-card">
      <div className="mochit-talk grid grid-cols-[56px_minmax(0,1fr)] items-start gap-3">
        <Image src={`/characters/mochit/${face}.webp`} width={512} height={512} alt="" unoptimized loading="lazy" />
        <div className="mochit-say min-w-0 rounded-2xl rounded-tl-sm border border-brand-100 bg-white px-4 py-3 text-gray-900">
          <p className="mochit-tag text-xs font-semibold text-brand-700">{label}</p>
          <div className="mt-1 text-sm leading-relaxed">{children}</div>
          <div className="mt-3 flex flex-wrap gap-2">
            {actions.map((action, index) => (
              <MochitTalkButton key={action.label} action={action} primary={index === 0} />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
