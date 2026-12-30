import { describe, expect, it } from "vitest";
import {
  clampFloatingMochitPoint,
  getDefaultFloatingMochitPoint,
  getFloatingMochitViewportMetrics,
  isFloatingMochitAtEdge,
  getFloatingOverlayPosition,
  type FloatingOverlayAnchor,
  type FloatingOverlaySize,
  type FloatingViewportMetrics,
} from "@/components/mochit/floatingMochitLayout";

const MOBILE_VIEWPORT: FloatingViewportMetrics = {
  width: 390,
  height: 844,
  margin: 16,
  bottomClearance: 64,
};

function expectInsideViewport(
  position: { left: number; top: number },
  size: FloatingOverlaySize,
  viewport: FloatingViewportMetrics,
) {
  expect(position.left).toBeGreaterThanOrEqual(viewport.margin);
  expect(position.top).toBeGreaterThanOrEqual(viewport.margin);
  expect(position.left + size.width).toBeLessThanOrEqual(
    viewport.width - viewport.margin,
  );
  expect(position.top + size.height).toBeLessThanOrEqual(
    viewport.height - viewport.margin - viewport.bottomClearance,
  );
}

describe("floating Mochit overlay placement", () => {
  it("places a bubble below a pet at the top-right and clamps its right edge", () => {
    const anchor: FloatingOverlayAnchor = {
      x: 266,
      y: 16,
      width: 108,
      height: 108,
    };
    const size = { width: 220, height: 80 };
    const position = getFloatingOverlayPosition(anchor, size, MOBILE_VIEWPORT);

    expect(position).toEqual({
      left: 154,
      top: 132,
      placement: "bottom",
    });
    expectInsideViewport(position, size, MOBILE_VIEWPORT);
  });

  it("places a menu above a pet at the bottom-right", () => {
    const anchor: FloatingOverlayAnchor = {
      x: 266,
      y: 624,
      width: 108,
      height: 108,
    };
    const size = { width: 288, height: 260 };
    const position = getFloatingOverlayPosition(anchor, size, MOBILE_VIEWPORT);

    expect(position).toEqual({
      left: 86,
      top: 356,
      placement: "top",
    });
    expectInsideViewport(position, size, MOBILE_VIEWPORT);
  });

  it("uses horizontal placement when neither vertical side can fit", () => {
    const shortViewport: FloatingViewportMetrics = {
      width: 600,
      height: 360,
      margin: 16,
      bottomClearance: 0,
    };
    const size = { width: 220, height: 280 };

    expect(
      getFloatingOverlayPosition(
        { x: 460, y: 126, width: 108, height: 108 },
        size,
        shortViewport,
      ),
    ).toEqual({ left: 232, top: 40, placement: "left" });
    expect(
      getFloatingOverlayPosition(
        { x: 32, y: 126, width: 108, height: 108 },
        size,
        shortViewport,
      ),
    ).toEqual({ left: 148, top: 40, placement: "right" });
  });
});

describe("bubble placement next to the focus timer", () => {
  it("places a measured short bubble beside the pet when a timer occupies the vertical space", () => {
    const position = getFloatingOverlayPosition(
      { x: 278, y: 28, width: 84, height: 104 },
      { width: 154, height: 38 },
      { width: 390, height: 844, margin: 16, bottomClearance: 64 },
      { preferHorizontal: true, gap: 4 },
    );
    expect(position).toEqual({ left: 120, top: 61, placement: "left" });
  });
});

describe("アプリの枠がある画面での定位置", () => {
  function metricsAt(width: number, shell: boolean) {
    return getFloatingMochitViewportMetrics({
      innerWidth: width,
      innerHeight: 844,
      document: { documentElement: {}, querySelector: () => (shell ? {} : null) },
      getComputedStyle: () => ({ getPropertyValue: () => "" }),
    } as unknown as Window);
  }

  it("スマホでは小さくして右端に寄せ、見える幅をカードの余白に収める", () => {
    const metrics = metricsAt(390, true);
    const point = getDefaultFloatingMochitPoint(metrics);
    expect(metrics.petSize).toBe(72);
    expect(390 - point.x).toBe(40);
    expect(clampFloatingMochitPoint(point, metrics)).toEqual(point);
    expect(isFloatingMochitAtEdge(point, metrics)).toBe(true);
    expect(point.y + 72).toBeLessThanOrEqual(844 - 64 - 72);
  });

  it("スマホで動かした位置は画面内にそのまま残し、右端より外へは出さない", () => {
    const metrics = metricsAt(390, true);
    expect(clampFloatingMochitPoint({ x: 120, y: 300 }, metrics)).toEqual({ x: 120, y: 300 });
    expect(clampFloatingMochitPoint({ x: 900, y: 300 }, metrics)).toEqual({ x: 350, y: 300 });
  });

  it("デスクトップでは左ナビの2列目に置き、本文に重ねない", () => {
    const metrics = metricsAt(1280, true);
    const point = getDefaultFloatingMochitPoint(metrics);
    expect(point.x).toBeGreaterThanOrEqual(72);
    expect(point.x + 108).toBeLessThanOrEqual(272);
    expect(isFloatingMochitAtEdge(point, metrics)).toBe(false);
  });

  it("枠の無い画面の大きさと位置は変えない", () => {
    const metrics = metricsAt(390, false);
    expect(metrics.petSize).toBeUndefined();
    expect(getDefaultFloatingMochitPoint(metrics)).toEqual({ x: 266, y: 16 });
  });
});
