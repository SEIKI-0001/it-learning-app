import { describe, expect, it } from "vitest";
import type { UserProgress } from "@/types";
import type { CheckpointProgress } from "@/types/checkpoint";
import { INITIAL_CHECKPOINT_PROGRESS } from "@/types/checkpoint";
import type { ThemeExamRecord, UnderstandingCheckRecord, UnderstandingSignal } from "@/types/chapterReview";
import { mergeProgress } from "@/lib/mergeAppState";
import { progressRowToProgress, progressToRow, type ProgressRow } from "@/lib/dbMappers";
import { normalizeAppState } from "@/lib/storage";

// checkpoint_progress (jsonb) の端末間マージの特性テスト。
//
// gameful-design-v2 §12.1 / §16.1「JSONB merge: 新フィールドが端末間マージで欠落しない」。
// lib/mergeAppState.ts の mergeCheckpointProgress は返り値を明示フィールド列挙で
// 組み立てるため、CheckpointProgress にフィールドを足して merge を更新し忘れると
// 端末間マージで黙って消える。下の "carries every documented field" がその番人。

function progress(cp: CheckpointProgress, overrides: Partial<UserProgress> = {}): UserProgress {
  return {
    level: 1,
    exp: 0,
    streakCount: 0,
    weakTags: [],
    completedTopics: [],
    topicMastery: {},
    reviewQueue: [],
    currentDay: 1,
    completedDays: [],
    checkpointProgress: cp,
    ...overrides,
  };
}

/** すべてのフィールドを埋めた CheckpointProgress。 */
function fullCheckpointProgress(): CheckpointProgress {
  return {
    currentCheckpointId: "cp3",
    clearedCheckpointIds: ["cp1", "cp2"],
    studyMode: "book",
    bookUnlockedFinalExamIds: ["cp3"],
    earnedBadges: [{ badgeId: "b-cp1-touch-tech", earnedAt: "2026-08-01T00:00:00.000Z" }],
    badgeFragments: [{ fragmentId: "frag-common", count: 4 }],
    finalExamAttempts: [
      {
        checkpointId: "cp2",
        passed: true,
        correct: 8,
        total: 10,
        attemptedAt: "2026-08-05T00:00:00.000Z",
        wrongTopicIds: ["topic-a"],
      },
    ],
    rarePityCount: 3,
    streakMeta: {
      claimedMilestones: [3, 7],
      shieldsGranted: 2,
      shieldsUsed: 1,
      longestStreak: 12,
      lastShieldUsedAt: "2026-08-10T00:00:00.000Z",
    },
    dailyQuests: {
      date: "2026-08-20",
      quests: [{ id: "complete_topic", goal: 1, progress: 1 }],
      claimed: true,
    },
    gameful: {
      growthCheck: { shownCheckpointIds: ["cp1", "cp2"] },
      rewards: {
        lastResolvedChoiceId: "2026-08-20T00:00:00.000Z",
        unlockedCosmetics: ["title-steady"],
        equippedTitleId: "title-steady",
      },
      questReroll: {
        date: "2026-08-20",
        replacedQuestId: "combo_3",
        newQuestId: "review_one",
      },
      pledge: { pledgedAt: "2026-08-15T00:00:00.000Z", examDate: "2026-10-15" },
      mochitName: { value: "もちすけ", updatedAt: "2026-08-18T00:00:00.000Z" },
      studyAmount: { date: "2026-08-20", minutes: 15 },
      paceBudget: {
        date: "2026-08-20",
        basis: "2026-09-20|20|60",
        minutes: 45,
        status: "raised",
        daysRemaining: 31,
        computedAt: "2026-08-20T00:00:00.000Z",
      },
      examResult: { examDate: "2026-08-10", result: "passed", date: "2026-08-20" },
    },
    chapterReview: {
      themeExams: {
        network: {
          latestRate: 90,
          latestCorrect: 9,
          latestTotal: 10,
          bestRate: 90,
          passed: true,
          firstPassedAt: "2026-08-12T00:00:00.000Z",
          lastAttemptAt: "2026-08-12T00:00:00.000Z",
        },
      },
      understandingSignals: {
        "tech-common-key-crypto": {
          topicId: "tech-common-key-crypto",
          questionId: "sec-02",
          themeSlug: "information-security",
          level: "almost",
          missingPoints: ["鍵配送の問題"],
          checkedAt: "2026-08-13T00:00:00.000Z",
        },
      },
      understandingChecks: {
        "sec-02": {
          questionId: "sec-02",
          themeSlug: "information-security",
          topicId: "tech-public-key-crypto",
          level: "almost",
          checkedAt: "2026-08-13T00:00:00.000Z",
        },
      },
    },
  };
}

