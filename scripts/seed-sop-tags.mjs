/**
 * SOP Tag Seeding Script — April 28, 2026
 * Seeds real keyword tags for SOPs 30001+ (and other ranges) that only had
 * section headings as tags. Preserves version history via sop_versions table.
 */
import "dotenv/config";
import mysql from "mysql2/promise";

const conn = await mysql.createConnection(process.env.DATABASE_URL);

// Reuse the proven updateSop helper from update-sops.mjs
async function updateSop(id, updates) {
  const [rows] = await conn.execute("SELECT * FROM sops WHERE id = ?", [id]);
  if (!rows.length) { console.log(`  SKIP: SOP ${id} not found`); return; }
  const old = rows[0];
  // Snapshot current version
  await conn.execute(
    `INSERT INTO sop_versions (sop_id, version, title, content, tags, drive_url, owner, edited_by_id, edited_by_name, change_note, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [id, old.version, old.title, old.content, old.tags, old.driveUrl, old.owner, 1, "Platform Engineering", updates.changeNote || "Keyword tag enrichment — April 2026", Date.now()]
  );
  const sets = [];
  const vals = [];
  if (updates.tags) { sets.push("tags = ?"); vals.push(updates.tags); }
  sets.push("updatedAt = NOW()");
  vals.push(id);
  await conn.execute(`UPDATE sops SET ${sets.join(", ")} WHERE id = ?`, vals);
  console.log(`  TAGGED: [${id}] ${old.title}`);
}

console.log("\n=== SEEDING KEYWORD TAGS FOR SOPs ===\n");

// ═══════════════════════════════════════════════════════════════════════════════
// 30001–30018 RANGE — Original SOP Library
// ═══════════════════════════════════════════════════════════════════════════════

await updateSop(30001, {
  tags: "case management,cms,cases,workflow,sla,tracking,assignment,status,priority",
  changeNote: "Keyword tag enrichment — replacing section headings with searchable keywords"
});

await updateSop(30002, {
  tags: "ISO 27001,compliance,audit,controls,information security,risk management,certification,ISMS",
  changeNote: "Keyword tag enrichment"
});

await updateSop(30003, {
  tags: "monitoring,alerts,boolean search,hit classification,escalation,daily routine,scrub cycle",
  changeNote: "Keyword tag enrichment"
});

await updateSop(30005, {
  tags: "due diligence,DDRS,corporate structure,sanctions,PEP,adverse media,risk assessment,entity",
  changeNote: "Keyword tag enrichment"
});

await updateSop(30006, {
  tags: "report writing,analytical standards,structure,executive summary,formatting,language,clarity",
  changeNote: "Keyword tag enrichment"
});

await updateSop(30007, {
  tags: "financial crime,FCR,money laundering,fraud,typologies,red flags,investigation,AML,sanctions",
  changeNote: "Keyword tag enrichment"
});

await updateSop(30008, {
  tags: "investigation report,IR,evidence,findings,scope,methodology,recommendations,forensics",
  changeNote: "Keyword tag enrichment"
});

await updateSop(30009, {
  tags: "online risk profile,ORP,social media,digital footprint,OSINT,open source,web presence,reputation",
  changeNote: "Keyword tag enrichment"
});

await updateSop(30010, {
  tags: "risk assessment,RA,threat identification,likelihood,impact,controls,mitigation,risk matrix",
  changeNote: "Keyword tag enrichment"
});

await updateSop(30011, {
  tags: "GDPR,data protection,privacy,lawful basis,data minimisation,consent,compliance,DPA,ICO",
  changeNote: "Keyword tag enrichment"
});

await updateSop(30012, {
  tags: "scorecard,performance metrics,KPI,quality,SLA compliance,velocity,completion rate,analytics",
  changeNote: "Keyword tag enrichment"
});

await updateSop(30013, {
  tags: "SOP bot,AI assistant,knowledge base,search,chatbot,documentation,help,guidance",
  changeNote: "Keyword tag enrichment"
});

await updateSop(30014, {
  tags: "source evaluation,reliability,credibility,corroboration,3-source rule,analytical technique",
  changeNote: "Keyword tag enrichment"
});

await updateSop(30015, {
  tags: "intelligence cycle,collection,analysis,dissemination,direction,feedback,requirements,planning",
  changeNote: "Keyword tag enrichment"
});

await updateSop(30016, {
  tags: "stakeholder management,briefing,communication,expectations,reporting,client relations",
  changeNote: "Keyword tag enrichment"
});

await updateSop(30017, {
  tags: "quality assurance,peer review,QC,feedback,standards,accuracy,consistency,review process",
  changeNote: "Keyword tag enrichment"
});

await updateSop(30018, {
  tags: "operational excellence,continuous improvement,metrics,professional development,best practices",
  changeNote: "Keyword tag enrichment"
});

// ═══════════════════════════════════════════════════════════════════════════════
// 60001–60005 RANGE — Working Instructions
// ═══════════════════════════════════════════════════════════════════════════════

await updateSop(60001, {
  tags: "case creation,new case,service request,intake,triage,assignment,priority setting",
  changeNote: "Keyword tag enrichment"
});

await updateSop(60003, {
  tags: "OSINT,open source intelligence,search techniques,advanced search,Google dorking,source validation",
  changeNote: "Keyword tag enrichment"
});

await updateSop(60004, {
  tags: "link analysis,network mapping,entity relationships,connections,pattern analysis,visualisation",
  changeNote: "Keyword tag enrichment"
});

await updateSop(60005, {
  tags: "cryptocurrency,blockchain,wallet tracing,bitcoin,ethereum,crypto investigation,DeFi,exchange",
  changeNote: "Keyword tag enrichment"
});

// ═══════════════════════════════════════════════════════════════════════════════
// 90001–90002 RANGE
// ═══════════════════════════════════════════════════════════════════════════════

await updateSop(90001, {
  tags: "onboarding,new starter,induction,training plan,first week,access setup,accounts,orientation",
  changeNote: "Keyword tag enrichment"
});

await updateSop(90002, {
  tags: "escalation,incident response,severity levels,notification,chain of command,urgent,critical",
  changeNote: "Keyword tag enrichment"
});

// ═══════════════════════════════════════════════════════════════════════════════
// 120008–120012 RANGE — Intel Hub & Report Pipelines
// ═══════════════════════════════════════════════════════════════════════════════

await updateSop(120008, {
  tags: "intel hub,intelligence dashboard,overview,unified view,operations centre,real-time,feeds",
  changeNote: "Keyword tag enrichment"
});

await updateSop(120009, {
  tags: "intel hub,location intelligence,geospatial,mapping,geo zones,threat corridors,regional risk",
  changeNote: "Keyword tag enrichment"
});

await updateSop(120010, {
  tags: "intel hub,alerts,notifications,threshold,triggers,escalation,real-time monitoring,warning",
  changeNote: "Keyword tag enrichment"
});

await updateSop(120011, {
  tags: "weekly report,pipeline,automation,recap,summary,scheduling,generation,distribution,slides",
  changeNote: "Keyword tag enrichment"
});

await updateSop(120012, {
  tags: "monthly report,pipeline,automation,summary,scheduling,generation,distribution,analytics",
  changeNote: "Keyword tag enrichment"
});

// ═══════════════════════════════════════════════════════════════════════════════
// 150001–150008 RANGE — Platform Features
// ═══════════════════════════════════════════════════════════════════════════════

await updateSop(150001, {
  tags: "analyst queue,task queue,workload,assignment,distribution,capacity,priority,backlog",
  changeNote: "Keyword tag enrichment"
});

await updateSop(150002, {
  tags: "bulk upload,team management,CSV import,batch,onboarding,user provisioning,mass update",
  changeNote: "Keyword tag enrichment"
});

await updateSop(150003, {
  tags: "cost scorecard,financial metrics,budget,spend tracking,cost per case,efficiency,ROI",
  changeNote: "Keyword tag enrichment"
});

await updateSop(150004, {
  tags: "report template,template engine,formatting,structure,auto-generation,standardisation,layout",
  changeNote: "Keyword tag enrichment"
});

await updateSop(150005, {
  tags: "review workflow,approval,peer review,QC,sign-off,quality gate,review cycle,feedback loop",
  changeNote: "Keyword tag enrichment"
});

await updateSop(150006, {
  tags: "search builder,advanced search,filters,query construction,boolean logic,field search,results",
  changeNote: "Keyword tag enrichment"
});

await updateSop(150008, {
  tags: "supply chain,cargo theft,logistics,transport,investigation,freight,shipping,loss prevention",
  changeNote: "Keyword tag enrichment"
});

// ═══════════════════════════════════════════════════════════════════════════════
// 180001–180018 RANGE — Platform Modules
// ═══════════════════════════════════════════════════════════════════════════════

await updateSop(180001, {
  tags: "admin console,administration,settings,configuration,user management,permissions,roles",
  changeNote: "Keyword tag enrichment"
});

await updateSop(180002, {
  tags: "AI governance,model oversight,bias detection,fairness,transparency,audit trail,responsible AI",
  changeNote: "Keyword tag enrichment"
});

await updateSop(180003, {
  tags: "analyst schedules,shift planning,roster,availability,capacity planning,calendar,rotation",
  changeNote: "Keyword tag enrichment"
});

await updateSop(180004, {
  tags: "executive dashboard,exec intel,C-suite,strategic intelligence,KPI,summary,leadership briefing",
  changeNote: "Keyword tag enrichment"
});

await updateSop(180005, {
  tags: "executive summary,brief,overview,key findings,recommendations,decision support,one-pager",
  changeNote: "Keyword tag enrichment"
});

await updateSop(180006, {
  tags: "financial investigations,fraud,money laundering,AML,transaction analysis,forensic accounting",
  changeNote: "Keyword tag enrichment"
});

await updateSop(180007, {
  tags: "HR investigations,workplace,misconduct,disciplinary,grievance,employee,human resources",
  changeNote: "Keyword tag enrichment"
});

await updateSop(180008, {
  tags: "identity governance,IAM,access control,provisioning,deprovisioning,entitlements,SSO,MFA",
  changeNote: "Keyword tag enrichment"
});

await updateSop(180009, {
  tags: "KYC,AML,know your customer,anti-money laundering,customer due diligence,CDD,EDD,sanctions",
  changeNote: "Keyword tag enrichment"
});

await updateSop(180010, {
  tags: "online risk profile,ORP,digital footprint,social media,web presence,OSINT,reputation,persona",
  changeNote: "Keyword tag enrichment"
});

await updateSop(180011, {
  tags: "saved snapshots,bookmarks,saved searches,quick access,favourites,workspace,restore",
  changeNote: "Keyword tag enrichment"
});

await updateSop(180012, {
  tags: "security log,audit trail,event log,access log,activity tracking,forensics,SIEM,compliance",
  changeNote: "Keyword tag enrichment"
});

await updateSop(180013, {
  tags: "system health,monitoring,uptime,performance,diagnostics,status,infrastructure,alerts",
  changeNote: "Keyword tag enrichment"
});

await updateSop(180014, {
  tags: "team analytics,performance,productivity,workload distribution,metrics,reporting,dashboard",
  changeNote: "Keyword tag enrichment"
});

await updateSop(180015, {
  tags: "background investigations,vetting,pre-employment,screening,clearance,due diligence,checks",
  changeNote: "Keyword tag enrichment"
});

await updateSop(180016, {
  tags: "detection engine,rules,anomaly detection,pattern matching,alerts,automated detection,SIEM",
  changeNote: "Keyword tag enrichment"
});

await updateSop(180017, {
  tags: "OSINT automation,search automation,scheduled searches,web scraping,data collection,monitoring",
  changeNote: "Keyword tag enrichment"
});

await updateSop(180018, {
  tags: "threat intelligence,threat feed,IOC,indicators,CTI,cyber threat,intelligence sharing,STIX",
  changeNote: "Keyword tag enrichment"
});

// ═══════════════════════════════════════════════════════════════════════════════
// 210001–210017 RANGE — Core Operations SOPs (v2)
// ═══════════════════════════════════════════════════════════════════════════════

await updateSop(210001, {
  tags: "analyst routines,daily tasks,morning checklist,handover,shift start,end of day,workflow",
  changeNote: "Keyword tag enrichment"
});

await updateSop(210002, {
  tags: "case management,cms,cases,sla,reports,ai,mentions,comms,investigation,workflow,tracking",
  changeNote: "Keyword tag enrichment"
});

await updateSop(210003, {
  tags: "hours tracking,PTO,leave management,time logging,attendance,annual leave,sick leave,approval",
  changeNote: "Keyword tag enrichment"
});

await updateSop(210004, {
  tags: "intel monitoring,daily monitoring,boolean search,hit classification,escalation,scrub,alerts",
  changeNote: "Keyword tag enrichment"
});

await updateSop(210006, {
  tags: "RAZOR,intelligence product,flash report,tactical intelligence,time-sensitive,dissemination",
  changeNote: "Keyword tag enrichment"
});

await updateSop(210007, {
  tags: "cryptocurrency,crypto report,blockchain,wallet tracing,bitcoin,ethereum,DeFi,exchange,AML",
  changeNote: "Keyword tag enrichment"
});

await updateSop(210008, {
  tags: "due diligence,DDRS,affiliations,corporate links,beneficial ownership,UBO,entity relationships",
  changeNote: "Keyword tag enrichment"
});

await updateSop(210009, {
  tags: "due diligence,DDRS,entity,corporate structure,company check,sanctions,PEP,adverse media",
  changeNote: "Keyword tag enrichment"
});

await updateSop(210010, {
  tags: "due diligence,DDRS,human rights,HRA,ESG,modern slavery,supply chain,ethical compliance",
  changeNote: "Keyword tag enrichment"
});

await updateSop(210011, {
  tags: "due diligence,DDRS,individual,person check,background,PEP,sanctions,adverse media,vetting",
  changeNote: "Keyword tag enrichment"
});

await updateSop(210012, {
  tags: "scorecard,performance metrics,KPI,quality,SLA compliance,velocity,completion rate,team stats",
  changeNote: "Keyword tag enrichment"
});

await updateSop(210013, {
  tags: "training,development,learning,onboarding,curriculum,competency,skills,mentoring,assessment",
  changeNote: "Keyword tag enrichment"
});

await updateSop(210014, {
  tags: "video review,CCTV,footage analysis,surveillance,evidence,visual intelligence,investigation",
  changeNote: "Keyword tag enrichment"
});

await updateSop(210015, {
  tags: "watchlist,sanctions,PEP,screening,monitoring,alerts,match review,false positive,compliance",
  changeNote: "Keyword tag enrichment"
});

await updateSop(210016, {
  tags: "weekly recap,summary,report generation,slides,Google Slides,automation,distribution,digest",
  changeNote: "Keyword tag enrichment"
});

await updateSop(210017, {
  tags: "writing style,language standards,tone,grammar,formatting,analytical writing,report quality",
  changeNote: "Keyword tag enrichment"
});

// ═══════════════════════════════════════════════════════════════════════════════
// 240001–240018 RANGE — Platform Feature SOPs
// ═══════════════════════════════════════════════════════════════════════════════

await updateSop(240001, {
  tags: "case workflow,stages,pipeline,status transitions,automation,triggers,approval,routing",
  changeNote: "Keyword tag enrichment"
});

await updateSop(240002, {
  tags: "custom dashboard,tiles,widgets,data visualisation,charts,personalisation,layout,sharing",
  changeNote: "Keyword tag enrichment"
});

await updateSop(240003, {
  tags: "data classification,labelling,sensitivity,confidential,internal,public,handling,security",
  changeNote: "Keyword tag enrichment"
});

await updateSop(240004, {
  tags: "domain management,DNS,SSL,certificates,custom domain,subdomain,hosting,configuration",
  changeNote: "Keyword tag enrichment"
});

await updateSop(240005, {
  tags: "entity graph,knowledge graph,relationships,network,visualisation,connections,link analysis",
  changeNote: "Keyword tag enrichment"
});

await updateSop(240006, {
  tags: "GDPR,compliance gate,lawful basis,data protection,privacy check,pre-research,legal review",
  changeNote: "Keyword tag enrichment"
});

await updateSop(240007, {
  tags: "GDPR,compliance,DSAR,right to erasure,data retention,breach notification,DPO,privacy",
  changeNote: "Keyword tag enrichment"
});

await updateSop(240008, {
  tags: "global search,full-text search,filters,results,indexing,query,find,lookup,cross-module",
  changeNote: "Keyword tag enrichment"
});

await updateSop(240009, {
  tags: "ISO 27009,sector-specific controls,compliance,audit,information security,certification,ISMS",
  changeNote: "Keyword tag enrichment"
});

await updateSop(240010, {
  tags: "JML,joiners movers leavers,onboarding,offboarding,role change,access review,HR lifecycle",
  changeNote: "Keyword tag enrichment"
});

await updateSop(240011, {
  tags: "location monitor,geofencing,alerts,geospatial,tracking,area of interest,proximity,mapping",
  changeNote: "Keyword tag enrichment"
});

await updateSop(240012, {
  tags: "MCP security,vulnerability management,threat detection,security dashboard,scanning,posture",
  changeNote: "Keyword tag enrichment"
});

await updateSop(240013, {
  tags: "regulatory monitor,compliance feed,regulation tracking,legal updates,impact assessment,alerts",
  changeNote: "Keyword tag enrichment"
});

await updateSop(240014, {
  tags: "requester portal,service request,intake,submission,tracking,client portal,external access",
  changeNote: "Keyword tag enrichment"
});

await updateSop(240015, {
  tags: "stream view,kanban,board view,task board,visual workflow,drag and drop,status columns",
  changeNote: "Keyword tag enrichment"
});

await updateSop(240016, {
  tags: "subject monitoring,ongoing monitoring,scrub cycle,alerts,profile,watchlist,periodic review",
  changeNote: "Keyword tag enrichment"
});

await updateSop(240017, {
  tags: "tenant administration,multi-tenant,plan management,team management,configuration,white-label",
  changeNote: "Keyword tag enrichment"
});

await updateSop(240018, {
  tags: "workflow stages,pipeline configuration,auto-advance,triggers,manual advance,stage management",
  changeNote: "Keyword tag enrichment"
});

// ═══════════════════════════════════════════════════════════════════════════════
// 300001 — Agent Security Scanning
// ═══════════════════════════════════════════════════════════════════════════════

await updateSop(300001, {
  tags: "agent security,MCP scanning,vulnerability,code analysis,automated security,CI/CD,DevSecOps",
  changeNote: "Keyword tag enrichment"
});

console.log("\n=== DONE ===\n");
await conn.end();
