/**
 * cleanup-sop-tags.mjs
 * 
 * Replaces section-heading tags with proper keyword tags for all affected SOPs.
 * Targets:
 *   - SOPs 210001-210017: section heading tags → domain keywords
 *   - SOPs 240001-240018: section heading tags → domain keywords
 *   - SOP 300001: empty → add real tags
 *   - SOP 300002: unnumbered section headings → keywords
 *   - SOPs 270001, 270010, 270011, 270012: minor UI/generic term cleanup
 */

import 'dotenv/config';
import mysql from 'mysql2/promise';

const TAG_UPDATES = [
  // ─── SOPs 210001–210017 (analyst / investigation SOPs) ───
  { id: 210001, tags: 'analyst,routines,daily workflow,quality standards,communication,best practices' },
  { id: 210002, tags: 'case management,lifecycle,SLA,watchlist,workflow,quality assurance' },
  { id: 210003, tags: 'hours tracking,PTO,leave management,time logging,attendance' },
  { id: 210004, tags: 'intelligence,monitoring,OSINT,RAZOR,daily routine,threat detection' },
  { id: 210005, tags: 'search,monitoring,OSINT,intelligence collection,query building' },
  { id: 210006, tags: 'RAZOR,intelligence,reporting,turnaround,quality,dissemination' },
  { id: 210007, tags: 'crypto,cryptocurrency,blockchain,investigation,reporting,tracing' },
  { id: 210008, tags: 'due diligence,affiliations,DDRS,investigation,reporting,KYC' },
  { id: 210009, tags: 'due diligence,entity,DDRS,corporate,investigation,compliance' },
  { id: 210010, tags: 'due diligence,human rights,DDRS,ESG,investigation,risk assessment' },
  { id: 210011, tags: 'due diligence,individual,DDRS,KYC,investigation,background check' },
  { id: 210012, tags: 'scorecard,performance,metrics,KPIs,analyst,evaluation' },
  { id: 210013, tags: 'training,development,onboarding,learning,progression,mentoring' },
  { id: 210014, tags: 'video,review,investigation,OSINT,documentation,evidence' },
  { id: 210015, tags: 'watchlist,screening,sanctions,PEP,monitoring,compliance' },
  { id: 210016, tags: 'weekly recap,reporting,AI,summary,Google Slides,automation' },
  { id: 210017, tags: 'writing,style guide,language,analytical,formatting,standards' },

  // ─── SOPs 240001–240018 (platform feature SOPs) ───
  { id: 240001, tags: 'case workflow,report engine,search builder,analyst queue,audit trail' },
  { id: 240002, tags: 'dashboard,tiles,visualisation,analytics,sharing,customisation' },
  { id: 240003, tags: 'data classification,labelling,handling,access controls,security' },
  { id: 240004, tags: 'domain,DNS,SSL,certificate,infrastructure,management' },
  { id: 240005, tags: 'entity graph,network analysis,relationships,risk propagation,visualisation' },
  { id: 240006, tags: 'GDPR,compliance gate,data retention,privacy,regional,assessment' },
  { id: 240007, tags: 'GDPR,DSAR,right to erasure,data retention,breach notification,privacy' },
  { id: 240008, tags: 'search,global search,OSINT,intelligence,discovery,filtering' },
  { id: 240009, tags: 'ISO 27009,controls,evidence,audit,compliance,sector-specific' },
  { id: 240010, tags: 'JML,joiners,movers,leavers,onboarding,offboarding,IAM' },
  { id: 240011, tags: 'location monitoring,geo intelligence,alerts,map,travel,geospatial' },
  { id: 240012, tags: 'security,vulnerability management,threat detection,incident,SIEM,dashboard' },
  { id: 240013, tags: 'regulatory,compliance,alerts,feed management,impact assessment,monitoring' },
  { id: 240014, tags: 'requester portal,service requests,tracking,reports,self-service' },
  { id: 240015, tags: 'stream view,kanban,workflow,board,task management,pipeline' },
  { id: 240016, tags: 'subject monitoring,scrub cycles,360-degree,alerts,profile,continuous' },
  { id: 240017, tags: 'tenant admin,plan management,white-label,billing,configuration' },
  { id: 240018, tags: 'workflow stages,auto-advance,kanban,stage management,pipeline' },

  // ─── SOP 300001 (empty → add tags) ───
  { id: 300001, tags: 'agent security,scanning,vulnerability,AI agent,security assessment,automation' },

  // ─── SOP 300002 (unnumbered section headings → keywords) ───
  { id: 300002, tags: 'skill architecture,SKILL.yaml,integration,naming conventions,developer guide,patterns' },

  // ─── SOPs 270001, 270010, 270011, 270012 (minor cleanup) ───
  { id: 270001, tags: 'ai,assistant,platform,support,guidance,SOP navigation' },
  { id: 270010, tags: 'notifications,alerts,activity,inbox,mentions,tracking' },
  { id: 270011, tags: 'activity log,audit trail,security events,tracking,compliance' },
  { id: 270012, tags: 'export,pdf,google docs,reports,formatting' },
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
    `SELECT COUNT(*) AS cnt FROM sops WHERE tags REGEXP '^[0-9]+\\\\.'`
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
