import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Route, Switch } from "wouter";
import ErrorBoundary from "./components/ErrorBoundary";
import RouteErrorBoundary from "./components/RouteErrorBoundary";
import WorkspaceLayout from "./components/WorkspaceLayout";
import { ThemeProvider } from "./contexts/ThemeContext";
import SmartRoot from "./components/SmartRoot";
import { FloatingHelpBot } from "./components/FloatingHelpBot";
import { SSEToastListener } from "./components/SSEToastListener";
import { GlobalToastListener } from "./components/GlobalToastListener";
import { AdminOnly, ManagerOnly } from "./components/RequireRole";
import { lazy, Suspense } from "react";
import OnboardingWizard from "./components/OnboardingWizard";
import CommandPalette from "./components/CommandPalette";
import { Loader2 } from "lucide-react";

// ─── Page-level lazy imports ─────────────────────────────────────────────────
// Each page is code-split into its own chunk; only the active route is loaded.

// Auth & public pages — lazy-loaded for smaller initial bundle
const LocalLogin = lazy(() => import("@/pages/LocalLogin"));
const ForgotPassword = lazy(() => import("@/pages/ForgotPassword"));
const ResetPassword = lazy(() => import("@/pages/ResetPassword"));
const NotFound = lazy(() => import("@/pages/NotFound"));
const VerifyCertificate = lazy(() => import("@/pages/VerifyCertificate"));
const Landing = lazy(() => import("@/pages/Landing"));