function merge(a: CheckpointProgress, b: CheckpointProgress): CheckpointProgress {
  return mergeProgress(progress(a), progress(b)).checkpointProgress!;
}

describe("checkpoint progress merge shape", () => {
  it("carries every documented field through a merge", () => {
    // CheckpointProgress にフィールドを足したら、このリストと
    // lib/mergeAppState.ts の mergeCheckpointProgress を同時に更新すること。
    const full = fullCheckpointProgress();

    expect(Object.keys(merge(full, full)).sort()).toEqual([
      "badgeFragments",
      "bookUnlockedFinalExamIds",
      "chapterReview",
      "clearedCheckpointIds",
      "currentCheckpointId",
      "dailyQuests",
      "earnedBadges",
      "finalExamAttempts",
      "gameful",
      "rarePityCount",
      "streakMeta",
      "studyMode",
    ]);
  });

  it("is a no-op when both sides are identical", () => {
    const full = fullCheckpointProgress();

    expect(merge(full, full)).toEqual(full);
  });

  it("falls back to the initial progress when neither side has one", () => {
    const merged = mergeProgress(
      { ...progress(INITIAL_CHECKPOINT_PROGRESS), checkpointProgress: undefined },
      { ...progress(INITIAL_CHECKPOINT_PROGRESS), checkpointProgress: undefined },
    );

    expect(merged.checkpointProgress).toEqual(INITIAL_CHECKPOINT_PROGRESS);
  });

  it("keeps the side that exists when only one has progress", () => {
    const full = fullCheckpointProgress();
    const merged = mergeProgress(
      { ...progress(full), checkpointProgress: undefined },
      progress(full),
    );

    expect(merged.checkpointProgress).toEqual(full);
  });
});

describe("checkpoint progress merge rules", () => {
  it("takes the checkpoint that is further along", () => {
    const a = { ...INITIAL_CHECKPOINT_PROGRESS, currentCheckpointId: "cp1" as const };
    const b = { ...INITIAL_CHECKPOINT_PROGRESS, currentCheckpointId: "cp4" as const };

    expect(merge(a, b).currentCheckpointId).toBe("cp4");
    expect(merge(b, a).currentCheckpointId).toBe("cp4");
  });

  it("unions cleared checkpoints", () => {
    const a = { ...INITIAL_CHECKPOINT_PROGRESS, clearedCheckpointIds: ["cp1" as const] };
    const b = { ...INITIAL_CHECKPOINT_PROGRESS, clearedCheckpointIds: ["cp2" as const] };

    expect(merge(a, b).clearedCheckpointIds.sort()).toEqual(["cp1", "cp2"]);
  });

  it("unions earned badges and keeps the earliest award time", () => {
    const a = {
      ...INITIAL_CHECKPOINT_PROGRESS,
      earnedBadges: [{ badgeId: "b-x", earnedAt: "2026-08-02T00:00:00.000Z" }],
    };
    const b = {
      ...INITIAL_CHECKPOINT_PROGRESS,
      earnedBadges: [
        { badgeId: "b-x", earnedAt: "2026-08-01T00:00:00.000Z" },
        { badgeId: "b-y", earnedAt: "2026-08-03T00:00:00.000Z" },
      ],
    };
    const merged = merge(a, b);

    expect(merged.earnedBadges).toHaveLength(2);
    expect(merged.earnedBadges.find((e) => e.badgeId === "b-x")?.earnedAt).toBe(
      "2026-08-01T00:00:00.000Z",
    );
  });

  it("takes the larger fragment count rather than summing both devices", () => {
    // 加算にすると同じ報酬が端末数だけ増える。max は何度マージしても増えない。
    const a = {
      ...INITIAL_CHECKPOINT_PROGRESS,
      badgeFragments: [{ fragmentId: "frag-common", count: 5 }],
    };
    const b = {
      ...INITIAL_CHECKPOINT_PROGRESS,
      badgeFragments: [{ fragmentId: "frag-common", count: 2 }],
    };

    expect(merge(a, b).badgeFragments).toEqual([{ fragmentId: "frag-common", count: 5 }]);
  });

  it("takes the larger pity counter", () => {
    const a = { ...INITIAL_CHECKPOINT_PROGRESS, rarePityCount: 4 };
    const b = { ...INITIAL_CHECKPOINT_PROGRESS, rarePityCount: 1 };

    expect(merge(a, b).rarePityCount).toBe(4);
  });

  it("deduplicates final exam attempts and orders them by time", () => {
    const attempt = fullCheckpointProgress().finalExamAttempts[0];
    const other = { ...attempt, attemptedAt: "2026-08-02T00:00:00.000Z", passed: false };
    const a = { ...INITIAL_CHECKPOINT_PROGRESS, finalExamAttempts: [attempt, other] };
    const b = { ...INITIAL_CHECKPOINT_PROGRESS, finalExamAttempts: [attempt] };
    const merged = merge(a, b);

    expect(merged.finalExamAttempts).toHaveLength(2);
    expect(merged.finalExamAttempts.map((x) => x.attemptedAt)).toEqual([
      "2026-08-02T00:00:00.000Z",
      "2026-08-05T00:00:00.000Z",
    ]);
  });
});

