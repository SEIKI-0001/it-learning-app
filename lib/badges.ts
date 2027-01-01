// バッジ定義と獲得判定（純粋関数）。
//
// 方針:
//   - バッジ定義は静的データ。獲得条件（conditionLabel）は常に表示し、隠さない。
//   - 必須バッジ（requiredForGate=true）は「条件達成で必ず・確定で」獲得できる。
//     ランダム要素は一切入れない（ランダムは lib/badgeDrops.ts の追加報酬だけ）。
//   - 判定はまず既存データ（completedTopics / topicMastery / answers / reviewQueue /
//     weakTags）から行う。既存データだけで判定できないもの（単語帳・過去問レベル）は
//     外部シグナルを受け取り、無ければ「未達（0）」として安全に倒す（TODO で明示）。

import type { AppState, TopicMasteryStats, UserProgress } from "@/types";
import type {
  BadgeDef,
  BadgeStatus,
  CheckpointId,
  EarnedBadge,
} from "@/types/checkpoint";
import type { TopicField } from "@/types/content";
import { getAllTopics, getTopicsForExam, reviewQueueInScheme } from "@/lib/content";
import { examSchemeOf } from "@/lib/examScheme";
import { fieldMastery, recentAccuracy } from "@/lib/study";
import { masteryForTopic } from "@/lib/mastery";
import { summarizeOfficialHistory } from "@/lib/pastExam/officialHistory";
import { KAKOMON_FIELD_DRILL_TARGET } from "@/lib/pastExam/kakomonRules";
import type { ExamReadinessResult } from "@/types/examReadiness";
import { isBookPaced } from "@/lib/studyModeState";

// 習熟度のしきい値。初回は全問正解でも 4問で32・8問で64（lib/learningLoop の1問8点）。
// どちらの水準も、日を空けた復習での正解を重ねて届く。
export const QUIZ_CLEARED = 60; // 確認問題を「解ける」水準
export const MASTERED = 75; // 時間を空けて再確認した定着水準

/** 期限の来た復習での正解がこの数に達したトピックを「復習で身につけた」と数える。 */
export const REVIEWED_MIN_CORRECT = 3;
/**
 * CP4・CP6 の復習条件（復習で身につけたトピック数）。
 * 期限切れの残り件数では判定しない。復習が始まる前の数日だけ偶然満たせて、
 * 学習が進むほど（＝期限の来るトピックが増えるほど）満たせなくなるため。
 */
const REVIEWED_TARGET = { cp4: 20, cp6: 50 } as const;
/**
 * CP4〜6 の定着テーマ数（習熟度 MASTERED 以上）。
 * 定着には同じトピックの2回目以降の復習が要り、新規を進める間はほとんど増えない。
 * 多く求めると、合格水準に届く人でも途中の CP から進めなくなる。
 */
const MASTERED_TARGET = { cp4: 20, cp5: 30, cp6: 40 } as const;
/** 任意バッジ「弱点圧縮」で、復習で克服するトピック数。 */
const OVERCOME_TARGET = 10;
/** CP5 の3分野それぞれの平均習熟度。 */
const FIELD_MASTERY_TARGET = 50;

// ---------------------------------------------------------------------------
// バッジ定義（チェックポイント別）
// ---------------------------------------------------------------------------

/**
 * すべてのバッジ定義。requiredForGate=true のものが、その CP の最終問題解放に必要。
 * final カテゴリのバッジは「最終問題突破の証」で、最終問題クリア時に確定付与される。
 */
