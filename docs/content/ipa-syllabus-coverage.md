# IPA ITパスポート試験シラバス Ver.6.5 対応表

正式な基準はIPA公式「ITパスポート試験シラバス Ver.6.5」です。
これは2027年3月までに実施する現行試験の版です。IPAは2026年12月22日に、内容を変えずに表記を Ver.1.6.5 へ改めました。2027年4月からの新制度（シラバス Ver.2.x）との対応は含みません。
新制度の出典と未対応の範囲は [ipa-exam-reform-2027.md](./ipa-exam-reform-2027.md) にまとめています。
市販参考書は不足候補の発見にのみ利用し、参考書固有の構成は再現していません。

- 公式一覧: https://www.ipa.go.jp/shiken/syllabus/gaiyou.html
- 公式PDF: https://www.ipa.go.jp/shiken/syllabus/omgdg50000005kn1-att/syllabus_ip_ver6_5.pdf
- 表記変更後のPDF（Ver.1.6.5）: https://www.ipa.go.jp/shiken/syllabus/dbu78f0000005usl-att/syllabus_ip_ver1_6_5.pdf

| IPA項目 | 分野 | 大分類 | 中分類 | 項目名 | 対応Topic ID | 状態 | 補足 |
|---:|---|---|---|---|---|---|---|
| 1 <!-- ipa-01 --> | ストラテジ | 企業と法務 | 企業活動 | 経営・組織論 | `strat-enterprise-activities`, `strat-corporation-management-organization`, `strat-management-systems`, `strat-bcp` | new | 企業の社会的責任、株式会社と経営理念、組織形態、経営資源、BCP・BCMを学ぶ。 |
| 2 <!-- ipa-02 --> | ストラテジ | 企業と法務 | 企業活動 | 業務分析・データ利活用 | `strat-business-process`, `strat-decision-problem-solving`, `tech-data-utilization` | new | 業務フローとボトルネックの分析、問題解決技法、データ分析・BIの活用を学ぶ。 |
| 3 <!-- ipa-03 --> | ストラテジ | 企業と法務 | 企業活動 | 会計・財務 | `strat-accounting-break-even`, `strat-financial-statements` | expanded | 損益分岐点、財務諸表、売上高から当期純利益までの利益段階を学ぶ。 |
| 4 <!-- ipa-04 --> | ストラテジ | 企業と法務 | 法務 | 知的財産権 | `strat-intellectual-property` | covered | 著作権、特許権、実用新案権、意匠権、商標権と営業秘密を学ぶ。 |
| 5 <!-- ipa-05 --> | ストラテジ | 企業と法務 | 法務 | セキュリティ関連法規 | `strat-security-laws` | covered | 不正アクセス禁止法、サイバーセキュリティ基本法など情報セキュリティに関わる法規を学ぶ。 |
| 6 <!-- ipa-06 --> | ストラテジ | 企業と法務 | 法務 | 労働関連・取引関連法規 | `strat-labor-laws` | covered | 労働基準法、労働者派遣法、請負・派遣の違い、取引上の契約を学ぶ。 |
| 7 <!-- ipa-07 --> | ストラテジ | 企業と法務 | 法務 | その他の法律・ガイドライン・情報倫理 | `strat-legal-compliance`, `strat-privacy-law` | covered | コンプライアンス、情報倫理、個人情報保護、プライバシーに関する基本ルールを学ぶ。 |
| 8 <!-- ipa-08 --> | ストラテジ | 企業と法務 | 法務 | 標準化関連 | `strat-standardization` | covered | JIS・ISOなどの標準、デファクトスタンダード、代表的なマネジメント規格を学ぶ。 |
| 9 <!-- ipa-09 --> | ストラテジ | 経営戦略 | 経営戦略マネジメント | 経営戦略手法 | `strat-swot`, `strat-3c`, `strat-ppm`, `strat-value-chain`, `strat-corporate-strategy` | covered | SWOT・3C・PPM・バリューチェーンと、M&Aやアライアンスなどの戦略を学ぶ。 |
| 10 <!-- ipa-10 --> | ストラテジ | 経営戦略 | 経営戦略マネジメント | マーケティング | `strat-marketing-4p` | covered | 市場調査、セグメンテーション、ターゲティング、ポジショニング、4Pを学ぶ。 |
| 11 <!-- ipa-11 --> | ストラテジ | 経営戦略 | 経営戦略マネジメント | ビジネス戦略と目標・評価 | `strat-corporate-strategy`, `strat-goal-evaluation` | covered | 競争優位を作る戦略と、KGI・CSF・KPI・BSCによる目標設定と評価を学ぶ。 |
| 12 <!-- ipa-12 --> | ストラテジ | 経営戦略 | 経営戦略マネジメント | 経営管理システム | `strat-management-systems` | expanded | ヒト・モノ・カネ・情報の経営資源と、CRM・SCM・ERPの役割を学ぶ。 |
| 13 <!-- ipa-13 --> | ストラテジ | 経営戦略 | 技術戦略マネジメント | 技術開発戦略の立案・技術開発計画 | `strat-technology-development-strategy`, `strat-innovation-management`, `strat-new-business-development` | new | 技術ロードマップ、MOT、イノベーションの種類と普及の壁（死の谷・キャズム）、デザイン思考・リーンスタートアップ・PoCを学ぶ。 |
| 14 <!-- ipa-14 --> | ストラテジ | 経営戦略 | ビジネスインダストリ | ビジネスシステム | `strat-business-systems` | new | POS、ICカード、GPSなど、店舗・交通・物流を支える情報システムを学ぶ。 |
| 15 <!-- ipa-15 --> | ストラテジ | 経営戦略 | ビジネスインダストリ | エンジニアリングシステム | `strat-engineering-systems`, `strat-production-management`, `strat-production-methods` | new | CAD・CAM・CAE・コンカレントエンジニアリング、MRP・在庫・発注量の計算、セル生産・JIT・かんばん方式・BTOなどの生産方式を学ぶ。 |
| 16 <!-- ipa-16 --> | ストラテジ | 経営戦略 | ビジネスインダストリ | e-ビジネス | `strat-ebusiness`, `strat-internet-business` | covered | EC・EDI、BtoB・BtoC・CtoC、フィンテック、シェアリングエコノミー、ロングテール、O2O・オムニチャネル、SEO・アフィリエイトを学ぶ。 |
| 17 <!-- ipa-17 --> | ストラテジ | 経営戦略 | ビジネスインダストリ | IoTシステム・組込みシステム | `tech-iot`, `strat-embedded-systems` | new | IoTの通信・データ活用と、組込み機器のリアルタイム制御・センサー・アクチュエータを分けて学ぶ。 |
| 18 <!-- ipa-18 --> | ストラテジ | システム戦略 | システム戦略 | 情報システム戦略 | `strat-system-strategy` | expanded | 経営戦略と整合した情報システム戦略、全体最適化、導入方針を学ぶ。 |
| 19 <!-- ipa-19 --> | ストラテジ | システム戦略 | システム戦略 | 業務プロセス | `strat-business-process` | expanded | BPR・BPM、業務フロー、業務計画、ボトルネック分析による改善を学ぶ。 |
| 20 <!-- ipa-20 --> | ストラテジ | システム戦略 | システム戦略 | ソリューションビジネス | `strat-solution-business`, `strat-generative-ai-dx` | covered | SI・ソリューション提供の形態と、生成AIを含むデジタル技術によるDX支援を学ぶ。 |
| 21 <!-- ipa-21 --> | ストラテジ | システム戦略 | システム戦略 | システム活用促進・評価 | `strat-system-strategy` | expanded | 利用者教育、導入促進、IT投資評価、導入後の効果測定と改善を学ぶ。 |
| 22 <!-- ipa-22 --> | ストラテジ | システム戦略 | システム企画 | システム化計画 | `strat-system-planning-rfp` | covered | システム化構想から計画化までの目的、対象範囲、費用、スケジュールを学ぶ。 |
| 23 <!-- ipa-23 --> | ストラテジ | システム戦略 | システム企画 | 要件定義 | `strat-system-planning-rfp`, `mgmt-requirements-definition` | covered | 業務要件とシステム要件、機能・非機能要件、関係者間の合意を学ぶ。 |
| 24 <!-- ipa-24 --> | ストラテジ | システム戦略 | システム企画 | 調達計画・実施 | `strat-system-planning-rfp` | covered | RFI・RFP、提案評価、契約、受入れまでの調達手順を学ぶ。 |
| 25 <!-- ipa-25 --> | マネジメント | 開発技術 | システム開発技術 | システム開発技術 | `mgmt-requirements-definition`, `mgmt-system-design`, `mgmt-testing`, `mgmt-operation-maintenance` | new | 要件定義、外部・内部・インタフェース・モジュール設計、テスト、運用・保守を学ぶ。 |
| 26 <!-- ipa-26 --> | マネジメント | 開発技術 | ソフトウェア開発管理技術 | 開発プロセス・手法 | `mgmt-development-process` | covered | ウォーターフォール、アジャイル、プロトタイピングなどの開発プロセスと使い分けを学ぶ。 |
| 27 <!-- ipa-27 --> | マネジメント | プロジェクトマネジメント | プロジェクトマネジメント | プロジェクトマネジメント | `mgmt-pm-qcd`, `mgmt-pmbok-basics`, `mgmt-wbs-gantt`, `mgmt-estimation`, `mgmt-project-resource`, `mgmt-project-communication`, `mgmt-risk-management`, `mgmt-pdca` | new | QCD、PMBOK、WBS・日程、見積り、要員・RACI、コミュニケーション経路、リスク、PDCAを学ぶ。 |
| 28 <!-- ipa-28 --> | マネジメント | サービスマネジメント | サービスマネジメント | サービスマネジメント | `mgmt-service-sla`, `mgmt-itil` | covered | ITサービスの価値、SLA、インシデント・問題・変更管理を学ぶ。 |
| 29 <!-- ipa-29 --> | マネジメント | サービスマネジメント | サービスマネジメント | サービスマネジメントシステム | `mgmt-itil`, `mgmt-service-sla` | covered | ITILを手掛かりに、サービスの計画・運用・測定・継続的改善とSLA管理を学ぶ。 |
| 30 <!-- ipa-30 --> | マネジメント | サービスマネジメント | サービスマネジメント | ファシリティマネジメント | `mgmt-facility-management` | covered | 設備、電源、UPS、入退室、災害対策などIT環境の維持管理を学ぶ。 |
| 31 <!-- ipa-31 --> | マネジメント | サービスマネジメント | システム監査 | システム監査 | `mgmt-system-audit` | covered | 監査人の独立性、監査計画、証拠収集、評価、報告とフォローアップを学ぶ。 |
| 32 <!-- ipa-32 --> | マネジメント | サービスマネジメント | システム監査 | 内部統制 | `mgmt-system-audit` | covered | 内部統制の目的、職務分掌、承認、記録など業務を適切に保つ統制活動を学ぶ。 |
| 33 <!-- ipa-33 --> | テクノロジ | 基礎理論 | 基礎理論 | 離散数学 | `tech-binary-data`, `tech-logic-operations` | covered | 2進数などの基数変換、集合・論理演算、真理値表の基礎を学ぶ。 |
| 34 <!-- ipa-34 --> | テクノロジ | 基礎理論 | 基礎理論 | 応用数学 | `tech-data-utilization` | expanded | 確率の基本と、平均・中央値・最頻値、分散・標準偏差からデータの中心とばらつきを読み取る。 |
| 35 <!-- ipa-35 --> | テクノロジ | 基礎理論 | 基礎理論 | 情報に関する理論 | `tech-binary-data`, `tech-multimedia-compression`, `tech-ai-ml` | covered | 情報量とデータ量の単位、符号化・圧縮の考え方、AIと機械学習の基本を学ぶ。 |
| 36 <!-- ipa-36 --> | テクノロジ | 基礎理論 | アルゴリズムとプログラミング | データ構造 | `tech-data-structure`, `tech-data-structure-list-tree` | covered | 配列、リスト、スタック、キュー、木構造などデータの持ち方と操作を学ぶ。 |
| 37 <!-- ipa-37 --> | テクノロジ | 基礎理論 | アルゴリズムとプログラミング | アルゴリズムとプログラミング | `tech-algorithm-flowchart` | covered | 順次・分岐・反復、フローチャート、探索・整列など処理手順の表現を学ぶ。 |
| 38 <!-- ipa-38 --> | テクノロジ | 基礎理論 | アルゴリズムとプログラミング | プログラム言語 | `tech-programming-basics` | expanded | 機械語、アセンブリ言語、高水準言語と、コンパイラ・インタプリタの違いを学ぶ。 |
| 39 <!-- ipa-39 --> | テクノロジ | 基礎理論 | アルゴリズムとプログラミング | その他の言語 | `tech-programming-basics` | expanded | HTML・XML・JSONなど、Web表示やデータ記述・交換に使う言語形式を学ぶ。 |
| 40 <!-- ipa-40 --> | テクノロジ | コンピュータシステム | コンピュータ構成要素 | プロセッサ | `tech-computer-core`, `tech-parallel-systems` | new | CPUの命令実行とクロック、マルチコア・マルチプロセッサ・並列処理を学ぶ。 |
| 41 <!-- ipa-41 --> | テクノロジ | コンピュータシステム | コンピュータ構成要素 | メモリ | `tech-computer-core` | covered | 主記憶、キャッシュメモリ、補助記憶、揮発性と不揮発性、記憶階層を学ぶ。 |
| 42 <!-- ipa-42 --> | テクノロジ | コンピュータシステム | コンピュータ構成要素 | 入出力デバイス | `tech-io-devices` | expanded | 入力・出力・補助記憶装置と、USB・HDMI・Bluetooth・NFCの接続特性を学ぶ。 |
| 43 <!-- ipa-43 --> | テクノロジ | コンピュータシステム | システム構成要素 | システムの構成 | `tech-system-processing-architecture`, `tech-raid`, `tech-cloud-models` | new | バッチ・リアルタイム・オンライン、集中・分散、クライアントサーバ・三層・P2P、RAID、クラウド構成を学ぶ。 |
| 44 <!-- ipa-44 --> | テクノロジ | コンピュータシステム | システム構成要素 | システムの評価指標 | `tech-system-performance`, `tech-reliability-availability` | new | レスポンスタイム、ターンアラウンドタイム、スループット、ベンチマーク、MTBF・MTTR・稼働率を学ぶ。 |
| 45 <!-- ipa-45 --> | テクノロジ | コンピュータシステム | ソフトウェア | オペレーティングシステム | `tech-os-software-hardware` | expanded | OSによるCPU・メモリ・ファイル・入出力装置の管理と、基本ソフトウェアの役割を学ぶ。 |
| 46 <!-- ipa-46 --> | テクノロジ | コンピュータシステム | ソフトウェア | ファイルシステム | `tech-file-system`, `tech-backup` | new | ファイル・ディレクトリ・パス・拡張子・アクセス権と、バックアップ・復旧手順を学ぶ。 |
| 47 <!-- ipa-47 --> | テクノロジ | コンピュータシステム | ソフトウェア | オフィスツール | `tech-os-software-hardware`, `tech-spreadsheet` | expanded | ワープロ、表計算、プレゼンテーション、グループウェア、Webブラウザの用途と表計算操作を学ぶ。 |
| 48 <!-- ipa-48 --> | テクノロジ | コンピュータシステム | ソフトウェア | オープンソースソフトウェア | `tech-os-software-hardware` | expanded | ソースコード公開、再配布、無保証、ライセンス、GPLとコピーレフトの考え方を学ぶ。 |
| 49 <!-- ipa-49 --> | テクノロジ | コンピュータシステム | ハードウェア | ハードウェア（コンピュータ・入出力装置） | `tech-computer-types`, `tech-computer-core`, `tech-io-devices` | new | PC、サーバ、汎用機、スーパーコンピュータ、マイコンと、CPU・記憶・入出力装置を学ぶ。 |
| 50 <!-- ipa-50 --> | テクノロジ | 技術要素 | 情報デザイン | 情報デザイン | `tech-ui-ux` | expanded | 情報デザインの原則と、Location・Alphabet・Time・Category・Hierarchyで整理するLATCHを学ぶ。 |
| 51 <!-- ipa-51 --> | テクノロジ | 技術要素 | 情報デザイン | インタフェース設計 | `tech-ui-ux` | covered | ユーザビリティ、アクセシビリティ、ユニバーサルデザイン、GUI部品の使い分けを学ぶ。 |
| 52 <!-- ipa-52 --> | テクノロジ | 技術要素 | 情報メディア | マルチメディア技術 | `tech-multimedia-compression` | covered | 画像・音声・動画のデジタル化、解像度、色、代表的な圧縮方式を学ぶ。 |
| 53 <!-- ipa-53 --> | テクノロジ | 技術要素 | 情報メディア | マルチメディア応用 | `tech-multimedia-compression` | expanded | CG、RGB・CMYKの色表現、VR・AR・MRと、用途に応じたマルチメディア表現を学ぶ。 |
| 54 <!-- ipa-54 --> | テクノロジ | 技術要素 | データベース | データベース方式 | `tech-database-sql`, `tech-keys` | covered | 関係データベース、表・行・列、主キー・外部キー、DBMSの基本を学ぶ。 |
| 55 <!-- ipa-55 --> | テクノロジ | 技術要素 | データベース | データベース設計 | `tech-normalization`, `tech-keys` | covered | 主キーと外部キー、参照整合性、重複や更新矛盾を減らす正規化を学ぶ。 |
| 56 <!-- ipa-56 --> | テクノロジ | 技術要素 | データベース | データ操作 | `tech-database-sql` | covered | SQLのSELECT・INSERT・UPDATE・DELETE、抽出条件、集計、結合の基本を学ぶ。 |
| 57 <!-- ipa-57 --> | テクノロジ | 技術要素 | データベース | トランザクション処理 | `tech-transaction` | covered | ACID特性、コミット・ロールバック、排他制御、障害時の回復を学ぶ。 |
| 58 <!-- ipa-58 --> | テクノロジ | 技術要素 | ネットワーク | ネットワーク方式 | `tech-lan-wan`, `tech-network-devices`, `tech-wireless-mobile` | new | LAN・WAN、リピータ・ブリッジ・ハブ・スイッチ・ルータ・ゲートウェイ・AP、無線・モバイル通信を学ぶ。 |
| 59 <!-- ipa-59 --> | テクノロジ | 技術要素 | ネットワーク | 通信プロトコル | `tech-web-internet-basics`, `tech-http-https`, `tech-email-protocol` | covered | TCP/IPの階層、HTTP・HTTPS、SMTP・POP・IMAPなど通信手順の役割を学ぶ。 |
| 60 <!-- ipa-60 --> | テクノロジ | 技術要素 | ネットワーク | ネットワーク応用 | `tech-network-address`, `tech-api`, `tech-cloud-models` | covered | IPアドレス・DNS、APIによるサービス連携、クラウドを利用するネットワークサービスを学ぶ。 |
| 61 <!-- ipa-61 --> | テクノロジ | 技術要素 | セキュリティ | 情報セキュリティ | `tech-security-cia`, `tech-malware-phishing-ransomware`, `tech-cyber-attacks` | covered | 機密性・完全性・可用性、脅威と脆弱性、マルウェア、フィッシング、代表的なサイバー攻撃を学ぶ。 |
| 62 <!-- ipa-62 --> | テクノロジ | 技術要素 | セキュリティ | 情報セキュリティ管理 | `tech-isms-risk` | covered | ISMS、リスク特定・分析・評価・対応、セキュリティ方針と継続的改善を学ぶ。 |
| 63 <!-- ipa-63 --> | テクノロジ | 技術要素 | セキュリティ | 情報セキュリティ対策・情報セキュリティ実装技術 | `tech-firewall-vpn-zero-trust`, `tech-auth-authz-mfa`, `tech-encryption-hash`, `tech-common-key-crypto`, `tech-public-key-crypto`, `tech-digital-signature` | covered | ファイアウォール・VPN・ゼロトラスト、認証・認可・MFA、暗号・ハッシュ・ディジタル署名を学ぶ。 |

## 試験ガイドの確認

試験の知識項目とは別に、初学者が学習を始められる導線を次の画面で確認しています。

- シラバス対応表: ストラテジ系・マネジメント系・テクノロジ系の3分野、CBT方式の回答と見直しの流れ、総合評価点600点以上かつ各分野別評価点300点以上という合格条件を案内する。
- オンボーディング: 試験予定日、学習時間、苦手分野を登録し、個人の学習計画へ進める。
- その他: シラバス対応表、模試、学習計画などの補助機能へ移動できる。
- 学ぶ: シラバス対応表から3分野のテーマ別学習へ移動し、各Topicの解説・図解・確認問題を始められる。
