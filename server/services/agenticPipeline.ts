import { invokeLLM } from "../_core/llm";
import { disciplinedLLM } from "./aiDiscipline";
import { cleanAiWriting } from "./aiWritingAudit";
import { getDb } from "../db";
import {
  orpProfiles,
  ddrsReports,
  irReports,
  raReports,
} from "../../drizzle/schema";
import { eq, and } from "drizzle-orm";

// ─── TYPES ──────────────────────────────────────────────────────────────────
export type ReportType = "ddrs" | "orp" | "ir" | "ra";

export interface PipelineStep {
  id: string;
  label: string;
  section: string;          // Human-readable section name
  dbField: string;          // Column to write into
  doneField?: string;       // Boolean completion flag column
  systemPrompt: string;
  dependsOn?: string[];     // Step IDs whose output feeds context
}

export interface PipelineResult {
  stepId: string;
  section: string;
  content: string;
  status: "complete" | "error";
  durationMs: number;
}

export interface PipelineRun {
  reportType: ReportType;
  reportId: number;
  steps: PipelineResult[];
  totalSteps: number;
  completedSteps: number;
  errorSteps: number;
  riskRating?: string;
  totalDurationMs: number;
}

// ─── STEP DEFINITIONS PER REPORT TYPE ───────────────────────────────────────

const ORP_STEPS: PipelineStep[] = [
  {
    id: "subject_notes",
    label: "Building Subject Profile",
    section: "Subject Notes & Background",
    dbField: "subjectNotes",
    doneField: "doneSubject",
    systemPrompt: `You are an executive protection intelligence analyst. Build a comprehensive subject profile covering: full name, known aliases, date of birth, nationality, current role and company, career history, public persona, and any notable affiliations. Identify gaps requiring further investigation.`,
  },
  {
    id: "address_notes",
    label: "Mapping Known Addresses",
    section: "Address & Location Intelligence",
    dbField: "addressNotes",
    doneField: "doneAddress",
    systemPrompt: `You are a location intelligence analyst. Based on the subject profile, document known residential addresses, business addresses, frequently visited locations, and any properties linked to the subject. Assess security implications of each location.`,
    dependsOn: ["subject_notes"],
  },
  {
    id: "social_media",
    label: "Analysing Social Media Footprint",
    section: "Social Media Analysis",
    dbField: "socialMediaNotes",
    doneField: "doneSocial",
    systemPrompt: `You are a social media intelligence analyst. Analyse the subject's digital footprint: active platforms, posting frequency, follower counts, engagement patterns, public statements, geotagged content, and any security concerns (oversharing location, travel plans, family details). Flag OPSEC vulnerabilities.`,
    dependsOn: ["subject_notes"],
  },
  {
    id: "media_negative",
    label: "Screening Adverse Media",
    section: "Media Screening & Adverse Coverage",
    dbField: "mediaNegative",
    doneField: "doneMedia",
    systemPrompt: `You are a media screening analyst. Conduct adverse media screening covering: negative press, litigation mentions, regulatory actions, controversies, protests, and reputational risks. Categorise findings by severity and recency. Include source types (mainstream, trade, social).`,
    dependsOn: ["subject_notes"],
  },
  {
    id: "family_notes",
    label: "Mapping Family & Associates",
    section: "Family & Associate Network",
    dbField: "familyNotes",
    doneField: "doneFamily",
    systemPrompt: `You are a network analysis specialist. Map the subject's family members, close associates, business partners, and any persons of interest in their network. Assess whether any associates pose security or reputational risks. Note any PEP connections.`,
    dependsOn: ["subject_notes", "social_media"],
  },
  {
    id: "cyber_notes",
    label: "Assessing Cyber Exposure",
    section: "Cyber & Digital Risk Assessment",
    dbField: "cyberNotes",
    doneField: "doneCyber",
    systemPrompt: `You are a cyber threat intelligence analyst. Assess the subject's cyber exposure: data breaches containing their information, dark web mentions, domain registrations, exposed credentials, phishing risk, and digital attack surface. Provide risk rating and mitigation recommendations.`,
    dependsOn: ["subject_notes", "social_media"],
  },
  {
    id: "recommendations",
    label: "Generating Recommendations",
    section: "Recommendations & Mitigations",
    dbField: "recommendations",
    doneField: "doneRecommendations",
    systemPrompt: `You are a senior executive protection manager. Based on all previous research, provide actionable recommendations: (1) Immediate security measures, (2) Digital hygiene improvements, (3) Travel security protocols, (4) Ongoing monitoring cadence, (5) PII removal priorities. Each recommendation should be specific and tied to a finding.`,
    dependsOn: ["subject_notes", "address_notes", "social_media", "media_negative", "family_notes", "cyber_notes"],
  },
  {
    id: "exec_summary",
    label: "Drafting Executive Summary",
    section: "Executive Summary",
    dbField: "execSummary",
    doneField: "doneExec",
    systemPrompt: `You are a senior intelligence director. Write a concise executive summary (3-4 paragraphs) covering: subject overview, key findings across all research areas, overall risk assessment, and recommended course of action. This should be readable by a non-specialist in under 2 minutes.`,
    dependsOn: ["subject_notes", "media_negative", "cyber_notes", "recommendations"],
  },
];

