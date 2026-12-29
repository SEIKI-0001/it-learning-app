import type { ComponentType } from "react";
import BinaryExperience from "./BinaryExperience";
import AlgorithmExperience from "./AlgorithmExperience";
import ComputerTypesExperience from "./ComputerTypesExperience";
import ParallelSystemsExperience from "./ParallelSystemsExperience";
import IoDevicesExperience from "./IoDevicesExperience";
import SystemPerformanceExperience from "./SystemPerformanceExperience";
import UiUxExperience from "./UiUxExperience";
import NormalizationExperience from "./NormalizationExperience";
import ComputerCoreExperience from "./ComputerCoreExperience";
import KeysExperience from "./KeysExperience";
import OsExperience from "./OsExperience";
import SqlExperience from "./SqlExperience";
import NetworkAddressExperience from "./NetworkAddressExperience";
import LanWanExperience from "./LanWanExperience";
import InternetProtocolExperience from "./InternetProtocolExperience";
import HttpsExperience from "./HttpsExperience";
import SecurityCiaExperience from "./SecurityCiaExperience";
import EncryptionHashExperience from "./EncryptionHashExperience";
import PublicKeyExperience from "./PublicKeyExperience";
import CommonKeyExperience from "./CommonKeyExperience";
import AuthExperience from "./AuthExperience";
import MalwareExperience from "./MalwareExperience";
import FirewallExperience from "./FirewallExperience";
import CloudExperience from "./CloudExperience";
import AiMlExperience from "./AiMlExperience";
import IotExperience from "./IotExperience";
import ProgrammingBasicsExperience from "./ProgrammingBasicsExperience";
import DataUtilizationExperience from "./DataUtilizationExperience";
import ApiExperience from "./ApiExperience";
import QcdExperience from "./QcdExperience";
import WbsGanttExperience from "./WbsGanttExperience";
import DevProcessExperience from "./DevProcessExperience";
import TestingExperience from "./TestingExperience";
import PdcaExperience from "./PdcaExperience";
import RiskExperience from "./RiskExperience";
import SlaExperience from "./SlaExperience";
import ItilStoryExperience from "./itil/ItilStoryExperience";
import AuditMysteryExperience from "./audit/AuditMysteryExperience";
import RequirementsExperience from "./RequirementsExperience";
import BreakEvenExperience from "./BreakEvenExperience";
import SwotExperience from "./SwotExperience";
import ThreeCExperience from "./ThreeCExperience";
import FourPExperience from "./FourPExperience";
import IpStoryExperience from "./ip/IpStoryExperience";
import BcpExperience from "./BcpExperience";
import EnterpriseActivitiesExperience from "./EnterpriseActivitiesExperience";
import ComplianceMysteryExperience from "./compliance/ComplianceMysteryExperience";
import PrivacyMysteryExperience from "./privacy/PrivacyMysteryExperience";
import SecurityLawsExperience from "./SecurityLawsExperience";
import SystemStrategyExperience from "./SystemStrategyExperience";
import BusinessProcessExperience from "./BusinessProcessExperience";
import MaintenanceTypesExperience from "./MaintenanceTypesExperience";
import SolutionBusinessExperience from "./SolutionBusinessExperience";
import ReliabilityExperience from "./ReliabilityExperience";
import LogicOperationsExperience from "./LogicOperationsExperience";
import SpreadsheetExperience from "./SpreadsheetExperience";
import DataStructureExperience from "./DataStructureExperience";
import TransactionExperience from "./TransactionExperience";
import CyberAttacksExperience from "./CyberAttacksExperience";
import DigitalSignatureExperience from "./DigitalSignatureExperience";
import IsmsStoryExperience from "./isms/IsmsStoryExperience";
import WirelessMobileExperience from "./WirelessMobileExperience";
import EmailProtocolExperience from "./EmailProtocolExperience";
import PpmExperience from "./PpmExperience";
import ValueChainExperience from "./ValueChainExperience";
import ManagementSystemsExperience from "./ManagementSystemsExperience";
import GoalEvaluationExperience from "./GoalEvaluationExperience";
import FinancialStatementsExperience from "./FinancialStatementsExperience";
import GenerativeAiDxExperience from "./GenerativeAiDxExperience";
import CorporateStrategyExperience from "./CorporateStrategyExperience";
import EbusinessExperience from "./EbusinessExperience";
import StandardizationExperience from "./StandardizationExperience";
import LaborLawsExperience from "./LaborLawsExperience";
import FacilityManagementExperience from "./FacilityManagementExperience";
import EstimationExperience from "./EstimationExperience";
import RaidExperience from "./RaidExperience";
import MultimediaExperience from "./MultimediaExperience";
import CorporationOrganizationExperience from "./CorporationOrganizationExperience";
import DecisionMethodsExperience from "./DecisionMethodsExperience";
import TechRoadmapExperience from "./TechRoadmapExperience";
import EngineeringSystemsExperience from "./EngineeringSystemsExperience";
import ProductionManagementExperience from "./ProductionManagementExperience";
import EmbeddedControlExperience from "./EmbeddedControlExperience";
import SystemPlanningRfpExperience from "./SystemPlanningRfpExperience";
import SystemDesignExperience from "./SystemDesignExperience";
import PmbokExperience from "./PmbokExperience";
import RaciExperience from "./RaciExperience";
import ProjectCommunicationExperience from "./ProjectCommunicationExperience";
import ProcessingArchitectureExperience from "./ProcessingArchitectureExperience";
import BackupExperience from "./BackupExperience";
import FileSystemExperience from "./FileSystemExperience";
import NetworkDevicesExperience from "./NetworkDevicesExperience";
import BusinessSystemsExperience from "./BusinessSystemsExperience";
import DataStructureListTreeExperience from "./DataStructureListTreeExperience";
import InnovationExperience from "./InnovationExperience";
import InternetBusinessExperience from "./InternetBusinessExperience";
import NewBusinessExperience from "./NewBusinessExperience";
import ProductionMethodsExperience from "./ProductionMethodsExperience";

