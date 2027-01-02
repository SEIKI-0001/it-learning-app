import { createHash, randomBytes } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";

// LINE と Google をつなぐ連携コード（サーバー専用）。設定画面と LINE のトークの両方から発行する。
// DB にはハッシュだけを置く。有効期限は DB 側の10分。

export const LINK_CODE_MINUTES = 10;

export function hashLinkCode(code: string): string {
  return createHash("sha256").update(code).digest("hex");
}

export type IssuedLinkCode =
  | { ok: true; code: string }
  /** already_linked: Google とつながっているか、LINE のアカウントではない。 */
  | { ok: false; reason: "already_linked" | "failed" };

export async function issueAccountLinkCode(db: SupabaseClient, userId: string): Promise<IssuedLinkCode> {
  const code = randomBytes(12).toString("hex").toUpperCase();
  const { error } = await db.rpc("create_account_link_code", { p_user_id: userId, p_hash: hashLinkCode(code) });
  if (!error) return { ok: true, code };
  return { ok: false, reason: error.message?.includes("LINE_ONLY_REQUIRED") ? "already_linked" : "failed" };
}