const DDRS_STEPS: PipelineStep[] = [
  {
    id: "corporate",
    label: "Researching Corporate Structure",
    section: "Corporate Structure & Ownership",
    dbField: "corporateNotes",
    doneField: "doneCorporate",
    systemPrompt: `You are a corporate intelligence analyst. Research the subject entity's corporate structure: parent companies, subsidiaries, beneficial ownership, nominee arrangements, registered agents, and jurisdictional complexity. Identify opacity or layering that warrants enhanced due diligence.`,
  },
  {
    id: "financial",
    label: "Analysing Financial Profile",
    section: "Financial Analysis",
    dbField: "financialNotes",
    doneField: "doneFinancial",
    systemPrompt: `You are a financial due diligence analyst. Analyse the subject's financial profile: revenue, assets, funding sources, banking relationships, financial statements, credit ratings, and any irregularities. Flag discrepancies between declared and apparent wealth.`,
    dependsOn: ["corporate"],
  },
  {
    id: "legal",
    label: "Reviewing Legal & Regulatory History",
    section: "Legal & Regulatory Review",
    dbField: "legalNotes",
    doneField: "doneLegal",
    systemPrompt: `You are a legal research analyst. Review the subject's legal history: litigation (civil and criminal), regulatory actions, fines, consent orders, debarments, and any ongoing proceedings. Cover multiple jurisdictions relevant to the subject's operations.`,
    dependsOn: ["corporate"],
  },
  {
    id: "reputational",
    label: "Assessing Reputational Risk",
    section: "Reputational Risk Assessment",
    dbField: "reputationalNotes",
    doneField: "doneReputational",
    systemPrompt: `You are a reputational risk analyst. Assess the subject's public reputation: media sentiment, brand perception, ESG controversies, stakeholder complaints, and social media discourse. Quantify reputational risk as Low/Medium/High with supporting evidence.`,
    dependsOn: ["corporate", "legal"],
  },
  {
    id: "sanctions",
    label: "Screening Sanctions & Watchlists",
    section: "Sanctions & Watchlist Screening",
    dbField: "sanctionsNotes",
    doneField: "doneSanctions",
    systemPrompt: `You are a sanctions compliance analyst. Screen the subject against: OFAC SDN, UN Security Council, EU Consolidated List, UK Sanctions List, FATF high-risk jurisdictions, and other relevant watchlists. Document any hits, near-matches, or jurisdictional exposure. Include screening methodology.`,
    dependsOn: ["corporate"],
  },
  {
    id: "adverse_media",
    label: "Screening Adverse Media",
    section: "Adverse Media Screening",
    dbField: "adverseMediaNotes",
    doneField: "doneAdverseMedia",
    systemPrompt: `You are an adverse media screening analyst. Conduct comprehensive media screening: negative press, investigative journalism, leaked documents, whistleblower allegations, and social media controversies. Categorise by theme (financial crime, corruption, human rights, environmental).`,
    dependsOn: ["corporate", "reputational"],
  },
  {
    id: "peps",
    label: "Checking PEP Status",
    section: "Politically Exposed Persons Check",
    dbField: "pepsNotes",
    doneField: "donePeps",
    systemPrompt: `You are a PEP screening specialist. Check whether the subject or its key individuals are Politically Exposed Persons: current or former government officials, state enterprise directors, senior political party officials, or their relatives and close associates. Document the PEP type, jurisdiction, and risk implications.`,
    dependsOn: ["corporate"],
  },
  {
    id: "cyber",
    label: "Assessing Cyber Exposure",
    section: "Cyber & Digital Risk",
    dbField: "cyberNotes",
    doneField: "doneCyber",
    systemPrompt: `You are a cyber threat intelligence analyst. Assess the subject's digital risk: domain security, data breaches, dark web exposure, infrastructure vulnerabilities, and any cyber incidents. Provide a cyber risk rating with recommendations.`,
    dependsOn: ["corporate"],
  },
  {
    id: "exec_summary",
    label: "Drafting Executive Summary",
    section: "Executive Summary",
    dbField: "execSummary",
    doneField: undefined,
    systemPrompt: `You are a senior due diligence director. Write a concise executive summary (3-4 paragraphs) synthesising all findings: subject overview, key risks identified, overall risk rating rationale, and recommended course of action (proceed/proceed with caution/decline/escalate).`,
    dependsOn: ["corporate", "financial", "legal", "reputational", "sanctions", "adverse_media", "peps", "cyber"],
  },
];

