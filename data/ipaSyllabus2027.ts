// 2027年4月からの新試験の出題範囲と、今のテーマの対応。
//
// 現行試験の対応表（data/ipaSyllabus.ts）とは分野も項目も別なので、混ぜずに持つ。
// テーマの field（ストラテジ／マネジメント／テクノロジ）は学習履歴と弱点分析のキーなので変えない。
// どちらを使うかは試験日で決める（lib/examScheme.ts）。
//
// 根拠（確認日 IPA_SYLLABUS_2027.checkedAt）:
//   - 分野・出題数・対象の中分類 … 試験要綱 Ver.2.1.0（正式版）p.11, 15
//   - 小分類 … シラバス Ver.2.0.2（案）。正式版 Ver.2.1.0 は2027年1月上旬頃の予定なので、出たら見直す
//   - 今のテーマの割り当て … 科目Aの出題範囲体系案 新旧対応表 Ver.1.1 をもとに、内容で判断
// 説明と未確定の点は docs/content/ipa-syllabus-2027-mapping.md。

export const IPA_SYLLABUS_2027 = {
  version: "2.0.2",
  status: "draft",
  checkedAt: "2026-12-30",
} as const;

/**
 * 新試験のために追加したテーマ・問題・用語の ID の先頭に付ける目印。
 * ID は問題のテーマ、学習履歴、DB の記録にも残るので、どこで見ても現行試験向けのものと区別できる。
 * 使い方の決まりは docs/content/ipa-syllabus-2027-mapping.md。
 */
export const EXAM_2027_ID_PREFIX = "ip27-";

/** 新試験のために追加したものか（テーマ・問題・用語の ID で判定する）。 */
export function isAddedFor2027(id: string): boolean {
  return id.startsWith(EXAM_2027_ID_PREFIX);
}

/** 新試験の3分野。今の TopicField とは別の分類なので、相互に代入しない。 */
export type ExamField2027 = "business" | "technology" | "security-ethics";

/** 分野の名前と出題数（100問中）。 */
export const EXAM_FIELDS_2027: Record<ExamField2027, { label: string; questionCount: number }> = {
  business: { label: "ビジネス系", questionCount: 45 },
  technology: { label: "テクノロジ系", questionCount: 25 },
  "security-ethics": { label: "セキュリティ・倫理系", questionCount: 30 },
};

/**
 * 今の教材で足りるか。
 *   covered … 今のテーマで学べる（用語の追記は note に書く）
 *   partial … テーマはあるが、まとまった内容が抜けている
 *   missing … 専用のテーマが無い
 *   out-of-scope … ITパスポートの出題範囲に入っていない
 */
export type Coverage2027 = "covered" | "partial" | "missing" | "out-of-scope";

export type IpaCategory2027 = {
  /** 中分類の番号（1〜30）。 */
  number: number;
  /** 出題範囲に入っていない中分類は null。 */
  field: ExamField2027 | null;
  majorCategory: string;
  title: string;
  /** 小分類。出題範囲に入っていない中分類は空。 */
  minorCategories: readonly string[];
  coverage: Coverage2027;
  /** 主に対応するテーマ。1つのテーマは、必ず1つの中分類だけに入れる。 */
  topicIds: readonly string[];
  /** 一部の内容が重なるテーマ。 */
  relatedTopicIds: readonly string[];
  note: string;
};