// ============================================================================
// トピックごとの「専用学習体験」レジストリ。
//
// 汎用カード図解（conceptCard + DiagramSpec）では分かりにくいテーマは、
// ここに topic.id → 専用コンポーネント を登録する。
// 登録があるトピックは、詳細ページで固定スタックの代わりにこの体験を描画する。
// （ヘッダー・確認問題・解説・復習などの枠は従来どおり維持）
// ============================================================================

export const TOPIC_EXPERIENCES: Record<string, ComponentType> = {
  "tech-binary-data": BinaryExperience,
  "tech-algorithm-flowchart": AlgorithmExperience,
  "tech-normalization": NormalizationExperience,
  "tech-computer-types": ComputerTypesExperience,
  "tech-parallel-systems": ParallelSystemsExperience,
  "tech-io-devices": IoDevicesExperience,
  "tech-system-performance": SystemPerformanceExperience,
  "tech-ui-ux": UiUxExperience,
  "tech-computer-core": ComputerCoreExperience,
  "tech-keys": KeysExperience,
  "tech-os-software-hardware": OsExperience,
  "tech-database-sql": SqlExperience,
  "tech-network-address": NetworkAddressExperience,
  "tech-lan-wan": LanWanExperience,
  "tech-web-internet-basics": InternetProtocolExperience,
  "tech-http-https": HttpsExperience,
  "tech-security-cia": SecurityCiaExperience,
  "tech-encryption-hash": EncryptionHashExperience,
  "tech-public-key-crypto": PublicKeyExperience,
  "tech-common-key-crypto": CommonKeyExperience,
  "tech-auth-authz-mfa": AuthExperience,
  "tech-malware-phishing-ransomware": MalwareExperience,
  "tech-firewall-vpn-zero-trust": FirewallExperience,
  "tech-cloud-models": CloudExperience,
  "tech-ai-ml": AiMlExperience,
  "tech-iot": IotExperience,
  "tech-programming-basics": ProgrammingBasicsExperience,
  "tech-data-utilization": DataUtilizationExperience,
  "tech-api": ApiExperience,
  "mgmt-pm-qcd": QcdExperience,
  "mgmt-wbs-gantt": WbsGanttExperience,
  "mgmt-development-process": DevProcessExperience,
  "mgmt-testing": TestingExperience,
  "mgmt-pdca": PdcaExperience,
  "mgmt-risk-management": RiskExperience,
  "mgmt-service-sla": SlaExperience,
  "mgmt-itil": ItilStoryExperience,
  "mgmt-system-audit": AuditMysteryExperience,
  "mgmt-requirements-definition": RequirementsExperience,
  "mgmt-operation-maintenance": MaintenanceTypesExperience,
  "strat-accounting-break-even": BreakEvenExperience,
  "strat-swot": SwotExperience,
  "strat-3c": ThreeCExperience,
  "strat-marketing-4p": FourPExperience,
  "strat-intellectual-property": IpStoryExperience,
  "strat-bcp": BcpExperience,
  "strat-enterprise-activities": EnterpriseActivitiesExperience,
  "strat-legal-compliance": ComplianceMysteryExperience,
  "strat-privacy-law": PrivacyMysteryExperience,
  "strat-security-laws": SecurityLawsExperience,
  "strat-system-strategy": SystemStrategyExperience,
  "strat-business-process": BusinessProcessExperience,
  "strat-solution-business": SolutionBusinessExperience,
  "tech-reliability-availability": ReliabilityExperience,
  "tech-logic-operations": LogicOperationsExperience,
  "tech-spreadsheet": SpreadsheetExperience,
  "tech-data-structure": DataStructureExperience,
  "tech-transaction": TransactionExperience,
  "tech-cyber-attacks": CyberAttacksExperience,
  "tech-digital-signature": DigitalSignatureExperience,
  "tech-isms-risk": IsmsStoryExperience,
  "tech-wireless-mobile": WirelessMobileExperience,
  "tech-email-protocol": EmailProtocolExperience,
  "strat-ppm": PpmExperience,
  "strat-value-chain": ValueChainExperience,
  "strat-management-systems": ManagementSystemsExperience,
  "strat-goal-evaluation": GoalEvaluationExperience,
  "strat-financial-statements": FinancialStatementsExperience,
  "strat-generative-ai-dx": GenerativeAiDxExperience,
  "strat-corporate-strategy": CorporateStrategyExperience,
  "strat-ebusiness": EbusinessExperience,
  "strat-standardization": StandardizationExperience,
  "strat-labor-laws": LaborLawsExperience,
  "mgmt-facility-management": FacilityManagementExperience,
  "mgmt-estimation": EstimationExperience,
  "tech-raid": RaidExperience,
  "tech-multimedia-compression": MultimediaExperience,
  "strat-corporation-management-organization": CorporationOrganizationExperience,
  "strat-decision-problem-solving": DecisionMethodsExperience,
  "strat-technology-development-strategy": TechRoadmapExperience,
  "strat-engineering-systems": EngineeringSystemsExperience,
  "strat-production-management": ProductionManagementExperience,
  "strat-embedded-systems": EmbeddedControlExperience,
  "strat-system-planning-rfp": SystemPlanningRfpExperience,
  "mgmt-system-design": SystemDesignExperience,
  "mgmt-pmbok-basics": PmbokExperience,
  "mgmt-project-resource": RaciExperience,
  "mgmt-project-communication": ProjectCommunicationExperience,
  "tech-system-processing-architecture": ProcessingArchitectureExperience,
  "tech-file-system": FileSystemExperience,
  "tech-backup": BackupExperience,
  "tech-network-devices": NetworkDevicesExperience,
  "strat-business-systems": BusinessSystemsExperience,
  "strat-innovation-management": InnovationExperience,
  "strat-new-business-development": NewBusinessExperience,
  "strat-production-methods": ProductionMethodsExperience,
  "strat-internet-business": InternetBusinessExperience,
  "tech-data-structure-list-tree": DataStructureListTreeExperience,
};

export function getTopicExperience(id: string): ComponentType | undefined {
  return TOPIC_EXPERIENCES[id];
}
