"use client";

// 公開ページからアプリへ戻るリンク。この端末でアプリを使っている人にだけ出す。
// サーバーの HTML には含めないので、検索から来た人とクローラーには見えない。

import { useSyncExternalStore } from "react";
import Link from "next/link";
import Icon from "@/components/ui/Icon";
import { readLastAppPath } from "@/lib/shell/lastAppPath";

const subscribe = () => () => {};

export default function ReturnToAppLink({ placement }: { placement: "header" | "footer" }) {
  const path = useSyncExternalStore(subscribe, readLastAppPath, () => null);
  if (!path) return null;
  return (
    <Link href={path} prefetch={false} className="g-return" data-funnel={`return-to-app-${placement}`}>
      <Icon name="chevron-left" className="g-return-icon" />
      学習に戻る
    </Link>
  );
}
