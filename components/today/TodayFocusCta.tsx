"use client";

// Today の「もちっとと集中する」入口。画面右下の主ボタン（いまの学習）の隣に副ボタンとして置く。
//タイマー自体は Floating Mochit の足元に出るので、
// 集中中・休憩中はここには何も出さない（独立したタイマー画面は作らない）。

import { useSyncExternalStore } from "react";
import Icon from "@/components/ui/Icon";
import {
  getFloatingMochitPreferencesServerSnapshot,
  getFloatingMochitPreferencesSnapshot,
  parseFloatingMochitPreferences,
  subscribeToFloatingMochitPreferences,
} from "@/components/mochit/floatingMochitPreferences";
import { hasFocusBreakOffer } from "@/components/mochit/mochitFocusSession";
import { startMochitFocus } from "@/components/mochit/mochitFocusSessionStore";
import { useMochitFocusSession } from "@/components/mochit/useMochitFocusSession";
import { buttonClass } from "@/components/ui/Button";

export default function TodayFocusCta({ displayName }: { displayName: string }) {
  const session = useMochitFocusSession();
  const preferencesSnapshot = useSyncExternalStore(
    subscribeToFloatingMochitPreferences,
    getFloatingMochitPreferencesSnapshot,
    getFloatingMochitPreferencesServerSnapshot,
  );
  // モチットを非表示にしている人には出さない（タイマーの表示先が無いため）
  const petVisible =
    preferencesSnapshot !== null && parseFloatingMochitPreferences(preferencesSnapshot || null).visible;
  if (!petVisible || session.phase !== "idle" || hasFocusBreakOffer(session)) return null;

  const minutes = Math.round(session.config.focusMs / 60_000);
  return (
    <button
      type="button"
      className={buttonClass("secondary", "lg")}
      aria-label={`${displayName}と${minutes}分集中する`}
      title={`タイマーは${displayName}の足元に出ます`}
      onClick={() => startMochitFocus()}
    >
      <Icon name="clock" />
      {minutes}分集中する
    </button>
  );
}