describe("streak meta merge", () => {
  const base = fullCheckpointProgress();

  it("unions claimed milestones so a reward is never paid twice", () => {
    const a = { ...base, streakMeta: { ...base.streakMeta!, claimedMilestones: [3] } };
    const b = { ...base, streakMeta: { ...base.streakMeta!, claimedMilestones: [7, 14] } };

    expect(merge(a, b).streakMeta?.claimedMilestones).toEqual([3, 7, 14]);
  });

  it("never resurrects a spent shield", () => {
    const spent = { ...base, streakMeta: { ...base.streakMeta!, shieldsGranted: 2, shieldsUsed: 2 } };
    const stale = { ...base, streakMeta: { ...base.streakMeta!, shieldsGranted: 2, shieldsUsed: 0 } };
    const merged = merge(spent, stale).streakMeta!;

    expect(merged.shieldsUsed).toBe(2);
    expect(merged.shieldsGranted - merged.shieldsUsed).toBe(0);
  });

  it("keeps the best personal streak", () => {
    const a = { ...base, streakMeta: { ...base.streakMeta!, longestStreak: 12 } };
    const b = { ...base, streakMeta: { ...base.streakMeta!, longestStreak: 30 } };

    expect(merge(a, b).streakMeta?.longestStreak).toBe(30);
  });

  it("keeps the side that has a streak meta when the other has none", () => {
    const withMeta = base;
    const without = { ...base, streakMeta: undefined };

    expect(merge(without, withMeta).streakMeta).toEqual(base.streakMeta);
    expect(merge(withMeta, without).streakMeta).toEqual(base.streakMeta);
  });
});

describe("daily quest merge", () => {
  const base = fullCheckpointProgress();

  it("takes the newer day and drops the stale one", () => {
    const older = {
      ...base,
      dailyQuests: { date: "2026-08-19", quests: [], claimed: false },
    };
    const newer = {
      ...base,
      dailyQuests: { date: "2026-08-20", quests: [], claimed: false },
    };

    expect(merge(older, newer).dailyQuests?.date).toBe("2026-08-20");
    expect(merge(newer, older).dailyQuests?.date).toBe("2026-08-20");
  });

  it("takes the highest progress per quest on the same day", () => {
    const a = {
      ...base,
      dailyQuests: {
        date: "2026-08-20",
        quests: [{ id: "correct_8", goal: 8, progress: 5 }],
        claimed: false,
      },
    };
    const b = {
      ...base,
      dailyQuests: {
        date: "2026-08-20",
        quests: [{ id: "correct_8", goal: 8, progress: 2 }],
        claimed: false,
      },
    };

    expect(merge(a, b).dailyQuests?.quests[0].progress).toBe(5);
  });

  it("treats the reward as claimed if either device claimed it", () => {
    const claimed = {
      ...base,
      dailyQuests: { date: "2026-08-20", quests: [], claimed: true },
    };
    const unclaimed = {
      ...base,
      dailyQuests: { date: "2026-08-20", quests: [], claimed: false },
    };

    expect(merge(unclaimed, claimed).dailyQuests?.claimed).toBe(true);
    expect(merge(claimed, unclaimed).dailyQuests?.claimed).toBe(true);
  });
});

