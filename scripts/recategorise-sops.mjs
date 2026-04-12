import mysql from "mysql2/promise";

const conn = await mysql.createConnection(process.env.DATABASE_URL);

// ─── Category + toolKey assignments ─────────────────────────────────────────
// Format: [id, newCategory, newToolKey (null = keep existing)]
const updates = [
  // ═══ Currently "General" → move to proper categories ═══

  // → Administration
  [180001, "Administration", "admin_console"],
  [150002, "Administration", "bulk_upload"],
  [240004, "Administration", "domain_management"],
  [240012, "Administration", "mcp_security"],
  [240017, "Administration", "tenant_admin"],
  [180013, "Administration", "system_health"],
  [270022, "Administration", null], // already has job_monitor
  [270021, "Administration", null], // already has api_keys
  [180012, "Administration", "security_log"],

  // → AI & Automation
  [270001, "AI & Automation", null], // already has ai_assistant
  [270004, "AI & Automation", null], // already has agentic_pipeline
  [182002, "AI & Automation", "ai_governance"], // ai governance dashboard — fix id below
  [240002, "AI & Automation", null], // custom_dashboard already set

  // → Analyst Operations
  [210001, "Analyst Operations", null], // already has analyst_routines
  [150001, "Analyst Operations", "analyst_queue"],
  [180003, "Analyst Operations", "analyst_schedules"],
  [150005, "Analyst Operations", "review_workflow"],
  [150006, "Analyst Operations", "search_builder"],
  [90001, "Analyst Operations", "analyst_workflow"],
  [90002, "Analyst Operations", "manager_approval"],
  [240018, "Analyst Operations", null], // workflow_stages already set

  // → Compliance (move GDPR-related from General)
  [240006, "Compliance", null], // gdpr_compliance_gate already set
  [240007, "Compliance", null], // gdpr_compliance already set
  [180008, "Compliance", "identity_governance"],
  [240013, "Compliance", null], // regulatory_monitor already set

  // → Financial Investigations
  [180006, "Investigations", "financial_investigations"],

  // → Investigations
  [180007, "Investigations", "hr_investigations"],
  [150008, "Investigations", "supply_chain"],
  [210014, "Investigations", null], // video_review already set

  // → Intelligence
  [270008, "Intelligence", null], // country_risk already set
  [30014, "Intelligence", "country_risk_register"],
  [270009, "Intelligence", null], // entity_register already set
  [30015, "Intelligence", "entity_register_legacy"],
  [240005, "Intelligence", null], // entity_graph already set
  [180004, "Intelligence", "exec_intel"],
  [121001, "Intelligence", "exec_summary"], // exec summary — fix id below
  [210015, "Intelligence", null], // watchlist already set
  [240015, "Intelligence", null], // stream_view already set
  [240011, "Intelligence", null], // location_monitor already set

  // → KYC/AML
  [180009, "KYC/AML", "kyc_aml"],

  // → Monitoring (already a category, move related ones)
  [30016, "Monitoring", "notification_rules"],
  [30017, "Monitoring", "periodic_reviews"],

  // → Notifications & Communication
  [270010, "Notifications", null], // notifications already set

  // → Platform Overview
  [150007, "Platform Overview", "platform_overview"],
  [240008, "Platform Overview", null], // global_search already set

  // → Reports (move report-related)
  [60001, "Reports", "automated_report_builder"],
  [210016, "Reports", null], // recap already set

  // → Scorecard & Metrics
  [60003, "Team Management", "hours_capacity"],
  [210003, "Team Management", null], // hours already set
  [180014, "Team Management", "team_analytics"],
  [240010, "Team Management", null], // jml_tracker already set

  // → Service Management
  [60004, "Service Management", "service_request_portal"],
  [30018, "Service Management", "stakeholder_portal"],
  [240014, "Service Management", null], // requester_portal already set
  [270018, "Service Management", null], // service_requests already set

  // → Training & Development
  [210013, "Training & Development", null], // training_development already set
  [270016, "Training & Development", null], // lms already set
  [210017, "Training & Development", null], // writing_style already set

  // → Online Risk
  [180010, "Reports", "online_risk_profile"],

  // → Saved Snapshots
  [180011, "Intelligence", "saved_snapshots"],

  // → Workspace
  [60005, "Administration", "workspace_integrations"],

  // ═══ Fix items in OTHER categories that need toolKeys ═══

  // Analytics
  [29, "Scorecard", "scorecard_metrics_guide"],

  // Case Management
  [26, "Case Management", "case_intake_triage"],
  [30001, "Case Management", "case_management_system"],

  // Compliance
  [120006, "Compliance", "audit_frameworks"],
  [120003, "Compliance", "gdpr_dashboard"],
  [120005, "Compliance", "pii_removal"],

  // Detection & Monitoring
  [180016, "Detection & Monitoring", "detection_engine"],
  [180018, "Detection & Monitoring", "threat_intel_feed"],

  // ISO Compliance → merge into Compliance
  [240009, "Compliance", null], // iso_27009 already set
  [30002, "Compliance", "iso_audit_tracker"],

  // Investigations
  [180015, "Investigations", "background_investigations"],
  [25, "Investigations", "digital_forensics"],
  [180017, "Investigations", "osint_automation"],

  // Monitoring
  [30, "Monitoring", "monitoring_sources"],
  [30003, "Monitoring", "monitoring_searches"],

  // Operations → rename to better categories
  [120009, "Intelligence", "intel_hub_location"],
  [120008, "Intelligence", "intel_hub_overview"],
  [120010, "Intelligence", "intel_hub_alerts"],
  [32, "Team Management", "schedule_pto_guide"],

  // RAZOR → merge into Intelligence
  [27, "Intelligence", "razor_analyst_guide"],

  // Reports — add missing toolKeys
  [30005, "Reports", "crypto_report_legacy"],
  [30006, "Reports", "ddrs_legacy"],
  [31, "Reports", "ir_writing_standards"],
  [120012, "Reports", "monthly_report_pipeline"],
  [28, "Reports", "orp_guide"],
  [150004, "Reports", "report_template_engine"],
  [30011, "Reports", "reports_dashboard"],
  [120011, "Reports", "weekly_report_pipeline"],

  // SOP Bot
  [30013, "Training & Development", "sop_bot"],

  // Scorecard
  [150003, "Scorecard", "cost_scorecard"],
  [30012, "Scorecard", "scorecard_dashboard"],

  // RAZOR Intelligence → Intelligence
  [210006, "Intelligence", null], // razor already set
];

