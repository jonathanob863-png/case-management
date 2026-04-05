import mysql from 'mysql2/promise';

async function main() {
  const conn = await mysql.createConnection(process.env.DATABASE_URL);
  
  const [cols] = await conn.query('SHOW COLUMNS FROM service_requests');
  const existing = cols.map(c => c.Field);
  console.log('Existing columns:', existing.length);
  
  const additions = [];
  if (!existing.includes('sr_title')) additions.push('ADD COLUMN sr_title VARCHAR(512)');
  if (!existing.includes('sr_description')) additions.push('ADD COLUMN sr_description TEXT');
  if (!existing.includes('requesterPhone')) additions.push('ADD COLUMN requesterPhone VARCHAR(64)');
  if (!existing.includes('requesterDepartment')) additions.push('ADD COLUMN requesterDepartment VARCHAR(128)');
  if (!existing.includes('templateId')) additions.push('ADD COLUMN templateId INT');
  if (!existing.includes('templateName')) additions.push('ADD COLUMN templateName VARCHAR(256)');
  if (!existing.includes('deliveryMethod')) additions.push("ADD COLUMN deliveryMethod ENUM('email_report','google_docs','dashboard_only','presentation','monitoring_alerts') DEFAULT 'email_report'");
  if (!existing.includes('deliveryFrequency')) additions.push("ADD COLUMN deliveryFrequency ENUM('one_time','daily','weekly','monthly','ongoing') DEFAULT 'one_time'");
  if (!existing.includes('deliveryRecipients')) additions.push('ADD COLUMN deliveryRecipients TEXT');
  if (!existing.includes('dateNeeded')) additions.push('ADD COLUMN dateNeeded VARCHAR(32)');
  if (!existing.includes('additionalNotes')) additions.push('ADD COLUMN additionalNotes TEXT');
  if (!existing.includes('priority')) additions.push("ADD COLUMN priority ENUM('low','medium','high','critical') DEFAULT 'medium'");
  if (!existing.includes('region')) additions.push('ADD COLUMN region VARCHAR(32)');
  if (!existing.includes('businessJustification')) additions.push('ADD COLUMN businessJustification TEXT');
  if (!existing.includes('requestRef')) additions.push('ADD COLUMN requestRef VARCHAR(32)');
  if (!existing.includes('reviewedById')) additions.push('ADD COLUMN reviewedById INT');
  if (!existing.includes('reviewedByName')) additions.push('ADD COLUMN reviewedByName VARCHAR(128)');
  if (!existing.includes('reviewedAt')) additions.push('ADD COLUMN reviewedAt TIMESTAMP NULL');
  if (!existing.includes('linkedCaseId')) additions.push('ADD COLUMN linkedCaseId INT');
  
  if (additions.length === 0) {
    console.log('All columns already exist!');
  } else {
    const sql = 'ALTER TABLE service_requests ' + additions.join(', ');
    console.log('Running:', sql);
    await conn.query(sql);
    console.log('Done — added', additions.length, 'columns');
  }
  
  await conn.end();
}

main().catch(e => { console.error(e.message); process.exit(1); });