describe("gameful state merge", () => {
  const base = fullCheckpointProgress();

  it("unions the checkpoints that already showed a growth check", () => {
    const a = { ...base, gameful: { growthCheck: { shownCheckpointIds: ["cp1" as const] } } };
    const b = { ...base, gameful: { growthCheck: { shownCheckpointIds: ["cp2" as const] } } };

    expect(merge(a, b).gameful?.growthCheck?.shownCheckpointIds.sort()).toEqual(["cp1", "cp2"]);
  });

  it("keeps the exam result for the later exam date", () => {
    const result = (examDate: string, date: string) => ({
      ...base,
      gameful: { examResult: { examDate, result: "passed" as const, date } },
    });
    const older = result("2026-10-17", "2026-12-01");
    const newer = result("2026-11-20", "2026-11-21");

    expect(merge(older, newer).gameful?.examResult?.examDate).toBe("2026-11-20");
    expect(merge(newer, older).gameful?.examResult?.examDate).toBe("2026-11-20");
    expect(merge({ ...base, gameful: {} }, older).gameful?.examResult).toEqual(older.gameful.examResult);
  });

  it("is idempotent: merging the same state twice adds nothing", () => {
    const once = merge(base, base);

    expect(merge(once, base)).toEqual(once);
  });

  it("never forgets a checkpoint that one device already showed", () => {
    // 片方の端末だけが表示済み → 未表示側とマージしても消えない
    // （消えると同じCPで2回出てしまう）。
    const shown = { ...base, gameful: { growthCheck: { shownCheckpointIds: ["cp3" as const] } } };
    const stale = { ...base, gameful: undefined };

    expect(merge(shown, stale).gameful?.growthCheck?.shownCheckpointIds).toEqual(["cp3"]);
    expect(merge(stale, shown).gameful?.growthCheck?.shownCheckpointIds).toEqual(["cp3"]);
  });

  it("leaves gameful undefined for older data that never had it", () => {
    const legacy = { ...base, gameful: undefined };

    expect(merge(legacy, legacy).gameful).toBeUndefined();
  });

  it("drops an empty growth check rather than storing an empty list", () => {
    const empty = { ...base, gameful: { growthCheck: { shownCheckpointIds: [] } } };

    expect(merge(empty, empty).gameful).toEqual({});
  });
});

