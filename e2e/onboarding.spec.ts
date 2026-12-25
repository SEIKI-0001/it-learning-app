import { expect, test } from "@playwright/test";

test("a new learner can complete onboarding and open today's learning", async ({ page }) => {
  // ログイン直後の「/」は紹介を挟まず初回設定へ進む。
  await page.goto("/");
  await expect(page).toHaveURL(/\/onboarding$/, { timeout: 15_000 });
  await expect(page.getByRole("heading", { name: "どんな画面で学びますか？" })).toBeVisible();
  await page.getByRole("radio", { name: /ダーク/ }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");

  // 1画面1問。既定値のまま最後まで進める。
  for (const heading of [
    "試験はいつ受けますか？",
    "1日にどれくらい勉強できますか？",
    "今のITの知識はどのくらいですか？",
    "どう進めたいですか？",
    "使っている参考書はありますか？",
  ]) {
    await page.getByRole("button", { name: "次へ" }).click();
    await expect(page.getByRole("heading", { name: heading })).toBeVisible();
  }

  // 初回設定後は今日の学習に移動し、初回操作ガイドが開く。
  await page.getByRole("button", { name: /この内容でプランを作る/ }).click();
  // 「プランを作っています」→「プランができました」を経て、今日の学習へ。
  await expect(page.getByRole("heading", { name: "プランができました！" })).toBeVisible();
  await page.getByRole("button", { name: "今日の学習をはじめる" }).click();
  await expect(page).toHaveURL(/\/today\?guide=1$/);
  const guide = page.getByRole("dialog", {
    name: "ようこそ！ここが毎日のスタート地点です",
  });
  await expect(guide).toBeVisible();
  await guide.getByRole("button", { name: "スキップ", exact: true }).click();
  await expect(guide).not.toBeVisible();
  await expect(page).toHaveURL(/\/today$/);
  await expect(page.getByRole("heading", { name: "今日の学習" })).toBeVisible();
  const bottomNav = page.getByRole("navigation", { name: "メインナビゲーション" });
  await expect(bottomNav.getByRole("link")).toHaveCount(5);
  await expect(bottomNav.getByRole("link", { name: /その他/ })).toBeVisible();
  await page.goto("/");
  await expect(page).toHaveURL(/\/today$/);

  await page.goto("/checkpoint/cp-technology-foundations");
  await expect(page.getByRole("heading", { name: "CP1 テクノロジ基礎" })).toBeVisible();
  await expect(page.getByText("12問・70%で合格")).toBeVisible();
});
