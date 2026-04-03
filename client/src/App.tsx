import { Toaster } from "@/components/ui/sonner";
import LocalLogin from "@/pages/LocalLogin";
import ForgotPassword from "@/pages/ForgotPassword";
import ResetPassword from "@/pages/ResetPassword";
import ApiKeys from "@/pages/ApiKeys";
import DeploymentSettings from "@/pages/DeploymentSettings";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/NotFound";
import { Route, Switch } from "wouter";
import ErrorBoundary from "./components/ErrorBoundary";
import DashboardLayout from "./components/DashboardLayout";
import { ThemeProvider } from "./contexts/ThemeContext";
import Landing from "@/pages/Landing";
import SmartRoot from "./components/SmartRoot";
import DemoMode from "@/pages/DemoMode";
import HowItWorks from "@/pages/HowItWorks";
import Hub from "./pages/Hub";
import SopBot from "./pages/SopBot";
import TdDashboard from "./pages/TdDashboard";
import Reports from "./pages/Reports";
import Cases from "./pages/Cases";
import CmsDashboard from "./pages/CmsDashboard";
import CmsTeam from "./pages/CmsTeam";
import CmsAnalystPortal from "./pages/CmsAnalystPortal";
import CmsArchive from "./pages/CmsArchive";
import CmsPto from "./pages/CmsPto";
import CmsSom from "./pages/CmsSom";
import CmsAdmin from "./pages/CmsAdmin";
import CmsSchedule from "./pages/CmsSchedule";
import Razor from "./pages/Razor";
import Scorecard from "./pages/Scorecard";
import OnlineRiskProfile from "./pages/OnlineRiskProfile";
import InvestigationReport from "./pages/InvestigationReport";
import DdrsReport from "./pages/DdrsReport";
import RiskAssessment from "./pages/RiskAssessment";
import FinancialCrimeReport from "./pages/FinancialCrimeReport";
import CryptoReport from "./pages/CryptoReport";
import Videos from "./pages/Videos";
import IsoAuditTracker from "./pages/IsoAuditTracker";
import ActivityLog from "./pages/ActivityLog";
import CountryRiskRegister from "./pages/CountryRiskRegister";
import EntityRegister from "./pages/EntityRegister";
import GeoIntelMap from "./pages/GeoIntelMap";
import PeriodicReviews from "./pages/PeriodicReviews";
import StakeholderPortalAdmin from "./pages/StakeholderPortalAdmin";
import StakeholderPortalView from "./pages/StakeholderPortalView";
import NotificationRules from "./pages/NotificationRules";
import LocationMonitor from "./pages/LocationMonitor";
import SubjectMonitoring from "./pages/SubjectMonitoring";
import GdprComplianceDashboard from "./pages/GdprComplianceDashboard";
import HoursCapacity from "./pages/HoursCapacity";
import AutomatedReports from "./pages/AutomatedReports";
import WorkspaceIntegrations from "./pages/WorkspaceIntegrations";
import ServiceRequests from "./pages/ServiceRequests";
import CaseStream from "./pages/CaseStream";
import SystemPresentation from "./pages/SystemPresentation";
import WorkspaceSharing from "./pages/WorkspaceSharing";
import UnifiedTraining from "./pages/UnifiedTraining";
import TrainingCentre from "./pages/TrainingCentre";
import RequesterPortal from "./pages/RequesterPortal";
import GdprBreachRegister from "./pages/GdprBreachRegister";
import IntelReportGenerator from "./pages/IntelReportGenerator";
import SystemHealth from "./pages/SystemHealth";
import HelpCentre from "./pages/HelpCentre";
import RequestStatus from "./pages/RequestStatus";
import SaasTenantAdmin from "./pages/SaasTenantAdmin";
import TenantOnboard from "./pages/TenantOnboard";
import Pricing from "./pages/Pricing";
import AiAnalysts from "./pages/AiAnalysts";
import AdminConsole from "./pages/AdminConsole";
import ComplianceHub from "./pages/ComplianceHub";
import IntelRegisters from "./pages/IntelRegisters";
import SavedSnapshots from "./pages/SavedSnapshots";
import TeamWorkload from "./pages/TeamWorkload";
import FinancialIntelligence from "./pages/FinancialIntelligence";
import GlobeIntel from "./pages/GlobeIntel";
import IntelCollectionPlan from "./pages/IntelCollectionPlan";
import CountryRiskAssessment from "./pages/CountryRiskAssessment";
import FinancialInvestigations from "./pages/FinancialInvestigations";
import SecurityLog from "./pages/SecurityLog";
import MonitoringSearches from "./pages/MonitoringSearches";
import MonitoringEscalation from "./pages/MonitoringEscalation";
import Onboarding from "./pages/Onboarding";
import IdentityGovernance from "./pages/IdentityGovernance";
import PiiRemoval from "./pages/PiiRemoval";
import PlatformDocs from "./pages/PlatformDocs";
import AnalystScheduleManager from "./pages/AnalystScheduleManager";
import AnalystCoverageReport from "./pages/AnalystCoverageReport";

