import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/NotFound";
import { Route, Switch } from "wouter";
import ErrorBoundary from "./components/ErrorBoundary";
import DashboardLayout from "./components/DashboardLayout";
import { ThemeProvider } from "./contexts/ThemeContext";
import Hub from "./pages/Hub";
import SopBot from "./pages/SopBot";
import MonitoringSearches from "./pages/MonitoringSearches";
import MonitoringEscalation from "./pages/MonitoringEscalation";
import TdDashboard from "./pages/TdDashboard";
import Onboarding from "./pages/Onboarding";
import Reports from "./pages/Reports";
import Cases from "./pages/Cases";
import Scorecard from "./pages/Scorecard";

function Router() {
  return (
    <DashboardLayout>
      <Switch>
        <Route path={"/"} component={Hub} />
        <Route path={"/sop-bot"} component={SopBot} />
        <Route path={"/monitoring-searches"} component={MonitoringSearches} />
        <Route path={"/monitoring-escalation"} component={MonitoringEscalation} />
        <Route path={"/td-dashboard"} component={TdDashboard} />
        <Route path={"/onboarding"} component={Onboarding} />
        <Route path={"/reports"} component={Reports} />
        <Route path={"/cases"} component={Cases} />
        <Route path={"/scorecard"} component={Scorecard} />
        <Route path={"/404"} component={NotFound} />
        <Route component={NotFound} />
      </Switch>
    </DashboardLayout>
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
