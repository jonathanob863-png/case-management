import mysql from "mysql2/promise";

const conn = await mysql.createConnection(process.env.DATABASE_URL);

// Check all SOPs that might need tag seeding (30001+ range and other ranges from fix-remaining-sops.mjs)
const [rows] = await conn.execute(
  `SELECT id, title, toolKey, category, SUBSTRING(tags, 1, 100) as tagPreview 
   FROM sops WHERE deletedAt IS NULL 
   AND (id >= 30001 OR id IN (60001,60003,60004,60005,90001,90002,150001,150002,150003,150004,150005,150006,150007,150008,180001,180002,180003,180004,180005,180006,180007,180008,180009,180010,180011,180012,180013,180014,180015,180016,180017,180018,210001,210003,210013,210014,210015,210016,210017,240002,240003,240004,240005,240006,240007,240008,240010,240011,240012,240013,240014,240015,240017,240018))
   ORDER BY id`
);

let needsTags = 0;
let hasTags = 0;
let hasSectionHeadingTags = 0;

for (const r of rows) {
  const tags = r.tagPreview || "(null)";
  const isSectionHeading = tags.match(/^\d+\.\s/);
  if (!r.tagPreview || isSectionHeading) {
    needsTags++;
    if (isSectionHeading) hasSectionHeadingTags++;
    console.log(`NEEDS TAGS: ${r.id} | ${r.toolKey || "(null)"} | ${r.category} | ${tags}`);
  } else {
    hasTags++;
  }
}

console.log(`\n--- Summary ---`);
console.log(`Total SOPs checked: ${rows.length}`);
console.log(`Already have good tags: ${hasTags}`);
console.log(`Need tags: ${needsTags}`);
console.log(`Have section-heading tags: ${hasSectionHeadingTags}`);

await conn.end();
