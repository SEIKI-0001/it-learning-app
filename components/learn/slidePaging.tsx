"use client";

import {
  useEffect,
  useLayoutEffect,
  useRef,
  type KeyboardEvent,
  type ReactNode,
  type RefObject,
  type TouchEvent,
} from "react";
import Icon from "@/components/ui/Icon";
import { buttonClass } from "@/components/ui/Button";

// 解説スライド（ExplanationSlides / ExperienceSlideDeck）・確認問題（TopicQuiz）・
// 単語帳（QuizDeck / FlashcardDeck）・公式過去問（OfficialDrillRunner / PastExamRunner）で
// 共通の「1枚ずつ進める」操作。次へは画面下に留め、進んだら先頭から読めるようにする。

const SWIPE_THRESHOLD = 56;
const TOP_MARGIN = 12;

/** 本文が見え始める高さ。アプリのヘッダーが上に固定されている画面では、その下になる。 */
function visibleTop(): number {
  return document.querySelector("[data-app-shell] header")?.getBoundingClientRect().height ?? 0;
}

/**
 * 横になぞる操作を自分で使う部品（再生スライダー・図の回転・横スクロールする表など）か。
 * そこから始まった指の動きは、ページ送りとして扱わない。
 */
function ownsHorizontalDrag(target: EventTarget | null, viewport: HTMLElement): boolean {
  let el = target instanceof Element ? target : null;
  while (el && el !== viewport) {
    if (el.matches('input, select, textarea, [role="slider"], [contenteditable="true"]')) return true;
    const style = window.getComputedStyle(el);
    if (style.touchAction === "none" || /\bpan-[xy]\b/.test(style.touchAction ?? "")) return true;
    if (/^(auto|scroll)$/.test(style.overflowX) && el.scrollWidth > el.clientWidth) return true;
    el = el.parentElement;
  }
  return false;
}

/** 横スワイプでのページ送り。縦スクロール・2本指・図の操作には反応しない。 */
export function useSwipePaging(onSwipe: (direction: 1 | -1) => void) {
  const start = useRef<{ x: number; y: number } | null>(null);

  return {
    onTouchStart(event: TouchEvent<HTMLElement>) {
      const touch = event.touches[0] ?? event.changedTouches[0];
      start.current =
        !touch || event.touches.length > 1 || ownsHorizontalDrag(event.target, event.currentTarget)
          ? null
          : { x: touch.clientX, y: touch.clientY ?? 0 };
    },
    onTouchEnd(event: TouchEvent<HTMLElement>) {
      const from = start.current;
      const touch = event.changedTouches[0];
      start.current = null;
      if (!from || !touch) return;
      const dx = touch.clientX - from.x;
      const dy = (touch.clientY ?? 0) - from.y;
      if (Math.abs(dx) < SWIPE_THRESHOLD || Math.abs(dx) <= Math.abs(dy)) return;
      onSwipe(dx < 0 ? 1 : -1);
    },
    onTouchCancel() {
      start.current = null;
    },
  };
}

/** ページ（問題）が切り替わったとき、先頭が画面の外か下の方にあれば先頭まで戻す。 */
export function useScrollToTopOnPageChange(page: number, ref: RefObject<HTMLElement | null>) {
  const previous = useRef(page);
  useLayoutEffect(() => {
    if (previous.current === page) return;
    previous.current = page;
    const top = ref.current?.getBoundingClientRect().top;
    const start = visibleTop();
    if (top === undefined || (top >= start && top <= window.innerHeight / 3)) return;
    window.scrollTo({ top: window.scrollY + top - start - TOP_MARGIN, behavior: "instant" });
  }, [page, ref]);
}

/**
 * 回答して解説が出たとき、操作バーの下に隠れた分だけ送って見えるようにする。
 * 問題文が画面の上へ消えるところまでは送らない。
 */
export function useRevealAboveBar(answeredCount: number, ref: RefObject<HTMLElement | null>) {
  const previous = useRef(answeredCount);
  useLayoutEffect(() => {
    if (previous.current === answeredCount) return;
    previous.current = answeredCount;
    const card = ref.current?.querySelector("[data-quiz-card]")?.getBoundingClientRect();
    const feedback = ref.current?.querySelector("[data-quiz-feedback]")?.getBoundingClientRect();
    const bar = ref.current?.querySelector(".paging-bar")?.getBoundingClientRect();
    if (!card || !feedback || !bar) return;
    const distance = Math.min(feedback.bottom - bar.top + TOP_MARGIN, card.top - visibleTop() - TOP_MARGIN);
    if (distance <= 0) return;
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    window.scrollBy({ top: distance, behavior: reduce ? "instant" : "smooth" });
  }, [answeredCount, ref]);
}

