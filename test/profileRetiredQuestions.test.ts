import { describe, expect, it } from "vitest";
import { profileRowToProfile, profileToRow } from "@/lib/dbMappers";
import type { UserProfile } from "@/types";

// 理解度と学習スタイルは質問をやめたが、以前の回答と DB の列は残している。
describe("質問をやめた項目（理解度・学習スタイル）", () => {
  const base: UserProfile = {
    itExperience: "none", dailyMinutes: "20", examPlan: "decided",
    examDate: "2027-03-01", weekdayMinutes: 20, holidayMinutes: 60, weakFields: ["strategy"],
  };

  it("以前の回答は、読み込んで保存し直しても変わらない", () => {
    const row = profileToRow("u", { ...base, confidence: 4, studyStyle: "rush" });
    const again = profileToRow("u", { ...profileRowToProfile(row), weekdayMinutes: 30 });
    expect(again).toMatchObject({ confidence: 4, study_style: "rush", weekday_minutes: 30 });
  });

  it("聞かれていない人は、答えた扱いにせず空のまま保存する", () => {
    const row = profileToRow("u", base);
    expect(row).toMatchObject({ confidence: null, study_style: null, weak_fields: ["strategy"] });
    expect(profileRowToProfile(row).confidence).toBeUndefined();
  });
});