const IR_STEPS: PipelineStep[] = [
  {
    id: "basis",
    label: "Establishing Basis of Investigation",
    section: "Basis of Investigation",
    dbField: "basisOfInvestigation",
    doneField: undefined,
    systemPrompt: `You are a senior corporate investigator. Write the Basis of Investigation section: what triggered the investigation, the referral source, initial allegations or concerns, scope of the investigation, and the mandate. Be specific about dates, parties involved, and the regulatory or policy framework applicable.`,
  },
  {
    id: "summary",
    label: "Writing Investigation Summary",
    section: "Summary of Investigation",
    dbField: "summaryOfInvestigation",
    doneField: undefined,
    systemPrompt: `You are a senior investigator writing the main body of the investigation report. Cover: methodology used, interviews conducted, documents reviewed, digital evidence examined, timeline of events, and key observations. Structure chronologically and reference evidence items.`,
    dependsOn: ["basis"],
  },
  {
    id: "findings",
    label: "Documenting Findings",
    section: "Findings & Conclusions",
    dbField: "findings",
    doneField: undefined,
    systemPrompt: `You are a senior investigator writing the findings section. For each allegation or concern: state the finding (substantiated/unsubstantiated/inconclusive), the supporting evidence, witness statements, and your analytical reasoning. Be objective — present facts, not opinions. Conclude with overall findings and their implications.`,
    dependsOn: ["basis", "summary"],
  },
];