/**
 * 回答後、そのまま Enter で次の問題へ進めるようにする。
 * 回答したら「次へ」へフォーカスを移し、進んだら次の問題のカードへ移す
 * （Tab ですぐ選択肢に届き、続けて Enter を押しても未回答の問題を飛ばさない）。
 */
export function useEnterToAdvance(
  answeredCount: number,
  page: number,
  ref: RefObject<HTMLElement | null>,
  nextRef: RefObject<HTMLButtonElement | null>,
) {
  const previousCount = useRef(answeredCount);
  const previousPage = useRef(page);
  const justAnswered = useRef(false);

  useEffect(() => {
    if (previousPage.current === page) return;
    previousPage.current = page;
    if (justAnswered.current) {
      ref.current?.querySelector<HTMLElement>("[data-quiz-card]")?.focus({ preventScroll: true });
    }
    justAnswered.current = false;
  }, [page, ref]);

  useEffect(() => {
    const answered = answeredCount > previousCount.current;
    previousCount.current = answeredCount;
    if (!answered) return;
    justAnswered.current = true;
    nextRef.current?.focus({ preventScroll: true });
  }, [answeredCount, nextRef]);
}

/** 選択肢を Enter で選んだとき、押しっぱなしのまま解説を飛ばして進まないようにする。 */
export function ignoreHeldEnter(event: KeyboardEvent<HTMLButtonElement>) {
  if (event.key === "Enter" && event.repeat) event.preventDefault();
}

/** 画面下に留まる操作バー。下部ナビがある画面ではその上に付く（globals.css の .paging-bar）。 */
export function PagingBar({ children }: { children: ReactNode }) {
  return <div className="paging-bar">{children}</div>;
}

/** 解説スライドの「前へ・現在位置・次へ」。最後の1枚では、あれば確認問題へ案内する。 */
export function SlidePager({
  index,
  slides,
  onMove,
  quizHref,
}: {
  index: number;
  slides: { id: string; label?: string }[];
  onMove: (index: number) => void;
  /** 最後のスライドの次に進む先（ページ内の確認問題）。 */
  quizHref?: string;
}) {
  const isLast = index === slides.length - 1;
  return (
    <PagingBar>
      <div className="flex items-center justify-between gap-2 lg:justify-end lg:gap-3">
        <button
          type="button"
          onClick={() => onMove(index - 1)}
          disabled={index === 0}
          aria-label="前の解説へ"
          className={buttonClass("secondary", "md", "min-h-11 flex-none whitespace-nowrap px-3")}
        >
          <Icon name="chevron-left" className="h-4 w-4" />
          前へ
        </button>
        <div className="flex min-w-0 flex-col items-center gap-1 lg:order-first lg:mr-auto lg:items-start" aria-label="解説の進み具合">
          <span aria-live="polite" className="whitespace-nowrap text-xs font-bold text-gray-600">
            {index + 1} / {slides.length}
          </span>
          <div className="flex flex-wrap items-center justify-center gap-1" aria-label="解説を選ぶ">
            {slides.map((slide, i) => (
              <button
                key={slide.id}
                type="button"
                onClick={() => onMove(i)}
                aria-label={`解説${i + 1}`}
                aria-current={i === index ? "step" : undefined}
                className={`h-2.5 w-2.5 rounded-full transition ${
                  i === index ? "bg-brand-600" : "bg-gray-200 hover:bg-brand-200"
                }`}
              >
                {slide.label && <span className="sr-only">{slide.label}</span>}
              </button>
            ))}
          </div>
        </div>
        {isLast && quizHref ? (
          <a
            href={quizHref}
            className={buttonClass("primary", "md", "min-h-11 flex-none whitespace-nowrap px-4")}
          >
            確認問題へ
            <Icon name="chevron-right" className="h-4 w-4" />
          </a>
        ) : (
          <button
            type="button"
            onClick={() => onMove(index + 1)}
            disabled={isLast}
            aria-label="次の解説へ"
            className={buttonClass("primary", "md", "min-h-11 min-w-24 flex-none whitespace-nowrap px-4")}
          >
            次へ
            <Icon name="chevron-right" className="h-4 w-4" />
          </button>
        )}
      </div>
    </PagingBar>
  );
}