function AuthenticatedApp() {
  return (
    <DashboardLayout>
      <Switch>
        {/* Hub — main analyst/manager dashboard */}
        <Route path={"/hub"} component={Hub} />
        <Route path={"/saved-snapshots"} component={SavedSnapshots} />
        <Route path={"/team-workload"} component={TeamWorkload} />
        <Route path={"/financial-intelligence"} component={FinancialIntelligence} />
        <Route path={"/globe-intel"} component={GlobeIntel} />
        <Route path={"/intel-collection-plan"} component={IntelCollectionPlan} />
        <Route path={"/country-risk-assessment"} component={CountryRiskAssessment} />
        <Route path={"/financial-investigations"} component={FinancialInvestigations} />
        {/* Legacy / redirect — keep "/" pointing to hub when authenticated (DashboardLayout handles redirect) */}
        <Route path={"/"} component={Hub} />
        <Route path={"/sop-bot"} component={SopBot} />
        <Route path={"/td-dashboard"} component={TdDashboard} />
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
        <Route path={"/cms/team"} component={CmsTeam} />
        <Route path={"/cms/analyst"} component={CmsAnalystPortal} />
        <Route path={"/cms/archive"} component={CmsArchive} />
        <Route path={"/cms/pto"} component={CmsPto} />
        <Route path={"/cms/som"} component={CmsSom} />
        <Route path={"/cms/admin"} component={CmsAdmin} />
        <Route path={"/cms/schedule"} component={CmsSchedule} />
        <Route path={"/razor"} component={Razor} />        <Route path={"/iso-audit"} component={IsoAuditTracker} />
        <Route path={"/monitoring-searches"} component={MonitoringSearches} />
        <Route path={"/monitoring-escalation"} component={MonitoringEscalation} />
        <Route path={"/onboarding"} component={Onboarding} />
        <Route path={"/identity-governance"} component={IdentityGovernance} />
        <Route path={"/platform-docs"} component={PlatformDocs} />
        <Route path={"/activity-log"} component={ActivityLog} />        <Route path={"/videos"} component={Videos} />
        {/* Hub pages */}
        <Route path={"/compliance"} component={ComplianceHub} />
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
        <Route path={"/workspace-integrations"} component={WorkspaceIntegrations} />
        <Route path={"/service-requests"} component={ServiceRequests} />
        <Route path={"/case-stream"} component={CaseStream} />        <Route path={"/saas-admin"} component={SaasTenantAdmin} />        <Route path={"/ai-analysts"} component={AiAnalysts} />
        <Route path={"/onboard"} component={TenantOnboard} />
        <Route path={"/training"} component={TrainingCentre} />
        <Route path={"/training/modules"} component={TrainingCentre} />
        <Route path={"/training/curriculum"} component={UnifiedTraining} />
        <Route path={"/training/tracks"} component={UnifiedTraining} />
        <Route path={"/training/videos"} component={UnifiedTraining} />
        <Route path={"/gdpr-breach"} component={GdprBreachRegister} />
        <Route path={"/pii-removal"} component={PiiRemoval} />
        <Route path={"/intel-report"} component={IntelReportGenerator} />
        <Route path={"/system-health"} component={SystemHealth} />
        <Route path={"/security-log"} component={SecurityLog} />
        <Route path={"/help"} component={HelpCentre} />
        <Route path={"/system-presentation"} component={SystemPresentation} />
        <Route path={"/workspace-sharing"} component={WorkspaceSharing} />
        <Route path={"/admin"} component={AdminConsole} />
        <Route path={"/analyst-schedules"} component={AnalystScheduleManager} />
        <Route path={"/analyst-coverage"} component={AnalystCoverageReport} />
        <Route path={"/404"} component={NotFound} />
        <Route component={NotFound} />
      </Switch>
    </DashboardLayout>
  );
}

function Router() {
  return (
    <Switch>
      {/* Public landing page — no auth required */}
        <Route path="/" component={SmartRoot} />
        <Route path="/demo" component={DemoMode} />
        <Route path="/how-it-works" component={HowItWorks} />
      {/* Requester portal — lightweight, separate from main dashboard */}
      <Route path={"/request-portal"} component={RequesterPortal} />
      {/* Stakeholder view — public token-based access */}
      <Route path={"/stakeholder-view/:token"} component={StakeholderPortalView} />
      {/* Public request status page — no login required */}
      <Route path={"/request-status"} component={RequestStatus} />
      {/* Public pricing page */}
      <Route path={"/pricing"} component={Pricing} />
      {/* Admin Console — rendered inside AuthenticatedApp with sidebar */}
      {/* Tenant onboarding wizard — public invite acceptance */}
      <Route path={"/onboard"} component={TenantOnboard} />
      {/* Self-hosted email+password login page */}
      <Route path={"/login"} component={LocalLogin} />
      <Route path={"/forgot-password"} component={ForgotPassword} />
      <Route path={"/reset-password"} component={ResetPassword} />
      <Route path={"/api-keys"} component={ApiKeys} />
      <Route path={"/deployment-settings"} component={DeploymentSettings} />
      {/* All authenticated routes */}
      <Route component={AuthenticatedApp} />
    </Switch>
  );
}

function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider defaultTheme="dark">
        <TooltipProvider>
          <Toaster />
          <Router />
        </TooltipProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}

export default App;
