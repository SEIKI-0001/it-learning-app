"use client";

import Icon, { type IconName } from "@/components/ui/Icon";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
  type TouchEvent,
} from "react";

// テーマ専用「体験コンポーネント」で共通して使う小さなUI部品。

type Deck = {
  active: number;
  ids: string[];
  register: (id: string, panel: HTMLElement) => void;
  unregister: (id: string, panel: HTMLElement) => void;
};
const DeckContext = createContext<Deck | null>(null);
// Panel の中から「このスライドが表示中か」を知るための文脈（デッキの外では常に true）。
const SlideVisibleContext = createContext(true);

/** 自分を含む Panel が表示中か。自動再生を「見ているスライドだけ」進めるのに使う。 */
export function useSlideVisible() {
  return useContext(SlideVisibleContext);
}
const SWIPE_THRESHOLD = 56;

export function ExperienceSlideDeck({
  children,
  onActiveChange,
}: {
  children: ReactNode;
  /** 表示中のスライドが変わったとき（体験ページの完了計測用。教材の動きには使わない）。 */
  onActiveChange?: (active: number, total: number) => void;
}) {
  const [ids, setIds] = useState<string[]>([]);
  const [active, setActive] = useState(0);
  useEffect(() => {
    if (ids.length > 0) onActiveChange?.(active, ids.length);
  }, [active, ids.length, onActiveChange]);
  const touchStartX = useRef<number | null>(null);
  const panels = useRef(new Map<string, HTMLElement>());
  const register = useCallback(
    (id: string, panel: HTMLElement) => {
      if (panels.current.get(id) === panel) return;
      panels.current.set(id, panel);
      setIds((current) => (current.includes(id) ? current : [...current, id]));
    },
    [],
  );
  const unregister = useCallback((id: string, panel: HTMLElement) => {
    if (panels.current.get(id) !== panel) return;
    panels.current.delete(id);
  }, []);
  const move = useCallback(
    (index: number) => setActive(Math.max(0, Math.min(index, ids.length - 1))),
    [ids.length],
  );
  const deck = useMemo(
    () => ({ active, ids, register, unregister }),
    [active, ids, register, unregister],
  );

  function handleTouchStart(event: TouchEvent<HTMLDivElement>) {
    touchStartX.current =
      event.touches[0]?.clientX ?? event.changedTouches[0]?.clientX ?? null;
  }

  function handleTouchEnd(event: TouchEvent<HTMLDivElement>) {
    const startX = touchStartX.current;
    const endX = event.changedTouches[0]?.clientX;
    touchStartX.current = null;
    if (startX === null || endX === undefined) return;

    const distance = endX - startX;
    if (Math.abs(distance) >= SWIPE_THRESHOLD) {
      move(active + (distance < 0 ? 1 : -1));
    }
  }

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.target !== event.currentTarget) return;
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      move(active - 1);
    }
    if (event.key === "ArrowRight") {
      event.preventDefault();
      move(active + 1);
    }
  }

  return (
    <DeckContext.Provider value={deck}>
      <div
        data-testid="experience-slides-viewport"
        tabIndex={ids.length > 1 ? 0 : undefined}
        onKeyDown={handleKeyDown}
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        className="touch-pan-y rounded-xl focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
      >
        <div className="space-y-5">{children}</div>
      </div>
      {ids.length > 1 && (
        <div className="mt-3 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => move(active - 1)}
            disabled={active === 0}
            aria-label="前の解説へ"
            className="flex-none whitespace-nowrap rounded-full border border-gray-200 bg-white px-3 py-1.5 text-xs font-bold text-gray-700 transition hover:border-brand-200 hover:text-brand-700 disabled:cursor-not-allowed disabled:opacity-40"
          >
            ← 前へ
          </button>
          <div className="flex items-center gap-2" aria-label="解説の進み具合">
            <span aria-live="polite" className="whitespace-nowrap text-xs font-bold text-gray-600">
              {active + 1} / {ids.length}
            </span>
            <div className="flex flex-wrap items-center gap-1" aria-label="解説を選ぶ">
              {ids.map((id, index) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => move(index)}
                  aria-label={`解説${index + 1}`}
                  aria-current={index === active ? "step" : undefined}
                  className={`h-2.5 w-2.5 rounded-full transition ${
                    index === active ? "bg-brand-600" : "bg-gray-200 hover:bg-brand-200"
                  }`}
                />
              ))}
            </div>
          </div>
          <button
            type="button"
            onClick={() => move(active + 1)}
            disabled={active === ids.length - 1}
            aria-label="次の解説へ"
            className="flex-none whitespace-nowrap rounded-full border border-gray-200 bg-white px-3 py-1.5 text-xs font-bold text-gray-700 transition hover:border-brand-200 hover:text-brand-700 disabled:cursor-not-allowed disabled:opacity-40"
          >
            次へ →
          </button>
        </div>
      )}
    </DeckContext.Provider>
  );
}

