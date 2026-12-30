import type { AppState, UserProfile } from "@/types";
import { INITIAL_CHECKPOINT_PROGRESS } from "@/types/checkpoint";
import { migrateCheckpointProgress } from "@/lib/checkpoints";
import { calculateLevel } from "@/lib/game";
import { dedupeAnswers } from "@/lib/answerHistory";
import { repairUnansweredMisses } from "@/lib/unansweredRepair";
import { requestShellRefresh } from "@/lib/shell/refresh";

// localStorage 操作をこのファイルに隠蔽する。
// プロトタイプのため保存先は localStorage のみ（将来はDBへ差し替え予定）。

// localStorage キーは旧版から変更しない（既存ユーザーのデータを引き継ぐため）。
const STORAGE_KEY = "fequest:appstate";
const PENDING_KEY = "fequest:pendingResult"; // 旧クエスト→結果画面の一時受け渡し（互換）
const LAST_RESULT_KEY = "fequest:lastResult"; // 旧結果画面の再表示用（互換）

export { PENDING_KEY, LAST_RESULT_KEY };

function isBrowser(): boolean {
  return typeof window !== "undefined";
}

/** 保存済みの AppState を読み込む。無ければ null。 */
export function loadAppState(): AppState | null {
  if (!isBrowser()) return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    return normalizeAppState(JSON.parse(raw) as AppState);
  } catch {
    return null;
  }
}

/**
 * 旧バージョン(7日版)で保存された AppState を読み込んだ場合に、
 * 新フィールド(completedTopics / topicMastery / reviewQueue)を補完する。
 * 既存データは壊さず、欠けている項目だけ初期値で埋める。
 */
export function normalizeAppState(state: AppState): AppState {
  const p = state.progress ?? ({} as AppState["progress"]);
  const normalized: AppState = {
    ...state,
    // 時刻の書き方の違いで2件になっていた回答をまとめる（無ければ何もしない）。
    answers: dedupeAnswers(state.answers ?? []),
    progress: {
      level: calculateLevel(p.exp ?? 0),
      exp: p.exp ?? 0,
      streakCount: p.streakCount ?? 0,
      weakTags: p.weakTags ?? [],
      lastPlayedAt: p.lastPlayedAt,
      completedTopics: p.completedTopics ?? [],
      topicMastery: p.topicMastery ?? {},
      topicMasteryStats: p.topicMasteryStats ?? {},
      reviewQueue: p.reviewQueue ?? [],
      weeklyPlan: p.weeklyPlan ?? null,
      checkpointProgress: p.checkpointProgress,
      currentDay: p.currentDay ?? 1,
      completedDays: p.completedDays ?? [],
    },
  };

  // バッジゲート型ロードマップの進行状態を安全に補完する。
  //   - 既にあれば尊重する（進行・獲得バッジを壊さない）。
  //   - 無い既存ユーザーは、既存データから初期チェックポイントを一度だけ推定する
  //     （migrateCheckpointProgress は profile 未設定なら cp0 の初期値を返す）。
  if (!normalized.progress.checkpointProgress) {
    normalized.progress.checkpointProgress = migrateCheckpointProgress(normalized);
  }

  // 旧人型アバター設定は表示・進行に使わない。次回保存時にJSONからも取り除く。
  const checkpointProgress = normalized.progress.checkpointProgress as Record<string, unknown>;
  if ("avatar" in checkpointProgress) {
    const withoutLegacyAvatar = { ...checkpointProgress };
    delete withoutLegacyAvatar.avatar;
    normalized.progress.checkpointProgress = withoutLegacyAvatar as typeof normalized.progress.checkpointProgress;
  }

  // 未回答を誤答として残していた過去の記録を取り除く（無ければ何もしない）。
  return repairUnansweredMisses(normalized);
}

/** AppState を保存する。 */
export function saveAppState(state: AppState): void {
  if (!isBrowser()) return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    requestShellRefresh("todo");
  } catch {
    // 保存に失敗してもアプリは止めない（プロトタイプ）
  }
}

/**
 * Writes an AppState only when the browser can confirm that the exact frozen
 * payload is readable again. Assessment finalization uses this before clearing
 * its durable retry record; ordinary best-effort callers keep saveAppState.
 */
export function saveAppStateVerified(state: AppState): boolean {
  if (!isBrowser()) return false;
  try {
    const serialized = JSON.stringify(state);
    window.localStorage.setItem(STORAGE_KEY, serialized);
    requestShellRefresh("todo");
    return window.localStorage.getItem(STORAGE_KEY) === serialized;
  } catch {
    return false;
  }
}

/** すべての保存データを初期化する。 */
export function resetAppState(): void {
  if (!isBrowser()) return;
  window.localStorage.removeItem(STORAGE_KEY);
  window.sessionStorage.removeItem(PENDING_KEY);
  window.sessionStorage.removeItem(LAST_RESULT_KEY);
}

/** 初回設定（プロフィール）から初期 AppState を作る。 */
export function initializeAppState(profile: UserProfile): AppState {
  const state = buildInitialAppState(profile);
  saveAppState(state);
  return state;
}

/** 初回設定直後の AppState を作る（保存はしない）。初回設定の確認表示（?preview=1）でも使う。 */
export function buildInitialAppState(profile: UserProfile): AppState {
  return {
    profile,
    progress: {
      level: 1,
      exp: 0,
      streakCount: 0,
      weakTags: [],
      completedTopics: [],
      topicMastery: {},
      topicMasteryStats: {},
      reviewQueue: [],
      weeklyPlan: null,
      // 初回設定（オンボーディング）完了 ＝ CP0 クリア。以降は最終問題突破で進む。
      checkpointProgress: {
        ...INITIAL_CHECKPOINT_PROGRESS,
        currentCheckpointId: "cp1",
      },
      // 旧版互換(新ロジックでは未使用)
      currentDay: 1,
      completedDays: [],
    },
    answers: [],
  };
}