export const BADGES: BadgeDef[] = [
  // ---- CP1 全体像把握 ------------------------------------------------------
  {
    id: "b-cp1-touch-tech",
    label: "テクノロジ探訪",
    description: "テクノロジ系のトピックに触れた証。",
    category: "field",
    rarity: "common",
    checkpointId: "cp1",
    requiredForGate: true,
    conditionLabel: "テクノロジ系トピックを1つ完了する",
    field: "technology",
    xp: 15,
    emoji: "💻",
  },
  {
    id: "b-cp1-touch-mgmt",
    label: "マネジメント探訪",
    description: "マネジメント系のトピックに触れた証。",
    category: "field",
    rarity: "common",
    checkpointId: "cp1",
    requiredForGate: true,
    conditionLabel: "マネジメント系トピックを1つ完了する",
    field: "management",
    xp: 15,
    emoji: "📋",
  },
  {
    id: "b-cp1-touch-strat",
    label: "ストラテジ探訪",
    description: "ストラテジ系のトピックに触れた証。",
    category: "field",
    rarity: "common",
    checkpointId: "cp1",
    requiredForGate: true,
    conditionLabel: "ストラテジ系トピックを1つ完了する",
    field: "strategy",
    xp: 15,
    emoji: "📈",
  },
  {
    id: "b-cp1-final",
    label: "全体像マスター",
    description: "CP1の突破試験に合格した証。",
    category: "final",
    rarity: "rare",
    checkpointId: "cp1",
    requiredForGate: false,
    conditionLabel: "CP1の突破試験に合格する",
    xp: 40,
    emoji: "🗺️",
  },

  // ---- CP2 基礎理解 --------------------------------------------------------
  {
    id: "b-cp2-basics-tech",
    label: "テクノロジ基礎",
    description: "テクノロジ系の主要テーマを一通り理解した証。",
    category: "field",
    rarity: "common",
    checkpointId: "cp2",
    requiredForGate: true,
    conditionLabel: "テクノロジ系トピックを6つ完了する",
    field: "technology",
    xp: 20,
    emoji: "🔧",
  },
  {
    id: "b-cp2-basics-mgmt",
    label: "マネジメント基礎",
    description: "マネジメント系の主要テーマを理解した証。",
    category: "field",
    rarity: "common",
    checkpointId: "cp2",
    requiredForGate: true,
    conditionLabel: "マネジメント系トピックを3つ完了する",
    field: "management",
    xp: 20,
    emoji: "🗂️",
  },
  {
    id: "b-cp2-basics-strat",
    label: "ストラテジ基礎",
    description: "ストラテジ系の主要テーマを理解した証。",
    category: "field",
    rarity: "common",
    checkpointId: "cp2",
    requiredForGate: true,
    conditionLabel: "ストラテジ系トピックを4つ完了する",
    field: "strategy",
    xp: 20,
    emoji: "📊",
  },
  {
    id: "b-cp2-topics-15",
    label: "15テーマ踏破",
    description: "15トピックを完了した積み上げの証。",
    category: "topic",
    rarity: "common",
    checkpointId: "cp2",
    requiredForGate: true,
    conditionLabel: "トピックを合計15個完了する",
    xp: 20,
    emoji: "📚",
  },
  {
    id: "b-cp2-topics-25",
    label: "25テーマ踏破",
    description: "25トピック完了。基礎の幅が広がった証（任意）。",
    category: "collection",
    rarity: "rare",
    checkpointId: "cp2",
    requiredForGate: false,
    conditionLabel: "トピックを合計25個完了する",
    xp: 25,
    emoji: "🏔️",
  },
  {
    id: "b-cp2-final",
    label: "基礎理解マスター",
    description: "CP2の突破試験に合格した証。",
    category: "final",
    rarity: "rare",
    checkpointId: "cp2",
    requiredForGate: false,
    conditionLabel: "CP2の突破試験に合格する",
    xp: 50,
    emoji: "📗",
  },

  // ---- CP3 確認問題定着 ----------------------------------------------------
  {
    id: "b-cp3-quiz-tech",
    label: "テクノロジ演習家",
    description: "テクノロジ系の確認問題を安定して解ける証。",
    category: "topic",
    rarity: "common",
    checkpointId: "cp3",
    requiredForGate: true,
    conditionLabel: `習熟度${QUIZ_CLEARED}%以上のテクノロジ系トピックを8個にする`,
    field: "technology",
    xp: 25,
    emoji: "✏️",
  },
  {
    id: "b-cp3-quiz-mgmt",
    label: "マネジメント演習家",
    description: "マネジメント系の確認問題を安定して解ける証。",
    category: "topic",
    rarity: "common",
    checkpointId: "cp3",
    requiredForGate: true,
    conditionLabel: `習熟度${QUIZ_CLEARED}%以上のマネジメント系トピックを4個にする`,
    field: "management",
    xp: 25,
    emoji: "🖊️",
  },
  {
    id: "b-cp3-quiz-strat",
    label: "ストラテジ演習家",
    description: "ストラテジ系の確認問題を安定して解ける証。",
    category: "topic",
    rarity: "common",
    checkpointId: "cp3",
    requiredForGate: true,
    conditionLabel: `習熟度${QUIZ_CLEARED}%以上のストラテジ系トピックを5個にする`,
    field: "strategy",
    xp: 25,
    emoji: "🖋️",
  },
  {
    id: "b-cp3-quiz-20",
    label: "確認問題20突破",
    description: "20トピックの確認問題を解ける水準にした証。",
    category: "topic",
    rarity: "common",
    checkpointId: "cp3",
    requiredForGate: true,
    conditionLabel: `習熟度${QUIZ_CLEARED}%以上のトピックを20個にする`,
    xp: 25,
    emoji: "🎯",
  },
  {
    id: "b-cp3-perfect-5",
    label: "満点コレクター",
    description: "5トピックの習熟度を満点にした証（任意）。",
    category: "collection",
    rarity: "rare",
    checkpointId: "cp3",
    requiredForGate: false,
    conditionLabel: "習熟度100%のトピックを5個にする",
    xp: 30,
    emoji: "💯",
  },
  {
    id: "b-cp3-final",
    label: "定着マスター",
    description: "CP3の突破試験に合格した証。",
    category: "final",
    rarity: "epic",
    checkpointId: "cp3",
    requiredForGate: false,
    conditionLabel: "CP3の突破試験に合格する",
    xp: 60,
    emoji: "✅",
  },

  // ---- CP4 弱点克服 --------------------------------------------------------
  {
    id: "b-cp4-review-light",
    label: "復習お掃除",
    description: "復習を重ねて、忘れかけたテーマを身につけた証。",
    category: "revenge",
    rarity: "common",
    checkpointId: "cp4",
    requiredForGate: true,
    conditionLabel: `復習で${REVIEWED_MIN_CORRECT}問以上正解したトピックを${REVIEWED_TARGET.cp4}個にする`,
    xp: 25,
    emoji: "🧹",
  },
  {
    id: "b-cp4-weak-reduce",
    label: "弱点圧縮",
    description: "間違えたテーマを、復習で克服した証（任意）。",
    category: "revenge",
    rarity: "common",
    checkpointId: "cp4",
    // 必須にはしない。間違いの少ない人ほど取りにくいため。
    requiredForGate: false,
    conditionLabel: `間違えたことのあるトピックを、復習で全問正解して${OVERCOME_TARGET}個克服する`,
    xp: 25,
    emoji: "🩹",
  },
  {
    // ID の数字は旧条件のもの。獲得済みバッジとの互換のため変えない（CP5・CP6 も同じ）。
    id: "b-cp4-mastered-30",
    label: `定着${MASTERED_TARGET.cp4}テーマ`,
    description: `${MASTERED_TARGET.cp4}トピックをしっかり定着させた証。`,
    category: "topic",
    rarity: "common",
    checkpointId: "cp4",
    requiredForGate: true,
    conditionLabel: `習熟度${MASTERED}%以上のトピックを${MASTERED_TARGET.cp4}個にする`,
    xp: 30,
    emoji: "🛡️",
  },
  {
    id: "b-cp4-revenge-zero",
    label: "復習ゼロ達成",
    description: "復習対象をゼロにした証（任意）。",
    category: "revenge",
    rarity: "rare",
    checkpointId: "cp4",
    requiredForGate: false,
    conditionLabel: "10トピック以上学んだ上で、期限到来の復習対象を0件にする",
    xp: 35,
    emoji: "🌟",
  },
  {
    id: "b-cp4-final",
    label: "弱点克服マスター",
    description: "CP4の突破試験に合格した証。",
    category: "final",
    rarity: "epic",
    checkpointId: "cp4",
    requiredForGate: false,
    conditionLabel: "CP4の突破試験に合格する",
    xp: 60,
    emoji: "🔁",
  },

  // ---- CP5 過去問実戦 ------------------------------------------------------
  {
    id: "b-cp5-mastered-45",
    label: `定着${MASTERED_TARGET.cp5}テーマ`,
    description: `${MASTERED_TARGET.cp5}トピックを定着させた証。`,
    category: "topic",
    rarity: "common",
    checkpointId: "cp5",
    requiredForGate: true,
    conditionLabel: `習熟度${MASTERED}%以上のトピックを${MASTERED_TARGET.cp5}個にする`,
    xp: 35,
    emoji: "⚙️",
  },
  {
    id: "b-cp5-fields-solid",
    label: "3分野バランス",
    description: "3分野すべてを安定水準まで固めた証。",
    category: "field",
    rarity: "rare",
    checkpointId: "cp5",
    requiredForGate: true,
    conditionLabel: `3分野すべてで平均習熟度${FIELD_MASTERY_TARGET}%以上にする`,
    xp: 35,
    emoji: "🌈",
  },
  {
    // ID は既存データ（獲得済みバッジ）互換のため旧名のまま。意味は「公式過去問を
    // 3分野で一通り演習した」に変えた（CP5 過去問実戦の実績条件）。旧条件で獲得済みの
    // 人からは剥奪しない（earnedBadges に残っていればゲートはそのまま通る）。
    id: "b-cp5-kakomon-ready",
    label: "3分野実戦",
    description: "公式過去問を3分野で一通り演習した証。",
    category: "kakomon",
    rarity: "rare",
    checkpointId: "cp5",
    requiredForGate: true,
    conditionLabel:
      `ストラテジ・マネジメント・テクノロジの公式過去問をそれぞれ${KAKOMON_FIELD_DRILL_TARGET}問以上解く`,
    xp: 35,
    emoji: "🎲",
  },
  {
    id: "b-cp5-word-50",
    label: "英略語ハーフ",
    description: "英略語を50語マスターした証（任意）。",
    category: "word",
    rarity: "rare",
    checkpointId: "cp5",
    requiredForGate: false,
    conditionLabel: "英略語・単語帳を50語マスターする",
    xp: 30,
    emoji: "📇",
  },
  {
    id: "b-cp5-final",
    label: "過去問実戦マスター",
    description: "CP5の突破試験に合格した証。",
    category: "final",
    rarity: "epic",
    checkpointId: "cp5",
    requiredForGate: false,
    conditionLabel: "CP5の突破試験に合格する",
    xp: 70,
    emoji: "🎯",
  },

  // ---- CP6 直前総仕上げ ----------------------------------------------------
  {
    id: "b-cp6-mastered-60",
    label: `定着${MASTERED_TARGET.cp6}テーマ`,
    description: `${MASTERED_TARGET.cp6}トピックを定着させた総仕上げの証。`,
    category: "topic",
    rarity: "rare",
    checkpointId: "cp6",
    requiredForGate: true,
    conditionLabel: `習熟度${MASTERED}%以上のトピックを${MASTERED_TARGET.cp6}個にする`,
    xp: 40,
    emoji: "🏗️",
  },
  {
    id: "b-cp6-review-clean",
    label: "総ざらい完了",
    description: "学んだ範囲の半分を、復習で身につけた証。",
    category: "revenge",
    rarity: "rare",
    checkpointId: "cp6",
    requiredForGate: true,
    conditionLabel: `復習で${REVIEWED_MIN_CORRECT}問以上正解したトピックを${REVIEWED_TARGET.cp6}個にする`,
    xp: 40,
    emoji: "🧽",
  },
  {
    id: "b-cp6-high-readiness",
    label: "合格圏突入",
    description: "合格準備度が高水準に達した証。",
    category: "collection",
    rarity: "epic",
    checkpointId: "cp6",
    requiredForGate: true,
    conditionLabel: "合格準備度を「準備良好」以上にする",
    xp: 45,
    emoji: "🚀",
  },
  {
    id: "b-cp6-word-100",
    label: "英略語コンプ",
    description: "英略語を100語マスターした証（任意）。",
    category: "word",
    rarity: "epic",
    checkpointId: "cp6",
    requiredForGate: false,
    conditionLabel: "英略語・単語帳を100語マスターする",
    xp: 45,
    emoji: "📖",
  },
  {
    id: "b-cp6-perfect-20",
    label: "満点マイスター",
    description: "満点トピックを20個作った証（任意）。",
    category: "collection",
    rarity: "epic",
    checkpointId: "cp6",
    requiredForGate: false,
    conditionLabel: "習熟度100%のトピックを20個にする",
    xp: 45,
    emoji: "👑",
  },
  {
    id: "b-cp6-final",
    label: "総仕上げマスター",
    description: "CP6の突破試験に合格した、最終関門クリアの証。",
    category: "final",
    rarity: "epic",
    checkpointId: "cp6",
    requiredForGate: false,
    conditionLabel: "CP6の突破試験に合格する",
    xp: 80,
    emoji: "🏁",
  },

  // ---- 全体コレクション ----------------------------------------------------
  {
    id: "b-all-clear",
    label: "ロードマップ制覇",
    description: "すべてのチェックポイントを突破した証。",
    category: "collection",
    rarity: "epic",
    checkpointId: "cp6",
    requiredForGate: false,
    conditionLabel: "CP1〜CP6の突破試験にすべて合格する",
    xp: 100,
    emoji: "🎓",
  },
];

