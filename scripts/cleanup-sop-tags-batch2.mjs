/**
 * cleanup-sop-tags-batch2.mjs
 * 
 * Cleans up remaining SOPs that still have section-heading tags (30001-180011 range)
 * and adds tags to SOPs with empty tags (150003, 180001-180018).
 */

import 'dotenv/config';
import mysql from 'mysql2/promise';

const TAG_UPDATES = [
  // ─── SOPs 30001–30018 (core platform SOPs) ───
  { id: 30001, tags: 'case management,AI,lifecycle,workflow,SLA,quality assurance' },
  { id: 30002, tags: 'ISO audit,ISO 27001,ISO 27009,corrective actions,compliance,tracker' },
  { id: 30003, tags: 'monitoring,search,OSINT,intelligence collection,alerts' },
  { id: 30004, tags: 'RAZOR,intelligence,central command,dissemination,reporting,workflow' },
  { id: 30005, tags: 'crypto,cryptocurrency,blockchain,investigation,tracing,report' },
  { id: 30006, tags: 'due diligence,DDRS,KYC,investigation,risk assessment,reporting' },
  { id: 30007, tags: 'financial crime,FCR,AML,investigation,SAR,reporting' },
  { id: 30008, tags: 'investigation report,IR,evidence,methodology,quality,reporting' },
  { id: 30009, tags: 'online risk profile,ORP,digital footprint,OSINT,social media,risk' },
  { id: 30010, tags: 'risk assessment,TRA,ERA,threat,exposure,scoring' },
  { id: 30011, tags: 'reports dashboard,report types,creation,AI,analytics,export' },
  { id: 30012, tags: 'scorecard,dashboard,metrics,KPIs,AI,performance' },
  { id: 30013, tags: 'SOP bot,knowledge base,search,AI features,maintenance,standards' },
  { id: 30014, tags: 'country risk,risk register,AI,risk rating,geo intelligence,review' },
  { id: 30015, tags: 'entity register,entity types,risk level,watchlist,linking,records' },
  { id: 30016, tags: 'notification rules,triggers,alerts,activity log,automation' },
  { id: 30017, tags: 'periodic reviews,version control,delta analysis,lifecycle,distribution' },
  { id: 30018, tags: 'stakeholder portal,sharing,external access,security,expiry,reports' },

  // ─── SOPs 60001–60005 (automation / capacity SOPs) ───
  { id: 60001, tags: 'automated reports,report builder,scheduling,data sources,quality' },
  { id: 60003, tags: 'hours capacity,utilisation,time management,auto-assign,logging' },
  { id: 60004, tags: 'service request,portal,GDPR,auto-assignment,workflow,intake' },
  { id: 60005, tags: 'workspace integrations,webhook,Slack,Teams,event routing,API' },

  // ─── SOPs 90001–90002 (workflow SOPs) ───
  { id: 90001, tags: 'analyst workflow,process,escalation,SLA,quality standards' },
  { id: 90002, tags: 'manager approval,workflow,rejection,SLA,quality standards' },

  // ─── SOPs 150001–150008 (platform feature SOPs) ───
  { id: 150001, tags: 'analyst queue,report template,search builder,case status,workflow' },
  { id: 150002, tags: 'bulk upload,team management,CSV import,hourly rate,onboarding' },
  { id: 150003, tags: 'cost scorecard,budgeting,cost tracking,financial metrics,reporting' },
  { id: 150004, tags: 'report template,template engine,auto-population,versioning,creation' },
  { id: 150005, tags: 'review workflow,quality review,checklist,revision,approval' },
  { id: 150006, tags: 'search builder,search sets,OSINT,configuration,template searches' },
  { id: 150008, tags: 'supply chain,cargo theft,investigation,evidence,5W framework,AI' },

  // ─── SOPs 180001–180018 (admin / specialised SOPs) ───
  { id: 180001, tags: 'admin console,platform administration,settings,user management,configuration' },
  { id: 180002, tags: 'AI governance,dashboard,model oversight,ethics,risk,transparency' },
  { id: 180003, tags: 'analyst schedules,shift planning,availability,roster,coordination' },
  { id: 180004, tags: 'executive intelligence,dashboard,briefing,strategic,leadership' },
  { id: 180005, tags: 'executive summary,briefing,strategic overview,leadership,reporting' },
  { id: 180006, tags: 'financial investigations,fraud,AML,forensic accounting,evidence' },
  { id: 180007, tags: 'HR investigations,workplace,employment,GDPR,data retention,legal' },
  { id: 180008, tags: 'identity governance,IAM,access control,provisioning,compliance' },
  { id: 180009, tags: 'KYC,AML,hub,customer due diligence,screening,compliance' },
  { id: 180010, tags: 'online risk profile,ORP,digital footprint,social media,OSINT' },
  { id: 180011, tags: 'saved snapshots,data capture,versioning,GDPR,retention,evidence' },
  { id: 180012, tags: 'security log,audit,events,access tracking,incident,monitoring' },
  { id: 180013, tags: 'system health,uptime,monitoring,diagnostics,performance,alerts' },
  { id: 180014, tags: 'team analytics,performance,metrics,productivity,reporting,insights' },
  { id: 180015, tags: 'background investigations,pre-employment,screening,verification,due diligence' },
  { id: 180016, tags: 'detection engine,rules,alerts,anomaly,pattern matching,automation' },
  { id: 180017, tags: 'OSINT,search automation,intelligence,scraping,collection,workflow' },
  { id: 180018, tags: 'threat intelligence,feed,indicators,IOC,TTP,integration' },
];

async function main() {
  const conn = await mysql.createConnection(process.env.DATABASE_URL);

  console.log(`Updating tags for ${TAG_UPDATES.length} SOPs...`);

  let updated = 0;
  let skipped = 0;

  for (const { id, tags } of TAG_UPDATES) {
    const [result] = await conn.execute(
      'UPDATE sops SET tags = ? WHERE id = ?',
      [tags, id]
    );
    if (result.affectedRows > 0) {
      updated++;
      console.log(`  ✅ SOP ${id} → ${tags}`);
    } else {
      skipped++;
      console.log(`  ⚠️  SOP ${id} not found (skipped)`);
    }
  }

  console.log(`\nDone: ${updated} updated, ${skipped} skipped.`);

  // Verify: count SOPs that still have numbered section heading tags
  const [bad] = await conn.execute(
    `SELECT COUNT(*) AS cnt FROM sops WHERE tags REGEXP '^[0-9]+\\\\.\\s'`
  );
  console.log(`\nVerification: ${bad[0].cnt} SOPs still have numbered section heading tags.`);

  // Verify: count SOPs with empty tags
  const [empty] = await conn.execute(
    `SELECT COUNT(*) AS cnt FROM sops WHERE tags IS NULL OR tags = ''`
  );
  console.log(`Verification: ${empty[0].cnt} SOPs with empty tags.`);

  await conn.end();
}

main().catch(err => {
  console.error('Error:', err);
  process.exit(1);
});