describe("reward state merge", () => {
  const base = fullCheckpointProgress();

  const choice = (id: string) => ({
    id,
    rarity: "rare" as const,
    options: [
      {
        id: "opt-frag-rare",
        label: "レアのかけら ×2",
        rarity: "rare" as const,
        emoji: "x",
        fragment: { fragmentId: "frag-rare", count: 2 },
      },
    ],
  });

  it("never re-offers a choice that one device already resolved", () => {
    // 片方で選択済み、もう片方には未選択のまま残っている状況。
    // 復活させると同じ報酬を2回受け取れてしまう。
    const resolved = {
      ...base,
      gameful: { rewards: { lastResolvedChoiceId: "2026-08-20T00:00:00.000Z" } },
    };
    const stale = {
      ...base,
      gameful: { rewards: { pendingChoice: choice("2026-08-20T00:00:00.000Z") } },
    };

    expect(merge(resolved, stale).gameful?.rewards?.pendingChoice).toBeUndefined();
    expect(merge(stale, resolved).gameful?.rewards?.pendingChoice).toBeUndefined();
  });

  it("keeps a choice that is newer than the last resolved one", () => {
    const resolved = {
      ...base,
      gameful: { rewards: { lastResolvedChoiceId: "2026-08-20T00:00:00.000Z" } },
    };
    const fresh = {
      ...base,
      gameful: { rewards: { pendingChoice: choice("2026-08-25T00:00:00.000Z") } },
    };

    expect(merge(resolved, fresh).gameful?.rewards?.pendingChoice?.id).toBe(
      "2026-08-25T00:00:00.000Z",
    );
  });

  it("takes the newest pending choice when both devices have one", () => {
    const older = { ...base, gameful: { rewards: { pendingChoice: choice("2026-08-01T00:00:00.000Z") } } };
    const newer = { ...base, gameful: { rewards: { pendingChoice: choice("2026-08-09T00:00:00.000Z") } } };

    expect(merge(older, newer).gameful?.rewards?.pendingChoice?.id).toBe("2026-08-09T00:00:00.000Z");
  });

  it("moves the resolved marker forward only", () => {
    const a = { ...base, gameful: { rewards: { lastResolvedChoiceId: "2026-08-25T00:00:00.000Z" } } };
    const b = { ...base, gameful: { rewards: { lastResolvedChoiceId: "2026-08-01T00:00:00.000Z" } } };

    expect(merge(a, b).gameful?.rewards?.lastResolvedChoiceId).toBe("2026-08-25T00:00:00.000Z");
    expect(merge(b, a).gameful?.rewards?.lastResolvedChoiceId).toBe("2026-08-25T00:00:00.000Z");
  });

  it("unions unlocked cosmetics", () => {
    const a = { ...base, gameful: { rewards: { unlockedCosmetics: ["title-steady"] } } };
    const b = { ...base, gameful: { rewards: { unlockedCosmetics: ["title-explorer"] } } };

    expect(merge(a, b).gameful?.rewards?.unlockedCosmetics?.sort()).toEqual([
      "title-explorer",
      "title-steady",
    ]);
  });

  it("keeps the reward state of the side that has one", () => {
    const owned = base;
    const legacy = { ...base, gameful: { growthCheck: { shownCheckpointIds: ["cp1" as const] } } };

    expect(merge(owned, legacy).gameful?.rewards?.unlockedCosmetics).toEqual(["title-steady"]);
    expect(merge(legacy, owned).gameful?.rewards?.unlockedCosmetics).toEqual(["title-steady"]);
  });

  it("leaves rewards undefined for older data that never had them", () => {
    const legacy = { ...base, gameful: { growthCheck: { shownCheckpointIds: ["cp1" as const] } } };

    expect(merge(legacy, legacy).gameful?.rewards).toBeUndefined();
  });
});