const BADGE_BY_ID = new Map(BADGES.map((b) => [b.id, b]));

export function getBadge(id: string): BadgeDef | undefined {
  return BADGE_BY_ID.get(id);
}

export function getBadgesForCheckpoint(cp: CheckpointId): BadgeDef[] {
  return BADGES.filter((b) => b.checkpointId === cp);
}

export function getRequiredBadges(cp: CheckpointId): BadgeDef[] {
  return BADGES.filter((b) => b.checkpointId === cp && b.requiredForGate);
}

// ---------------------------------------------------------------------------
// 判定に使う指標（AppState + 任意シグナルから一度だけ計算する）
// ---------------------------------------------------------------------------

/** 既存データだけで判定できない条件のための追加シグナル。 */
export type BadgeSignals = {
  /** 英略語・単語帳のマスター語数（lib/wordlistProgress から供給）。 */
  wordMasteredCount?: number;
  /** 過去問レベル問題をクリアしたトピック数（将来 question_attempts から供給）。 */
  examLevelClearedTopicCount?: number;
  /** 完全な共有結果。高準備度バッジは band と confidence だけを参照する。 */
  examReadiness?: ExamReadinessResult | null;
  /** false means the result came from bootstrap cache and is display-only. */
  examReadinessVerified?: boolean;
};

