"use client";

import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";
import { resolveShellLocation } from "@/lib/shell/navigation";

// 公開ページ（LP・解説など）に枠のコードを読み込ませないよう、必要な画面でだけ取りに行く。
const AppShell = dynamic(() => import("./AppShell"));

/** 枠を出す画面かどうかは lib/shell/navigation のパスの一覧だけで決める（各ページには置かない）。 */
export default function AppShellGate() {
  const pathname = usePathname();
  const location = resolveShellLocation(pathname);
  return location ? <AppShell location={location} pathname={pathname} /> : null;
}
