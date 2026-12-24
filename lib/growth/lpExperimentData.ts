import type { SupabaseClient } from "@supabase/supabase-js";
import { parseIdList } from "@/lib/growth/acquisition";
import {
  LP_GOALS,
  LP_VARIANTS,
  buildLpExperimentReport,
  lpExposurePlacement,
  type LpEventRow,
  type LpExperimentReport,
} from "@/lib/growth/lpExperiment";

const PAGE_SIZE = 1000;

/** ABテストの全期間を集計する（サーバー専用・service role）。 */
export async function loadLpExperimentReport(supabase: SupabaseClient): Promise<LpExperimentReport> {
  const filter = [
    `and(event.eq.view,placement.in.(${LP_VARIANTS.map(lpExposurePlacement).join(",")}))`,
    `event.in.(${LP_GOALS.join(",")})`,
  ].join(",");
  const rows: LpEventRow[] = [];
  for (let from = 0; ; from += PAGE_SIZE) {
    const { data, error } = await supabase
      .from("public_funnel_events")
      .select("event, placement, visitor_id, created_at")
      .or(filter)
      .order("id", { ascending: true })
      .range(from, from + PAGE_SIZE - 1);
    if (error) throw new Error(error.message);
    rows.push(...((data ?? []) as LpEventRow[]));
    if (!data || data.length < PAGE_SIZE) break;
  }
  return buildLpExperimentReport(
    rows,
    parseIdList(process.env.ACQUISITION_EXCLUDED_VISITOR_IDS, "visitor"),
  );
}
