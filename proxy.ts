import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { isPublicPath } from "@/lib/auth/publicRoutes";
import { adminAuthFailure } from "@/lib/auth/adminAuth";
import {
  LP_EXPERIMENT_ENABLED,
  LP_VARIANT_COOKIE,
  LP_VARIANT_MAX_AGE_SECONDS,
  lpVariantPath,
  parseLpVariant,
  pickLpVariant,
} from "@/lib/growth/lpExperiment";

// ============================================================================
// Proxy (Next.js 16 で middleware から改名)。ルート描画前に実行される。
// 役割:
//   1. /admin と /api/admin/* を Basic 認証で保護（従来どおり）。
//   2. Supabase Auth（Google）セッションをリフレッシュする（@supabase/ssr 推奨構成）。
//   3. 未ログインでアプリ画面へ来たら /login へ誘導する（全画面ログイン必須）。
//
// 段階的ロールアウト（既存 LINE 導線・既存データを壊さない）:
//   - Supabase 未設定なら新認証は何もせず素通し。
//   - 厳格ゲーティングは SESSION_SECRET 設定時のみ有効（LINE 署名 Cookie が機能する前提）。
//   - LINE からの初回着地（?t=トークン）は素通しし、クライアントが /api/session/resolve で
//     fq_line Cookie を受け取ってからは Cookie で認証される。
// ============================================================================

export const config = {
  // 静的アセット・画像最適化・拡張子付きファイルを除く全リクエストで実行。
  matcher: [
    "/((?!_next/static|_next/image|favicon\\.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|txt|xml)$).*)",
  ],
};

const LINE_SESSION_COOKIE = "fq_line";

/**
 * /lp の3案の出し分け（lib/growth/lpExperiment.ts）。URL は /lp のまま中身だけ差し替える。
 * base（セッション更新の Cookie が載ったレスポンス）の Cookie は引き継ぐ。
 */
function lpVariantResponse(request: NextRequest, base: NextResponse): NextResponse {
  const assigned = parseLpVariant(request.cookies.get(LP_VARIANT_COOKIE)?.value);
  const variant = assigned ?? pickLpVariant(Math.random());
  const url = request.nextUrl.clone();
  url.pathname = lpVariantPath(variant);
  const response = NextResponse.rewrite(url, { request });
  for (const cookie of base.cookies.getAll()) response.cookies.set(cookie);
  if (!assigned) {
    response.cookies.set(LP_VARIANT_COOKIE, variant, {
      path: "/",
      maxAge: LP_VARIANT_MAX_AGE_SECONDS,
      sameSite: "lax",
      secure: request.nextUrl.protocol === "https:",
      httpOnly: true,
    });
  }
  // 人によって中身が違うので、途中のキャッシュに残さない。
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

export async function proxy(request: NextRequest): Promise<NextResponse> {
  const { pathname } = request.nextUrl;

  // 1) /admin 系は Basic 認証。/api/admin/* は各 Route Handler でも同じ判定を行う。
  if (
    pathname === "/admin" ||
    pathname.startsWith("/admin/") ||
    pathname.startsWith("/api/admin")
  ) {
    return adminAuthFailure(request) ?? NextResponse.next();
  }

  // 2) その他の API は各 Route Handler が自前で認証する。ここではゲートしない。
  if (pathname.startsWith("/api")) {
    return NextResponse.next();
  }

  // 3) Supabase 未設定なら新認証システムは動かさず素通し（既存挙動を維持）。
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const showLpVariant = LP_EXPERIMENT_ENABLED && pathname === "/lp";
  if (!supabaseUrl || !supabaseAnon) {
    return showLpVariant ? lpVariantResponse(request, NextResponse.next()) : NextResponse.next();
  }

  // 4) Supabase セッションのリフレッシュ。setAll でレスポンスへ Cookie を書き戻す。
  let response = NextResponse.next({ request });
  const supabase = createServerClient(supabaseUrl, supabaseAnon, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        for (const { name, value } of cookiesToSet) {
          request.cookies.set(name, value);
        }
        response = NextResponse.next({ request });
        for (const { name, value, options } of cookiesToSet) {
          response.cookies.set(name, value, options);
        }
      },
    },
  });

  // ゲーティング判定は getClaims() で行う。getSession() 経由で期限切れトークンの
  // リフレッシュ（＝Cookie 更新）は従来どおり行いつつ、署名検証はローカル（非対称鍵）で
  // 完結するため、ページ遷移ごとの Auth サーバーへの往復（getUser）が無くなる。
  // ※ここはあくまで画面ゲート用。保存系・AI採点・課金 API は各 Route Handler が
  //   getInternalUserId()（getUser + DB）で厳格に本人確認するため安全性は維持される。
  let hasSupabaseUser = false;
  try {
    const { data } = await supabase.auth.getClaims();
    hasSupabaseUser = Boolean(data?.claims);
  } catch {
    hasSupabaseUser = false;
  }

  // 5) 認証不要パス（ログイン/コールバック）はそのまま。
  if (isPublicPath(pathname)) {
    return showLpVariant ? lpVariantResponse(request, response) : response;
  }

  // 6) 厳格ゲーティングは SESSION_SECRET 設定時のみ。未設定なら素通し（段階的ロールアウト）。
  const gatingEnabled = Boolean(process.env.SESSION_SECRET?.trim());
  if (!gatingEnabled) {
    return response;
  }

  // 7) 保護対象アプリ画面: Google ログイン / LINE 署名 Cookie / ?t= のいずれかが必要。
  const hasLineCookie = Boolean(request.cookies.get(LINE_SESSION_COOKIE)?.value);
  const hasToken = request.nextUrl.searchParams.has("t");
  if (hasSupabaseUser || hasLineCookie || hasToken) {
    return response;
  }

  // 未ログインでドメイン直下へ来た人（検索・SNS・口コミ経由の初見）→ 紹介LPへ。
  // 検索エンジンには /lp を正規URLとして統合させるため、恒久リダイレクト(308)にする。
  // LP の CTA が /login へ繋がるので、登録済みの人もそこからログインできる。
  if (pathname === "/") {
    const lpUrl = request.nextUrl.clone();
    lpUrl.pathname = "/lp";
    const redirect = NextResponse.redirect(lpUrl, 308);
    for (const cookie of response.cookies.getAll()) {
      redirect.cookies.set(cookie);
    }
    return redirect;
  }

  // 未ログイン → /login（元の遷移先を next で保持）。
  const loginUrl = request.nextUrl.clone();
  loginUrl.pathname = "/login";
  loginUrl.search = "";
  const target = pathname + (request.nextUrl.search || "");
  if (target && target !== "/") {
    loginUrl.searchParams.set("next", target);
  }
  const redirect = NextResponse.redirect(loginUrl);
  // リフレッシュした Cookie を引き継ぐ。
  for (const cookie of response.cookies.getAll()) {
    redirect.cookies.set(cookie);
  }
  return redirect;
}
