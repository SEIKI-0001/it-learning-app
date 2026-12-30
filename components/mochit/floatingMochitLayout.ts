import {
  clampFloatingMochitPosition,
  getDefaultFloatingMochitPosition,
  type FloatingMochitPoint,
} from "./floatingMochitPreferences";

export const FLOATING_MOCHIT_HIT_SIZE = 108;
export const FLOATING_MOCHIT_RENDER_SIZE = 84;
export const FLOATING_MOCHIT_VIEWPORT_MARGIN = 16;
export const FLOATING_MOCHIT_BOTTOM_NAV_HEIGHT = 64;
/** アプリのヘッダー（globals.css の --shell-header）と、右下のボタン欄（.page-actions）の高さ */
export const FLOATING_MOCHIT_SHELL_HEADER_HEIGHT = 56;
export const FLOATING_MOCHIT_ACTION_BAR_HEIGHT = 72;
export const FLOATING_MOCHIT_MOBILE_BREAKPOINT = 768;
export const FLOATING_MOCHIT_SHELL_NAV_BREAKPOINT = 1024;
/** 枠のある狭い画面での大きさと、右端で画面の外へ出す幅（見えている分がカードの余白に収まる） */
export const FLOATING_MOCHIT_COMPACT_SIZE = 72;
export const FLOATING_MOCHIT_EDGE_PEEK = 32;
/** 左ナビ2列目（globals.css の --shell-rail と --shell-column）の中央。本文に重ならない定位置 */
const FLOATING_MOCHIT_SHELL_DOCK_X = 72 + (200 - FLOATING_MOCHIT_HIT_SIZE) / 2;

export type FloatingViewportMetrics = {
  width: number;
  height: number;
  margin: number;
  bottomClearance: number;
  /** 上部に固定されたアプリのヘッダーの高さ */
  topClearance?: number;
  /** モチットの一辺。省略時は FLOATING_MOCHIT_HIT_SIZE */
  petSize?: number;
  /** 右端に寄せたとき、画面の外へ出す幅 */
  edgePeek?: number;
  /** 初期位置の左端。省略時は右端 */
  dockX?: number;
};

export type FloatingOverlayAnchor = {
  x: number;
  y: number;
  width: number;
  height: number;
};

export type FloatingOverlaySize = {
  width: number;
  height: number;
};

export type FloatingOverlayPlacement = "top" | "right" | "bottom" | "left";

export type FloatingOverlayPosition = {
  left: number;
  top: number;
  placement: FloatingOverlayPlacement;
};

export function getFloatingOverlayPosition(
  anchor: FloatingOverlayAnchor,
  size: FloatingOverlaySize,
  viewport: FloatingViewportMetrics,
  options: { preferHorizontal?: boolean; gap?: number } = {},
): FloatingOverlayPosition {
  const gap = options.gap ?? 8;
  const available = {
    top: anchor.y - viewport.margin,
    right:
      viewport.width -
      viewport.margin -
      (anchor.x + anchor.width),
    bottom:
      viewport.height -
      viewport.bottomClearance -
      viewport.margin -
      (anchor.y + anchor.height),
    left: anchor.x - viewport.margin,
  };
  const verticalFits = (
    ["top", "bottom"] as const
  ).filter((placement) => available[placement] >= size.height + gap);
  const horizontalFits = (
    ["left", "right"] as const
  ).filter((placement) => available[placement] >= size.width + gap);

  let placement: FloatingOverlayPlacement;
  if (options.preferHorizontal && horizontalFits.length > 0) {
    placement = horizontalFits.reduce((best, candidate) => available[candidate] > available[best] ? candidate : best);
  } else if (verticalFits.length > 0) {
    placement = verticalFits.reduce((best, candidate) =>
      available[candidate] > available[best] ? candidate : best,
    );
  } else if (horizontalFits.length > 0) {
    placement = horizontalFits.reduce((best, candidate) =>
      available[candidate] > available[best] ? candidate : best,
    );
  } else {
    placement = (
      Object.keys(available) as FloatingOverlayPlacement[]
    ).reduce((best, candidate) =>
      available[candidate] > available[best] ? candidate : best,
    );
  }

  const centeredLeft = anchor.x + (anchor.width - size.width) / 2;
  const centeredTop = anchor.y + (anchor.height - size.height) / 2;
  const rawLeft =
    placement === "left"
      ? anchor.x - gap - size.width
      : placement === "right"
        ? anchor.x + anchor.width + gap
        : centeredLeft;
  const rawTop =
    placement === "top"
      ? anchor.y - gap - size.height
      : placement === "bottom"
        ? anchor.y + anchor.height + gap
        : centeredTop;
  const maximumLeft = Math.max(
    viewport.margin,
    viewport.width - viewport.margin - size.width,
  );
  const maximumTop = Math.max(
    viewport.margin,
    viewport.height -
      viewport.bottomClearance -
      viewport.margin -
      size.height,
  );

  return {
    left: Math.min(Math.max(rawLeft, viewport.margin), maximumLeft),
    top: Math.min(Math.max(rawTop, viewport.margin), maximumTop),
    placement,
  };
}

