import { NextResponse } from "next/server";
import { adminAuthFailure } from "@/lib/auth/adminAuth";
import { getServiceSupabase } from "@/lib/supabaseServer";
import { loadLpExperimentReport } from "@/lib/growth/lpExperimentData";

export const runtime = "nodejs";

const NO_STORE = { "Cache-Control": "no-store" };

/** GET /api/admin/lp-experiment — LP 3案の到達人数（lib/growth/lpExperiment.ts）。管理者のみ。 */
export async function GET(request: Request) {
  const denied = adminAuthFailure(request);
  if (denied) return denied;

  const supabase = getServiceSupabase();
  if (!supabase) {
    return NextResponse.json({ ok: false, error: "supabase not configured" }, { status: 503, headers: NO_STORE });
  }
  try {
    return NextResponse.json({ ok: true, report: await loadLpExperimentReport(supabase) }, { headers: NO_STORE });
  } catch (e) {
    console.error("[admin] lp experiment query failed:", e instanceof Error ? e.message : e);
    return NextResponse.json({ ok: false, error: "計測データの取得に失敗しました" }, { status: 500, headers: NO_STORE });
  }
}
