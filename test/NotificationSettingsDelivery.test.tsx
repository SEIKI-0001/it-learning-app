// @vitest-environment jsdom

import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_NOTIFICATION_PREFERENCE } from "@/types/notification";

const mocks = vi.hoisted(() => ({ fetchNotificationPreference: vi.fn() }));
vi.mock("@/lib/userSession", () => ({
  fetchNotificationPreference: mocks.fetchNotificationPreference,
  saveNotificationPreference: vi.fn(),
}));

import NotificationSettings from "@/components/settings/NotificationSettings";

const WARNING = "LINE のお知らせが届いていません";

async function show(input: { optIn?: boolean; lineLinked?: boolean; since?: string }) {
  mocks.fetchNotificationPreference.mockResolvedValue({
    preference: { ...DEFAULT_NOTIFICATION_PREFERENCE, optIn: input.optIn ?? true },
    lineLinked: input.lineLinked ?? true,
    deliveryFailure: input.since ? { since: input.since } : null,
  });
  render(<NotificationSettings />);
  await screen.findByRole("button", { name: "LINEでリマインドを受け取る" });
}

beforeEach(() => mocks.fetchNotificationPreference.mockReset());
afterEach(cleanup);

describe("NotificationSettings: 届いていないことの表示", () => {
  it("送信が失敗し続けていれば、いつからかと確認することを伝える", async () => {
    await show({ since: "2026-09-23" });
    expect(screen.getByText(WARNING)).toBeTruthy();
    expect(screen.getByText(/9月23日から.*ブロック/)).toBeTruthy();
  });

  it("届いている・受け取らない設定・LINE 未連携なら出さない", async () => {
    await show({});
    expect(screen.queryByText(WARNING)).toBeNull();
    cleanup();
    await show({ since: "2026-09-23", optIn: false });
    expect(screen.queryByText(WARNING)).toBeNull();
    cleanup();
    await show({ since: "2026-09-23", lineLinked: false });
    expect(screen.queryByText(WARNING)).toBeNull();
    expect(screen.getByText("いまは LINE へ送れません")).toBeTruthy();
  });
});