export type BadgeMetrics = {
  completedTotal: number;
  completedByField: Record<TopicField, number>;
  quizClearedTotal: number;
  quizClearedByField: Record<TopicField, number>;
  masteredCount: number; // mastery>=MASTERED
  perfectCount: number; // mastery>=100
  /** 期限の来ている復習の件数（任意バッジ「復習ゼロ達成」用）。 */
  reviewCount: number;
  /** 復習で身につけたトピック数。復習した分だけ増え、休んでも減らない。 */
  reviewedCount: number;
  /** 間違えた後、復習で全問正解したトピック数（任意バッジ「弱点圧縮」用）。 */
  overcomeCount: number;
  fieldMasteryAvg: Record<TopicField, number>;
  recentAccuracy: number; // 直近20問の正答率（回答不足なら0）
  highReadiness: boolean;
  wordMasteredCount: number;
  examLevelClearedTopicCount: number;
  /** 公式出題区分ごとの、解いたことのある公式過去問の数（重複なし）。 */
  officialAnsweredByField: Record<TopicField, number>;
  finalPassedCheckpointIds: Set<CheckpointId>;
  clearedCheckpointIds: Set<CheckpointId>;
  /** 参考書順で進めているか（CP1〜3 の必須バッジの判定ルートが変わる）。指標ではない。 */
  bookPaced: boolean;
};