const RA_TRA_STEPS: PipelineStep[] = [
  {
    id: "country_overview",
    label: "Analysing Country Overview",
    section: "Country Overview",
    dbField: "countryOverview",
    doneField: "doneCountry",
    systemPrompt: `You are a geopolitical risk analyst. Write a country overview covering: political system, current government, economic indicators, demographics, recent political developments, and any ongoing crises. Focus on factors relevant to travel and operational security.`,
  },
  {
    id: "security_environment",
    label: "Assessing Security Environment",
    section: "Security Environment",
    dbField: "securityEnvironment",
    doneField: "doneSecurity",
    systemPrompt: `You are a security risk analyst. Assess the overall security environment: law enforcement capability, private security landscape, emergency services, rule of law index, and general safety for international travellers. Include recent security incidents.`,
    dependsOn: ["country_overview"],
  },
  {
    id: "terrorism",
    label: "Evaluating Terrorism Threat",
    section: "Terrorism & Extremism",
    dbField: "terrorismNotes",
    doneField: "doneTerrorism",
    systemPrompt: `You are a counter-terrorism analyst. Assess the terrorism threat: active groups, recent attacks, threat level, targeting patterns (soft targets, transport, hotels, business districts), and any specific threats to the travel location. Include government travel advisories.`,
    dependsOn: ["country_overview"],
  },
  {
    id: "crime",
    label: "Assessing Crime Risk",
    section: "Crime Assessment",
    dbField: "crimeNotes",
    doneField: "doneCrime",
    systemPrompt: `You are a crime risk analyst. Assess crime risks: violent crime rates, property crime, kidnap-for-ransom, express kidnapping, carjacking, scams targeting foreigners, and organised crime presence. Provide area-specific risk levels where possible.`,
    dependsOn: ["country_overview"],
  },
  {
    id: "civil_unrest",
    label: "Evaluating Civil Unrest",
    section: "Civil Unrest & Political Instability",
    dbField: "civilUnrestNotes",
    doneField: "doneCivilUnrest",
    systemPrompt: `You are a political risk analyst. Assess civil unrest risks: protest movements, strike activity, election-related tensions, ethnic/sectarian tensions, and any planned demonstrations. Include historical patterns and current triggers.`,
    dependsOn: ["country_overview"],
  },
  {
    id: "health",
    label: "Assessing Health Risks",
    section: "Health & Medical",
    dbField: "healthNotes",
    doneField: "doneHealth",
    systemPrompt: `You are a travel health risk analyst. Assess health risks: endemic diseases, vaccination requirements, healthcare quality, hospital locations, medical evacuation capability, food and water safety, and any current outbreaks. Include COVID-19 or pandemic-related restrictions if applicable.`,
    dependsOn: ["country_overview"],
  },
  {
    id: "natural_disaster",
    label: "Evaluating Natural Disaster Risk",
    section: "Natural Disasters & Climate",
    dbField: "naturalDisasterNotes",
    doneField: "doneNaturalDisaster",
    systemPrompt: `You are a natural hazard analyst. Assess natural disaster risks: seismic activity, flooding, tropical storms/cyclones, volcanic activity, extreme weather, and seasonal patterns. Include early warning systems and emergency response capability.`,
    dependsOn: ["country_overview"],
  },
  {
    id: "transport",
    label: "Assessing Transport Safety",
    section: "Transport & Infrastructure",
    dbField: "transportNotes",
    doneField: "doneTransport",
    systemPrompt: `You are a transport security analyst. Assess transport risks: road safety, public transport reliability, airport security, taxi safety, ride-hailing availability, and infrastructure quality. Include specific routes and known danger areas.`,
    dependsOn: ["country_overview"],
  },
  {
    id: "recommendations",
    label: "Generating Recommendations",
    section: "Recommendations",
    dbField: "recommendations",
    doneField: "doneRecommendations",
    systemPrompt: `You are a senior travel risk manager. Based on all assessments, provide specific travel recommendations: (1) Pre-travel preparation, (2) In-country security measures, (3) Communication protocols, (4) Emergency procedures, (5) Areas to avoid, (6) Recommended security posture. Assign an overall risk rating (Low/Medium/High/Critical).`,
    dependsOn: ["country_overview", "security_environment", "terrorism", "crime", "civil_unrest", "health", "natural_disaster", "transport"],
  },
  {
    id: "exec_summary",
    label: "Drafting Executive Summary",
    section: "Executive Summary",
    dbField: "execSummary",
    doneField: "doneExec",
    systemPrompt: `You are a senior security director. Write a concise executive summary (3-4 paragraphs): destination overview, key risks, overall risk rating, and go/no-go recommendation with conditions. This should be readable by an executive in under 2 minutes.`,
    dependsOn: ["country_overview", "terrorism", "crime", "recommendations"],
  },
];

// ─── STEP REGISTRY ──────────────────────────────────────────────────────────
const STEP_REGISTRY: Record<ReportType, PipelineStep[]> = {
  orp: ORP_STEPS,
  ddrs: DDRS_STEPS,
  ir: IR_STEPS,
  ra: RA_TRA_STEPS,
};

export function getStepsForType(reportType: ReportType): PipelineStep[] {
  return STEP_REGISTRY[reportType] ?? [];
}

// ─── PIPELINE EXECUTOR ──────────────────────────────────────────────────────

