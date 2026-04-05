/**
 * Team Operations Portal Workflow Configuration
 * Defines the workflow stages for each service type.
 * Used by both the backend (stage validation) and frontend (progress bar, Kanban).
 */

export interface WorkflowStage {
  id: string;
  label: string;
  description: string;
  color: string; // Tailwind color class for the badge
  order: number;
  isTerminal?: boolean; // true for Delivered / Closed
}

export interface WorkflowConfig {
  serviceType: string;
  label: string;
  stages: WorkflowStage[];
}

export const WORKFLOW_CONFIGS: Record<string, WorkflowConfig> = {
  ORP: {
    serviceType: "ORP",
    label: "Online Risk Profile",
    stages: [
      { id: "requested", label: "Requested", description: "Service request submitted and pending approval", color: "bg-slate-500", order: 1 },
      { id: "gdpr_confirmed", label: "GDPR Confirmed", description: "Lawful basis confirmed and documented", color: "bg-blue-500", order: 2 },
      { id: "assigned", label: "Assigned", description: "Analyst assigned and case created", color: "bg-indigo-500", order: 3 },
      { id: "research", label: "Research", description: "Open source research in progress", color: "bg-yellow-500", order: 4 },
      { id: "drafting", label: "Drafting", description: "Report being written and structured", color: "bg-orange-500", order: 5 },
      { id: "qc", label: "QC Review", description: "Quality control review by senior analyst or manager", color: "bg-purple-500", order: 6 },
      { id: "delivered", label: "Delivered", description: "Report delivered to requester", color: "bg-green-500", order: 7, isTerminal: true },
    ],
  },
  IR: {
    serviceType: "IR",
    label: "Investigation Report",
    stages: [
      { id: "requested", label: "Requested", description: "Service request submitted and pending approval", color: "bg-slate-500", order: 1 },
      { id: "gdpr_confirmed", label: "GDPR Confirmed", description: "Lawful basis confirmed and documented", color: "bg-blue-500", order: 2 },
      { id: "assigned", label: "Assigned", description: "Lead analyst assigned", color: "bg-indigo-500", order: 3 },
      { id: "scoping", label: "Scoping", description: "Investigation scope and objectives defined", color: "bg-cyan-500", order: 4 },
      { id: "research", label: "Research", description: "Deep investigation and evidence gathering", color: "bg-yellow-500", order: 5 },
      { id: "analysis", label: "Analysis", description: "Evidence analysis and findings synthesis", color: "bg-orange-500", order: 6 },
      { id: "drafting", label: "Drafting", description: "Investigation report being written", color: "bg-amber-500", order: 7 },
      { id: "qc", label: "QC Review", description: "Quality control and legal review", color: "bg-purple-500", order: 8 },
      { id: "delivered", label: "Delivered", description: "Report delivered to requester", color: "bg-green-500", order: 9, isTerminal: true },
    ],
  },
  DDRS: {
    serviceType: "DDRS",
    label: "Due Diligence Report",
    stages: [
      { id: "requested", label: "Requested", description: "Service request submitted and pending approval", color: "bg-slate-500", order: 1 },
      { id: "gdpr_confirmed", label: "GDPR Confirmed", description: "Lawful basis confirmed and documented", color: "bg-blue-500", order: 2 },
      { id: "assigned", label: "Assigned", description: "Analyst assigned and case created", color: "bg-indigo-500", order: 3 },
      { id: "research", label: "Research", description: "Due diligence research in progress", color: "bg-yellow-500", order: 4 },
      { id: "sanctions_check", label: "Sanctions Check", description: "OFAC/EU/UN sanctions screening completed", color: "bg-red-500", order: 5 },
      { id: "adverse_media", label: "Adverse Media", description: "Adverse media and PEP screening completed", color: "bg-orange-500", order: 6 },
      { id: "drafting", label: "Drafting", description: "Due diligence report being written", color: "bg-amber-500", order: 7 },
      { id: "qc", label: "QC Review", description: "Quality control review", color: "bg-purple-500", order: 8 },
      { id: "delivered", label: "Delivered", description: "Report delivered to requester", color: "bg-green-500", order: 9, isTerminal: true },
    ],
  },
  FinCrime: {
    serviceType: "FinCrime",
    label: "Financial Crime Investigation",
    stages: [
      { id: "requested", label: "Requested", description: "Service request submitted", color: "bg-slate-500", order: 1 },
      { id: "assigned", label: "Assigned", description: "FinCrime analyst assigned", color: "bg-indigo-500", order: 3 },
      { id: "transaction_analysis", label: "Transaction Analysis", description: "Financial transaction pattern analysis", color: "bg-yellow-500", order: 4 },
      { id: "entity_mapping", label: "Entity Mapping", description: "Corporate structure and beneficial ownership mapping", color: "bg-orange-500", order: 5 },
      { id: "sanctions_check", label: "Sanctions Check", description: "Multi-list sanctions screening", color: "bg-red-500", order: 6 },
      { id: "drafting", label: "Drafting", description: "FinCrime report being written", color: "bg-amber-500", order: 7 },
      { id: "qc", label: "QC Review", description: "Compliance and legal review", color: "bg-purple-500", order: 8 },
      { id: "delivered", label: "Delivered", description: "Report delivered", color: "bg-green-500", order: 9, isTerminal: true },
    ],
  },
  Crypto: {
    serviceType: "Crypto",
    label: "Crypto Investigation",
    stages: [
      { id: "requested", label: "Requested", description: "Service request submitted", color: "bg-slate-500", order: 1 },
      { id: "assigned", label: "Assigned", description: "Crypto analyst assigned", color: "bg-indigo-500", order: 2 },
      { id: "wallet_tracing", label: "Wallet Tracing", description: "On-chain wallet tracing and clustering", color: "bg-yellow-500", order: 3 },
      { id: "exchange_analysis", label: "Exchange Analysis", description: "Exchange identification and flow analysis", color: "bg-orange-500", order: 4 },
      { id: "risk_scoring", label: "Risk Scoring", description: "Transaction risk scoring and flagging", color: "bg-red-500", order: 5 },
      { id: "drafting", label: "Drafting", description: "Crypto investigation report being written", color: "bg-amber-500", order: 6 },
      { id: "qc", label: "QC Review", description: "Technical and compliance review", color: "bg-purple-500", order: 7 },
      { id: "delivered", label: "Delivered", description: "Report delivered", color: "bg-green-500", order: 8, isTerminal: true },
    ],
  },
  RA: {
    serviceType: "RA",
    label: "Risk Assessment",
    stages: [
      { id: "requested", label: "Requested", description: "Service request submitted", color: "bg-slate-500", order: 1 },
      { id: "assigned", label: "Assigned", description: "Analyst assigned", color: "bg-indigo-500", order: 2 },
      { id: "threat_assessment", label: "Threat Assessment", description: "Threat landscape and actor analysis", color: "bg-yellow-500", order: 3 },
      { id: "vulnerability_review", label: "Vulnerability Review", description: "Vulnerability and exposure review", color: "bg-orange-500", order: 4 },
      { id: "risk_matrix", label: "Risk Matrix", description: "Risk matrix and scoring completed", color: "bg-red-500", order: 5 },
      { id: "recommendations", label: "Recommendations", description: "Mitigation recommendations drafted", color: "bg-amber-500", order: 6 },
      { id: "qc", label: "QC Review", description: "Review and sign-off", color: "bg-purple-500", order: 7 },
      { id: "delivered", label: "Delivered", description: "Assessment delivered", color: "bg-green-500", order: 8, isTerminal: true },
    ],
  },
  Monitoring: {
    serviceType: "Monitoring",
    label: "Subject Monitoring",
    stages: [
      { id: "requested", label: "Requested", description: "Monitoring request submitted", color: "bg-slate-500", order: 1 },
      { id: "gdpr_confirmed", label: "GDPR Confirmed", description: "Lawful basis confirmed", color: "bg-blue-500", order: 2 },
      { id: "assigned", label: "Assigned", description: "Monitoring analyst assigned", color: "bg-indigo-500", order: 3 },
      { id: "search_setup", label: "Search Setup", description: "Monitoring searches configured and active", color: "bg-cyan-500", order: 4 },
      { id: "active_monitoring", label: "Active Monitoring", description: "Live monitoring in progress", color: "bg-yellow-500", order: 5 },
      { id: "alert_review", label: "Alert Review", description: "Alerts being reviewed and triaged", color: "bg-orange-500", order: 6 },
      { id: "escalation", label: "Escalated", description: "Alert escalated to RAZOR or client", color: "bg-red-500", order: 7 },
      { id: "closed", label: "Closed", description: "Monitoring period ended", color: "bg-green-500", order: 8, isTerminal: true },
    ],
  },
  LocationMonitor: {
    serviceType: "LocationMonitor",
    label: "Location / Incident Monitor",
    stages: [
      { id: "requested", label: "Requested", description: "Location monitoring request submitted", color: "bg-slate-500", order: 1 },
      { id: "assigned", label: "Assigned", description: "Analyst assigned", color: "bg-indigo-500", order: 2 },
      { id: "location_setup", label: "Location Setup", description: "Monitored locations and personnel configured", color: "bg-cyan-500", order: 3 },
      { id: "active", label: "Active", description: "Location monitoring live", color: "bg-yellow-500", order: 4 },
      { id: "alert", label: "Alert", description: "Proximity or incident alert triggered", color: "bg-red-500", order: 5 },
      { id: "closed", label: "Closed", description: "Monitoring period ended", color: "bg-green-500", order: 6, isTerminal: true },
    ],
  },
  GDPR: {
    serviceType: "GDPR",
    label: "GDPR DSAR / Erasure",
    stages: [
      { id: "received", label: "Received", description: "DSAR or erasure request received", color: "bg-slate-500", order: 1 },
      { id: "identity_verified", label: "Identity Verified", description: "Requester identity confirmed", color: "bg-blue-500", order: 2 },
      { id: "assigned", label: "Assigned", description: "DPO / privacy analyst assigned", color: "bg-indigo-500", order: 3 },
      { id: "data_search", label: "Data Search", description: "Searching all systems for subject data", color: "bg-yellow-500", order: 4 },
      { id: "review", label: "Review", description: "Data review and redaction in progress", color: "bg-orange-500", order: 5 },
      { id: "response_drafted", label: "Response Drafted", description: "Response package prepared", color: "bg-amber-500", order: 6 },
      { id: "delivered", label: "Delivered", description: "Response delivered within statutory deadline", color: "bg-green-500", order: 7, isTerminal: true },
    ],
  },
  AdHoc: {
    serviceType: "AdHoc",
    label: "Ad-Hoc Request",
    stages: [
      { id: "requested", label: "Requested", description: "Ad-hoc request submitted", color: "bg-slate-500", order: 1 },
      { id: "assigned", label: "Assigned", description: "Analyst assigned", color: "bg-indigo-500", order: 2 },
      { id: "in_progress", label: "In Progress", description: "Work in progress", color: "bg-yellow-500", order: 3 },
      { id: "review", label: "Review", description: "Output under review", color: "bg-purple-500", order: 4 },
      { id: "delivered", label: "Delivered", description: "Output delivered", color: "bg-green-500", order: 5, isTerminal: true },
    ],
  },
};

/**
 * Get the workflow config for a given service type.
 * Falls back to AdHoc if the service type is not found.
 */
export function getWorkflowConfig(serviceType: string | null | undefined): WorkflowConfig {
  if (!serviceType) return WORKFLOW_CONFIGS.AdHoc;
  return WORKFLOW_CONFIGS[serviceType] ?? WORKFLOW_CONFIGS.AdHoc;
}

/**
 * Get the first stage ID for a given service type.
 */
export function getInitialStage(serviceType: string | null | undefined): string {
  const config = getWorkflowConfig(serviceType);
  return config.stages[0]?.id ?? "requested";
}

/**
 * Get the next stage ID after the current one.
 * Returns null if already at the terminal stage.
 */
export function getNextStage(serviceType: string | null | undefined, currentStageId: string): string | null {
  const config = getWorkflowConfig(serviceType);
  const currentIndex = config.stages.findIndex(s => s.id === currentStageId);
  if (currentIndex === -1 || currentIndex >= config.stages.length - 1) return null;
  return config.stages[currentIndex + 1].id;
}

export const SERVICE_TYPE_OPTIONS = Object.entries(WORKFLOW_CONFIGS).map(([key, cfg]) => ({
  value: key,
  label: cfg.label,
}));
