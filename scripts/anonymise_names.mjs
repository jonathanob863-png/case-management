/**
 * Replaces real analyst names in schedule_entries and cases tables
 * with sample/placeholder names for the showcase portal.
 */
import mysql from 'mysql2/promise';
import dotenv from 'dotenv';
dotenv.config();

// Mapping: real name → sample name
// 30 real names → 30 diverse sample names
const NAME_MAP = {
  'Aashna Sandhu':        'Priya Sharma',
  'Alan Mooney':          'James Carter',
  'Blaine Barkley':       'Marcus Webb',
  'Bryan':                'Daniel Park',
  'Charles Cole':         'Oliver Chen',
  'Davit Petrosyan':      'Armen Kowalski',
  'Derek':                'Nathan Brooks',
  'Emma Tveit':           'Sofia Andersen',
  'Eric Sto. Domingo':    'Carlos Rivera',
  'Graham Brooks':        'Liam Foster',
  'Hanna Wdzieczak':      'Marta Kowalczyk',
  'Jojin Tang':           'Wei Zhang',
  'Justin McDonald':      'Ryan Mitchell',
  'Keith Lim':            'Kevin Tan',
  'Luis Solorio':         'Diego Morales',
  'Luke':                 'Connor Walsh',
  'Megan Tran':           'Lily Nguyen',
  'Mei Xian Tan':         'Xiao Lin',
  'Mikayla Raines':       'Chloe Bennett',
  'Nitika':               'Ananya Patel',
  'Patrick Lucey':        'Brendan Kelly',
  'Rhys Soliman':         'Alex Hassan',
  'Ronan Farrell':        'Sean Murphy',
  'Ross Blanco':          'Tyler Morgan',
  'Sena Avornyo':         'Kofi Mensah',
  'Siti Iryana Mohamad':  'Nurul Aziz',
  'Susie Hallahan':       'Claire O\'Brien',
  'Veronica Rael':        'Isabella Torres',
  'Wayne':                'Jordan Hayes',
  'Zoran Marinov':        'Stefan Petrov',
};

const EMAIL_DOMAIN = 'example.com';

const conn = await mysql.createConnection(process.env.DATABASE_URL);
console.log('Connected to DB');

let totalUpdated = 0;

for (const [realName, sampleName] of Object.entries(NAME_MAP)) {
  // schedule_entries.analyst_name
  const [r1] = await conn.query(
    'UPDATE schedule_entries SET analyst_name = ? WHERE analyst_name = ?',
    [sampleName, realName]
  );
  if (r1.affectedRows > 0) {
    console.log(`  schedule_entries: "${realName}" → "${sampleName}" (${r1.affectedRows} rows)`);
    totalUpdated += r1.affectedRows;
  }

  // cases.analyst
  const [r2] = await conn.query(
    'UPDATE cases SET analyst = ? WHERE analyst = ?',
    [sampleName, realName]
  );
  if (r2.affectedRows > 0) {
    console.log(`  cases.analyst: "${realName}" → "${sampleName}" (${r2.affectedRows} rows)`);
    totalUpdated += r2.affectedRows;
  }

  // cases.reviewer
  const [r3] = await conn.query(
    'UPDATE cases SET reviewer = ? WHERE reviewer = ?',
    [sampleName, realName]
  );
  if (r3.affectedRows > 0) {
    console.log(`  cases.reviewer: "${realName}" → "${sampleName}" (${r3.affectedRows} rows)`);
    totalUpdated += r3.affectedRows;
  }

  // cases.analystEmail — replace with sample email
  const sampleEmail = sampleName.toLowerCase().replace(/[^a-z0-9]/g, '.').replace(/\.+/g, '.') + '@' + EMAIL_DOMAIN;
  const realEmailPatterns = [
    realName.toLowerCase().replace(/[^a-z0-9]/g, '.').replace(/\.+/g, '.'),
    realName.split(' ')[0]?.toLowerCase(),
  ].filter(Boolean);

  for (const pattern of realEmailPatterns) {
    const [r4] = await conn.query(
      `UPDATE cases SET analystEmail = ? WHERE analystEmail LIKE ?`,
      [sampleEmail, `%${pattern}%`]
    );
    if (r4.affectedRows > 0) {
      console.log(`  cases.analystEmail: pattern "${pattern}" → "${sampleEmail}" (${r4.affectedRows} rows)`);
      totalUpdated += r4.affectedRows;
    }
  }
}

// Also anonymise td_tasks.assignee
const [tdAssignees] = await conn.query('SELECT DISTINCT assignee FROM td_tasks WHERE assignee IS NOT NULL');
for (const { assignee } of tdAssignees) {
  const sample = NAME_MAP[assignee];
  if (sample) {
    const [r] = await conn.query('UPDATE td_tasks SET assignee = ? WHERE assignee = ?', [sample, assignee]);
    if (r.affectedRows > 0) {
      console.log(`  td_tasks.assignee: "${assignee}" → "${sample}" (${r.affectedRows} rows)`);
      totalUpdated += r.affectedRows;
    }
  }
}

console.log(`\nDone. Total rows updated: ${totalUpdated}`);
await conn.end();
