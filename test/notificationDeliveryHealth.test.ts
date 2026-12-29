import { describe, expect, it } from "vitest";
import { findDeliveryFailure } from "@/lib/notifications/deliveryHealth";

const row = (status: string, local_date: string) => ({ status, local_date });

describe("findDeliveryFailure", () => {
  it("記録が無い・直近が届いているなら null", () => {
    expect(findDeliveryFailure([])).toBeNull();
    expect(
      findDeliveryFailure([
        row("sent", "2026-09-26"),
        row("failed", "2026-09-25"),
        row("failed", "2026-09-24"),
      ]),
    ).toBeNull();
  });

  it("1回だけの失敗は知らせない", () => {
    expect(
      findDeliveryFailure([row("failed", "2026-09-23"), row("sent", "2026-09-22")]),
    ).toBeNull();
  });

  it("続けて失敗していれば、最後に届いた後の最初の失敗日を返す", () => {
    expect(
      findDeliveryFailure([
        row("pending", "2026-09-26"),
        row("failed", "2026-09-25"),
        row("failed", "2026-09-23"),
        row("sent", "2026-09-22"),
        row("failed", "2026-09-01"),
      ]),
    ).toEqual({ since: "2026-09-23" });
  });
});