// Lazy-loaded pages — everything else
const DemoMode = lazy(() => import("@/pages/DemoMode"));
const HowItWorks = lazy(() => import("@/pages/HowItWorks"));
const ApiKeys = lazy(() => import("@/pages/ApiKeys"));
const DeploymentSettings = lazy(() => import("@/pages/DeploymentSettings"));
const Hub = lazy(() => import("./pages/Hub"));
const ExecSummary = lazy(() => import("./pages/ExecSummary"));
const SopBot = lazy(() => import("./pages/SopBot"));
const ReviewSchedule = lazy(() => import("./pages/ReviewSchedule"));
const ReviewCoverage = lazy(() => import("./pages/ReviewCoverage"));
const QuarterlyReviewReport = lazy(() => import("./pages/QuarterlyReviewReport"));
const TdDashboard = lazy(() => import("./pages/TdDashboard"));
const Reports = lazy(() => import("./pages/Reports"));
const Cases = lazy(() => import("./pages/Cases"));
const CmsDashboard = lazy(() => import("./pages/CmsDashboard"));
const CmsTeam = lazy(() => import("./pages/CmsTeam"));
const CmsAnalystPortal = lazy(() => import("./pages/CmsAnalystPortal"));
const CmsArchive = lazy(() => import("./pages/CmsArchive"));
const CmsPto = lazy(() => import("./pages/CmsPto"));
const CmsSom = lazy(() => import("./pages/CmsSom"));
const CmsAdmin = lazy(() => import("./pages/CmsAdmin"));
const CmsSchedule = lazy(() => import("./pages/CmsSchedule"));
const Razor = lazy(() => import("./pages/Razor"));
const Scorecard = lazy(() => import("./pages/Scorecard"));
const OnlineRiskProfile = lazy(() => import("./pages/OnlineRiskProfile"));
const InvestigationReport = lazy(() => import("./pages/InvestigationReport"));
const DdrsReport = lazy(() => import("./pages/DdrsReport"));
const RiskAssessment = lazy(() => import("./pages/RiskAssessment"));
const FinancialCrimeReport = lazy(() => import("./pages/FinancialCrimeReport"));
const CryptoReport = lazy(() => import("./pages/CryptoReport"));
const Videos = lazy(() => import("./pages/Videos"));
const IsoAuditTracker = lazy(() => import("./pages/IsoAuditTracker"));
const FindingsRegister = lazy(() => import("./pages/FindingsRegister"));
const ActivityLog = lazy(() => import("./pages/ActivityLog"));
const CountryRiskRegister = lazy(() => import("./pages/CountryRiskRegister"));
const EntityRegister = lazy(() => import("./pages/EntityRegister"));
const GeoIntelMap = lazy(() => import("./pages/GeoIntelMap"));
const PeriodicReviews = lazy(() => import("./pages/PeriodicReviews"));
const StakeholderPortalAdmin = lazy(() => import("./pages/StakeholderPortalAdmin"));
const StakeholderPortalView = lazy(() => import("./pages/StakeholderPortalView"));
const NotificationRules = lazy(() => import("./pages/NotificationRules"));
const LocationMonitor = lazy(() => import("./pages/LocationMonitor"));
const SubjectMonitoring = lazy(() => import("./pages/SubjectMonitoring"));
const GdprComplianceDashboard = lazy(() => import("./pages/GdprComplianceDashboard"));
const HoursCapacity = lazy(() => import("./pages/HoursCapacity"));
const AutomatedReports = lazy(() => import("./pages/AutomatedReports"));
const WeeklyRecap = lazy(() => import("./pages/WeeklyRecap"));
const WeeklyReport = lazy(() => import("./pages/WeeklyReport"));
const MonthlyReport = lazy(() => import("./pages/MonthlyReport"));
const WorkspaceIntegrations = lazy(() => import("./pages/WorkspaceIntegrations"));
const ServiceRequests = lazy(() => import("./pages/ServiceRequests"));
const CaseStream = lazy(() => import("./pages/CaseStream"));
const SystemPresentation = lazy(() => import("./pages/SystemPresentation"));
const WorkspaceSharing = lazy(() => import("./pages/WorkspaceSharing"));
const UnifiedTraining = lazy(() => import("./pages/UnifiedTraining"));
const TrainingCentre = lazy(() => import("./pages/TrainingCentre"));
const TrainingPlans = lazy(() => import("./pages/TrainingPlans"));
const TrainingQuizzes = lazy(() => import("./pages/TrainingQuizzes"));
const MyCertificates = lazy(() => import("./pages/MyCertificates"));
const RequesterPortal = lazy(() => import("./pages/RequesterPortal"));
const GdprBreachRegister = lazy(() => import("./pages/GdprBreachRegister"));
const IntelReportGenerator = lazy(() => import("./pages/IntelReportGenerator"));
const SystemHealth = lazy(() => import("./pages/SystemHealth"));
const JobMonitor = lazy(() => import("./pages/JobMonitor"));
const HelpCentre = lazy(() => import("./pages/HelpCentre"));
const RequestStatus = lazy(() => import("./pages/RequestStatus"));
const SaasTenantAdmin = lazy(() => import("./pages/SaasTenantAdmin"));
const TenantOnboard = lazy(() => import("./pages/TenantOnboard"));
const Pricing = lazy(() => import("./pages/Pricing"));
const WhitePaper = lazy(() => import("./pages/WhitePaper"));
const Compare = lazy(() => import("./pages/Compare"));
const CaseStudies = lazy(() => import("./pages/CaseStudies"));
const RoiCalculator = lazy(() => import("./pages/RoiCalculator"));
const BookDemo = lazy(() => import("./pages/BookDemo"));
const Faq = lazy(() => import("./pages/Faq"));
const Partners = lazy(() => import("./pages/Partners"));
const PaymentSuccess = lazy(() => import("./pages/PaymentSuccess"));
const Payments = lazy(() => import("./pages/Payments"));
const AiAnalysts = lazy(() => import("./pages/AiAnalysts"));
const AdminConsole = lazy(() => import("./pages/AdminConsole"));
const ComplianceHub = lazy(() => import("./pages/ComplianceHub"));
const ComplianceWorkspace = lazy(() => import("./pages/ComplianceWorkspace"));
const CustomDashboard = lazy(() => import("./pages/CustomDashboard"));
const EntityGraph = lazy(() => import("./pages/EntityGraph"));
const KycAmlHub = lazy(() => import("./pages/KycAmlHub"));
const HrInvestigations = lazy(() => import("./pages/HrInvestigations"));
const InvestigationCaseFiles = lazy(() => import("./pages/InvestigationCaseFiles"));
const IntelRegisters = lazy(() => import("./pages/IntelRegisters"));
const SavedSnapshots = lazy(() => import("./pages/SavedSnapshots"));
const TeamWorkload = lazy(() => import("./pages/TeamWorkload"));
const FinancialIntelligence = lazy(() => import("./pages/FinancialIntelligence"));
const GlobeIntel = lazy(() => import("./pages/GlobeIntel"));
const IntelHub = lazy(() => import("./pages/IntelHub"));
const ManageFeeds = lazy(() => import("./pages/ManageFeeds"));
const MyDashboard = lazy(() => import("./pages/MyDashboard"));
const BuildYourOwn = lazy(() => import("./pages/BuildYourOwn"));
const IntelCollectionPlan = lazy(() => import("./pages/IntelCollectionPlan"));
const CountryRiskAssessment = lazy(() => import("./pages/CountryRiskAssessment"));
const FinancialInvestigations = lazy(() => import("./pages/FinancialInvestigations"));
const SecurityLog = lazy(() => import("./pages/SecurityLog"));
const MonitoringSearches = lazy(() => import("./pages/MonitoringSearches"));
const MonitoringEscalation = lazy(() => import("./pages/MonitoringEscalation"));
const Onboarding = lazy(() => import("./pages/Onboarding"));
const IdentityGovernance = lazy(() => import("./pages/IdentityGovernance"));
const PiiRemoval = lazy(() => import("./pages/PiiRemoval"));
const PlatformDocs = lazy(() => import("./pages/PlatformDocs"));
const AnalystScheduleManager = lazy(() => import("./pages/AnalystScheduleManager"));
const AnalystCoverageReport = lazy(() => import("./pages/AnalystCoverageReport"));
const TeamUpdatesHub = lazy(() => import("./pages/TeamUpdatesHub"));
const ProductCatalogue = lazy(() => import("./pages/ProductCatalogue"));
const AiProviderSettings = lazy(() => import("./pages/AiProviderSettings"));
const ComplianceVault = lazy(() => import("./pages/ComplianceVault"));
const AnalystQueue = lazy(() => import("./pages/AnalystQueue"));
const SearchBuilder = lazy(() => import("./pages/SearchBuilder"));
const BulkTeamUpload = lazy(() => import("./pages/BulkTeamUpload"));
const ReportTemplateManager = lazy(() => import("./pages/ReportTemplateManager"));
const ReviewWorkflow = lazy(() => import("./pages/ReviewWorkflow"));
const ScoreCardDashboard = lazy(() => import("./pages/ScoreCardDashboard"));
const SupplyChainInvestigations = lazy(() => import("./pages/SupplyChainInvestigations"));
const BackgroundInvestigations = lazy(() => import("./pages/BackgroundInvestigations"));
const DetectionEngine = lazy(() => import("./pages/DetectionEngine"));
const OsintSearch = lazy(() => import("./pages/OsintSearch"));
const ThreatIntelFeed = lazy(() => import("./pages/ThreatIntelFeed"));
const TeamAnalytics = lazy(() => import("./pages/TeamAnalytics"));
const AttestationWorkflow = lazy(() => import("./pages/AttestationWorkflow"));
const AiGovernanceDashboard = lazy(() => import("./pages/AiGovernanceDashboard"));
const ExecIntelDashboard = lazy(() => import("./pages/ExecIntelDashboard"));
const SanctionsScreening = lazy(() => import("./pages/SanctionsScreening"));
const CountryRiskProfile = lazy(() => import("./pages/CountryRiskProfile"));
const GdprCaseGating = lazy(() => import("./pages/GdprCaseGating"));
const ItilAudit = lazy(() => import("./pages/ItilAudit"));
const NistAudit = lazy(() => import("./pages/NistAudit"));
const Soc2Audit = lazy(() => import("./pages/Soc2Audit"));
const SoxAudit = lazy(() => import("./pages/SoxAudit"));
const DoraAudit = lazy(() => import("./pages/DoraAudit"));
const TrainingPortal = lazy(() => import("./pages/TrainingPortal"));
const TemplateManager = lazy(() => import("./pages/TemplateManager"));
const ProjectDashboard = lazy(() => import("./pages/ProjectDashboard"));
const PlatformFlow = lazy(() => import("./pages/PlatformFlow"));
const InquiryManagement = lazy(() => import("./pages/InquiryManagement"));
const DomainManagement = lazy(() => import("./pages/DomainManagement"));
const McpSecurity = lazy(() => import("./pages/McpSecurity"));
const DashboardPresets = lazy(() => import("./pages/DashboardPresets"));
const Knowledge = lazy(() => import("./pages/Knowledge"));
const TeamDashboard = lazy(() => import("./pages/TeamDashboard"));
const FeedDiscovery = lazy(() => import("./pages/FeedDiscovery"));
const RegionalFeedDashboard = lazy(() => import("./pages/RegionalFeedDashboard"));
const FeedHealthMonitor = lazy(() => import("./pages/FeedHealthMonitor"));
const FeedOnboardingWizard = lazy(() => import("./pages/FeedOnboardingWizard"));
const SetupWizard = lazy(() => import("./pages/SetupWizard"));
const FeedDeduplication = lazy(() => import("./pages/FeedDeduplication"));
const FeedQualityScoring = lazy(() => import("./pages/FeedQualityScoring"));
const KqlQueryLibrary = lazy(() => import("./pages/KqlQueryLibrary"));
const MitreMatrix = lazy(() => import("./pages/MitreMatrix"));
const IocLookup = lazy(() => import("./pages/IocLookup"));
const InvestigationPlaybooks = lazy(() => import("./pages/InvestigationPlaybooks"));
const StixFeedManager = lazy(() => import("./pages/StixFeedManager"));
const ThreatReports = lazy(() => import("./pages/ThreatReports"));
const FeedAlertSettings = lazy(() => import("./pages/FeedAlertSettings"));
const InvestigationTimeline = lazy(() => import("./pages/InvestigationTimeline"));
const EvidenceAnalytics = lazy(() => import("./pages/EvidenceAnalytics"));
const DpiaGenerator = lazy(() => import("./pages/DpiaGenerator"));
const SubjectGraph = lazy(() => import("./pages/SubjectGraph"));
const SlaBreachDashboard = lazy(() => import("./pages/SlaBreachDashboard"));
const ComplianceAuditLog = lazy(() => import("./pages/ComplianceAuditLog"));
const ComplianceCalendar = lazy(() => import("./pages/ComplianceCalendar"));
const WebhookDashboard = lazy(() => import("./pages/WebhookDashboard"));
const NotificationCenter = lazy(() => import("./pages/NotificationCenter"));
const UserPreferences = lazy(() => import("./pages/UserPreferences"));
const ApiHealthDashboard = lazy(() => import("./pages/ApiHealthDashboard"));
const ApiUsageAnalytics = lazy(() => import("./pages/ApiUsageAnalytics"));
const OpsHealthDashboard = lazy(() => import("./pages/OpsHealthDashboard"));
const OsintToolRegistry = lazy(() => import("./pages/OsintToolRegistry"));
const CybersecSkills = lazy(() => import("./pages/CybersecSkills"));
const DataExport = lazy(() => import("./pages/DataExport"));
const SSEEventLog = lazy(() => import("./pages/SSEEventLog"));

