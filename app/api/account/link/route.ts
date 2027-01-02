import { NextResponse } from "next/server";
import { getInternalUserId } from "@/lib/auth/currentUser";
import { getServiceSupabase } from "@/lib/supabaseServer";
import { hashLinkCode, issueAccountLinkCode, LINK_CODE_MINUTES } from "@/lib/auth/accountLinkCode";
import { planAccountMerge, type AccountSnapshot } from "@/lib/auth/accountMerge";
import { registerEvidenceEvent } from "@/lib/examReadiness/repository";

export const runtime = "nodejs";
const reply = (value: object, status = 200) => NextResponse.json(value, {
  status, headers: { "Cache-Control": "no-store" },
});

export async function GET() {
  const userId = await getInternalUserId();
  if (!userId) return reply({ error: "ログインしてください。" }, 401);
  const db = getServiceSupabase();
  if (!db) return reply({ error: "接続を確認できません。" }, 503);
  const { data, error } = await db.from("line_users")
    .select("line_user_id, auth_user_id").eq("id", userId).single();
  if (error) return reply({ error: "アカウントを確認できません。" }, 503);
  return reply({ line: Boolean(data.line_user_id), google: Boolean(data.auth_user_id) });
}

export async function POST(request: Request) {
  // Session cookies are ambient credentials; require a same-origin browser POST.
  if (request.headers.get("origin") !== new URL(request.url).origin) {
    return reply({ error: "この画面から操作し直してください。" }, 403);
  }
  const userId = await getInternalUserId();
  if (!userId) return reply({ error: "ログインしてください。" }, 401);
  const db = getServiceSupabase();
  if (!db) return reply({ error: "接続を確認できません。" }, 503);
  let body: { action?: string; code?: string };
  try { body = await request.json() as typeof body; }
  catch { return reply({ error: "入力を確認してください。" }, 400); }
  if (body?.action === "create") {
    const issued = await issueAccountLinkCode(db, userId);
    if (!issued.ok) return reply({ error: "LINEの学習リンクから開き直してください。連携済みの場合は発行不要です。" }, 409);
    return reply({ code: issued.code, expiresInMinutes: LINK_CODE_MINUTES });
  }
  if (body?.action !== "complete" || typeof body.code !== "string") {
    return reply({ error: "連携コードを入力してください。" }, 400);
  }
  const code = body.code.replace(/[\s-]/g, "").toUpperCase();
  if (!/^[A-F0-9]{24}$/.test(code)) return reply({ error: "連携コードを確認してください。" }, 400);
  for (let attempt = 0; attempt < 3; attempt++) {
    const { data, error } = await db.rpc("account_link_snapshot", { p_target: userId, p_hash: hashLinkCode(code) });
    if (error) return reply({ error: "コードの期限が切れたか、使えないコードです。Googleでログインしているか確かめ、LINEで「連携」と送って新しいコードを受け取ってください。" }, 409);
    try {
      const plan = planAccountMerge(data as AccountSnapshot);
      const result = await db.rpc("complete_account_link", {
        p_target: userId, p_hash: hashLinkCode(code), p_snapshot: data, p_plan: plan,
      });
      if (!result.error) {
        // 統合では合格準備度の計算結果を消す。次に点を見たときに計算し直されるよう印を付ける。
        // 付けられなくても連携は済んでいるので、失敗にしない（次の学習で計算される）。
        await registerEvidenceEvent(db, userId, `account_link:${hashLinkCode(code)}`).catch(() => {});
        return reply({ ok: true });
      }
      if (
        result.error.code === "40001"
        || (result.error.code === "P0001" && result.error.message.includes("ACCOUNT_CHANGED_RETRY"))
      ) continue;
      if (result.error.message.includes("FINISH_ACTIVE_SESSION")) {
        return reply({ error: "両方の端末で実力診断を終了し、少し待ってからもう一度連携してください。" }, 409);
      }
      throw new Error("MERGE_FAILED");
    } catch (error) {
      const reason = error instanceof Error ? error.message : "";
      const message = reason.includes("BILLING_CONFLICT")
        ? "両方のアカウントに決済情報があります。記録を保護するため、サポートでの確認が必要です。"
        : reason.includes("REFERENCE_BOOK_CONFLICT")
          ? "参考書の設定が異なります。両方で同じ参考書に設定してから連携してください。"
          : "記録を安全に統合できませんでした。記録は変更していません。時間を置いて再度お試しください。";
      return reply({ error: message }, 409);
    }
  }
  return reply({ error: "学習記録が更新されました。両方の端末で学習を止めて、もう一度連携してください。" }, 409);
}
