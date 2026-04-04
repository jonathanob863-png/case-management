/**
 * seed-governance.mjs — Seeds demo data for MCA/RCSA Attestation and AI Governance modules
 * 
 * Table schemas (actual):
 *   attestation_cycles: id, title, type, status, startDate, endDate, description, framework, totalAssessments, completedAssessments, createdBy, createdAt, updatedAt
 *   control_assessments: id, cycleId, controlId, controlName, controlDescription, category, riskLevel, assessor, status, effectivenessRating, findings, remediationPlan, remediationDueDate, evidence, attestedBy, attestedAt, createdAt, updatedAt
 *   ai_model_registry: id, modelName, provider, version, status, approvedFor, riskTier, biasScore, lastAuditDate, notes, createdAt, updatedAt
 *   ai_usage_logs: id, userId, userName, model, feature, promptTokens, completionTokens, totalTokens, latencyMs, status, errorMessage, createdAt
 *   ai_bias_audits: id, modelId, auditType, auditDate, auditor, status, fairnessScore, biasDetected, biasCategories, findings, recommendations, remediationStatus, createdAt, updatedAt
 *   ai_incidents: id, modelId, incidentType, severity, status, title, description, impactAssessment, rootCause, correctiveAction, reportedBy, reportedAt, resolvedAt, resolvedBy, createdAt, updatedAt
 *   ai_policy_compliance: id, policyName, framework, category, requirement, status, assignee, evidence, dueDate, completedAt, notes, createdAt, updatedAt
 */
import mysql from "mysql2/promise";

const DATABASE_URL = process.env.DATABASE_URL;
if (!DATABASE_URL) { console.error("DATABASE_URL not set"); process.exit(1); }