describe("personalisation merge", () => {
  const base = fullCheckpointProgress();

  const reroll = (date: string, newQuestId: string) => ({
    date,
    replacedQuestId: "combo_3",
    newQuestId,
  });

  it("takes the newer day's reroll", () => {
    const older = { ...base, gameful: { questReroll: reroll("2026-08-19", "review_one") } };
    const newer = { ...base, gameful: { questReroll: reroll("2026-08-20", "correct_8") } };

    expect(merge(older, newer).gameful?.questReroll?.date).toBe("2026-08-20");
    expect(merge(newer, older).gameful?.questReroll?.date).toBe("2026-08-20");
  });

  it("keeps exactly one reroll when both devices swapped on the same day", () => {
    // どちらを採っても「1日1回」は保たれる。結果は決定的でなければならない。
    const a = { ...base, gameful: { questReroll: reroll("2026-08-20", "review_one") } };
    const b = { ...base, gameful: { questReroll: reroll("2026-08-20", "correct_8") } };

    expect(merge(a, b).gameful?.questReroll).toEqual(merge(b, a).gameful?.questReroll);
    expect(merge(a, b).gameful?.questReroll?.date).toBe("2026-08-20");
  });

  it("keeps the most recent pledge", () => {
    const older = { ...base, gameful: { pledge: { pledgedAt: "2026-08-01T00:00:00.000Z" } } };
    const newer = { ...base, gameful: { pledge: { pledgedAt: "2026-08-15T00:00:00.000Z" } } };

    expect(merge(older, newer).gameful?.pledge?.pledgedAt).toBe("2026-08-15T00:00:00.000Z");
    expect(merge(newer, older).gameful?.pledge?.pledgedAt).toBe("2026-08-15T00:00:00.000Z");
  });

  it("keeps the latest rename", () => {
    const older = {
      ...base,
      gameful: { mochitName: { value: "いち", updatedAt: "2026-08-01T00:00:00.000Z" } },
    };
    const newer = {
      ...base,
      gameful: { mochitName: { value: "に", updatedAt: "2026-08-18T00:00:00.000Z" } },
    };

    expect(merge(older, newer).gameful?.mochitName?.value).toBe("に");
    expect(merge(newer, older).gameful?.mochitName?.value).toBe("に");
  });

  it("keeps the side that has a value when the other has none", () => {
    const legacy = { ...base, gameful: { growthCheck: { shownCheckpointIds: ["cp1" as const] } } };

    expect(merge(base, legacy).gameful?.mochitName?.value).toBe("もちすけ");
    expect(merge(legacy, base).gameful?.pledge?.pledgedAt).toBe("2026-08-15T00:00:00.000Z");
    expect(merge(legacy, base).gameful?.questReroll?.date).toBe("2026-08-20");
  });

  it("leaves the fields undefined for older data that never had them", () => {
    const legacy = { ...base, gameful: { growthCheck: { shownCheckpointIds: ["cp1" as const] } } };
    const merged = merge(legacy, legacy).gameful;

    expect(merged?.questReroll).toBeUndefined();
    expect(merged?.pledge).toBeUndefined();
    expect(merged?.mochitName).toBeUndefined();
    expect(merged?.studyAmount).toBeUndefined();
  });

  it("takes the newer day's study amount", () => {
    const older = { ...base, gameful: { studyAmount: { date: "2026-08-19", minutes: 30 } } };
    const newer = { ...base, gameful: { studyAmount: { date: "2026-08-20", minutes: 5 } } };

    expect(merge(older, newer).gameful?.studyAmount?.date).toBe("2026-08-20");
    expect(merge(newer, older).gameful?.studyAmount?.minutes).toBe(5);
  });

  it("keeps the larger study amount on the same day", () => {
    // 少ない方に寄せると、片方の端末で増やした分の候補が消えてしまう。
    const a = { ...base, gameful: { studyAmount: { date: "2026-08-20", minutes: 30 } } };
    const b = { ...base, gameful: { studyAmount: { date: "2026-08-20", minutes: 5 } } };

    expect(merge(a, b).gameful?.studyAmount?.minutes).toBe(30);
    expect(merge(b, a).gameful?.studyAmount?.minutes).toBe(30);
  });

  const pace = (date: string, basis: string, minutes: number, computedAt: string) => ({
    date,
    basis,
    minutes,
    status: "raised" as const,
    daysRemaining: 30,
    computedAt,
  });

  it("takes the newer day's pace budget", () => {
    const older = { ...base, gameful: { paceBudget: pace("2026-08-19", "x", 60, "2026-08-19T00:00:00.000Z") } };
    const newer = { ...base, gameful: { paceBudget: pace("2026-08-20", "x", 30, "2026-08-20T00:00:00.000Z") } };

    expect(merge(older, newer).gameful?.paceBudget?.minutes).toBe(30);
    expect(merge(newer, older).gameful?.paceBudget?.minutes).toBe(30);
  });

  it("keeps the larger pace budget for the same day and settings", () => {
    // 学習が進んでから別端末で計算した少ない値に寄せると、当日のメニューが縮む。
    const morning = { ...base, gameful: { paceBudget: pace("2026-08-20", "x", 45, "2026-08-20T00:00:00.000Z") } };
    const evening = { ...base, gameful: { paceBudget: pace("2026-08-20", "x", 30, "2026-08-20T10:00:00.000Z") } };

    expect(merge(morning, evening).gameful?.paceBudget?.minutes).toBe(45);
    expect(merge(evening, morning).gameful?.paceBudget?.minutes).toBe(45);
  });

  it("takes the later calculation when the settings changed that day", () => {
    const before = { ...base, gameful: { paceBudget: pace("2026-08-20", "old", 90, "2026-08-20T00:00:00.000Z") } };
    const after = { ...base, gameful: { paceBudget: pace("2026-08-20", "new", 30, "2026-08-20T10:00:00.000Z") } };

    expect(merge(before, after).gameful?.paceBudget?.basis).toBe("new");
    expect(merge(after, before).gameful?.paceBudget?.basis).toBe("new");
  });
});

describe("checkpoint progress persistence round-trip", () => {
  it("survives the database mapper unchanged", () => {
    const full = fullCheckpointProgress();
    const row = progressToRow("user-1", progress(full));

    expect(row.checkpoint_progress).toEqual(full);
    expect(progressRowToProgress(row as ProgressRow).checkpointProgress).toEqual(full);
  });

  it("survives normalizeAppState unchanged", () => {
    const full = fullCheckpointProgress();

    expect(
      normalizeAppState({ progress: progress(full), answers: [] }).progress.checkpointProgress,
    ).toEqual(full);
  });

  it("survives a full store -> load -> merge cycle", () => {
    const full = fullCheckpointProgress();
    const row = progressToRow("user-1", progress(full));
    const restored = progressRowToProgress(row as ProgressRow);

    expect(mergeProgress(progress(full), restored).checkpointProgress).toEqual(full);
  });
});

