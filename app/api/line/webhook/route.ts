import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getServiceSupabase } from "@/lib/supabaseServer";
import { sendLineReply } from "@/lib/line/messaging";
import { issueAccountLinkCode, LINK_CODE_MINUTES } from "@/lib/auth/accountLinkCode";
import { getCurrentReadiness } from "@/lib/examReadiness/service";
import {
  primaryImprovementLabel,
  readinessResultLabel,
} from "@/lib/examReadiness/presentation";
import { loadAppStateForUser } from "@/lib/serverAppState";
import type { TodayMenuItem, UserAnswer, UserProfile, UserProgress } from "@/types";
import type { ExamReadinessResult } from "@/types/examReadiness";
import { getReviewItemsForUser, getTopic, getTopicsForExam } from "@/lib/content";
import { examSchemeOf } from "@/lib/examScheme";
import { daysUntilExam, generateTodayMenu } from "@/lib/aiPlanner";
import { coreItemCount, coreTodayMinutes, resolveTodayPace } from "@/lib/studyPace";
import { getSelectedMinutes } from "@/lib/studyAmount";
import { spentToday } from "@/lib/todayAllocation";
import { localDateKey } from "@/lib/bookStudyPlan";
import type { PaceBudget } from "@/types/checkpoint";
import { generateLearningPlan } from "@/lib/studyPlanner";
import { getCheckpoint, phaseToCheckpointId } from "@/lib/checkpoints";
import { computeProgressSummary } from "@/lib/progressSummary";
import { loadServerStudyContext } from "@/lib/serverStudyContext";
import { withStudyMode } from "@/lib/studyModeState";
import type { BookQueueOptions } from "@/lib/bookStudyPlan";

/**
 * LINE Messaging API の Webhook 受け口（ITパスポート学習コーチ）。
 *
 * 「はじめる」「今日」「進捗」「復習」「連携」「ヘルプ」のテキストに応答します。
 * LINE 上では学習本文(問題・解説)は出さず、要約 + Web(/today 等)への導線を返します。
 * Supabase が設定されていれば LINE userId を内部ユーザーに紐づけ、進捗から
 * 個別の要約を生成します。未設定時は従来通りリンクのみで応答します(フォールバック)。
 *
 * 必要な環境変数:
 * - LINE_CHANNEL_SECRET / LINE_CHANNEL_ACCESS_TOKEN : 署名検証・返信送信
 * - APP_BASE_URL / NEXT_PUBLIC_APP_URL : 返信に載せる本番URLの基点
 * - NEXT_PUBLIC_SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY : ユーザー紐づけ・進捗参照(任意)
 */

export const runtime = "nodejs";

const LINE_SESSION_TOKEN_TTL_MS = 15 * 60 * 1000;

type LineEvent = {
  type: string;
  replyToken?: string;
  source?: { type?: string; userId?: string };
  message?: { type: string; text?: string };
};

type LineWebhookBody = {
  events?: LineEvent[];
};

function isProduction(): boolean {
  return process.env.NODE_ENV === "production";
}

/** リクエストから本番 URL の基点を決定する。production では env を必須にする。 */
function resolveBaseUrl(request: Request): string | null {
  const fromEnv = (
    process.env.APP_BASE_URL ||
    process.env.NEXT_PUBLIC_APP_URL ||
    ""
  ).trim();
  if (fromEnv) return fromEnv.replace(/\/+$/, "");

  if (isProduction()) return null;

  const proto = request.headers.get("x-forwarded-proto") ?? "https";
  const host = request.headers.get("host");
  if (host) return `${proto}://${host}`;

  return "http://localhost:3000";
}

/** baseUrl + path に、トークンがあれば ?t=... を付ける。 */
function withToken(baseUrl: string, path: string, token: string | null): string {
  const url = `${baseUrl}${path}`;
  return token ? `${url}?t=${encodeURIComponent(token)}` : url;
}

/** 紐づけ済みユーザーの内部 user_id とセッション token。 */
type LinkedUser = { userId: string | null; token: string | null };

/**
 * LINE userId を内部ユーザー(line_users)に紐づけ、一時セッショントークンを発行する。
 * Supabase 未設定や失敗時は null を返し、呼び出し側はトークン無しで処理を続ける。
 */
