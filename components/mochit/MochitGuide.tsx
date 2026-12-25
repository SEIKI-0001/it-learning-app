"use client";

// 画面見出しの中で話しかけるモチット（配色「モチット」のときだけ表示。app/theme-mochit.css）。
// 押すと相談シートが開く。見出しが画面に見えているあいだは、常駐モチットを隠して二重に出さない。

import { useEffect, useRef } from "react";
import Image from "next/image";
import { openMochitConsult } from "./mochitConsultStore";

export type MochitFace = "normal" | "thinking" | "cheering" | "happy";

const IN_VIEW_ATTRIBUTE = "data-mochit-guide-in-view";

export default function MochitGuide({ face = "normal" }: { face?: MochitFace }) {
  const ref = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const element = ref.current;
    if (!element || typeof IntersectionObserver === "undefined") return;
    const root = document.documentElement;
    // ほかの配色では display:none なので、交差せず属性は付かない。
    const observer = new IntersectionObserver(([entry]) => {
      root.toggleAttribute(IN_VIEW_ATTRIBUTE, entry.isIntersecting);
    });
    observer.observe(element);
    return () => {
      observer.disconnect();
      root.removeAttribute(IN_VIEW_ATTRIBUTE);
    };
  }, []);

  return (
    <button
      ref={ref}
      type="button"
      className="mochit-only mochit-guide"
      aria-label="見出しのモチットに相談する"
      onClick={() => openMochitConsult()}
    >
      <Image
        src={`/characters/mochit/${face}.webp`}
        width={512}
        height={512}
        alt=""
        unoptimized
        loading="lazy"
      />
    </button>
  );
}
