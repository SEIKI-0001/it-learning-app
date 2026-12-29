"use client";

import {
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import {
  SlidePager,
  useScrollToTopOnPageChange,
  useSwipePaging,
} from "@/components/learn/slidePaging";

export type ExplanationSlide = {
  id: string;
  label: string;
  content: ReactNode;
};

export default function ExplanationSlides({
  slides,
  title = "解説",
  quizHref,
}: {
  slides: ExplanationSlide[];
  title?: string | null;
  /** 最後のスライドから進む確認問題（ページ内リンク）。 */
  quizHref?: string;
}) {
  const [activeIndex, setActiveIndex] = useState(0);
  const viewportRef = useRef<HTMLDivElement>(null);
  const swipe = useSwipePaging((direction) => moveTo(activeIndex + direction));
  useScrollToTopOnPageChange(activeIndex, viewportRef);

  if (slides.length === 0) return null;

  const lastIndex = slides.length - 1;

  function moveTo(index: number) {
    setActiveIndex(Math.min(Math.max(index, 0), lastIndex));
  }

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.target !== event.currentTarget) return;

    if (event.key === "ArrowLeft") {
      event.preventDefault();
      moveTo(activeIndex - 1);
    }

    if (event.key === "ArrowRight") {
      event.preventDefault();
      moveTo(activeIndex + 1);
    }
  }

  return (
    <section aria-label="解説" className="space-y-3">
      {title && (
        <h2 className="flex items-center gap-2 text-lg font-bold text-gray-800">
          {title}
        </h2>
      )}

      <div
        ref={viewportRef}
        data-testid="explanation-slides-viewport"
        tabIndex={slides.length > 1 ? 0 : undefined}
        onKeyDown={handleKeyDown}
        className="touch-pan-y overflow-clip rounded-xl focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
        {...swipe}
      >
        {/* overflow-clip: hidden だと中の操作バー（sticky）が画面下に留まらない。
            改行できない長い語句で列が画面より広がり、右端が切れるのを防ぐ */}
        <div className="grid grid-cols-[minmax(0,1fr)] break-words">
          {slides.map((slide, index) => {
            const isActive = index === activeIndex;
            return (
              <article
                key={slide.id}
                role="group"
                aria-label={slide.label}
                aria-hidden={!isActive}
                inert={!isActive}
                className={`col-start-1 row-start-1 w-full transition duration-300 motion-reduce:transition-none ${
                  isActive
                    ? "relative z-10 translate-x-0 opacity-100"
                    : // 非表示スライドは高さを持たせない（縦幅は表示中のスライドで決める）
                      index < activeIndex
                      ? "pointer-events-none h-0 -translate-x-full overflow-hidden opacity-0"
                      : "pointer-events-none h-0 translate-x-full overflow-hidden opacity-0"
                }`}
              >
                {slide.content}
              </article>
            );
          })}
        </div>
      </div>

      {slides.length > 1 && (
        <SlidePager index={activeIndex} slides={slides} onMove={moveTo} quizHref={quizHref} />
      )}
    </section>
  );
}
