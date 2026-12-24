"use client";

import { useEffect } from "react";
import { sendFunnelEvent } from "@/lib/growth/funnelClient";
import { lpExposurePlacement, type LpVariant } from "@/lib/growth/lpExperiment";

/** 1回のページ読み込みで1件だけ送る（開発時の StrictMode は effect を2回走らせる）。 */
let sent = false;

/** /lp で案を見たことを送る。/lp/v/* を直接開いたとき（共有・確認用）は振り分けではないので送らない。 */
export default function LpExposure({ variant }: { variant: LpVariant }) {
  useEffect(() => {
    if (sent || location.pathname !== "/lp") return;
    sent = true;
    sendFunnelEvent("view", { placement: lpExposurePlacement(variant), refPath: "/lp" });
  }, [variant]);
  return null;
}