function readSafeAreaBottom(win: Window): number {
  const value = win
    .getComputedStyle(win.document.documentElement)
    .getPropertyValue("--safe-area-inset-bottom");
  const pixels = Number.parseFloat(value);
  return Number.isFinite(pixels) ? Math.max(0, pixels) : 0;
}

export function getFloatingMochitViewportMetrics(
  win: Window,
): FloatingViewportMetrics {
  const width = win.visualViewport?.width ?? win.innerWidth;
  const height = win.visualViewport?.height ?? win.innerHeight;
  const shell = Boolean(win.document.querySelector("[data-app-shell]"));
  // アプリの枠がある画面では、左ナビが出る幅（lg）になるまで下部バーが残る。
  const mobile = width < (shell ? FLOATING_MOCHIT_SHELL_NAV_BREAKPOINT : FLOATING_MOCHIT_MOBILE_BREAKPOINT);
  const actionBar = shell ? FLOATING_MOCHIT_ACTION_BAR_HEIGHT : 0;

  return {
    width,
    height,
    margin: FLOATING_MOCHIT_VIEWPORT_MARGIN,
    bottomClearance: mobile
      ? FLOATING_MOCHIT_BOTTOM_NAV_HEIGHT + actionBar + readSafeAreaBottom(win)
      : actionBar,
    topClearance: shell ? FLOATING_MOCHIT_SHELL_HEADER_HEIGHT : 0,
    ...(shell && mobile
      ? { petSize: FLOATING_MOCHIT_COMPACT_SIZE, edgePeek: FLOATING_MOCHIT_EDGE_PEEK }
      : shell
        ? { dockX: FLOATING_MOCHIT_SHELL_DOCK_X }
        : {}),
  };
}

/** 画面に置くモチットの一辺。枠のある狭い画面では小さくする。 */
export function getFloatingMochitSize(metrics: FloatingViewportMetrics): number {
  return metrics.petSize ?? FLOATING_MOCHIT_HIT_SIZE;
}

export function clampFloatingMochitPoint(
  point: FloatingMochitPoint,
  metrics: FloatingViewportMetrics,
): FloatingMochitPoint {
  const size = getFloatingMochitSize(metrics);
  const clamped = clampFloatingMochitPosition(
    point,
    metrics.width,
    metrics.height,
    size,
    size,
    metrics.margin,
    metrics.bottomClearance,
    metrics.topClearance,
  );
  const edgeX = getEdgeX(metrics);
  // 右端へ寄せたときは、本文に重ならないよう体の一部を画面の外へ出しておく。
  return edgeX !== null && point.x > clamped.x ? { ...clamped, x: Math.min(point.x, edgeX) } : clamped;
}

function getEdgeX(metrics: FloatingViewportMetrics): number | null {
  return metrics.edgePeek ? metrics.width - getFloatingMochitSize(metrics) + metrics.edgePeek : null;
}

/** 右端から顔だけのぞかせている状態か。 */
export function isFloatingMochitAtEdge(
  point: FloatingMochitPoint,
  metrics: FloatingViewportMetrics,
): boolean {
  return Boolean(metrics.edgePeek) && point.x + getFloatingMochitSize(metrics) > metrics.width;
}

export function getDefaultFloatingMochitPoint(
  metrics: FloatingViewportMetrics,
): FloatingMochitPoint {
  const size = getFloatingMochitSize(metrics);
  const point = getDefaultFloatingMochitPosition(
    metrics.width,
    metrics.height,
    size,
    size,
    metrics.margin,
    metrics.bottomClearance,
    metrics.topClearance,
  );
  return { ...point, x: metrics.dockX ?? getEdgeX(metrics) ?? point.x };
}
