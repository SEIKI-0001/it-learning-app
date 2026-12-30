"use client";

import { useState } from "react";
import Link from "next/link";
import { useAppState } from "@/lib/useAppState";
import { FIRST_RUN_GUIDE_HREF } from "@/lib/firstRunGuide";
import { buttonClass } from "@/components/ui/Button";
import PageHeader from "@/components/ui/PageHeader";

// 初回（未設定）はオンボーディングへの入口、設定済みの人は「その他」からの見返しとして出し分ける。
export default function TutorialPage() {
  const [finished, setFinished] = useState(false);
  const [state] = useAppState();
  const returning = Boolean(state?.profile);

  return (
    // 見出しの右上は、常駐のモチットが重なるので空けておく
    <main className="min-h-screen [&_.page-header_.classic-only]:max-md:pr-24 [&_.page-header_h1]:max-md:pr-24">
      <PageHeader
        eyebrow={returning ? undefined : "はじめての方へ"}
        back={returning ? { href: "/more", label: "その他" } : undefined}
        title="勉強の進め方を知ろう"
        description="Todayから始めて、理解する・問題を解く・実力を測る流れを見てみましょう。"
      />
      <div className="page-body pb-10 pt-4 lg:pt-8">
        <video
          className="aspect-video w-full rounded-xl bg-black"
          controls
          playsInline
          preload="metadata"
          src="/tutorial/first-study-guide-v3.mp4"
          onEnded={() => setFinished(true)}
          aria-label="it-learning-app はじめての学習ガイド"
        >
          <track
            kind="captions"
            src="/tutorial/first-study-guide-v3.vtt"
            srcLang="ja"
            label="日本語字幕"
          />
        </video>

        <div className="mt-4 grid gap-2">
          {returning ? (
            <>
              <Link href={FIRST_RUN_GUIDE_HREF} className={buttonClass("primary", "lg")}>
                画面の操作ガイドを見る
              </Link>
              <Link href="/today" className={buttonClass("secondary", "lg")}>
                今日の学習に戻る
              </Link>
            </>
          ) : (
            <Link href="/onboarding" className={buttonClass(finished ? "primary" : "secondary", "lg")}>
              {finished ? "自分の学習プランをつくる" : "スキップして設定を始める"}
            </Link>
          )}
        </div>
        <p className="mt-6 text-center text-xs text-gray-500">ナレーション：VOICEVOX:春日部つむぎ</p>
      </div>
    </main>
  );
}
