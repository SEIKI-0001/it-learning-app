import { NextResponse } from "next/server";
import { getServiceSupabase } from "@/lib/supabaseServer";
import { getRequestUserId } from "@/lib/apiUser";
import {
  normalizeNotificationPreferenceInput,
  preferenceRowToPreference,
  preferenceToRow,
} from "@/lib/notifications/preferences";
import {
  DELIVERY_HISTORY_LIMIT,
  findDeliveryFailure,
  type DeliveryRecord,
} from "@/lib/notifications/deliveryHealth";
import { DEFAULT_NOTIFICATION_PREFERENCE } from "@/types/notification";

export const runtime = "nodejs";

const SELECT_COLUMNS =
  "opt_in, remind_hour, timezone, daily_reminder, streak_risk, comeback";

/**
 * GET /api/notifications/preference
 * 現在の通知設定を返す。行が無ければ既定値（オプトイン OFF）を返す。
 * あわせて LINE 連携の有無（lineLinked）を返す。未連携だと push の宛先が無く、
 * オプトインしても届かないため、設定画面で警告するのに使う。
 * 直近の送信が続けて失敗していれば deliveryFailure に、届かなくなった最初の日を入れる。
 */
export async function GET() {
  const userId = await getRequestUserId();
  if (!userId) {
    return NextResponse.json({ ok: false, error: "unauthenticated" }, { status: 401 });
  }

  const supabase = getServiceSupabase();
  if (!supabase) {
    return NextResponse.json(
      { ok: false, error: "supabase not configured" },
      { status: 503 },
    );
  }

  const [{ data, error }, { data: lineUser }, { data: deliveries }] = await Promise.all([
    supabase
      .from("notification_preferences")
      .select(SELECT_COLUMNS)
      .eq("user_id", userId)
      .maybeSingle(),
    supabase.from("line_users").select("line_user_id").eq("id", userId).maybeSingle(),
    supabase
      .from("notification_deliveries")
      .select("status, local_date")
      .eq("user_id", userId)
      .order("local_date", { ascending: false })
      .order("updated_at", { ascending: false })
      .limit(DELIVERY_HISTORY_LIMIT),
  ]);

  if (error) {
    return NextResponse.json({ ok: false, error: "load failed" }, { status: 500 });
  }

  // push の宛先は LINE userId しかない。未連携なら設定しても届かないので、
  // 設定画面がその事実を伝えられるように返す（オプトイン自体は妨げない）。
  return NextResponse.json({
    ok: true,
    preference: data
      ? preferenceRowToPreference(data as Parameters<typeof preferenceRowToPreference>[0])
      : DEFAULT_NOTIFICATION_PREFERENCE,
    lineLinked: Boolean(lineUser?.line_user_id),
    // 配信記録が読めなければ null（設定画面は警告を出さないだけで、使えなくはしない）。
    deliveryFailure: findDeliveryFailure((deliveries ?? []) as DeliveryRecord[]),
  });
}

/**
 * POST /api/notifications/preference
 * 通知設定を保存する。部分更新でよく、欠けた項目は現在値を引き継ぐ。
 * オプトイン解除（停止）も同じ経路（optIn: false）で行う。
 */
export async function POST(request: Request) {
  let body: unknown = {};
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false, error: "invalid body" }, { status: 400 });
  }

  const userId = await getRequestUserId(body as { userId?: string });
  if (!userId) {
    return NextResponse.json({ ok: false, error: "unauthenticated" }, { status: 401 });
  }

  const supabase = getServiceSupabase();
  if (!supabase) {
    return NextResponse.json(
      { ok: false, error: "supabase not configured" },
      { status: 503 },
    );
  }

  const { data: currentRow } = await supabase
    .from("notification_preferences")
    .select(SELECT_COLUMNS)
    .eq("user_id", userId)
    .maybeSingle();

  const current = currentRow
    ? preferenceRowToPreference(
        currentRow as Parameters<typeof preferenceRowToPreference>[0],
      )
    : DEFAULT_NOTIFICATION_PREFERENCE;

  const preference = normalizeNotificationPreferenceInput(body, current);

  const { error } = await supabase
    .from("notification_preferences")
    .upsert(
      { ...preferenceToRow(userId, preference), updated_at: new Date().toISOString() },
      { onConflict: "user_id" },
    );

  if (error) {
    return NextResponse.json({ ok: false, error: "save failed" }, { status: 500 });
  }

  return NextResponse.json({ ok: true, preference });
}