// ─── Execute updates ────────────────────────────────────────────────────────
let updated = 0;
let skipped = 0;

for (const [id, newCat, newToolKey] of updates) {
  try {
    if (newToolKey !== null) {
      await conn.execute(
        "UPDATE sops SET category = ?, toolKey = ? WHERE id = ? AND deletedAt IS NULL",
        [newCat, newToolKey, id]
      );
    } else {
      await conn.execute(
        "UPDATE sops SET category = ? WHERE id = ? AND deletedAt IS NULL",
        [newCat, id]
      );
    }
    const [rows] = await conn.execute("SELECT ROW_COUNT() as cnt");
    if (rows[0].cnt > 0) {
      updated++;
    } else {
      skipped++;
      console.log(`  SKIPPED: id=${id} (not found or already deleted)`);
    }
  } catch (err) {
    console.log(`  ERROR: id=${id} — ${err.message}`);
    skipped++;
  }
}

// ─── Handle the two IDs that need lookup (ai governance, exec summary) ──────
// ai governance dashboard (id 180002)
try {
  await conn.execute(
    "UPDATE sops SET category = 'AI & Automation', toolKey = 'ai_governance' WHERE id = 180002 AND deletedAt IS NULL"
  );
  const [r] = await conn.execute("SELECT ROW_COUNT() as cnt");
  if (r[0].cnt > 0) updated++;
} catch {}

// exec summary (id 180005)
try {
  await conn.execute(
    "UPDATE sops SET category = 'Intelligence', toolKey = 'exec_summary' WHERE id = 180005 AND deletedAt IS NULL"
  );
  const [r] = await conn.execute("SELECT ROW_COUNT() as cnt");
  if (r[0].cnt > 0) updated++;
} catch {}

// ─── Report ─────────────────────────────────────────────────────────────────
console.log(`\n=== RECATEGORISATION COMPLETE ===`);
console.log(`Updated: ${updated}`);
console.log(`Skipped: ${skipped}`);

const [cats] = await conn.execute(
  "SELECT category, COUNT(*) as cnt FROM sops WHERE deletedAt IS NULL GROUP BY category ORDER BY cnt DESC"
);
console.log(`\n=== CATEGORY DISTRIBUTION ===`);
cats.forEach(r => console.log(`  ${r.category}: ${r.cnt}`));

const [total] = await conn.execute("SELECT COUNT(*) as t FROM sops WHERE deletedAt IS NULL");
const [withTk] = await conn.execute("SELECT COUNT(*) as t FROM sops WHERE deletedAt IS NULL AND toolKey IS NOT NULL");
const [noTk] = await conn.execute("SELECT COUNT(*) as t FROM sops WHERE deletedAt IS NULL AND toolKey IS NULL");
console.log(`\nTotal: ${total[0].t}`);
console.log(`With toolKey: ${withTk[0].t}`);
console.log(`Without toolKey: ${noTk[0].t}`);

if (noTk[0].t > 0) {
  const [missing] = await conn.execute(
    "SELECT id, title, category FROM sops WHERE deletedAt IS NULL AND toolKey IS NULL ORDER BY category, title"
  );
  console.log(`\n=== STILL MISSING toolKey ===`);
  missing.forEach(r => console.log(`  [${r.id}] ${r.category}: ${r.title}`));
}

await conn.end();
console.log("\nDone.");