async function linkUser(
  supabase: SupabaseClient | null,
  lineUserId: string | undefined,
): Promise<LinkedUser> {
  if (!lineUserId || !supabase) return { userId: null, token: null };
  try {
    const { data: user, error: userErr } = await supabase
      .from("line_users")
      .upsert({ line_user_id: lineUserId }, { onConflict: "line_user_id" })
      .select("id")
      .single();
    if (userErr || !user) {
      console.error("line_users upsert failed", userErr);
      return { userId: null, token: null };
    }
    const token = randomUUID();
    const expiresAt = new Date(Date.now() + LINE_SESSION_TOKEN_TTL_MS).toISOString();
    const { error: sessErr } = await supabase
      .from("line_sessions")
      .insert({ token, user_id: user.id, expires_at: expiresAt });
    if (sessErr) {
      console.error("line_sessions insert failed", sessErr);
      return { userId: user.id as string, token: null };
    }
    return { userId: user.id as string, token };
  } catch (e) {
    console.error("linkUser error", e);
    return { userId: null, token: null };
  }
}

/**
 * 内部ユーザーの profile / progress / answers を取得（無ければ undefined / 空配列）。
 * Web のセッション復元と同じ loadAppStateForUser を使い、回答履歴も含めて読む。
 * 回答履歴が無いと計画エンジンの正答率ベースの判定（フェーズ・過去問開始）が
 * Web の /plan と食い違うため、必ず実データで計算する。
 */
async function fetchUserState(
  supabase: SupabaseClient | null,
  userId: string | null,
): Promise<{ profile?: UserProfile; progress?: UserProgress; answers: UserAnswer[] }> {
  if (!supabase || !userId) return { answers: [] };
  try {
    const state = await loadAppStateForUser(userId);
    if (!state) return { answers: [] };
    return { profile: state.profile, progress: state.progress, answers: state.answers };
  } catch (e) {
    console.error("fetchUserState error", e);
    return { answers: [] };
  }
}

function helpText(): string {
  return [
    "ITパスポート学習コーチの使い方📖",
    "次のことばを送ってください！",
    "・はじめる … 試験日や学習設定をする",
    "・今日 … 今日の学習メニューを見る",
    "・計画 … 合格までのロードマップを見る",
    "・今週 … 今週のゴールを見る",
    "・進捗 … 学習の進み具合を見る",
    "・復習 … 復習対象をまとめて確認",
    "・連携 … Googleとつなぐ・LINEを替える",
    "・ヘルプ … この案内をもう一度表示",
  ].join("\n");
}

/** 「計画」「ロードマップ」「今週」: 全体ロードマップ・現在フェーズ・今週のゴールを要約して返す。 */
function planText(
  baseUrl: string,
  token: string | null,
  profile?: UserProfile,
  progress?: UserProgress,
  answers: UserAnswer[] = [],
  bookQueue: BookQueueOptions | null = null,
): string {
  if (!profile || !progress) {
    return [
      "学習ロードマップ📅",
      "(初回設定がまだの場合は『はじめる』を送ってください)",
      withToken(baseUrl, "/plan", token),
    ].join("\n");
  }
  const plan = generateLearningPlan(
    { profile, progress, answers },
    getTopicsForExam(profile),
    undefined,
    undefined,
    undefined,
    bookQueue ? { book: bookQueue } : undefined,
  );
  // 現在地は Web と同じ CP（チェックポイント）語彙で伝える。
  const cp = getCheckpoint(
    progress.checkpointProgress?.currentCheckpointId ??
      phaseToCheckpointId(plan.currentPhase),
  );
  const lines = ["学習ロードマップ📅"];
  lines.push(
    plan.daysUntilExam === null
      ? "試験日は未設定です（設定すると逆算します）。"
      : `試験まであと${plan.daysUntilExam}日。`,
  );
  lines.push(`現在は ${cp.emoji} CP${cp.order}「${cp.title}」です。`);
  lines.push(`今週のゴール：${plan.weeklyGoal.headline}。`);
  lines.push(`今日やること：${plan.todayMenu.theme}`);
  lines.push("詳しく見る👇", withToken(baseUrl, "/plan", token));
  return lines.join("\n");
}