async function runSingleStep(
  step: PipelineStep,
  reportType: ReportType,
  contextData: string,
  previousResults: Record<string, string>,
): Promise<string> {
  // Build dependency context
  let depContext = "";
  if (step.dependsOn?.length) {
    depContext = step.dependsOn
      .filter((id) => previousResults[id])
      .map((id) => {
        const depStep = STEP_REGISTRY[reportType].find((s) => s.id === id);
        return `### ${depStep?.section ?? id}\n${previousResults[id]}`;
      })
      .join("\n\n");
  }

  try {
    const result = await disciplinedLLM({
      feature: `report_${reportType}_${step.id}`,
      systemContext: step.systemPrompt,
      userPrompt: `${contextData}${depContext ? `\n\nPrevious Research:\n${depContext}` : ""}\n\nWrite 2-4 detailed paragraphs for the "${step.section}" section. Be specific where data allows, and clearly flag gaps where more investigation is needed.`,
    });
    return result.content;
  } catch {
    // Fallback to raw invokeLLM if discipline wrapper fails
    const resp = await invokeLLM({
      messages: [
        { role: "system", content: step.systemPrompt },
        {
          role: "user",
          content: `${contextData}${depContext ? `\n\nPrevious Research:\n${depContext}` : ""}\n\nWrite 2-4 detailed paragraphs for the "${step.section}" section. Be specific where data allows, and clearly flag gaps where more investigation is needed.`,
        },
      ],
    });
    return String(resp?.choices?.[0]?.message?.content ?? "Unable to generate content for this section.");
  }
}

async function determineRiskRating(
  reportType: ReportType,
  contextData: string,
  results: Record<string, string>,
): Promise<string> {
  const findingsText = Object.values(results).join("\n\n");
  try {
    const result = await disciplinedLLM({
      feature: `report_${reportType}_risk_rating`,
      systemContext: `You are a risk assessor. Based on the ${reportType.toUpperCase()} investigation findings, respond with ONLY one word: Low, Medium, High, or Critical.`,
      userPrompt: `Context: ${contextData}\n\nFindings:\n${findingsText}`,
    });
    // Extract just the risk word from disciplined output
    const text = result.content.trim();
    const valid = ["Low", "Medium", "High", "Critical"];
    const match = valid.find(v => text.includes(v));
    return match ?? "Medium";
  } catch {
    const resp = await invokeLLM({
      messages: [
        {
          role: "system",
          content: `You are a risk assessor. Based on the ${reportType.toUpperCase()} investigation findings, respond with ONLY one word: Low, Medium, High, or Critical.`,
        },
        { role: "user", content: `Context: ${contextData}\n\nFindings:\n${findingsText}` },
      ],
    });
    const text = String(resp?.choices?.[0]?.message?.content ?? "Medium").trim();
    const valid = ["Low", "Medium", "High", "Critical"];
    return valid.includes(text) ? text : "Medium";
  }
}

// Build context string from report data
function buildContext(reportType: ReportType, report: Record<string, any>): string {
  switch (reportType) {
    case "orp":
      return `Subject: ${report.subjectName}\nTitle/Company: ${report.titleCompany ?? "N/A"}\nCase Ref: ${report.caseRef ?? "N/A"}\nRisk Category: ${report.riskCategory ?? "UNASSESSED"}\nMedia Profile: ${report.mediaProfileLevel ?? "Low"}\nAnalyst: ${report.analyst ?? "Unassigned"}`;
    case "ddrs":
      return `Subject: ${report.subjectName}\nDDRS Type: ${report.ddrsType}\nReport Type: ${report.reportType ?? "Standard"}\nCompany: ${report.company ?? "N/A"}\nRegion: ${report.region ?? "N/A"}\nCase Ref: ${report.caseRef ?? "N/A"}\nAnalyst: ${report.analyst ?? "Unassigned"}`;
    case "ir":
      return `Case: ${report.caseName}\nIncident Date: ${report.incidentDate ?? "N/A"}\nBusiness Unit: ${report.businessUnit ?? "N/A"}\nLocation: ${report.incidentLocation ?? "N/A"}\nInvestigator: ${report.investigator ?? "Unassigned"}\nCategory: ${report.category ?? "N/A"}\nSubcategory: ${report.subcategory ?? "N/A"}\nCase Reference: ${report.caseRef ?? "N/A"}`;
    case "ra":
      return `Report Type: ${report.reportType ?? "TRA"}\nLocation: ${report.location ?? report.venue ?? "N/A"}\nCountry: ${report.country ?? "N/A"}\nEvent: ${report.eventName ?? "N/A"}\nEvent Date: ${report.eventDate ?? "N/A"}\nAs Of: ${report.asOfDate ?? new Date().toISOString().slice(0, 10)}\nAnalyst: ${report.analyst ?? "Unassigned"}`;
    default:
      return JSON.stringify(report).slice(0, 2000);
  }
}