describe("chapter review merge", () => {
  const record = (overrides: Partial<ThemeExamRecord>): ThemeExamRecord => ({
    latestRate: 50,
    latestCorrect: 5,
    latestTotal: 10,
    bestRate: 50,
    passed: false,
    lastAttemptAt: "2026-09-01T00:00:00.000Z",
    ...overrides,
  });
  const withExam = (exam: ThemeExamRecord): CheckpointProgress => ({
    ...INITIAL_CHECKPOINT_PROGRESS,
    chapterReview: { themeExams: { network: exam } },
  });

  it("keeps a pass and the best score even when the newer attempt failed", () => {
    const passedEarlier = record({
      latestRate: 90,
      latestCorrect: 9,
      bestRate: 90,
      passed: true,
      firstPassedAt: "2026-09-01T00:00:00.000Z",
    });
    const failedLater = record({ latestRate: 40, latestCorrect: 4, bestRate: 40, lastAttemptAt: "2026-09-03T00:00:00.000Z" });

    for (const merged of [
      merge(withExam(passedEarlier), withExam(failedLater)),
      merge(withExam(failedLater), withExam(passedEarlier)),
    ]) {
      expect(merged.chapterReview?.themeExams?.network).toEqual({
        latestRate: 40,
        latestCorrect: 4,
        latestTotal: 10,
        bestRate: 90,
        passed: true,
        firstPassedAt: "2026-09-01T00:00:00.000Z",
        lastAttemptAt: "2026-09-03T00:00:00.000Z",
      });
    }
  });

  it("keeps the newest understanding signal per topic and unions topics", () => {
    const signal = (topicId: string, checkedAt: string, level: UnderstandingSignal["level"]): UnderstandingSignal => ({
      topicId,
      questionId: "q",
      themeSlug: "network",
      level,
      missingPoints: [],
      checkedAt,
    });
    const a: CheckpointProgress = {
      ...INITIAL_CHECKPOINT_PROGRESS,
      chapterReview: {
        understandingSignals: {
          x: signal("x", "2026-09-01T00:00:00.000Z", "review"),
          y: signal("y", "2026-09-01T00:00:00.000Z", "almost"),
        },
      },
    };
    const b: CheckpointProgress = {
      ...INITIAL_CHECKPOINT_PROGRESS,
      chapterReview: { understandingSignals: { x: signal("x", "2026-09-02T00:00:00.000Z", "solid") } },
    };

    const merged = merge(a, b).chapterReview?.understandingSignals;
    expect(merged?.x.level).toBe("solid");
    expect(merged?.y.level).toBe("almost");
    expect(merge(b, a).chapterReview?.understandingSignals).toEqual(merged);
  });

  it("keeps the newest check per question and unions questions", () => {
    const check = (questionId: string, checkedAt: string, level: UnderstandingCheckRecord["level"]): UnderstandingCheckRecord => ({
      questionId,
      themeSlug: "network",
      topicId: "tech-http-https",
      level,
      checkedAt,
    });
    const a: CheckpointProgress = {
      ...INITIAL_CHECKPOINT_PROGRESS,
      chapterReview: {
        understandingChecks: {
          "net-04": check("net-04", "2026-09-01T00:00:00.000Z", "review"),
          "net-05": check("net-05", "2026-09-01T00:00:00.000Z", "almost"),
        },
      },
    };
    const b: CheckpointProgress = {
      ...INITIAL_CHECKPOINT_PROGRESS,
      chapterReview: { understandingChecks: { "net-04": check("net-04", "2026-09-02T00:00:00.000Z", "solid") } },
    };

    const merged = merge(a, b).chapterReview?.understandingChecks;
    expect(merged?.["net-04"].level).toBe("solid");
    expect(merged?.["net-05"].level).toBe("almost");
    expect(merge(b, a).chapterReview?.understandingChecks).toEqual(merged);
  });
});