export function Panel({ children }: { children: ReactNode }) {
  const deck = useContext(DeckContext);
  const id = useId();
  const panelRef = useRef<HTMLElement>(null);
  const register = deck?.register;
  const unregister = deck?.unregister;
  useLayoutEffect(() => {
    const panel = panelRef.current;
    if (!panel || !register || !unregister) return;
    register(id, panel);
    return () => unregister(id, panel);
  }, [id, register, unregister]);
  const index = deck?.ids.indexOf(id) ?? -1;
  const visible = index < 0 || index === deck?.active;
  return (
    <section
      ref={panelRef}
      data-experience-slide-id={id}
      aria-hidden={!visible}
      inert={!visible}
      className={`rounded-xl bg-white p-5 ring-1 ring-gray-200 ${
        visible
          ? ""
          : // 非表示パネルは高さを持たせない（解説の縦幅は表示中のパネルだけで決める）
            "pointer-events-none invisible absolute inset-x-0 top-0 h-0 overflow-hidden"
      }`}
    >
      <SlideVisibleContext.Provider value={visible}>{children}</SlideVisibleContext.Provider>
    </section>
  );
}

export function SectionTitle({
  step,
  icon,
  children,
}: {
  step?: number;
  icon?: IconName;
  children: ReactNode;
}) {
  return (
    <h3 className="flex items-start gap-2.5 text-lg font-bold leading-snug text-gray-900 [word-break:auto-phrase]">
      <span className="mt-0.5 grid h-6 w-6 flex-none place-items-center rounded-md bg-gray-900 font-mono text-xs text-white">
        {step ?? (icon && <Icon name={icon} className="h-3.5 w-3.5" />)}
      </span>
      {children}
    </h3>
  );
}

// 「次へ／戻る／最初から」のステップ操作バー。
export function StepNav({
  index,
  total,
  onPrev,
  onNext,
  onReset,
  doneLabel = "完成",
}: {
  index: number;
  total: number;
  onPrev: () => void;
  onNext: () => void;
  onReset: () => void;
  doneLabel?: string;
}) {
  const atEnd = index >= total - 1;
  return (
    <div className="mt-3 flex items-center justify-between">
      <span className="text-xs text-gray-400">
        ステップ {Math.min(index, total - 1) + 1} / {total}
      </span>
      <div className="flex gap-2">
        <button
          onClick={onReset}
          className="rounded-lg px-3 py-1.5 text-sm font-bold text-gray-600 ring-1 ring-gray-300 active:scale-95"
          aria-label="最初から"
        >
          ↺
        </button>
        <button
          onClick={onPrev}
          disabled={index === 0}
          className="rounded-lg px-3 py-1.5 text-sm font-bold text-gray-600 ring-1 ring-gray-300 active:scale-95 disabled:opacity-40"
        >
          ← 戻る
        </button>
        <button
          onClick={onNext}
          disabled={atEnd}
          className="rounded-lg bg-brand-600 px-4 py-1.5 text-sm font-bold text-white active:scale-95 disabled:opacity-40"
        >
          {atEnd ? doneLabel : "次へ →"}
        </button>
      </div>
    </div>
  );
}