// ─── Shared page-loading spinner ─────────────────────────────────────────────
function PageLoader() {
  return (
    <div className="flex items-center justify-center min-h-[60vh]">
      <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
    </div>
  );
}

function AuthenticatedApp() {
  return (
    <WorkspaceLayout>
      <RouteErrorBoundary>
        <Suspense fallback={<PageLoader />}>
          <Switch>
          {/* Hub — main analyst/manager dashboard */}
          <Route path={"/hub"} component={Hub} />
          <Route path={"/exec-summary"} component={ExecSummary} />
          <Route path={"/saved-snapshots"} component={SavedSnapshots} />
          <Route path={"/team-workload"} component={TeamWorkload} />
          <Route path={"/financial-intelligence"} component={FinancialIntelligence} />
          <Route path={"/intel-hub"} component={IntelHub} />
          <Route path={"/globe-intel"} component={GlobeIntel} />
          <Route path={"/manage-feeds"} component={ManageFeeds} />
          <Route path={"/feed-discovery"} component={FeedDiscovery} />
          <Route path={"/regional-feeds"} component={RegionalFeedDashboard} />
          <Route path={"/feed-health"} component={FeedHealthMonitor} />
          <Route path={"/feed-onboarding"} component={FeedOnboardingWizard} />
          <Route path={"/feed-deduplication"} component={FeedDeduplication} />
          <Route path={"/feed-quality"} component={FeedQualityScoring} />
          <Route path={"/kql-library"} component={KqlQueryLibrary} />
          <Route path={"/mitre-matrix"} component={MitreMatrix} />
          <Route path={"/ioc-lookup"} component={IocLookup} />
          <Route path={"/investigation-playbooks"} component={InvestigationPlaybooks} />
          <Route path={"/stix-feeds"} component={StixFeedManager} />
          <Route path={"/threat-reports"} component={ThreatReports} />
          <Route path={"/feed-alerts"} component={FeedAlertSettings} />
          <Route path={"/investigation-timeline"} component={InvestigationTimeline} />
          <Route path={"/my-dashboard"} component={MyDashboard} />
          <Route path={"/intel-collection-plan"} component={IntelCollectionPlan} />
          <Route path={"/country-risk-assessment"} component={CountryRiskAssessment} />
          <Route path={"/financial-investigations"} component={FinancialInvestigations} />
          <Route path={"/build-your-own"} component={BuildYourOwn} />
          {/* Default landing — My Dashboard for personalised entry */}
          <Route path={"/inquiry-management"} component={InquiryManagement} />
          <Route path={"/projects"} component={ProjectDashboard} />
          <Route path={"/projects/:id"} component={ProjectDashboard} />
          <Route path={"/"} component={MyDashboard} />
          <Route path={"/sop-bot"} component={SopBot} />
          <Route path={"/review-schedule"} component={ReviewSchedule} />
          <Route path={"/review-coverage"} component={ReviewCoverage} />
          <Route path={"/quarterly-review-report"} component={QuarterlyReviewReport} />
          <Route path={"/knowledge"} component={Knowledge} />
          <Route path={"/td-dashboard"} component={TdDashboard} />
          <Route path={"/team-dashboard"} component={TeamDashboard} />
          <Route path={"/reports"} component={Reports} />
          <Route path={"/cases"} component={Cases} />
          <Route path={"/scorecard"} component={Scorecard} />
          <Route path={"/online-risk-profile"} component={OnlineRiskProfile} />
          {/* /tool/* aliases */}
          <Route path={"/tool/sop-bot"} component={SopBot} />
          <Route path={"/tool/td-dashboard"} component={TdDashboard} />
          <Route path={"/tool/reports"} component={Reports} />
          <Route path={"/tool/cases"} component={Cases} />
          <Route path={"/tool/scorecard"} component={Scorecard} />
          <Route path={"/tool/online-risk-profile"} component={OnlineRiskProfile} />
          <Route path={"/investigation-report"} component={InvestigationReport} />
          <Route path={"/tool/investigation-report"} component={InvestigationReport} />
          <Route path={"/evidence-analytics"} component={EvidenceAnalytics} />
          <Route path={"/dpia-generator"} component={DpiaGenerator} />
          <Route path={"/subject-graph"} component={SubjectGraph} />
          <Route path={"/sla-breach-dashboard"} component={SlaBreachDashboard} />
          <Route path={"/compliance-audit-log"} component={ComplianceAuditLog} />
          <Route path={"/compliance-calendar"} component={ComplianceCalendar} />
          <Route path={"/webhook-dashboard"} component={WebhookDashboard} />
          <Route path={"/ddrs-report"} component={DdrsReport} />
          <Route path={"/tool/ddrs-report"} component={DdrsReport} />
          <Route path={"/risk-assessment"} component={RiskAssessment} />
          <Route path={"/tool/risk-assessment"} component={RiskAssessment} />
          <Route path={"/financial-crime-report"} component={FinancialCrimeReport} />
          <Route path={"/tool/financial-crime-report"} component={FinancialCrimeReport} />
          <Route path={"/crypto-report"} component={CryptoReport} />
          <Route path={"/tool/crypto-report"} component={CryptoReport} />
          {/* CMS Routes */}
          <Route path={"/cms"} component={CmsDashboard} />
          <Route path={"/cms/dashboard"} component={CmsDashboard} />
          <Route path={"/cms/team"} component={CmsTeam} />
          <Route path={"/cms/analyst"} component={CmsAnalystPortal} />
          <Route path={"/cms/archive"} component={CmsArchive} />
          <Route path={"/cms/pto"} component={CmsPto} />
          <Route path={"/cms/som"} component={CmsSom} />
          <Route path={"/cms/admin"}>{() => <AdminOnly><CmsAdmin /></AdminOnly>}</Route>
          <Route path={"/cms/schedule"} component={CmsSchedule} />
          <Route path={"/razor"} component={Razor} />
          <Route path={"/iso-audit"} component={IsoAuditTracker} />
          <Route path={"/findings-register"} component={FindingsRegister} />
          <Route path={"/monitoring-searches"} component={MonitoringSearches} />
          <Route path={"/monitoring-escalation"} component={MonitoringEscalation} />
          <Route path={"/onboarding"} component={Onboarding} />
          <Route path={"/identity-governance"} component={IdentityGovernance} />
          <Route path={"/platform-docs"} component={PlatformDocs} />
          <Route path={"/activity-log"} component={ActivityLog} />
          <Route path={"/videos"} component={Videos} />
          {/* Hub pages */}
          <Route path={"/compliance"} component={ComplianceHub} />
          <Route path={"/compliance-workspace"} component={ComplianceWorkspace} />
          <Route path={"/custom-dashboard"} component={CustomDashboard} />
          <Route path={"/entity-graph"} component={EntityGraph} />
          <Route path={"/kyc-aml"} component={KycAmlHub} />
          <Route path={"/hr-investigations"} component={HrInvestigations} />
          <Route path={"/investigation-case-files"} component={InvestigationCaseFiles} />
          <Route path={"/team-updates"} component={TeamUpdatesHub} />
          <Route path={"/product-catalogue"} component={ProductCatalogue} />
          <Route path={"/ai-provider-settings"} component={AiProviderSettings} />
          <Route path={"/compliance-vault"} component={ComplianceVault} />
          <Route path={"/analyst-queue"} component={AnalystQueue} />
          <Route path={"/search-builder"} component={SearchBuilder} />
          <Route path={"/bulk-team-upload"} component={BulkTeamUpload} />
           <Route path={"/report-templates"} component={ReportTemplateManager} />
          <Route path={"/template-manager"} component={TemplateManager} />
          <Route path={"/review-workflow"} component={ReviewWorkflow} />
          <Route path={"/cost-scorecard"} component={ScoreCardDashboard} />
          <Route path={"/supply-chain"} component={SupplyChainInvestigations} />
          <Route path={"/background-investigations"} component={BackgroundInvestigations} />
          <Route path={"/detection-engine"} component={DetectionEngine} />
          <Route path={"/osint-search"} component={OsintSearch} />
          <Route path={"/threat-intel"} component={ThreatIntelFeed} />
          <Route path={"/team-analytics"} component={TeamAnalytics} />
          <Route path={"/intel-registers"} component={IntelRegisters} />
          {/* Legacy individual routes — kept for deep links */}
          <Route path={"/country-risk"} component={CountryRiskRegister} />
          <Route path={"/entity-register"} component={EntityRegister} />
          <Route path={"/geo-intel-map"} component={GeoIntelMap} />
          <Route path={"/periodic-reviews"} component={PeriodicReviews} />
          <Route path={"/stakeholder-portals"} component={StakeholderPortalAdmin} />
          <Route path={"/stakeholder-view/:token"} component={StakeholderPortalView} />
          <Route path={"/notification-rules"} component={NotificationRules} />
          {/* Monitoring & Compliance Routes */}
          <Route path={"/location-monitor"} component={LocationMonitor} />
          <Route path={"/subject-monitoring"} component={SubjectMonitoring} />
          <Route path={"/gdpr-compliance"} component={GdprComplianceDashboard} />
          <Route path={"/hours-capacity"} component={HoursCapacity} />
          <Route path={"/automated-reports"} component={AutomatedReports} />
          <Route path={"/weekly-recap"} component={WeeklyRecap} />
          <Route path={"/weekly-report"} component={WeeklyReport} />
          <Route path={"/monthly-report"} component={MonthlyReport} />
          <Route path={"/workspace-integrations"} component={WorkspaceIntegrations} />
          <Route path={"/service-requests"} component={ServiceRequests} />
          <Route path={"/case-stream"} component={CaseStream} />
          <Route path={"/saas-admin"}>{() => <AdminOnly><SaasTenantAdmin /></AdminOnly>}</Route>
          <Route path={"/ai-analysts"} component={AiAnalysts} />
          <Route path={"/onboard"} component={TenantOnboard} />
          <Route path={"/training"} component={TrainingCentre} />
          <Route path={"/training/modules"} component={TrainingCentre} />
          <Route path={"/training/curriculum"} component={UnifiedTraining} />
          <Route path={"/training/tracks"} component={UnifiedTraining} />
          <Route path={"/training/videos"} component={UnifiedTraining} />
          <Route path={"/training/plans"} component={TrainingPlans} />
          <Route path={"/training/quizzes"} component={TrainingQuizzes} />
          <Route path={"/training/certificates"} component={MyCertificates} />
          <Route path={"/gdpr-breach"} component={GdprBreachRegister} />
          <Route path={"/pii-removal"}>{() => <AdminOnly><PiiRemoval /></AdminOnly>}</Route>
          <Route path={"/intel-report"} component={IntelReportGenerator} />
          <Route path={"/system-health"}>{() => <AdminOnly><SystemHealth /></AdminOnly>}</Route>
          <Route path={"/job-monitor"}>{() => <AdminOnly><JobMonitor /></AdminOnly>}</Route>
          <Route path={"/security-log"}>{() => <AdminOnly><SecurityLog /></AdminOnly>}</Route>
          <Route path={"/help"} component={HelpCentre} />
          <Route path={"/system-presentation"} component={SystemPresentation} />
          <Route path={"/workspace-sharing"} component={WorkspaceSharing} />
          <Route path={"/admin"}>{() => <AdminOnly><AdminConsole /></AdminOnly>}</Route>
          <Route path={"/analyst-schedules"} component={AnalystScheduleManager} />
          <Route path={"/analyst-coverage"} component={AnalystCoverageReport} />
          <Route path={"/attestation"} component={AttestationWorkflow} />
          <Route path={"/ai-governance"}>{() => <AdminOnly><AiGovernanceDashboard /></AdminOnly>}</Route>
          <Route path={"/ops-health"}>{() => <AdminOnly><OpsHealthDashboard /></AdminOnly>}</Route>
          <Route path={"/itil-audit"} component={ItilAudit} />
          <Route path={"/nist-audit"} component={NistAudit} />
          <Route path={"/soc2-audit"} component={Soc2Audit} />
          <Route path={"/sox-audit"} component={SoxAudit} />
          <Route path={"/dora-audit"} component={DoraAudit} />
          <Route path={"/training-portal"} component={TrainingPortal} />
          <Route path={"/exec-intel"} component={ExecIntelDashboard} />
          <Route path={"/sanctions-screening"} component={SanctionsScreening} />
          <Route path={"/country-risk-profile/:code"} component={CountryRiskProfile} />
          <Route path={"/gdpr-case-gating"} component={GdprCaseGating} />
          <Route path={"/notification-center"} component={NotificationCenter} />
          <Route path={"/user-preferences"} component={UserPreferences} />
          <Route path={"/admin/domains"}>{() => <AdminOnly><DomainManagement /></AdminOnly>}</Route>
          <Route path={"/admin/dashboard-presets"}>{() => <AdminOnly><DashboardPresets /></AdminOnly>}</Route>
          <Route path={"/admin/mcp-security"}>{() => <AdminOnly><McpSecurity /></AdminOnly>}</Route>
          <Route path={"/osint-tool-registry"} component={OsintToolRegistry} />
          <Route path={"/cybersec-skills"} component={CybersecSkills} />
          <Route path={"/api-health"} component={ApiHealthDashboard} />
          <Route path={"/api-analytics"} component={ApiUsageAnalytics} />
          <Route path={"/404"} component={NotFound} />
          <Route component={NotFound} />
          </Switch>
        </Suspense>
      </RouteErrorBoundary>
      <OnboardingWizard />
      <CommandPalette />
    </WorkspaceLayout>
  );
}

