import mysql from "mysql2/promise";

const conn = await mysql.createConnection(process.env.DATABASE_URL);

// Map of SOP id -> { category, toolKey }
// Only set fields that need changing (null = keep current)
const FIXES = {
  // === Currently "General" with no toolKey ===
  180001: { category: "Administration", toolKey: "admin_console" },
  150001: { category: "Analyst Operations", toolKey: "analyst_queue" },
  180003: { category: "Analyst Operations", toolKey: "analyst_schedules" },
  60001:  { category: "Reports", toolKey: "automated_report_builder" },
  150002: { category: "Administration", toolKey: "bulk_upload" },
  30014:  { category: "Intelligence", toolKey: "country_risk_register" },
  30015:  { category: "Intelligence", toolKey: "entity_register" },
  180004: { category: "Intelligence", toolKey: "exec_intel" },
  180006: { category: "Investigations", toolKey: "financial_investigations" },
  180007: { category: "Investigations", toolKey: "hr_investigations" },
  60003:  { category: "Team Management", toolKey: "hours_capacity" },
  180008: { category: "Compliance", toolKey: "identity_governance" },
  30016:  { category: "Administration", toolKey: "notification_rules" },
  30017:  { category: "Monitoring", toolKey: "periodic_reviews" },
  150004: { category: "Reports", toolKey: "report_template_engine" },
  150005: { category: "Analyst Operations", toolKey: "review_workflow" },
  180011: { category: "Intelligence", toolKey: "saved_snapshots" },
  150006: { category: "Analyst Operations", toolKey: "search_builder" },
  180012: { category: "Administration", toolKey: "security_log" },
  60004:  { category: "Service Management", toolKey: "service_request_portal" },
  30018:  { category: "Service Management", toolKey: "stakeholder_portal" },
  150008: { category: "Investigations", toolKey: "supply_chain" },
  180013: { category: "Administration", toolKey: "system_health" },
  180014: { category: "Team Management", toolKey: "team_analytics" },
  180018: { category: "Monitoring", toolKey: "threat_intel_feed" },
  90001:  { category: "Analyst Operations", toolKey: "analyst_workflow" },
  90002:  { category: "Analyst Operations", toolKey: "manager_approval" },
  150007: { category: "Administration", toolKey: "platform_overview" },
  60005:  { category: "Administration", toolKey: "workspace_integrations" },
  180002: { category: "AI & Automation", toolKey: "ai_governance" },
  180005: { category: "Intelligence", toolKey: "exec_summary" },
  180009: { category: "Compliance", toolKey: "kyc_aml" },
  180010: { category: "Reports", toolKey: "online_risk_profile" },
  180016: { category: "Monitoring", toolKey: "detection_engine" },
  180017: { category: "Investigations", toolKey: "osint_automation" },

  // === "General" WITH toolKey (just need category fix) ===
  210001: { category: "Analyst Operations", toolKey: null },  // analyst_routines — keep toolKey
  240002: { category: "AI & Automation", toolKey: null },      // custom_dashboard
  240003: { category: "Compliance", toolKey: null },            // data_classification
  240004: { category: "Administration", toolKey: null },        // domain_management
  240005: { category: "Intelligence", toolKey: null },          // entity_graph
  240006: { category: "Compliance", toolKey: null },            // gdpr_compliance_gate
  240007: { category: "Compliance", toolKey: null },            // gdpr_compliance
  240008: { category: "Administration", toolKey: null },        // global_search
  210003: { category: "Team Management", toolKey: null },       // hours
  240010: { category: "Team Management", toolKey: null },       // jml_tracker
  240011: { category: "Intelligence", toolKey: null },          // location_monitor
  240012: { category: "Administration", toolKey: null },        // mcp_security
  240013: { category: "Compliance", toolKey: null },            // regulatory_monitor
  240014: { category: "Service Management", toolKey: null },    // requester_portal
  240015: { category: "Intelligence", toolKey: null },          // stream_view
  240017: { category: "Administration", toolKey: null },        // tenant_admin
  210013: { category: "Training & Development", toolKey: null },// training_development
  210014: { category: "Reports", toolKey: null },               // video_review
  210015: { category: "Intelligence", toolKey: null },          // watchlist
  210016: { category: "Reports", toolKey: null },               // recap
  240018: { category: "Analyst Operations", toolKey: null },    // workflow_stages
  210017: { category: "Training & Development", toolKey: null },// writing_style

  // === Non-General with missing toolKey ===
  30001:  { category: null, toolKey: "case_management_system" },  // Case Management
  150003: { category: null, toolKey: "cost_scorecard" },          // Scorecard
  30005:  { category: null, toolKey: "crypto_report" },           // Reports
  30006:  { category: null, toolKey: "ddrs_individual" },         // Reports — main DDRS SOP
  30002:  { category: "Compliance", toolKey: "iso_audit_tracker" }, // ISO → Compliance
  30003:  { category: null, toolKey: "monitoring_searches" },     // Monitoring
  30011:  { category: null, toolKey: "reports_dashboard" },       // Reports
  30012:  { category: "Team Management", toolKey: "scorecard_dashboard" }, // Scorecard → Team Mgmt
  30013:  { category: "AI & Automation", toolKey: "sop_bot" },    // SOP Bot → AI
  180015: { category: null, toolKey: "background_investigations" }, // Investigations
};

