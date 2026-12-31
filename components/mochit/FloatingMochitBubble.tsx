import { useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import Icon from "@/components/ui/Icon";
import type { FloatingMochitMessage } from "./floatingMochitMessages";
import {
  getFloatingMochitSize,
  getFloatingOverlayPosition,
  type FloatingViewportMetrics,
} from "./floatingMochitLayout";
import type { FloatingMochitPoint } from "./floatingMochitPreferences";

type Props = {
  message: FloatingMochitMessage;
  anchor: FloatingMochitPoint;
  viewport: FloatingViewportMetrics;
  /** 足元（below）/ 頭上（above）に集中タイマーが出ている時は、その分だけ離して置く */
  chipPlacement?: "below" | "above" | null;
  chipHeight?: number;
  /** 返事のボタン。渡すと押せる吹き出しになる（モチットからの声かけ）。 */
  replies?: readonly { label: string; onSelect: () => void }[];
  onClose?: () => void;
  /** 読んでいる・選んでいる間は消さないように、指やフォーカスが乗ったことを伝える。 */
  onHold?: (held: boolean) => void;
};

const BUBBLE_MAX_WIDTH = 220;
const REPLY_BUBBLE_MAX_WIDTH = 272;

export default function FloatingMochitBubble({
  message,
  anchor,
  viewport,
  chipPlacement = null,
  chipHeight = 0,
  replies,
  onClose,
  onHold,
}: Props) {
  const interactive = replies !== undefined;
  const bubbleRef = useRef<HTMLDivElement>(null);
  const [measured, setMeasured] = useState({ width: 220, height: 40 });
  useLayoutEffect(() => {
    const element = bubbleRef.current;
    if (!element) return;
    const measure = () => {
      const width = element.offsetWidth;
      const height = element.offsetHeight;
      if (width > 0 && height > 0) setMeasured((previous) => previous.width === width && previous.height === height ? previous : { width, height });
    };
    measure();
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(measure);
    observer?.observe(element);
    return () => observer?.disconnect();
  }, [message.text, viewport.width, interactive]);
  const size = measured;
  const petSize = getFloatingMochitSize(viewport);
  const position = getFloatingOverlayPosition(
    {
      x: anchor.x + 12,
      y: chipPlacement === "above" ? anchor.y - chipHeight : anchor.y + 12,
      width: petSize - 24,
      height: petSize - 24 + (chipPlacement ? chipHeight + 12 : 0),
    },
    size,
    viewport,
    { preferHorizontal: !!chipPlacement, gap: 4 },
  );

  return (
    <div
      ref={bubbleRef}
      data-testid="floating-mochit-bubble"
      data-placement={position.placement}
      className={`mochit-speech-bubble floating-mochit-overlay fixed z-40 w-max whitespace-normal rounded-2xl border border-brand-100 bg-white px-3 py-2 text-sm font-bold text-gray-800 shadow-lg ${
        interactive ? "" : "pointer-events-none"
      }`}
      {...(interactive ? { role: "group", "aria-label": "モチットからの声かけ" } : {})}
      onPointerEnter={() => onHold?.(true)}
      onPointerLeave={() => onHold?.(false)}
      onFocus={() => onHold?.(true)}
      onBlur={() => onHold?.(false)}
      style={{
        left: position.left, top: position.top,
        maxWidth: Math.min(interactive ? REPLY_BUBBLE_MAX_WIDTH : BUBBLE_MAX_WIDTH, viewport.width - viewport.margin * 2),
        "--bubble-tip-x": `${Math.max(14, Math.min(size.width - 14, anchor.x + petSize / 2 - position.left))}px`,
        "--bubble-tip-y": `${Math.max(12, Math.min(size.height - 12, anchor.y + petSize / 2 - position.top))}px`,
      } as CSSProperties}
    >
      {replies ? (
        <>
          <div className="flex items-start gap-1">
            <p className="min-w-0 flex-1 py-1 leading-relaxed">{message.text}</p>
            <button
              type="button"
              onClick={onClose}
              aria-label="声かけを閉じる"
              className="-mr-1.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-gray-500 hover:bg-gray-100"
            >
              <Icon name="x" className="h-4 w-4" aria-hidden />
            </button>
          </div>
          <div className="mt-1.5 mb-1 flex flex-wrap gap-1.5">
            {replies.map((reply) => (
              <button
                key={reply.label}
                type="button"
                onClick={reply.onSelect}
                className="min-h-9 rounded-full border border-brand-200 bg-white px-3 py-1.5 text-xs font-medium text-brand-700 hover:bg-brand-50"
              >
                {reply.label}
              </button>
            ))}
          </div>
        </>
      ) : (
        message.text
      )}
    </div>
  );
}
