"use client";

// 「その他」の先頭で、困りごとから行き先を選ぶ（配色「モチット」のときだけ表示）。
// 機能名の一覧から探す前に、LP と同じ「困っていることを選ぶ」入口を置く。

import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import type { MochitFace } from "./MochitGuide";

type Worry = {
  label: string;
  face: MochitFace;
  answer: string;
  href: string;
  cta: string;
};

const WORRIES: readonly Worry[] = [
  {
    label: "何からやればいいか不明",
    face: "cheering",
    answer: "試験日から逆算した計画があるよ。今週のゴールから見てみよう。",
    href: "/plan",
    cta: "学習計画を見る",
  },
  {
    label: "受かるか自信がない",
    face: "happy",
    answer: "本番と同じ100問で、いまの実力を確かめよう。弱い分野も分かるよ。",
    href: "/mock-exam",
    cta: "100問模試へ",
  },
  {
    label: "用語が覚えられない",
    face: "thinking",
    answer: "英略語は単語帳で少しずつ。苦手な語だけ、くり返せるよ。",
    href: "/glossary",
    cta: "単語帳を開く",
  },
  {
    label: "わかったつもりが不安",
    face: "thinking",
    answer: "自分の言葉で説明してみよう。足りないところをAIが教えてくれるよ。",
    href: "/ai-grading",
    cta: "AI採点へ",
  },
];

export default function MochitWorryPicker() {
  const [selected, setSelected] = useState<number | null>(null);
  const worry = selected === null ? null : WORRIES[selected];
  return (
    <section className="mochit-only" aria-labelledby="mochit-worry-heading">
      <h2 id="mochit-worry-heading" className="mb-3 text-base font-semibold text-gray-900">
        いま、どんなことで困ってる？
      </h2>
      <div className="grid grid-cols-2 gap-2.5 md:grid-cols-4">
        {WORRIES.map((item, index) => (
          <button
            key={item.label}
            type="button"
            className="mochit-pick"
            aria-pressed={selected === index}
            onClick={() => setSelected(index)}
          >
            {item.label}
          </button>
        ))}
      </div>
      <div aria-live="polite">
        {worry && (
          <div className="mochit-talk mt-4">
            <Image src={`/characters/mochit/${worry.face}.webp`} width={512} height={512} alt="" unoptimized />
            <div className="mochit-say">
              <p>{worry.answer}</p>
              <Link href={worry.href} className="mochit-cta mt-3">
                {worry.cta}
              </Link>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