/** 「連携」: Google でログインした設定画面に入力するコードを返す。 */
async function linkCodeText(
  baseUrl: string,
  supabase: SupabaseClient | null,
  userId: string | null,
): Promise<string> {
  const issued = supabase && userId
    ? await issueAccountLinkCode(supabase, userId)
    : { ok: false as const, reason: "failed" as const };
  if (issued.ok) {
    return [
      "🔗 連携コード",
      issued.code,
      "",
      `Googleでログインし、設定の「LINE・Googleの学習記録を共有」に入力してください。${LINK_CODE_MINUTES}分間使えます。`,
      "このコードは、ほかの人に教えないでください。",
      // LINE 内のブラウザでは Google にログインできないので、ふだんのブラウザで開く。
      `${baseUrl}/settings?openExternalBrowser=1`,
    ].join("\n");
  }
  return issued.reason === "already_linked"
    ? "このLINEは、もうGoogleと連携済みです。そのまま使えます。"
    : "連携コードを発行できませんでした。少し待ってから、もう一度「連携」と送ってください。";
}

function startText(baseUrl: string, token: string | null): string {
  return [
    "学習をはじめましょう✨",
    "まずは試験予定日や1日の学習時間を設定します。",
    withToken(baseUrl, "/onboarding", token),
  ].join("\n");
}

function followText(baseUrl: string, token: string | null): string {
  return [
    "はじめまして！ITパスポート学習コーチです🎓",
    "試験日から逆算して、毎日やることをご案内します。",
    "まずは初回設定から👇",
    withToken(baseUrl, "/onboarding", token),
  ].join("\n");
}

/** 「今日」: 今日の学習メニューを要約して返す。 */
function todayText(
  baseUrl: string,
  token: string | null,
  profile?: UserProfile,
  progress?: UserProgress,
  answers: UserAnswer[] = [],
  bookQueue: BookQueueOptions | null = null,
): string {
  if (!profile || !progress) {
    return [
      "今日の学習メニューはこちら📖",
      "(初回設定がまだの場合は『はじめる』を送ってください)",
      withToken(baseUrl, "/today", token),
    ].join("\n");
  }
  const topics = getTopicsForExam(profile);
  // Web の Today と同じ「おまかせ」の量（今日すでに Web で固定していればその値）。
  const now = new Date();
  const state = { profile, progress, answers };
  const { pace } = resolveTodayPace(state, topics, now);
  const selected = getSelectedMinutes(state, localDateKey(now));
  const menu = generateTodayMenu(
    profile,
    progress,
    topics,
    answers,
    now,
    selected ?? pace?.minutes,
    undefined,
    bookQueue ? { book: bookQueue } : undefined,
  );
  // 申告した時間より多く出す日は、Web と同じく「今日のぶん」と「余裕があれば」に分ける。
  const spent = spentToday(progress, answers, topics, now);
  const coreCount = coreItemCount(
    menu.items.map((i) => i.estimatedMinutes),
    selected === null ? coreTodayMinutes(pace, profile, now) : null,
    spent.learn + spent.review + spent.exam,
  );
  const core = menu.items.slice(0, coreCount);
  const extra = menu.items.slice(coreCount);
  const minutesOf = (items: TodayMenuItem[]) => items.reduce((sum, i) => sum + i.estimatedMinutes, 0);

  const lines = core.length === 0 && extra.length > 0
    ? ["👏 今日のぶんは終わりました。"]
    : [
        `📖 今日のテーマ：${menu.theme}`,
        extra.length > 0 ? `⏱️ 今日のぶん ${minutesOf(core)}分` : `⏱️ 目安 ${menu.totalMinutes}分`,
      ];
  if (pace) lines.push(paceText(pace, extra.length > 0));
  const learn = core.filter((i) => i.kind === "learn");
  if (learn.length > 0) {
    lines.push("やること：" + learn.map((i) => i.title).join("、"));
  }
  const reviews = core.length - learn.length;
  if (reviews > 0) lines.push(`🔁 今日の復習 ${reviews}件`);
  if (extra.length > 0) lines.push(`💪 余裕があれば、あと${extra.length}件・${minutesOf(extra)}分`);
  lines.push("Webで続ける👇", withToken(baseUrl, "/today", token));
  return lines.join("\n");
}

