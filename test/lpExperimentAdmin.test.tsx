// @vitest-environment jsdom

import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import Page from "@/app/admin/lp-experiment/page";
import { GET } from "@/app/api/admin/lp-experiment/route";
import { buildLpExperimentReport } from "@/lib/growth/lpExperiment";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

it("人数が足りない間は、勝敗を決められないと伝える", async () => {
  const at = "2026-12-24T00:00:00Z";
  const report = buildLpExperimentReport([
    { event: "view", placement: "lp_ab_a", visitor_id: "u1", created_at: at },
    { event: "view", placement: "lp_ab_a", visitor_id: "u2", created_at: at },
    { event: "trial_start", placement: null, visitor_id: "u1", created_at: at },
  ]);
  vi.stubGlobal("fetch", vi.fn(async () => Response.json({ ok: true, report })));
  render(<Page />);
  expect(await screen.findByText(/まだ勝敗は決められません/)).toBeInTheDocument();
  expect(screen.getByRole("row", { name: /A 赤ペンノート/ })).toHaveTextContent("2人1人50.0%0人0.0%0人0.0%");
  expect(screen.getByRole("link", { name: "C 合格路線図" })).toHaveAttribute("href", "/lp/v/c");
});

it("集計APIは、管理者の認証がないと返さない", async () => {
  vi.stubEnv("ADMIN_PASSWORD", "pilot-admin-password");
  expect((await GET(new Request("https://example.test/api/admin/lp-experiment"))).status).toBe(401);
});
