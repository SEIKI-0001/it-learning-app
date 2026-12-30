export type FloatingMochitPoint = {
  x: number;
  y: number;
};

export type FloatingMochitPreferences = {
  visible: boolean;
  /** 未設定の既存データは high として扱う。 */
  reactionLevel?: "high" | "low";
  position: FloatingMochitPoint | null;
};

export const FLOATING_MOCHIT_STORAGE_KEY = "fequest:floatingMochit:v1";
export const FLOATING_MOCHIT_CHANGE_EVENT =
  "fequest:floating-mochit-change";

export const DEFAULT_FLOATING_MOCHIT_PREFERENCES = {
  visible: true,
  position: null,
} satisfies FloatingMochitPreferences;

let volatileSnapshot: string | null = null;

export function clampFloatingMochitPosition(
  point: FloatingMochitPoint,
  viewportWidth: number,
  viewportHeight: number,
  petWidth: number,
  petHeight: number,
  margin = 16,
  bottomClearance = 0,
  topClearance = 0,
): FloatingMochitPoint {
  const maximumX = Math.max(margin, viewportWidth - petWidth - margin);
  const minimumY = margin + topClearance;
  const maximumY = Math.max(
    minimumY,
    viewportHeight - petHeight - margin - bottomClearance,
  );

  return {
    x: Math.min(Math.max(point.x, margin), maximumX),
    y: Math.min(Math.max(point.y, minimumY), maximumY),
  };
}

/** これ以上の幅では下部ナビが左サイドバーになる（globals.css の lg と同じ） */
const FLOATING_MOCHIT_DESKTOP_MIN_WIDTH = 1024;

export function getDefaultFloatingMochitPosition(
  viewportWidth: number,
  viewportHeight: number,
  petWidth: number,
  petHeight: number,
  margin = 16,
  bottomClearance = 0,
  topClearance = 0,
): FloatingMochitPoint {
  // 右上は、デスクトップ幅とアプリの枠がある画面（topClearance>0）ではページ見出しと操作ボタンに重なるので、右下に置く。
  const bottom = topClearance > 0 || viewportWidth >= FLOATING_MOCHIT_DESKTOP_MIN_WIDTH;
  return clampFloatingMochitPosition(
    {
      x: viewportWidth - petWidth - margin,
      y: bottom ? viewportHeight - petHeight - margin - bottomClearance : margin + topClearance,
    },
    viewportWidth,
    viewportHeight,
    petWidth,
    petHeight,
    margin,
    bottomClearance,
    topClearance,
  );
}

function isFinitePoint(value: unknown): value is FloatingMochitPoint {
  if (!value || typeof value !== "object") return false;
  const candidate = value as Record<string, unknown>;
  return (
    typeof candidate.x === "number" &&
    Number.isFinite(candidate.x) &&
    typeof candidate.y === "number" &&
    Number.isFinite(candidate.y)
  );
}

export function parseFloatingMochitPreferences(
  raw: string | null,
): FloatingMochitPreferences {
  if (!raw) return DEFAULT_FLOATING_MOCHIT_PREFERENCES;

  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== "object") {
      return DEFAULT_FLOATING_MOCHIT_PREFERENCES;
    }

    const candidate = parsed as Record<string, unknown>;
    if (typeof candidate.visible !== "boolean") {
      return DEFAULT_FLOATING_MOCHIT_PREFERENCES;
    }

    return {
      visible: candidate.visible,
      ...(candidate.reactionLevel === "high" || candidate.reactionLevel === "low"
        ? { reactionLevel: candidate.reactionLevel } : {}),
      position: isFinitePoint(candidate.position) ? candidate.position : null,
    };
  } catch {
    return DEFAULT_FLOATING_MOCHIT_PREFERENCES;
  }
}

function isBrowser(): boolean {
  return typeof window !== "undefined";
}

export function loadFloatingMochitPreferences(): FloatingMochitPreferences {
  if (!isBrowser()) return DEFAULT_FLOATING_MOCHIT_PREFERENCES;

  if (volatileSnapshot !== null) {
    return parseFloatingMochitPreferences(volatileSnapshot);
  }

  try {
    return parseFloatingMochitPreferences(
      window.localStorage.getItem(FLOATING_MOCHIT_STORAGE_KEY),
    );
  } catch {
    return DEFAULT_FLOATING_MOCHIT_PREFERENCES;
  }
}

export function saveFloatingMochitPreferences(
  preferences: FloatingMochitPreferences,
): void {
  if (!isBrowser()) return;

  const serialized = JSON.stringify(preferences);
  try {
    window.localStorage.setItem(FLOATING_MOCHIT_STORAGE_KEY, serialized);
    volatileSnapshot = null;
  } catch {
    // The pet remains usable for this page when browser storage is blocked.
    volatileSnapshot = serialized;
  }

  window.dispatchEvent(
    new CustomEvent<FloatingMochitPreferences>(
      FLOATING_MOCHIT_CHANGE_EVENT,
      {
        detail: preferences,
      },
    ),
  );
}

export function setFloatingMochitVisibility(visible: boolean): void {
  saveFloatingMochitPreferences({
    ...loadFloatingMochitPreferences(),
    visible,
  });
}

export function subscribeToFloatingMochitPreferences(
  listener: () => void,
): () => void {
  if (!isBrowser()) return () => undefined;

  const handleLocalChange = () => listener();
  const handleStorageChange = (event: StorageEvent) => {
    if (event.key !== FLOATING_MOCHIT_STORAGE_KEY) return;
    volatileSnapshot = null;
    listener();
  };

  window.addEventListener(FLOATING_MOCHIT_CHANGE_EVENT, handleLocalChange);
  window.addEventListener("storage", handleStorageChange);

  return () => {
    window.removeEventListener(FLOATING_MOCHIT_CHANGE_EVENT, handleLocalChange);
    window.removeEventListener("storage", handleStorageChange);
  };
}

export function getFloatingMochitPreferencesSnapshot(): string | null {
  if (!isBrowser()) return null;
  if (volatileSnapshot !== null) return volatileSnapshot;

  try {
    return (
      window.localStorage.getItem(FLOATING_MOCHIT_STORAGE_KEY) ??
      ""
    );
  } catch {
    return "";
  }
}

export function getFloatingMochitPreferencesServerSnapshot(): null {
  return null;
}