/** 逆算ペースの1行（Web の Today と同じ言い方。責めない・焦らせない）。 */
function paceText(pace: PaceBudget, hasExtra: boolean): string {
  const days = `試験まであと${pace.daysRemaining}日。`;
  if (pace.status === "on_pace") return `${days}このペースで間に合います。`;
  if (pace.status === "raised") {
    return hasExtra
      ? `${days}間に合わせるため、「余裕があれば」の分も用意しています。`
      : `${days}間に合わせるため、今日は多めにしています。`;
  }
  return `${days}頻出テーマから順に進めています。`;
}

/** 「進捗」: 共有の合格準備度・次の一歩・学習量を返す。 */
function progressText(
  baseUrl: string,
  token: string | null,
  profile?: UserProfile,
  progress?: UserProgress,
  readiness: ExamReadinessResult | null = null,
): string {
  const readinessLine = readiness
    ? `📈 合格準備度 ${readinessResultLabel(readiness)}`
    : "📈 合格準備度 測定中";
  const improvement = readiness
    ? primaryImprovementLabel(readiness.primaryImprovement, readiness)
    : null;

  const lines = [readinessLine];
  if (progress) {
    const summary = computeProgressSummary(getTopicsForExam(profile), progress);
    lines.push(`学習済み ${summary.completedCount}/${summary.totalCount}`);
  }
  const remaining = daysUntilExam(profile);
  lines.push(remaining === null ? "試験日：未設定" : `試験まであと${remaining}日`);
  if (progress) {
    lines.push(`🔥 連続学習 ${progress.streakCount}日 / モチット Lv.${progress.level}・${progress.exp}XP`);
  }
  if (improvement) lines.push(`次の一歩：${improvement}`);
  lines.push("詳しくはWebで👇", withToken(baseUrl, "/progress", token));
  return lines.join("\n");
}

/** 「復習」: 復習対象を要約して返す。 */
function reviewText(
  baseUrl: string,
  token: string | null,
  profile?: UserProfile,
  progress?: UserProgress,
): string {
  if (!progress) {
    return ["復習対象はこちら🔁", withToken(baseUrl, "/review", token)].join("\n");
  }
  const items = getReviewItemsForUser({
    progress,
    weakFields: profile?.weakFields,
    scheme: examSchemeOf(profile),
  });
  if (items.length === 0) {
    return [
      "🔁 いまは復習対象がありません。",
      "新しいトピックを学ぶと自動で追加されます。",
      withToken(baseUrl, "/today", token),
    ].join("\n");
  }
  const titles = items
    .slice(0, 3)
    .map((r) => `・${getTopic(r.topicId)?.title ?? r.topicId}`);
  return [
    "🔁 復習の時期がきたレッスンがあります。まずはこの順でどうぞ",
    ...titles,
    "まとめて解く👇",
    withToken(baseUrl, "/review", token),
  ].join("\n");
}

/** CP 判定に使う学習モードを、保存された写しではなく今の判定で上書きする（Web と同じ）。 */
function withProgressMode(progress: UserProgress | undefined, mode: "app" | "book"): UserProgress | undefined {
  if (!progress) return progress;
  return withStudyMode({ progress, answers: [] }, mode).progress;
}

/** 受け取ったテキストからコマンドを判定し、返信文を組み立てる。 */
async function buildReplyText(
  rawText: string,
  baseUrl: string,
  token: string | null,
  supabase: SupabaseClient | null,
  userId: string | null,
  profile?: UserProfile,
  progress?: UserProgress,
  answers: UserAnswer[] = [],
): Promise<string> {
  const text = rawText.trim();

  if (text.includes("連携")) {
    return linkCodeText(baseUrl, supabase, userId);
  }
  if (text.includes("はじめ") || text.includes("始め") || text.includes("設定")) {
    return startText(baseUrl, token);
  }
  if (
    text.includes("計画") ||
    text.includes("ロードマップ") ||
    text.includes("今週")
  ) {
    const { bookQueue, context } = await loadServerStudyContext(supabase, userId, profile);
    return planText(baseUrl, token, profile, withProgressMode(progress, context.effectiveMode), answers, bookQueue);
  }
  if (text.includes("今日") || text.includes("学習") || text.includes("メニュー")) {
    const { bookQueue, context } = await loadServerStudyContext(supabase, userId, profile);
    return todayText(baseUrl, token, profile, withProgressMode(progress, context.effectiveMode), answers, bookQueue);
  }
  if (text.includes("進捗") || text.includes("状況")) {
    // HTTP 自己呼び出しをせず、唯一の期限境界を持つ共有 current service を直接使う。
    let readiness: ExamReadinessResult | null = null;
    if (supabase && userId) {
      try {
        readiness = await getCurrentReadiness({ supabase, userId });
      } catch {
        readiness = null;
      }
    }
    return progressText(baseUrl, token, profile, progress, readiness);
  }
  if (text.includes("復習")) {
    return reviewText(baseUrl, token, profile, progress);
  }
  if (text.includes("ヘルプ") || text.toLowerCase() === "help") {
    return helpText();
  }
  return helpText();
}