async function main() {
  const pool = mysql.createPool({ uri: DATABASE_URL, connectionLimit: 5, decimalNumbers: true });
  const now = Date.now();
  const day = 86400000;

  // ─── MCA/RCSA Attestation Cycles ────────────────────────────────────────────
  console.log("[Seed] Creating attestation cycles...");
  const cycles = [
    { title: "Q1 2026 MCA Attestation", type: "MCA", status: "In Progress", start: now - 60 * day, end: now + 30 * day, desc: "Quarterly MCA attestation cycle covering all operational controls", framework: "MCA" },
    { title: "Annual RCSA 2026", type: "RCSA", status: "Draft", start: now - 10 * day, end: now + 90 * day, desc: "Annual risk and control self-assessment for all business units", framework: "RCSA" },
    { title: "Q4 2025 MCA Attestation", type: "MCA", status: "Completed", start: now - 180 * day, end: now - 90 * day, desc: "Q4 2025 MCA cycle — fully attested and reviewed", framework: "MCA" },
  ];

  for (const c of cycles) {
    await pool.execute(
      `INSERT INTO attestation_cycles (title, type, status, startDate, endDate, description, framework, totalAssessments, completedAssessments, createdBy, createdAt, updatedAt) VALUES (?, ?, ?, ?, ?, ?, ?, 0, 0, 'System', ?, ?)`,
      [c.title, c.type, c.status, c.start, c.end, c.desc, c.framework, now, now]
    );
  }

  // Get cycle IDs
  const [cycleRows] = await pool.query("SELECT id, title FROM attestation_cycles ORDER BY id DESC LIMIT 3");
  const cycleMap = {};
  for (const r of cycleRows) cycleMap[r.title] = r.id;

  // ─── Control Assessments for Q1 2026 MCA ────────────────────────────────────
  console.log("[Seed] Creating control assessments...");
  const controls = [
    { id: "CTL-001", name: "Transaction Monitoring Threshold Review", cat: "AML", risk: "High", desc: "Review and validate transaction monitoring thresholds" },
    { id: "CTL-002", name: "Sanctions Screening Accuracy", cat: "Sanctions", risk: "Critical", desc: "Validate sanctions screening hit rates and false positive management" },
    { id: "CTL-003", name: "KYC Documentation Completeness", cat: "KYC", risk: "High", desc: "Ensure all KYC documentation is complete and up to date" },
    { id: "CTL-004", name: "Suspicious Activity Report Timeliness", cat: "AML", risk: "High", desc: "Verify SAR filing meets regulatory deadlines" },
    { id: "CTL-005", name: "Customer Due Diligence Refresh", cat: "KYC", risk: "Medium", desc: "Periodic refresh of CDD for existing customers" },
    { id: "CTL-006", name: "PEP Screening Process", cat: "Sanctions", risk: "High", desc: "Validate PEP screening coverage and accuracy" },
    { id: "CTL-007", name: "Wire Transfer Monitoring", cat: "AML", risk: "Medium", desc: "Review wire transfer monitoring rules and alerts" },
    { id: "CTL-008", name: "Employee Training Completion", cat: "Training", risk: "Low", desc: "Verify all staff have completed required compliance training" },
    { id: "CTL-009", name: "Data Privacy Controls", cat: "GDPR", risk: "High", desc: "Assess data privacy controls against GDPR requirements" },
    { id: "CTL-010", name: "Incident Response Procedures", cat: "Operations", risk: "Medium", desc: "Test incident response procedures and escalation paths" },
    { id: "CTL-011", name: "Access Control Reviews", cat: "IT Security", risk: "High", desc: "Review system access controls and user permissions" },
    { id: "CTL-012", name: "Vendor Due Diligence", cat: "Third Party", risk: "Medium", desc: "Assess third-party vendor compliance and risk" },
  ];

  const q1Id = cycleMap["Q1 2026 MCA Attestation"];
  for (let i = 0; i < controls.length; i++) {
    const c = controls[i];
    const status = i < 4 ? "Submitted" : i < 7 ? "Reviewed" : "Pending";
    await pool.execute(
      `INSERT INTO control_assessments (cycleId, controlId, controlName, controlDescription, category, riskLevel, assessor, status, createdAt, updatedAt) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [q1Id, c.id, c.name, c.desc, c.cat, c.risk, "Analyst Team", status, now, now]
    );
  }

  // Update cycle totals
  await pool.execute("UPDATE attestation_cycles SET totalAssessments = 12, completedAssessments = 7 WHERE id = ?", [q1Id]);

  // ─── AI Model Registry ──────────────────────────────────────────────────────
  console.log("[Seed] Creating AI model registry...");
  const models = [
    { name: "GPT-4o", provider: "OpenAI", version: "2024-08-06", status: "Active", risk: "Medium", approved: "Case Analysis, Report Generation, SAR Drafting", notes: "Primary LLM for investigation support" },
    { name: "Claude 3.5 Sonnet", provider: "Anthropic", version: "2024-06-20", status: "Active", risk: "Medium", approved: "Document Analysis, Risk Assessment", notes: "Secondary LLM for document-heavy tasks" },
    { name: "GPT-4o-mini", provider: "OpenAI", version: "2024-07-18", status: "Active", risk: "Low", approved: "Summarisation, Classification, Tagging", notes: "Cost-effective model for routine tasks" },
    { name: "Whisper Large v3", provider: "OpenAI", version: "v3", status: "Active", risk: "Low", approved: "Audio Transcription", notes: "Speech-to-text for interview recordings" },
    { name: "DALL-E 3", provider: "OpenAI", version: "2024", status: "Under Review", risk: "Medium", approved: "Report Illustrations", notes: "Under review for compliance with evidence handling policies" },
    { name: "Custom NER Model", provider: "Internal", version: "1.2.0", status: "Active", risk: "High", approved: "Entity Extraction, PII Detection", notes: "Fine-tuned on financial crime data — requires quarterly bias audit" },
  ];

  for (const m of models) {
    await pool.execute(
      `INSERT INTO ai_model_registry (modelName, provider, version, status, approvedFor, riskTier, notes, createdAt, updatedAt) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [m.name, m.provider, m.version, m.status, m.approved, m.risk, m.notes, now, now]
    );
  }

  // ─── AI Usage Logs ──────────────────────────────────────────────────────────
  console.log("[Seed] Creating AI usage logs...");
  const features = ["Case Analysis", "SAR Generator", "Risk Assessment", "Report Generation", "Entity Extraction", "Document Summary"];
  const modelNames = ["gpt-4o", "gpt-4o-mini", "claude-3.5-sonnet"];
  for (let i = 0; i < 50; i++) {
    const feature = features[Math.floor(Math.random() * features.length)];
    const model = modelNames[Math.floor(Math.random() * modelNames.length)];
    const promptTokens = 200 + Math.floor(Math.random() * 2000);
    const completionTokens = 100 + Math.floor(Math.random() * 1500);
    const totalTokens = promptTokens + completionTokens;
    const latencyMs = 500 + Math.floor(Math.random() * 5000);
    const status = Math.random() > 0.05 ? "success" : "error";
    const createdAt = now - Math.floor(Math.random() * 30 * day);
    await pool.execute(
      `INSERT INTO ai_usage_logs (userId, userName, model, feature, promptTokens, completionTokens, totalTokens, latencyMs, status, createdAt) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      ["demo-user", "Demo Analyst", model, feature, promptTokens, completionTokens, totalTokens, latencyMs, status, createdAt]
    );
  }

  // ─── AI Bias Audits ─────────────────────────────────────────────────────────
  console.log("[Seed] Creating bias audits...");
  const [modelRows] = await pool.query("SELECT id, modelName FROM ai_model_registry ORDER BY id DESC LIMIT 6");
  // Reverse so index 0 = first inserted
  modelRows.reverse();
  const audits = [
    { modelIdx: 0, type: "Fairness Assessment", date: now - 30 * day, status: "Completed", score: 92.5, bias: 0, findings: "No significant bias detected across demographic groups", recs: "Continue quarterly monitoring" },
    { modelIdx: 0, type: "Data Quality Review", date: now + 15 * day, status: "Scheduled", score: null, bias: 0, findings: null, recs: null },
    { modelIdx: 5, type: "Bias Testing", date: now - 15 * day, status: "Completed", score: 78.3, bias: 1, findings: "Slight over-representation of certain entity types in training data", recs: "Rebalance training dataset; add synthetic samples for under-represented categories" },
    { modelIdx: 1, type: "Explainability Audit", date: now + 30 * day, status: "Scheduled", score: null, bias: 0, findings: null, recs: null },
    { modelIdx: 5, type: "Privacy Impact Assessment", date: now - 45 * day, status: "Completed", score: 88.0, bias: 0, findings: "PII handling compliant with GDPR requirements", recs: "Implement additional data minimisation for training pipeline" },
  ];

  for (const a of audits) {
    const modelId = modelRows[a.modelIdx]?.id;
    if (!modelId) continue;
    await pool.execute(
      `INSERT INTO ai_bias_audits (modelId, auditType, auditDate, auditor, status, fairnessScore, biasDetected, findings, recommendations, createdAt, updatedAt) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [modelId, a.type, a.date, "AI Ethics Committee", a.status, a.score, a.bias, a.findings, a.recs, now, now]
    );
  }

  // ─── AI Incidents ───────────────────────────────────────────────────────────
  console.log("[Seed] Creating AI incidents...");
  const incidents = [
    { modelIdx: 0, type: "Hallucination", sev: "Medium", status: "Resolved", title: "Incorrect entity linkage in SAR draft", desc: "GPT-4o incorrectly linked two unrelated entities in a SAR narrative", impact: "Draft required manual correction before submission", root: "Model hallucinated a connection based on similar names", corrective: "Added entity verification step in SAR workflow" },
    { modelIdx: 5, type: "Bias/Discrimination", sev: "High", status: "Open", title: "NER model under-detecting entities from certain regions", desc: "Custom NER model showing lower recall for Middle Eastern names", impact: "Potential missed entities in screening", root: null, corrective: null },
    { modelIdx: 0, type: "Data Leakage", sev: "Low", status: "Resolved", title: "PII included in model prompt logging", desc: "Customer PII was being logged in prompt telemetry", impact: "Low — logs were internal only and purged within 24 hours", root: "Logging configuration included full prompt text", corrective: "Implemented PII redaction in logging pipeline" },
  ];

  for (const inc of incidents) {
    const modelId = modelRows[inc.modelIdx]?.id;
    await pool.execute(
      `INSERT INTO ai_incidents (modelId, incidentType, severity, status, title, description, impactAssessment, rootCause, correctiveAction, reportedBy, reportedAt, resolvedAt, resolvedBy, createdAt, updatedAt) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [modelId || null, inc.type, inc.sev, inc.status, inc.title, inc.desc, inc.impact, inc.root, inc.corrective, "AI Ethics Committee", now - 20 * day, inc.status === "Resolved" ? now - 5 * day : null, inc.status === "Resolved" ? "AI Ethics Committee" : null, now, now]
    );
  }

  // ─── AI Policy Compliance ───────────────────────────────────────────────────
  console.log("[Seed] Creating policy compliance records...");
  const policies = [
    // EU AI Act
    { name: "Risk Classification", fw: "EU AI Act", cat: "Risk Management", req: "Classify all AI systems by risk tier (Unacceptable, High, Limited, Minimal)", status: "Compliant" },
    { name: "Transparency Requirements", fw: "EU AI Act", cat: "Transparency", req: "Ensure users are informed when interacting with AI systems", status: "In Progress" },
    { name: "Human Oversight", fw: "EU AI Act", cat: "Governance", req: "Implement human-in-the-loop for high-risk AI decisions", status: "Compliant" },
    { name: "Data Governance", fw: "EU AI Act", cat: "Data Quality", req: "Ensure training data is relevant, representative, and free of errors", status: "In Progress" },
    { name: "Technical Documentation", fw: "EU AI Act", cat: "Documentation", req: "Maintain comprehensive technical documentation for all high-risk AI systems", status: "Not Started" },
    // NIST AI RMF
    { name: "AI Risk Mapping", fw: "NIST AI RMF", cat: "Map", req: "Identify and document AI risks across all deployed models", status: "Compliant" },
    { name: "AI Risk Measurement", fw: "NIST AI RMF", cat: "Measure", req: "Quantify AI risks using standardised metrics and benchmarks", status: "In Progress" },
    { name: "AI Risk Management", fw: "NIST AI RMF", cat: "Manage", req: "Implement controls to mitigate identified AI risks", status: "In Progress" },
    { name: "AI Governance Structure", fw: "NIST AI RMF", cat: "Govern", req: "Establish governance structure with clear roles and responsibilities for AI oversight", status: "Compliant" },
    // Internal
    { name: "Model Approval Process", fw: "Internal", cat: "Governance", req: "All new AI models must be approved by the AI Ethics Committee before deployment", status: "Compliant" },
    { name: "Quarterly Bias Audits", fw: "Internal", cat: "Fairness", req: "Conduct bias audits on all high-risk models every quarter", status: "In Progress" },
    { name: "Incident Response SOP", fw: "Internal", cat: "Operations", req: "Follow the AI Incident Response SOP for all AI-related incidents", status: "Compliant" },
    { name: "Data Retention Policy", fw: "Internal", cat: "Data Management", req: "AI training data and logs must comply with data retention schedules", status: "Not Started" },
  ];

  for (const p of policies) {
    const completedAt = p.status === "Compliant" ? now - 10 * day : null;
    await pool.execute(
      `INSERT INTO ai_policy_compliance (policyName, framework, category, requirement, status, completedAt, createdAt, updatedAt) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [p.name, p.fw, p.cat, p.req, p.status, completedAt, now, now]
    );
  }

  console.log("[Seed] ✅ Governance seed data complete.");
  await pool.end();
}

main().catch(e => { console.error(e); process.exit(1); });