const FIELDS: TopicField[] = ["technology", "management", "strategy"];

export type BadgeMetricKey =
  | "completedTotal" | "completedByField" | "quizClearedTotal" | "quizClearedByField"
  | "masteredCount" | "reviewedCount" | "fieldMasteryAvg"
  | "recentAccuracy" | "examLevelClearedTopicCount" | "highReadiness"
  | "officialAnsweredByField";

export type BadgeGap = {
  metric: BadgeMetricKey;
  field?: TopicField;
  current: number;
  target: number;
};

type Criterion = Omit<BadgeGap, "current">;
type BadgeRule = Criterion[][]; // outer: alternative paths; inner: all criteria must be met
const up = (metric: BadgeMetricKey, target: number, field?: TopicField): Criterion =>
  ({ metric, target, field });

// Required badge thresholds live here; both award checks and Today gaps consume these rules.
const REQUIRED_BADGE_RULES: Record<string, BadgeRule> = {
  "b-cp1-touch-tech": [[up("completedByField", 1, "technology")]],
  "b-cp1-touch-mgmt": [[up("completedByField", 1, "management")]],
  "b-cp1-touch-strat": [[up("completedByField", 1, "strategy")]],
  "b-cp2-basics-tech": [[up("completedByField", 6, "technology")]],
  "b-cp2-basics-mgmt": [[up("completedByField", 3, "management")]],
  "b-cp2-basics-strat": [[up("completedByField", 4, "strategy")]],
  "b-cp2-topics-15": [[up("completedTotal", 15)]],
  "b-cp3-quiz-tech": [[up("quizClearedByField", 8, "technology")]],
  "b-cp3-quiz-mgmt": [[up("quizClearedByField", 4, "management")]],
  "b-cp3-quiz-strat": [[up("quizClearedByField", 5, "strategy")]],
  "b-cp3-quiz-20": [[up("quizClearedTotal", 20)]],
  "b-cp4-review-light": [[up("reviewedCount", REVIEWED_TARGET.cp4)]],
  "b-cp4-mastered-30": [[up("masteredCount", MASTERED_TARGET.cp4)]],
  "b-cp5-mastered-45": [[up("masteredCount", MASTERED_TARGET.cp5)]],
  "b-cp5-fields-solid": [[...FIELDS.map((field) => up("fieldMasteryAvg", FIELD_MASTERY_TARGET, field))]],
  // 正答率は問わない（理解度は CP5 の3分野習熟度バッジと突破試験が見る）。
  // ここは「公式過去問を実際に使ったか」だけを保証する。前倒し解禁中の実績もそのまま数える。
  "b-cp5-kakomon-ready": [
    FIELDS.map((field) => up("officialAnsweredByField", KAKOMON_FIELD_DRILL_TARGET, field)),
  ],
  "b-cp6-mastered-60": [[up("masteredCount", MASTERED_TARGET.cp6)]],
  "b-cp6-review-clean": [[up("reviewedCount", REVIEWED_TARGET.cp6)]],
  "b-cp6-high-readiness": [[up("highReadiness", 1)]],
};

/**
 * 参考書順（Book mode）での CP1〜3 の必須バッジ。
 * 参考書の順に進むと分野が偏る（例: ストラテジから始まる本）ため、分野別の件数ではなく
 * 「学んだ範囲の総数」で判定する。目標の総数は分野別の合計と同じ（CP1: 1+1+1, CP2: 6+3+4, CP3: 8+4+5）。
 * バッジ id は変えないので、獲得済みバッジ・突破済み CP はモードを切り替えても失われない。
 * CP4 以降は従来と同じ条件（CP5 の3分野習熟度は、本を1周した後の確認として残す）。
 */
const BOOK_PACED_REQUIRED_BADGE_RULES: Record<string, BadgeRule> = {
  "b-cp1-touch-tech": [[up("completedTotal", 3)]],
  "b-cp1-touch-mgmt": [[up("completedTotal", 3)]],
  "b-cp1-touch-strat": [[up("completedTotal", 3)]],
  "b-cp2-basics-tech": [[up("completedTotal", 13)]],
  "b-cp2-basics-mgmt": [[up("completedTotal", 13)]],
  "b-cp2-basics-strat": [[up("completedTotal", 13)]],
  "b-cp3-quiz-tech": [[up("quizClearedTotal", 17)]],
  "b-cp3-quiz-mgmt": [[up("quizClearedTotal", 17)]],
  "b-cp3-quiz-strat": [[up("quizClearedTotal", 17)]],
};