export const ipaCategories2027: readonly IpaCategory2027[] = [
  {
    number: 1, field: "business", majorCategory: "ビジネス変革", title: "ビジネス変革の方法論",
    minorCategories: ["社会変化の動向", "イノベーションマネジメント", "イノベーション戦略", "変革活動のマネジメント"],
    coverage: "partial",
    topicIds: [
      "strat-technology-development-strategy",
      "strat-innovation-management",
      "strat-new-business-development",
    ],
    relatedTopicIds: ["strat-generative-ai-dx"],
    note: "DXと社会変化、チェンジマネジメントの解説が無い。",
  },
  {
    number: 2, field: "business", majorCategory: "ビジネス変革", title: "経営戦略・デジタル戦略",
    minorCategories: ["経営戦略", "デジタル戦略", "情報システム戦略", "エンタープライズアーキテクチャ"],
    coverage: "covered",
    topicIds: [
      "strat-swot",
      "strat-ppm",
      "strat-value-chain",
      "strat-goal-evaluation",
      "strat-corporate-strategy",
      "strat-system-strategy",
      "strat-system-planning-rfp",
      "mgmt-requirements-definition",
    ],
    relatedTopicIds: [],
    note: "デジタルガバナンス・コード、デジタルスキル標準は追記が要る。要件定義は、新旧対応表では中分類3、シラバス案では中分類2にある。",
  },
  {
    number: 3, field: "business", majorCategory: "ビジネス変革", title: "ビジネスモデル・ビジネスプロセス",
    minorCategories: ["ビジネス調査・ビジネス分析", "ビジネスモデル", "ビジネスプロセス", "プロダクトのマネジメント", "マーケティング", "ブランディング"],
    coverage: "covered",
    topicIds: ["strat-3c", "strat-marketing-4p", "strat-business-process", "strat-internet-business"],
    relatedTopicIds: ["strat-ppm", "strat-ebusiness"],
    note: "ブランディングは追記が要る。",
  },
  {
    number: 4, field: "business", majorCategory: "ビジネス変革", title: "サービスマネジメント",
    minorCategories: ["サービスマネジメント"],
    coverage: "covered",
    topicIds: ["mgmt-service-sla", "mgmt-itil"],
    relatedTopicIds: [],
    note: "ITILは用語例に無く、サービスデスク、インシデント管理などの考え方が中心。",
  },
  {
    number: 5, field: "business", majorCategory: "ビジネス変革", title: "プロジェクトマネジメント",
    minorCategories: ["プロジェクトマネジメント"],
    coverage: "covered",
    topicIds: [
      "mgmt-pm-qcd",
      "mgmt-wbs-gantt",
      "mgmt-pmbok-basics",
      "mgmt-project-resource",
      "mgmt-project-communication",
      "mgmt-risk-management",
      "mgmt-estimation",
    ],
    relatedTopicIds: [],
    note: "用語例は1項目分だけ。PMBOK、RACI、FP法は用語例に無い。",
  },
  {
    number: 6, field: "business", majorCategory: "ビジネス変革", title: "デザインのアプローチ",
    minorCategories: ["デザインのアプローチ", "デザインプロセスマネジメント"],
    coverage: "missing",
    topicIds: [],
    relatedTopicIds: ["tech-ui-ux", "strat-new-business-development"],
    note: "ペルソナ、カスタマージャーニーマップ、プロトタイプ、評価の手法。",
  },
  {
    number: 7, field: "business", majorCategory: "ビジネス変革", title: "マインド・スタンス",
    minorCategories: ["マインド・スタンス", "アジャイルなふるまい"],
    coverage: "missing",
    topicIds: [],
    relatedTopicIds: ["mgmt-development-process"],
    note: "新設。変化への適応、協働、反復的なアプローチ、事実に基づく判断。",
  },
  {
    number: 8, field: "business", majorCategory: "データ・AIの利活用", title: "データマネジメント",
    minorCategories: ["データマネジメント", "データライフサイクル"],
    coverage: "missing",
    topicIds: [],
    relatedTopicIds: ["tech-data-utilization"],
    note: "新設。データガバナンス、DIKWモデル、メタデータ管理、データ品質管理。",
  },
  {
    number: 9, field: "business", majorCategory: "データ・AIの利活用", title: "データ分析・データ利活用",
    minorCategories: ["データ基盤", "データ分析・データ利活用", "業務分析"],
    coverage: "partial",
    topicIds: ["tech-data-utilization", "strat-decision-problem-solving", "strat-production-management"],
    relatedTopicIds: [],
    note: "データ基盤、統計とバイアスの解説が薄い。",
  },
  {
    number: 10, field: "business", majorCategory: "データ・AIの利活用", title: "AI利活用",
    minorCategories: ["AI利活用の原則及び指針", "識別AI利活用", "生成AI利活用", "AIエージェント利活用"],
    coverage: "partial",
    topicIds: ["strat-generative-ai-dx"],
    relatedTopicIds: ["tech-ai-ml"],
    note: "AIエージェント、AI社会原則、AI事業者ガイドラインの解説が無い。",
  },
  {
    number: 11, field: "business", majorCategory: "組織活動", title: "経営・組織論",
    minorCategories: ["組織活動", "経営管理", "会計・財務"],
    coverage: "partial",
    topicIds: [
      "strat-corporation-management-organization",
      "strat-enterprise-activities",
      "strat-accounting-break-even",
      "strat-financial-statements",
      "strat-bcp",
      "mgmt-pdca",
    ],
    relatedTopicIds: ["strat-goal-evaluation"],
    note: "人的資本経営、リスキリングなどの人材マネジメントが無い。BCPは用語例に無い。",
  },
  {
    number: 12, field: "business", majorCategory: "組織活動", title: "ガバナンス・監査",
    minorCategories: ["コーポレートガバナンス", "内部統制・デジタルガバナンス", "監査"],
    coverage: "covered",
    topicIds: ["mgmt-system-audit"],
    relatedTopicIds: ["strat-legal-compliance"],
    note: "3つのラインモデルは追記が要る。",
  },
  {
    number: 13, field: "technology", majorCategory: "デジタル技術", title: "デジタルサービス・デジタルツール",
    minorCategories: ["デジタルサービスの活用", "デジタルツールの活用"],
    coverage: "covered",
    topicIds: [
      "strat-business-systems",
      "strat-engineering-systems",
      "strat-production-methods",
      "strat-ebusiness",
      "strat-management-systems",
      "tech-spreadsheet",
    ],
    relatedTopicIds: [],
    note: "行政システム、組織のデジタル環境は追記が要る。",
  },
  {
    number: 14, field: "technology", majorCategory: "デジタル技術", title: "システムの種類・構成",
    minorCategories: ["サイバーフィジカルシステム", "IoT・組込みシステム", "コンピュータ構成要素", "システム構成要素"],
    coverage: "covered",
    topicIds: [
      "tech-computer-core",
      "tech-computer-types",
      "tech-parallel-systems",
      "tech-io-devices",
      "tech-os-software-hardware",
      "tech-file-system",
      "tech-reliability-availability",
      "tech-raid",
      "tech-system-performance",
      "tech-system-processing-architecture",
      "tech-iot",
      "strat-embedded-systems",
    ],
    relatedTopicIds: [],
    note: "MTBF・MTTR、スループット、処理形態は用語例に無い。",
  },
  {
    number: 15, field: "technology", majorCategory: "デジタル技術", title: "クラウド",
    minorCategories: ["クラウドサービス", "基盤技術"],
    coverage: "covered",
    topicIds: ["tech-cloud-models", "strat-solution-business"],
    relatedTopicIds: [],
    note: "仮想化の方式は追記が要る。",
  },
  {
    number: 16, field: "technology", majorCategory: "デジタル技術", title: "ネットワーク",
    minorCategories: ["ネットワーク方式", "データ通信と制御", "通信プロトコル", "ネットワーク応用"],
    coverage: "covered",
    topicIds: [
      "tech-network-address",
      "tech-lan-wan",
      "tech-web-internet-basics",
      "tech-http-https",
      "tech-wireless-mobile",
      "tech-email-protocol",
      "tech-network-devices",
    ],
    relatedTopicIds: [],
    note: "現行試験の内容を引き継ぐ。",
  },
  {
    number: 17, field: "technology", majorCategory: "デジタル技術", title: "データベース",
    minorCategories: ["データベース方式", "データベース設計", "データ操作", "トランザクション処理"],
    coverage: "covered",
    topicIds: ["tech-database-sql", "tech-keys", "tech-normalization", "tech-transaction"],
    relatedTopicIds: [],
    note: "現行試験の内容を引き継ぐ。",
  },
  {
    number: 18, field: "technology", majorCategory: "デジタル技術", title: "AI技術",
    minorCategories: ["機械学習", "ディープラーニング", "生成AI技術"],
    coverage: "partial",
    topicIds: ["tech-ai-ml"],
    relatedTopicIds: ["strat-generative-ai-dx"],
    note: "大規模言語モデル、トークン、検索拡張生成（RAG）の解説が無い。",
  },
  {
    number: 19, field: "technology", majorCategory: "デジタル技術", title: "情報デザイン・情報メディア",
    minorCategories: ["情報デザイン", "デジタルメディア技術", "デジタルメディア応用"],
    coverage: "covered",
    topicIds: ["tech-ui-ux", "tech-multimedia-compression"],
    relatedTopicIds: [],
    note: "インフォグラフィック、LATCHの法則は追記が要る。",
  },
  {
    number: 20, field: null, majorCategory: "システムの開発・運用", title: "システムライフサイクルプロセス",
    minorCategories: [],
    coverage: "out-of-scope",
    topicIds: [
      "mgmt-development-process",
      "mgmt-testing",
      "mgmt-system-design",
      "mgmt-operation-maintenance",
    ],
    relatedTopicIds: [],
    note: "現行試験では必要。",
  },
  {
    number: 21, field: null, majorCategory: "システムの開発・運用", title: "開発・運用の方法論",
    minorCategories: [],
    coverage: "out-of-scope",
    topicIds: ["mgmt-facility-management", "tech-api"],
    relatedTopicIds: [],
    note: "現行試験では必要。APIは「APIエコノミー」が中分類1の用語例にあるため、正式版で確認し直す。",
  },
  {
    number: 22, field: null, majorCategory: "システムの開発・運用", title: "アルゴリズム・プログラミング",
    minorCategories: [],
    coverage: "out-of-scope",
    topicIds: [
      "tech-binary-data",
      "tech-logic-operations",
      "tech-algorithm-flowchart",
      "tech-programming-basics",
      "tech-data-structure",
      "tech-data-structure-list-tree",
    ],
    relatedTopicIds: [],
    note: "現行試験では必要。",
  },
  {
    number: 23, field: "security-ethics", majorCategory: "セキュリティ", title: "情報セキュリティの脅威",
    minorCategories: ["脅威と脆弱性", "攻撃手法"],
    coverage: "covered",
    topicIds: ["tech-malware-phishing-ransomware", "tech-cyber-attacks"],
    relatedTopicIds: [],
    note: "AIを悪用した攻撃は追記が要る。",
  },
  {
    number: 24, field: "security-ethics", majorCategory: "セキュリティ", title: "情報セキュリティマネジメント",
    minorCategories: ["情報セキュリティ", "情報セキュリティマネジメント", "リスクマネジメント", "情報セキュリティ諸規程", "情報セキュリティの制度"],
    coverage: "covered",
    topicIds: ["tech-security-cia", "tech-isms-risk"],
    relatedTopicIds: [],
    note: "ISMAP、届出制度は追記が要る。",
  },
  {
    number: 25, field: "security-ethics", majorCategory: "セキュリティ", title: "情報セキュリティ対策",
    minorCategories: ["技術的セキュリティ対策"],
    coverage: "covered",
    topicIds: [
      "tech-encryption-hash",
      "tech-common-key-crypto",
      "tech-public-key-crypto",
      "tech-auth-authz-mfa",
      "tech-firewall-vpn-zero-trust",
      "tech-digital-signature",
      "tech-backup",
    ],
    relatedTopicIds: [],
    note: "パスキー、耐量子計算機暗号、イミュータブルバックアップは追記が要る。",
  },
  {
    number: 26, field: null, majorCategory: "セキュリティ", title: "セキュリティ実装技術・評価",
    minorCategories: [],
    coverage: "out-of-scope",
    topicIds: [],
    relatedTopicIds: [],
    note: "対応するテーマは無い。",
  },
  {
    number: 27, field: "security-ethics", majorCategory: "倫理・コンプライアンス", title: "情報倫理・AI倫理",
    minorCategories: ["情報倫理・情報モラル", "AI倫理・AIガバナンス"],
    coverage: "missing",
    topicIds: [],
    relatedTopicIds: ["strat-legal-compliance", "strat-generative-ai-dx"],
    note: "偽情報、ファクトチェック、説明可能なAI、ヒューマンインザループ。",
  },
  {
    number: 28, field: "security-ethics", majorCategory: "倫理・コンプライアンス", title: "ビジネス関連法規",
    minorCategories: ["知的財産権", "不正競争防止法", "労働関連法規", "取引関連法規", "環境関連法規", "その他デジタル関連法規・ガイドライン"],
    coverage: "partial",
    topicIds: [
      "strat-legal-compliance",
      "strat-intellectual-property",
      "strat-labor-laws",
      "strat-standardization",
    ],
    relatedTopicIds: [],
    note: "AI基本法、GX推進法などが無い。標準化は、新旧対応表ではここに入るが用語例には無い。",
  },
  {
    number: 29, field: "security-ethics", majorCategory: "倫理・コンプライアンス", title: "プライバシー関連法規",
    minorCategories: ["プライバシー保護に関する法規・ガイドライン", "プライバシー保護に関する手法・技法"],
    coverage: "covered",
    topicIds: ["strat-privacy-law"],
    relatedTopicIds: [],
    note: "現行試験の内容を引き継ぐ。",
  },
  {
    number: 30, field: "security-ethics", majorCategory: "倫理・コンプライアンス", title: "セキュリティ関連法規",
    minorCategories: ["不正アクセス禁止法", "その他セキュリティ関連法規"],
    coverage: "covered",
    topicIds: ["strat-security-laws"],
    relatedTopicIds: ["strat-legal-compliance"],
    note: "現行試験の内容を引き継ぐ。サイバー対処能力強化法は追記が要る。",
  },
];
