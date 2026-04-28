/**
 * Final tag cleanup — replace all remaining numbered section-heading tags
 * with proper keyword tags for 66 SOPs.
 */
import mysql from "mysql2/promise";
import dotenv from "dotenv";
dotenv.config();

const TAG_MAP = {
  // ── 30001-30018 (Case Management / Admin / Platform) ──────────────
  30001: "analyst queue,case assignment,workload,auto-assign,priority,queue management",
  30002: "case intake,new case,service request,template selection,client details",
  30003: "case lifecycle,status tracking,workflow stages,SLA,escalation,completion",
  30005: "case stream,kanban,board view,drag-and-drop,workflow visualisation",
  30006: "coordinator dashboard,KPIs,task overview,team performance,workload",
  30007: "data retention,GDPR,archiving,deletion schedule,compliance,legal hold",
  30008: "DSAR,data subject access request,privacy,right of access,response deadline",
  30009: "evidence management,chain of custody,digital evidence,forensic,integrity",
  30010: "executive protection,travel security,threat assessment,VIP,close protection",
  30011: "GDPR compliance,data protection,privacy impact,DPO,lawful basis",
  30012: "incident response,security incident,breach,containment,recovery,post-mortem",
  30013: "investigation methodology,five Ws,hypothesis,evidence gathering,analysis",
  30014: "knowledge base,documentation,wiki,article management,search,categorisation",
  30015: "monitoring service,keyword alerts,social media,OSINT,scrub cycle,sentiment",
  30016: "quality control,QC checklist,review standards,accuracy,completeness",
  30017: "report writing,narrative structure,executive summary,findings,recommendations",
  30018: "risk assessment,threat matrix,likelihood,impact,mitigation,risk register",

  // ── 60001-60005 (Operations / Admin) ──────────────────────────────
  60001: "auto-assignment,round-robin,capacity,workload balancing,case routing",
  60003: "hours tracking,capacity management,utilisation,weekly hours,logging,snapshots",
  60004: "service request,portal,request workflow,GDPR,auto-assignment,notifications",
  60005: "workspace integrations,webhooks,third-party,event routing,API,troubleshooting",

  // ── 90001-90002 (Analyst / Manager Workflow) ──────────────────────
  90001: "analyst workflow,step-by-step,escalation,SLA,quality standards",
  90002: "manager approval,review process,approval SLA,rejection reasons,quality standards",

  // ── 150001-150008 (Platform Features) ─────────────────────────────
  150001: "analyst queue,queue cards,report template,search builder,case status",
  150002: "bulk upload,team management,CSV import,manual entry,hourly rates",
  150004: "report template engine,template structure,auto-population,versioning,linking",
  150005: "review workflow,review queue,checklist,revision flow,approval,completion",
  150006: "search builder,search sets,boolean logic,default searches,template searches",
  150007: "user guide,platform overview,navigation,hub,key workflows,report types",
  150008: "supply chain,cargo theft,investigation,five Ws,evidence,AI tools,search templates",

  // ── 180007, 180011 ────────────────────────────────────────────────
  180007: "HR investigation,workplace,employee relations,GDPR,data retention,legal compliance",
  180011: "saved snapshots,data capture,point-in-time,GDPR,data retention",

  // ── 210001-210017 (Operations SOPs) ───────────────────────────────
  210001: "analyst routines,daily tasks,weekly tasks,monthly tasks,communication,quality",
  210002: "case management,case lifecycle,SLA,watchlist,roles,quality standards",
  210003: "hours tracking,PTO management,leave,time logging,quality,revision history",
  210004: "intel monitoring,daily routine,monitoring searches,RAZOR,escalation,quality",
  210006: "RAZOR intelligence,turnaround times,production process,quality,common pitfalls",
  210007: "crypto report,blockchain,wallet tracing,GDPR,required fields,quality",
  210008: "DDRS,due diligence,corporate registry,sanctions,PEP,adverse media,KYC",
  210009: "event risk assessment,ERA,travel risk,geopolitical,threat,venue security",
  210010: "financial crime report,AML,transaction monitoring,SAR,suspicious activity",
  210011: "investigation report,IR,evidence,findings,writing standards,quality",
  210012: "monitoring search,boolean queries,keyword alerts,scrub cycle,OSINT",
  210013: "online risk profile,ORP,social media,digital footprint,OSINT,reputation",
  210014: "QC status tracking,quality control,pass/fail,product review,standards",
  210015: "risk assessment,travel risk,geopolitical,threat matrix,quality",
  210016: "weekly recap,generation,summary,deadlines,quality,common pitfalls",
  210017: "writing standards,language guide,analytical writing,formatting,credibility,common errors",

  // ── 240001-240018 (Platform Feature SOPs) ─────────────────────────
  240001: "case workflow,report template engine,search builder,review workflow,analyst queue,audit trail",
  240002: "custom dashboard,tiles,sharing,best practices,data visualisation",
  240003: "data classification,labelling,handling procedures,access controls,security levels",
  240004: "domain management,DNS,SSL certificates,troubleshooting,domain types",
  240005: "entity graph,relationships,risk propagation,network analysis,exporting",
  240006: "GDPR compliance gate,data retention,regional considerations,troubleshooting",
  240007: "GDPR compliance,DSAR,right to erasure,data retention,breach notification",
  240008: "global search,full-text search,tips,troubleshooting,search operators",
  240009: "ISO 27009,sector-specific controls,evidence collection,audit preparation",
  240010: "JML tracker,joiners,movers,leavers,onboarding,offboarding,role transitions",
  240011: "location monitor,geofence,alerts,map visualisation,troubleshooting",
  240012: "MCP security dashboard,vulnerability management,threat detection,security incidents",
  240013: "regulatory monitor,feed management,alert processing,compliance impact",
  240014: "requester portal,request submission,tracking,report download,security",
  240015: "stream view,kanban board,best practices,workflow visualisation",
  240016: "subject monitoring,monitoring profile,scrub cycles,360 monitoring,alert management",
  240017: "tenant administration,plan management,team management,white-label,billing",
  240018: "workflow stages,auto-advance,manual advancement,stream view,kanban",
};

async function main() {
  const conn = await mysql.createConnection(process.env.DATABASE_URL);

  let updated = 0;
  let skipped = 0;

  for (const [id, newTags] of Object.entries(TAG_MAP)) {
    const [rows] = await conn.query("SELECT id, tags FROM sops WHERE id = ? AND deletedAt IS NULL", [id]);
    if (rows.length === 0) {
      console.log(`  SKIP ${id} — not found or deleted`);
      skipped++;
      continue;
    }

    await conn.query("UPDATE sops SET tags = ?, updatedAt = NOW() WHERE id = ?", [newTags, id]);
    console.log(`  ✓ ${id} → ${newTags.substring(0, 60)}...`);
    updated++;
  }

  console.log(`\nDone — updated: ${updated}, skipped: ${skipped}`);

  // Verify no numbered tags remain
  const [remaining] = await conn.query(
    `SELECT id, tags FROM sops WHERE deletedAt IS NULL AND tags REGEXP '^[0-9]+\\\\.' OR tags LIKE '%, [0-9]%'`
  );
  const bad = remaining.filter(r => {
    const tags = (r.tags || "").split(",").map(t => t.trim());
    return tags.some(t => /^\d+\.\s/.test(t));
  });
  console.log(`Remaining SOPs with numbered section-heading tags: ${bad.length}`);
  if (bad.length > 0) {
    for (const r of bad) console.log(`  !! ${r.id}: ${r.tags}`);
  }

  await conn.end();
}

main().catch(e => { console.error(e); process.exit(1); });