/** 参考書順のときの、CP1〜3 の必須バッジの条件文（表示用）。 */
export const BOOK_PACED_CONDITION_LABELS: Record<string, string> = {
  "b-cp1-touch-tech": "参考書の順でトピックを3つ完了する",
  "b-cp1-touch-mgmt": "参考書の順でトピックを3つ完了する",
  "b-cp1-touch-strat": "参考書の順でトピックを3つ完了する",
  "b-cp2-basics-tech": "参考書の順でトピックを13個完了する",
  "b-cp2-basics-mgmt": "参考書の順でトピックを13個完了する",
  "b-cp2-basics-strat": "参考書の順でトピックを13個完了する",
  "b-cp3-quiz-tech": `習熟度${QUIZ_CLEARED}%以上のトピックを17個にする`,
  "b-cp3-quiz-mgmt": `習熟度${QUIZ_CLEARED}%以上のトピックを17個にする`,
  "b-cp3-quiz-strat": `習熟度${QUIZ_CLEARED}%以上のトピックを17個にする`,
};

/** いまの学習モードでのバッジの条件文。 */
export function badgeConditionLabel(
  def: BadgeDef,
  state: Pick<AppState, "progress">,
): string {
  return (isBookPaced(state) && BOOK_PACED_CONDITION_LABELS[def.id]) || def.conditionLabel;
}

/**
 * 表示用に、条件文をいまの学習モードのものへ差し替えた定義を返す。
 * アプリ順・差し替えの無いバッジは同じ参照のまま（従来と同一）。
 */
export function badgeDefForMode(def: BadgeDef, state: Pick<AppState, "progress">): BadgeDef {
  const label = badgeConditionLabel(def, state);
  return label === def.conditionLabel ? def : { ...def, conditionLabel: label };
}

function requiredRuleFor(id: string, bookPaced: boolean): BadgeRule | undefined {
  return (bookPaced && BOOK_PACED_REQUIRED_BADGE_RULES[id]) || REQUIRED_BADGE_RULES[id];
}

function criterionValue(metrics: BadgeMetrics, criterion: Criterion): number {
  const value = metrics[criterion.metric];
  if (typeof value === "number") return value;
  if (typeof value === "boolean") return Number(value);
  return criterion.field ? value[criterion.field] : 0;
}

function gapsForRule(metrics: BadgeMetrics, rule: BadgeRule): BadgeGap[][] {
  return rule.map((path) => path.flatMap((criterion) => {
    const current = criterionValue(metrics, criterion);
    return current < criterion.target ? [{ ...criterion, current }] : [];
  }));
}

/** Returns each viable path's unmet criteria for a required badge. */
export function getRequiredBadgeGaps(
  badgeId: string,
  state: AppState,
  signals?: BadgeSignals,
  now: Date = new Date(),
): BadgeGap[][] {
  const rule = requiredRuleFor(badgeId, isBookPaced(state));
  return rule ? gapsForRule(computeMetrics(state, signals, now), rule) : [];
}

/** 期限の来た復習で、必要な数だけ正解しているか。 */
export function isReviewedTopic(stats: TopicMasteryStats | undefined): boolean {
  return (stats?.reviewSuccessCount ?? 0) >= REVIEWED_MIN_CORRECT;
}

/** 間違えたことのあるトピックのうち、その後の復習で全問正解し、また間違えていない数。 */
function countOvercomeTopics(progress: UserProgress): number {
  // 誤答があると reviewStage は 0 に戻り、期限の来た復習で全問正解したときだけ進む。
  return (progress.reviewQueue ?? []).filter((item) =>
    (item.reviewStage ?? 0) >= 1
    && (progress.topicMasteryStats?.[item.topicId]?.incorrectCount ?? 0) > 0).length;
}

function requiredRuleMet(id: string, metrics: BadgeMetrics): boolean {
  return gapsForRule(metrics, requiredRuleFor(id, metrics.bookPaced)!).some((path) => path.length === 0);
}

/** 公式過去問の回答実績（lib/pastExam/officialHistory の集計をそのまま使う）。 */
function officialAnsweredByField(answers: AppState["answers"], now: Date): Record<TopicField, number> {
  const { byField } = summarizeOfficialHistory(answers, now);
  return {
    technology: byField.technology.answered,
    management: byField.management.answered,
    strategy: byField.strategy.answered,
  };
}