function Router() {
  return (
    <Switch>
      {/* Public landing page — no auth required */}
      <Route path="/" component={SmartRoot} />
      <Route path="/demo" component={DemoMode} />
      <Route path="/how-it-works" component={HowItWorks} />
      <Route path="/platform-flow" component={PlatformFlow} />
      {/* Requester portal — lightweight, separate from main dashboard */}
      <Route path={"/request-portal"} component={RequesterPortal} />
      {/* Stakeholder view — public token-based access */}
      <Route path={"/stakeholder-view/:token"} component={StakeholderPortalView} />
      {/* Public request status page — no login required */}
      <Route path={"/request-status"} component={RequestStatus} />
      {/* Public certificate verification — no login required */}
      <Route path={"/verify-certificate/:certId"} component={VerifyCertificate} />
      {/* Public pricing page */}
      <Route path={"/pricing"} component={Pricing} />
      <Route path={"/white-paper"} component={WhitePaper} />
      <Route path={"/compare"} component={Compare} />
      <Route path={"/case-studies"} component={CaseStudies} />
      <Route path={"/roi-calculator"} component={RoiCalculator} />
      <Route path={"/book-demo"} component={BookDemo} />
      <Route path={"/faq"} component={Faq} />
      <Route path={"/partners"} component={Partners} />
      <Route path={"/payment-success"} component={PaymentSuccess} />
      <Route path={"/payments"} component={Payments} />
      {/* Tenant onboarding wizard — public invite acceptance */}
      <Route path={"/onboard"} component={TenantOnboard} />
      {/* Self-hosted email+password login page */}
      <Route path={"/login"} component={LocalLogin} />
      <Route path={"/forgot-password"} component={ForgotPassword} />
      <Route path={"/reset-password"} component={ResetPassword} />
      <Route path={"/api-keys"} component={ApiKeys} />
      <Route path={"/deployment-settings"} component={DeploymentSettings} />
      <Route path={"/setup"} component={SetupWizard} />
      <Route path={"/data-export"} component={DataExport} />
      <Route path={"/sse-event-log"} component={SSEEventLog} />
      {/* All authenticated routes */}
      <Route component={AuthenticatedApp} />
    </Switch>
  );
}

function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider defaultTheme="light" switchable={true}>
        <TooltipProvider>
          <Toaster />
          <GlobalToastListener />
          <Suspense fallback={<div className="flex items-center justify-center h-screen"><Loader2 className="h-8 w-8 animate-spin text-muted-foreground" /></div>}>
            <Router />
          </Suspense>
          <FloatingHelpBot />
          <SSEToastListener />
        </TooltipProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}

export default App;