// ─── MAIN PIPELINE RUNNER ───────────────────────────────────────────────────

export async function runPipeline(
  reportType: ReportType,
  reportId: number,
  tenantId: number = 1,
  onStepComplete?: (step: PipelineResult) => void,
): Promise<PipelineRun> {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");

  const steps = getStepsForType(reportType);
  if (!steps.length) throw new Error(`No pipeline steps defined for report type: ${reportType}`);

  // Fetch the report
  const tableMap = { orp: orpProfiles, ddrs: ddrsReports, ir: irReports, ra: raReports };
  const table = tableMap[reportType];
  const rows = await db.select().from(table).where(
    and(eq(table.id, reportId), eq(table.tenantId, tenantId))
  ).limit(1);
  if (!rows.length) throw new Error(`Report ${reportType}#${reportId} not found`);
  const report = rows[0] as Record<string, any>;

  const contextData = buildContext(reportType, report);
  const results: Record<string, string> = {};
  const stepResults: PipelineResult[] = [];
  const pipelineStart = Date.now();

  // Run steps sequentially
  for (const step of steps) {
    const stepStart = Date.now();
    try {
      const rawContent = await runSingleStep(step, reportType, contextData, results);
      // Post-process: remove AI writing patterns
      const content = await cleanAiWriting(rawContent, "technical-blog");
      results[step.id] = content;
      const result: PipelineResult = {
        stepId: step.id,
        section: step.section,
        content,
        status: "complete",
        durationMs: Date.now() - stepStart,
      };
      stepResults.push(result);
      onStepComplete?.(result);

      // Write to DB immediately after each step
      const updateData: Record<string, any> = { [step.dbField]: content };
      if (step.doneField) updateData[step.doneField] = true;
      await db.update(table).set(updateData).where(
        and(eq(table.id, reportId), eq(table.tenantId, tenantId))
      );
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : "Unknown error";
      results[step.id] = `Error: ${errMsg}`;
      const result: PipelineResult = {
        stepId: step.id,
        section: step.section,
        content: `Error generating this section: ${errMsg}`,
        status: "error",
        durationMs: Date.now() - stepStart,
      };
      stepResults.push(result);
      onStepComplete?.(result);
    }
  }

  // Determine risk rating (for types that have it)
  let riskRating: string | undefined;
  if (reportType !== "ir") {
    riskRating = await determineRiskRating(reportType, contextData, results);
    const ratingField = reportType === "orp" ? "riskCategory" : "riskRating";
    const ratingValue = reportType === "orp"
      ? riskRating.toUpperCase()
      : riskRating;
    await db.update(table).set({
      [ratingField]: ratingValue,
      workflowStatus: "sme_review",
    } as any).where(
      and(eq(table.id, reportId), eq(table.tenantId, tenantId))
    );
  } else {
    // IR: advance workflow
    await db.update(table).set({ workflowStatus: "sme_review_1" } as any).where(
      and(eq(table.id, reportId), eq(table.tenantId, tenantId))
    );
  }

  return {
    reportType,
    reportId,
    steps: stepResults,
    totalSteps: steps.length,
    completedSteps: stepResults.filter((s) => s.status === "complete").length,
    errorSteps: stepResults.filter((s) => s.status === "error").length,
    riskRating,
    totalDurationMs: Date.now() - pipelineStart,
  };
}