function computeMetrics(
  state: AppState,
  signals?: BadgeSignals,
  now: Date = new Date(),
  requireVerifiedReadiness = false,
): BadgeMetrics {
  const topics = getAllTopics();
  const progress = state.progress;
  const topicById = new Map(topics.map((t) => [t.id, t]));

  const completedByField: Record<TopicField, number> = {
    technology: 0,
    management: 0,
    strategy: 0,
  };
  for (const id of progress.completedTopics) {
    const t = topicById.get(id);
    if (t) completedByField[t.field] += 1;
  }

  const quizClearedByField: Record<TopicField, number> = {
    technology: 0,
    management: 0,
    strategy: 0,
  };
  let quizClearedTotal = 0;
  let masteredCount = 0;
  let perfectCount = 0;
  for (const id of Object.keys(progress.topicMastery ?? {})) {
    const m = masteryForTopic(progress, state.answers, id);
    const t = topicById.get(id);
    if (m >= QUIZ_CLEARED) {
      quizClearedTotal += 1;
      if (t) quizClearedByField[t.field] += 1;
    }
    if (m >= MASTERED) masteredCount += 1;
    if (m >= 100) perfectCount += 1;
  }

  const cp = progress.checkpointProgress;
  const readiness = signals?.examReadiness;
  const readinessIsCurrent = readiness !== null
    && readiness !== undefined
    && (
      readiness.validUntil === null
      || (Number.isFinite(Date.parse(readiness.validUntil))
        && Date.parse(readiness.validUntil) > now.getTime())
    );
  const readinessCanAward = !requireVerifiedReadiness
    || signals?.examReadinessVerified !== false;

  return {
    completedTotal: progress.completedTopics.length,
    completedByField,
    quizClearedTotal,
    quizClearedByField,
    masteredCount,
    perfectCount,
    // Scheduled future checks stay in reviewQueue for spaced repetition; only due
    // items are unresolved review work.
    // 受ける試験の範囲外の復習は画面に出ないので、残っていても数えない。
    reviewCount: reviewQueueInScheme(progress.reviewQueue, examSchemeOf(state.profile, now)).filter((item) => {
      const due = Date.parse(item.dueAt);
      return Number.isFinite(due) && due <= now.getTime();
    }).length,
    reviewedCount: Object.values(progress.topicMasteryStats ?? {})
      .filter(isReviewedTopic).length,
    overcomeCount: countOvercomeTopics(progress),
    // 平均は受ける試験の範囲で出す（計画に出ないテーマの0点で下げない）。
    fieldMasteryAvg: fieldMastery(progress, getTopicsForExam(state.profile, now), state.answers),
    recentAccuracy: recentAccuracy(state.answers),
    highReadiness: Boolean(
      readiness
      && readinessIsCurrent
      && readinessCanAward
      && (readiness.band === "ready" || readiness.band === "stable")
      && readiness.confidence.level !== "low"
    ),
    wordMasteredCount: signals?.wordMasteredCount ?? 0,
    examLevelClearedTopicCount: signals?.examLevelClearedTopicCount ?? 0,
    officialAnsweredByField: officialAnsweredByField(state.answers, now),
    finalPassedCheckpointIds: new Set(
      (cp?.finalExamAttempts ?? [])
        .filter((a) => a.passed)
        .map((a) => a.checkpointId),
    ),
    clearedCheckpointIds: new Set(cp?.clearedCheckpointIds ?? []),
    bookPaced: isBookPaced(state),
  };
}

// ---------------------------------------------------------------------------
// バッジごとの条件（id → 判定関数）。定義とロジックを分離しておく。
// ---------------------------------------------------------------------------

const BADGE_CONDITIONS: Record<string, (m: BadgeMetrics) => boolean> = {
  // CP1
  "b-cp1-touch-tech": (m) => requiredRuleMet("b-cp1-touch-tech", m),
  "b-cp1-touch-mgmt": (m) => requiredRuleMet("b-cp1-touch-mgmt", m),
  "b-cp1-touch-strat": (m) => requiredRuleMet("b-cp1-touch-strat", m),
  "b-cp1-final": (m) => m.finalPassedCheckpointIds.has("cp1"),
  // CP2
  "b-cp2-basics-tech": (m) => requiredRuleMet("b-cp2-basics-tech", m),
  "b-cp2-basics-mgmt": (m) => requiredRuleMet("b-cp2-basics-mgmt", m),
  "b-cp2-basics-strat": (m) => requiredRuleMet("b-cp2-basics-strat", m),
  "b-cp2-topics-15": (m) => requiredRuleMet("b-cp2-topics-15", m),
  "b-cp2-topics-25": (m) => m.completedTotal >= 25,
  "b-cp2-final": (m) => m.finalPassedCheckpointIds.has("cp2"),
  // CP3
  "b-cp3-quiz-tech": (m) => requiredRuleMet("b-cp3-quiz-tech", m),
  "b-cp3-quiz-mgmt": (m) => requiredRuleMet("b-cp3-quiz-mgmt", m),
  "b-cp3-quiz-strat": (m) => requiredRuleMet("b-cp3-quiz-strat", m),
  "b-cp3-quiz-20": (m) => requiredRuleMet("b-cp3-quiz-20", m),
  "b-cp3-perfect-5": (m) => m.perfectCount >= 5,
  "b-cp3-final": (m) => m.finalPassedCheckpointIds.has("cp3"),
  // CP4
  "b-cp4-review-light": (m) => requiredRuleMet("b-cp4-review-light", m),
  "b-cp4-weak-reduce": (m) => m.overcomeCount >= OVERCOME_TARGET,
  "b-cp4-mastered-30": (m) => requiredRuleMet("b-cp4-mastered-30", m),
  "b-cp4-revenge-zero": (m) => m.completedTotal >= 10 && m.reviewCount === 0,
  "b-cp4-final": (m) => m.finalPassedCheckpointIds.has("cp4"),
  // CP5
  "b-cp5-mastered-45": (m) => requiredRuleMet("b-cp5-mastered-45", m),
  "b-cp5-fields-solid": (m) => requiredRuleMet("b-cp5-fields-solid", m),
  "b-cp5-kakomon-ready": (m) => requiredRuleMet("b-cp5-kakomon-ready", m),
  "b-cp5-word-50": (m) => m.wordMasteredCount >= 50,
  "b-cp5-final": (m) => m.finalPassedCheckpointIds.has("cp5"),
  // CP6
  "b-cp6-mastered-60": (m) => requiredRuleMet("b-cp6-mastered-60", m),
  "b-cp6-review-clean": (m) => requiredRuleMet("b-cp6-review-clean", m),
  "b-cp6-high-readiness": (m) => requiredRuleMet("b-cp6-high-readiness", m),
  "b-cp6-word-100": (m) => m.wordMasteredCount >= 100,
  "b-cp6-perfect-20": (m) => m.perfectCount >= 20,
  "b-cp6-final": (m) => m.finalPassedCheckpointIds.has("cp6"),
  // 全体
  "b-all-clear": (m) =>
    (["cp1", "cp2", "cp3", "cp4", "cp5", "cp6"] as CheckpointId[]).every((id) =>
      m.clearedCheckpointIds.has(id),
    ),
};

