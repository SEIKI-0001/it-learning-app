import { createHmac } from "node:crypto";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { AppState, UserProfile } from "@/types";
import { INITIAL_CHECKPOINT_PROGRESS } from "@/types/checkpoint";
import { setStudyAmount } from "@/lib/studyAmount";

// LINE の「今日」「連携」の返事。申告した時間より多く出す日は、Web の Today と同じく
// 「今日のぶん」と「余裕があれば」に分ける。

const mocks = vi.hoisted(() => ({ rpc: vi.fn(), getServiceSupabase: vi.fn(), loadAppStateForUser: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabaseServer", () => ({ getServiceSupabase: mocks.getServiceSupabase }));
vi.mock("@/lib/serverAppState", () => ({ loadAppStateForUser: mocks.loadAppStateForUser }));
vi.mock("@/lib/examReadiness/service", () => ({ getCurrentReadiness: vi.fn() }));
vi.mock("@/lib/serverStudyContext", () => ({
  loadServerStudyContext: async () => ({ context: { effectiveMode: "app" }, bookQueue: null }),
}));

import { POST } from "@/app/api/line/webhook/route";

const SECRET = "test-channel-secret";
const original = { secret: process.env.LINE_CHANNEL_SECRET, token: process.env.LINE_CHANNEL_ACCESS_TOKEN };

function stateWith(examInDays: number, minutes: number): AppState {
  const exam = new Date();
  exam.setDate(exam.getDate() + examInDays);
  const pad = (n: number) => String(n).padStart(2, "0");
  const profile: UserProfile = {
    itExperience: "", dailyMinutes: String(minutes), examPlan: "decided", confidence: 2,
    weekdayMinutes: minutes, holidayMinutes: minutes,
    examDate: `${exam.getFullYear()}-${pad(exam.getMonth() + 1)}-${pad(exam.getDate())}`,
  };
  return {
    profile,
    answers: [],
    progress: {
      level: 1, exp: 0, streakCount: 0, weakTags: [], completedTopics: [], topicMastery: {},
      topicMasteryStats: {}, reviewQueue: [], currentDay: 1, completedDays: [],
      checkpointProgress: { ...INITIAL_CHECKPOINT_PROGRESS, currentCheckpointId: "cp1" },
    },
  };
}

function answerToday(state: AppState, topicId: string): AppState {
  return {
    ...state,
    progress: { ...state.progress, completedTopics: [...state.progress.completedTopics, topicId] },
    answers: [...state.answers, ...[1, 2, 3].map((n) => ({
      questionId: `${topicId}-q${n}`, topicId, tag: "x", isCorrect: true, answeredAt: new Date().toISOString(),
    }))],
  };
}

async function askToday(state: AppState): Promise<string> {
  mocks.loadAppStateForUser.mockResolvedValue(state);
  return send("今日");
}

async function send(text: string): Promise<string> {
  const body = JSON.stringify({
    events: [{
      type: "message", replyToken: "r", source: { type: "user", userId: "line-user-1" },
      message: { type: "text", text },
    }],
  });
  const response = await POST(new Request("https://example.test/api/line/webhook", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      host: "example.test",
      "x-line-signature": createHmac("sha256", SECRET).update(body).digest("base64"),
    },
    body,
  }));
  return ((await response.json()) as { plannedReplies: { text: string }[] }).plannedReplies[0].text;
}

describe("LINE の「今日」「連携」", () => {
  beforeEach(() => {
    process.env.LINE_CHANNEL_SECRET = SECRET;
    delete process.env.LINE_CHANNEL_ACCESS_TOKEN;
    const users = {
      upsert: vi.fn().mockReturnThis(), select: vi.fn().mockReturnThis(),
      single: vi.fn().mockResolvedValue({ data: { id: "10000000-0000-0000-0000-000000000010" }, error: null }),
    };
    mocks.getServiceSupabase.mockReturnValue({
      rpc: mocks.rpc,
      from: (table: string) => table === "line_users" ? users : { insert: vi.fn().mockResolvedValue({ error: null }) },
    });
  });
  afterAll(() => {
    for (const [key, value] of [["LINE_CHANNEL_SECRET", original.secret], ["LINE_CHANNEL_ACCESS_TOKEN", original.token]] as const) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  });

  it("「連携」には、設定画面に入力するコードを返す", async () => {
    mocks.loadAppStateForUser.mockResolvedValue(null);
    mocks.rpc.mockResolvedValue({ error: null });
    const text = await send("連携");
    expect(text).toMatch(/\n[A-F0-9]{24}\n/);
    expect(text).toContain("/settings?openExternalBrowser=1");
    expect(text).not.toContain("?t=");
    expect(mocks.rpc).toHaveBeenCalledWith("create_account_link_code", {
      p_user_id: "10000000-0000-0000-0000-000000000010", p_hash: expect.stringMatching(/^[a-f0-9]{64}$/),
    });
  });

  it("「連携」: 連携済みのLINEと、発行できないときは理由を伝える", async () => {
    mocks.loadAppStateForUser.mockResolvedValue(null);
    mocks.rpc.mockResolvedValue({ error: { message: "LINE_ONLY_REQUIRED" } });
    expect(await send("連携")).toContain("もうGoogleと連携済み");
    mocks.rpc.mockResolvedValue({ error: { message: "timeout" } });
    expect(await send("連携")).toContain("発行できませんでした");
  });

  it("試験直前は、申告した時間までを今日のぶんとして伝え、残りは余裕分にまとめる", async () => {
    const text = await askToday(stateWith(6, 20));
    expect(text).toContain("⏱️ 今日のぶん 22分");
    expect(text).toMatch(/やること：AIと機械学習、情報セキュリティ管理[^、]*\n/);
    expect(text).toMatch(/💪 余裕があれば、あと\d+件・\d+分/);
    expect(text).not.toContain("目安");
  });

  it("今日のぶんを終えたら、完了と余裕分だけを伝える", async () => {
    const state = ["tech-ai-ml", "tech-isms-risk"].reduce(answerToday, stateWith(6, 20));
    const text = await askToday(state);
    expect(text).toContain("今日のぶんは終わりました。");
    expect(text).toContain("余裕があれば");
    expect(text).not.toContain("やること：");
  });

  it("申告した時間で足りる日と、量を自分で選んだ日は分けない", async () => {
    const enough = await askToday(stateWith(300, 60));
    expect(enough).toContain("⏱️ 目安");
    expect(enough).not.toContain("余裕があれば");

    const state = stateWith(6, 20);
    const now = new Date();
    const date = [now.getFullYear(), now.getMonth() + 1, now.getDate()].map((n) => String(n).padStart(2, "0")).join("-");
    const chosen = await askToday(setStudyAmount(state, date, 15));
    expect(chosen).toMatch(/⏱️ 目安 \d{1,2}分/);
    expect(chosen).not.toContain("余裕があれば");
  });
});
