"use client";

import { useCallback, useEffect, useState } from "react";

export type LoaderState<T> = {
  data: T | null;
  failed: boolean;
  retry: () => void;
};

/**
 * key に対応するデータを読み込む。key が変われば読み直し、null の間は何もしない。
 * data も failed も無い状態が「読み込み中」。load はモジュール直下の関数を渡すこと。
 */
export function useLoader<T>(
  key: string | null,
  load: (key: string) => Promise<T>,
): LoaderState<T> {
  const [attempt, setAttempt] = useState(0);
  const [settled, setSettled] = useState<{
    key: string;
    attempt: number;
    data: T | null;
  } | null>(null);

  useEffect(() => {
    if (key === null) return;
    let alive = true;
    load(key).then(
      (data) => alive && setSettled({ key, attempt, data }),
      () => alive && setSettled({ key, attempt, data: null }),
    );
    return () => {
      alive = false;
    };
  }, [key, attempt, load]);

  const retry = useCallback(() => setAttempt((n) => n + 1), []);
  const current =
    settled && settled.key === key && settled.attempt === attempt ? settled : null;
  return {
    data: current?.data ?? null,
    failed: current !== null && current.data === null,
    retry,
  };
}