/** そのバッジの条件を満たしているか。 */
export function isBadgeConditionMet(
  badgeId: string,
  state: AppState,
  signals?: BadgeSignals,
  now: Date = new Date(),
): boolean {
  const cond = BADGE_CONDITIONS[badgeId];
  if (!cond) return false;
  return cond(computeMetrics(state, signals, now));
}

// ---------------------------------------------------------------------------
// バッジ獲得判定（確定付与）
// ---------------------------------------------------------------------------

export type BadgeAwardResult = {
  earnedBadges: EarnedBadge[]; // 更新後の全獲得バッジ
  newlyEarned: BadgeDef[]; // 今回新たに獲得したバッジ
  gainedXp: number; // 加算する XP 合計
};

/**
 * 条件を満たしたバッジを確定で付与する（既獲得は重複付与しない）。
 * ランダム要素なし。必須・任意・最終いずれも「条件達成＝確定獲得」。
 */
export function evaluateBadgeAwards(
  state: AppState,
  signals?: BadgeSignals,
  now: Date = new Date(),
): BadgeAwardResult {
  const cp = state.progress.checkpointProgress;
  const already = new Set((cp?.earnedBadges ?? []).map((e) => e.badgeId));
  const metrics = computeMetrics(state, signals, now, true);

  const newlyEarned: BadgeDef[] = [];
  const added: EarnedBadge[] = [];
  let gainedXp = 0;

  for (const def of BADGES) {
    if (already.has(def.id)) continue;
    const cond = BADGE_CONDITIONS[def.id];
    if (cond && cond(metrics)) {
      newlyEarned.push(def);
      added.push({ badgeId: def.id, earnedAt: now.toISOString(), fromDrop: false });
      gainedXp += def.xp;
    }
  }

  return {
    earnedBadges: [...(cp?.earnedBadges ?? []), ...added],
    newlyEarned,
    gainedXp,
  };
}

/** UI 表示用に、全バッジ（または CP 指定）の獲得状況を組み立てる。 */
export function buildBadgeStatuses(
  state: AppState,
  signals?: BadgeSignals,
  checkpointId?: CheckpointId,
): BadgeStatus[] {
  const metrics = computeMetrics(state, signals);
  const earnedMap = new Map(
    (state.progress.checkpointProgress?.earnedBadges ?? []).map((e) => [
      e.badgeId,
      e,
    ]),
  );
  const defs = checkpointId
    ? getBadgesForCheckpoint(checkpointId)
    : BADGES;
  return defs.map((def) => {
    const earned = earnedMap.get(def.id);
    const cond = BADGE_CONDITIONS[def.id];
    return {
      def: badgeDefForMode(def, state),
      earned: !!earned,
      conditionMet: cond ? cond(metrics) : false,
      earnedAt: earned?.earnedAt,
      fromDrop: earned?.fromDrop,
    };
  });
}

/**
 * 「次に狙うバッジ」を優先度順に選ぶ共通ロジック。
 * 未獲得のうち、必須（requiredForGate）→ 条件達成間近（conditionMet）を優先する。
 * /badges のヒーロー・BadgeList のハイライト・/today のカードで同じ並びを使う。
 * カテゴリ絞り込み（例: final を除く）は呼び出し側で事前に filter しておく。
 */
export function selectNextBadges(
  statuses: BadgeStatus[],
  limit = 1,
): BadgeStatus[] {
  return statuses
    .filter((s) => !s.earned)
    .sort((a, b) => {
      if (a.def.requiredForGate !== b.def.requiredForGate) {
        return a.def.requiredForGate ? -1 : 1;
      }
      return Number(b.conditionMet) - Number(a.conditionMet);
    })
    .slice(0, limit);
}

/** 進捗から wordlist マスター数など「既存データで足りるぶん」だけ数える補助。 */
export function countMasteredTopics(progress: UserProgress): number {
  return Object.values(progress.topicMastery ?? {}).filter((m) => m >= MASTERED)
    .length;
}