/** x-line-signature を Channel Secret で検証する。 */
function verifySignature(
  rawBody: string,
  signature: string | null,
  channelSecret: string,
): boolean {
  if (!signature) return false;
  const expected = createHmac("sha256", channelSecret).update(rawBody).digest("base64");
  const a = Buffer.from(expected);
  const b = Buffer.from(signature);
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

export async function POST(request: Request) {
  const rawBody = await request.text();

  const channelSecret = process.env.LINE_CHANNEL_SECRET?.trim();
  const accessToken = process.env.LINE_CHANNEL_ACCESS_TOKEN?.trim();

  // 署名鍵が無ければ環境を問わず受け付けない。署名なしで通すと、任意の LINE userId を
  // 名乗ってその人のログインリンク（?t=）を発行させられる。
  if (!channelSecret) {
    return NextResponse.json(
      { ok: false, error: "line webhook not configured" },
      { status: 503 },
    );
  }

  const signature = request.headers.get("x-line-signature");
  if (!verifySignature(rawBody, signature, channelSecret)) {
    return NextResponse.json({ ok: false, error: "invalid signature" }, { status: 401 });
  }

  let body: LineWebhookBody = {};
  try {
    body = rawBody ? (JSON.parse(rawBody) as LineWebhookBody) : {};
  } catch {
    return NextResponse.json({ ok: true });
  }

  const baseUrl = resolveBaseUrl(request);
  if (!baseUrl) {
    return NextResponse.json(
      { ok: false, error: "app url not configured" },
      { status: 503 },
    );
  }

  const supabase = getServiceSupabase();
  const events = body.events ?? [];
  const plannedReplies: { replyToken?: string; text: string }[] = [];

  for (const ev of events) {
    if (ev.type === "follow") {
      const { token } = await linkUser(supabase, ev.source?.userId);
      const text = followText(baseUrl, token);
      plannedReplies.push({ replyToken: ev.replyToken, text });
      if (accessToken && ev.replyToken) await sendLineReply(ev.replyToken, text, accessToken);
      continue;
    }

    if (ev.type === "message" && ev.message?.type === "text") {
      const { userId, token } = await linkUser(supabase, ev.source?.userId);
      const { profile, progress, answers } = await fetchUserState(supabase, userId);
      const text = await buildReplyText(
        ev.message.text ?? "",
        baseUrl,
        token,
        supabase,
        userId,
        profile,
        progress,
        answers,
      );
      plannedReplies.push({ replyToken: ev.replyToken, text });
      if (accessToken && ev.replyToken) await sendLineReply(ev.replyToken, text, accessToken);
    }
  }

  const response: {
    ok: true;
    replied: boolean;
    plannedReplies?: { replyToken?: string; text: string }[];
  } = { ok: true, replied: Boolean(accessToken) };

  if (!isProduction()) response.plannedReplies = plannedReplies;

  return NextResponse.json(response);
}

// 動作確認用（ブラウザで開いて疎通チェックできるように）。
export async function GET() {
  return NextResponse.json({
    ok: true,
    message: "ITパスポート学習コーチ LINE webhook endpoint. Use POST for LINE events.",
    commands: ["はじめる", "今日", "計画", "ロードマップ", "今週", "進捗", "復習", "連携", "ヘルプ"],
  });
}
