// 本番と同じ内容を、正規ドメイン（shikaku-mochit.com）以外から検索に載せないことを守るテスト。
// - 本番 Worker の workers.dev（it-learning-app-vinext-pilot.<account>.workers.dev）は止める。
// - それでも別の公開先で同じ内容が返ったときのために、正規ドメイン以外へは X-Robots-Tag: noindex を付ける。
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import nextConfig from "@/next.config";
import { SITE_URL } from "@/lib/guide/seo";

const wrangler = JSON.parse(readFileSync(new URL("../wrangler.jsonc", import.meta.url), "utf8"));

describe("canonical host only", () => {
  it("does not publish the production Worker on workers.dev", () => {
    expect(wrangler.workers_dev).toBe(false);
  });

  it("adds X-Robots-Tag: noindex to every path served from a non-canonical host", async () => {
    const rules = (await nextConfig.headers?.()) ?? [];
    const noindex = rules.find((r) => r.headers.some((h) => h.key === "X-Robots-Tag"));

    expect(noindex).toBeDefined();
    expect(noindex!.source).toBe("/:path*");
    expect(noindex!.headers).toContainEqual({ key: "X-Robots-Tag", value: "noindex" });
    expect(noindex!.has).toBeUndefined();
    expect(noindex!.missing).toEqual([{ type: "host", value: new URL(SITE_URL).host }]);
  });

  it("never sends noindex unconditionally (the canonical host must stay indexable)", async () => {
    const rules = (await nextConfig.headers?.()) ?? [];
    for (const r of rules) {
      const noindex = r.headers.some((h) => h.key.toLowerCase() === "x-robots-tag");
      if (noindex) expect(r.missing?.length ?? 0).toBeGreaterThan(0);
    }
  });
});