let updated = 0;
for (const [id, fix] of Object.entries(FIXES)) {
  const sets = [];
  const vals = [];
  if (fix.category) {
    sets.push("category = ?");
    vals.push(fix.category);
  }
  if (fix.toolKey) {
    sets.push("toolKey = ?");
    vals.push(fix.toolKey);
  }
  if (sets.length === 0) {
    // Only category fix for items that already have toolKey
    // We need to handle the "General with toolKey" case
    // These have toolKey: null in our map meaning "keep existing"
    // But we still need to update category
    continue;
  }
  vals.push(Number(id));
  await conn.execute(`UPDATE sops SET ${sets.join(", ")} WHERE id = ?`, vals);
  updated++;
}

// Handle the "General with toolKey" items separately — only update category
const categoryOnlyFixes = Object.entries(FIXES).filter(([_, fix]) => fix.toolKey === null && fix.category !== null);
for (const [id, fix] of categoryOnlyFixes) {
  await conn.execute("UPDATE sops SET category = ? WHERE id = ?", [fix.category, Number(id)]);
  updated++;
}

console.log(`Updated ${updated} SOPs`);

// Verify
const [cats] = await conn.execute("SELECT category, COUNT(*) as cnt FROM sops WHERE deletedAt IS NULL GROUP BY category ORDER BY cnt DESC");
console.log("\n=== FINAL CATEGORY DISTRIBUTION ===");
let total = 0;
cats.forEach(r => { console.log(`  ${r.category}: ${r.cnt}`); total += r.cnt; });
console.log(`  TOTAL: ${total}`);

const [nullTk] = await conn.execute("SELECT COUNT(*) as cnt FROM sops WHERE deletedAt IS NULL AND toolKey IS NULL");
const [nullCat] = await conn.execute("SELECT COUNT(*) as cnt FROM sops WHERE deletedAt IS NULL AND category = 'General'");
console.log(`\n  Still in General: ${nullCat[0].cnt}`);
console.log(`  Missing toolKey: ${nullTk[0].cnt}`);

// Show any remaining issues
if (nullTk[0].cnt > 0) {
  const [remaining] = await conn.execute("SELECT id, title, category FROM sops WHERE deletedAt IS NULL AND toolKey IS NULL");
  console.log("\n  === STILL MISSING TOOLKEY ===");
  remaining.forEach(r => console.log(`    ${r.id}: ${r.title} (${r.category})`));
}
if (nullCat[0].cnt > 0) {
  const [remaining] = await conn.execute("SELECT id, title, toolKey FROM sops WHERE deletedAt IS NULL AND category = 'General'");
  console.log("\n  === STILL IN GENERAL ===");
  remaining.forEach(r => console.log(`    ${r.id}: ${r.title} (${r.toolKey})`));
}

await conn.end();
console.log("\nDone.");
