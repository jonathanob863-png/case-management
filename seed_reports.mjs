import mysql from 'mysql2/promise';

const conn = await mysql.createConnection(process.env.DATABASE_URL);

console.log('Seeding report demo data...');

// ─── DDRS Reports (Due Diligence Risk Scanner) ────────────────────────────────
await conn.query(`INSERT IGNORE INTO ddrs_reports 
  (id, reportRef, subjectName, reportType, workflowStatus, analyst,
   execSummary, corporateNotes, financialNotes, legalNotes, reputationalNotes, 
   sanctionsNotes, adverseMediaNotes,
   doneCorporate, doneFinancial, doneLegal, doneReputational, doneSanctions, doneAdverseMedia,
   createdBy, createdAt, updatedAt) VALUES
  (1, 'DDRS-2024-001', 'Apex Logistics Group', 'entity', 'ready', 'Sarah Chen',
   'GSIDD identified no significant derogatory findings relating to Apex Logistics Group. The company is a registered entity in Singapore with operations across APAC. No sanctions, adverse media, or legal actions were identified that would preclude engagement.',
   'Apex Logistics Group Pte Ltd, registered in Singapore (UEN: 200512345K). Founded 2005. Operates freight forwarding and customs brokerage services across 14 APAC markets. CEO: Marcus Tan (since 2018). Privately held.',
   'Annual revenue approx. SGD 280M (2023). No public debt instruments. Banking relationships with DBS and OCBC. No outstanding tax liens identified.',
   'No litigation identified in Singapore, Malaysia, or Indonesia courts. No regulatory enforcement actions. Clean ACRA filing history.',
   'No adverse media identified. Company has positive coverage in regional trade publications. No executive-level controversies identified.',
   'Screened against OFAC SDN, EU Consolidated, UN Consolidated, MAS lists. No matches identified for entity or key personnel.',
   'No adverse media identified across Google News, Factiva, and Dow Jones searches. No negative associations with sanctioned entities or jurisdictions.',
   1, 1, 1, 1, 1, 1, 1, NOW(), NOW()),

  (2, 'DDRS-2024-002', 'Viktor Sorokin', 'individual', 'sme_review', 'James Okafor',
   'GSIDD identified derogatory findings relating to Viktor Sorokin. Subject is associated with two entities under OFAC secondary sanctions. Recommend escalation to Legal and Compliance prior to any business engagement.',
   'Viktor Aleksandr Sorokin, DOB 14 March 1971, Russian national. Current role: Director, Meridian Capital Advisors (Cyprus). Former roles include senior positions at Gazprombank (2008-2015) and Rosneft Trading (2015-2019).',
   'Subject controls beneficial ownership of three offshore holding companies via Cyprus and BVI structures. Meridian Capital Advisors manages approx. USD 340M in assets under management.',
   'Subject is named in a 2022 US District Court (SDNY) civil action relating to alleged wire fraud. Case pending. No criminal charges filed.',
   'Subject identified in 2023 OCCRP investigation into offshore financial flows. Named in two separate adverse media articles relating to alleged sanctions evasion.',
   'OFAC SDN List: No direct match. However, two entities in which subject holds directorship roles (Meridian Capital Advisors, Sorokin Holdings Ltd) are subject to OFAC secondary sanctions under EO 14024.',
   'Multiple adverse media articles identified. OCCRP (2023): Subject named in investigation into offshore financial flows. Reuters (2022): Named in context of sanctions evasion allegations.',
   1, 1, 1, 1, 1, 1, 1, NOW(), NOW()),

  (3, 'DDRS-2024-003', 'Brightfield Renewable Energy Ltd', 'hrsa', 'analyst_draft', 'Priya Nair',
   'GSIDD identified moderate human rights concerns relating to Brightfield Renewable Energy Ltd operations in Myanmar. Solar panel manufacturing subsidiary employs workers in Mandalay region. Recommend enhanced due diligence on supply chain.',
   'Brightfield Renewable Energy Ltd, incorporated in Hong Kong. Operations across Vietnam, Myanmar, and Thailand. Manufactures solar panels and wind turbine components. Annual revenue approx. USD 1.2B.',
   'Publicly listed on HKEX (ticker: 0988). Market cap approx. HKD 8.4B. No outstanding debt covenant breaches identified.',
   'No significant litigation identified. Subject to routine HKEX regulatory filings. Clean compliance history.',
   'Moderate adverse media relating to labour practices in Myanmar subsidiary. No executive-level controversies.',
   'No sanctions matches for entity or key personnel.',
   'Adverse media identified relating to labour conditions in Myanmar manufacturing facility (2023 Bloomberg article). No forced labour findings confirmed.',
   1, 1, 1, 0, 1, 0, 1, NOW(), NOW())
`);
console.log('✓ DDRS reports seeded');

// ─── ORP Profiles (Online Risk Profile) ──────────────────────────────────────
await conn.query(`INSERT IGNORE INTO orp_profiles
  (id, profileRef, subjectName, titleCompany, caseRef, riskCategory, mediaProfileLevel, workflowStatus,
   execSummary, subjectNotes, addressNotes, socialMediaNotes, mediaNegative, mediaAffiliations,
   piiAka, piiDob, piiResAddress, piiBusAddress, piiPhones, piiEmails,
   doneExec, doneSubject, doneAddress, doneSocial, doneMedia, doneFamily, doneCyber,
   analyst, createdBy, createdAt, updatedAt) VALUES
  (1, 'ORP-2024-047', 'Daniel Marsh', 'Senior Director, TechVentures Inc.', 'CASE-2024-089',
   'HIGH', 'High', 'ready',
   'Subject maintains a high public media profile consistent with senior technology executive role. Significant online footprint identified across professional and social platforms. No derogatory findings identified. Subject has published extensively on AI ethics and venture capital.',
   'Daniel James Marsh, male, approx. 42-45 years. Senior Director at TechVentures Inc. (San Francisco). Previously VP Engineering at DataStream Corp (2015-2020). Holds BS Computer Science, MIT (2001) and MBA, Stanford GSB (2006).',
   'Primary residence identified in Palo Alto, CA (via property records). Business address: TechVentures Inc., 101 California St, San Francisco, CA 94111. No discrepancies identified.',
   'LinkedIn: 12,400 connections, active poster on AI and venture topics. Twitter/X: 28,000 followers (@dmarshtech). No derogatory content identified. Active on GitHub (dmarsh-dev, 847 followers).',
   'No negative media identified. Subject has positive coverage in TechCrunch, Forbes, and Wired relating to AI investment thesis.',
   'Affiliated with Stanford AI Lab advisory board. Mentor at Y Combinator. Board observer at three portfolio companies.',
   'D. Marsh, Dan Marsh', '1980-03-14', 'Palo Alto, CA 94301', '101 California St, San Francisco, CA 94111',
   '+1 (415) 555-0182', 'dmarsh@techventures.com',
   1, 1, 1, 1, 1, 1, 1, 'Sarah Chen', 1, NOW(), NOW()),

  (2, 'ORP-2024-051', 'Natasha Volkov', 'CEO, NovaTech Solutions', 'CASE-2024-094',
   'CRITICAL', 'High', 'sme_review',
   'Subject presents a HIGH risk profile. Multiple derogatory findings identified including adverse media relating to alleged financial misconduct and association with sanctioned entities. Recommend escalation to Legal prior to any engagement.',
   'Natasha Irina Volkov, female, approx. 38-40 years. CEO of NovaTech Solutions (Dubai). Previously CFO at Meridian Capital Advisors (Cyprus, 2018-2022). Russian national, UAE resident.',
   'Business address: NovaTech Solutions, DIFC, Gate Building, Dubai, UAE. Residential address: Emirates Hills, Dubai (via LinkedIn location data). No verified residential address obtained.',
   'LinkedIn: 3,200 connections. Limited posting activity since 2022. Twitter/X account (@nvolkov_tech) inactive since March 2023. Telegram presence identified — public channel with 890 subscribers.',
   'Adverse media: Named in 2023 OCCRP investigation alongside Viktor Sorokin. Reuters (2022) article alleging involvement in sanctions evasion scheme. No criminal charges confirmed.',
   'Affiliated with Meridian Capital Advisors (OFAC secondary sanctions). Director of two BVI-registered holding companies.',
   'N. Volkov, Natasha I. Volkov', '1985-07-22', 'Emirates Hills, Dubai, UAE', 'DIFC Gate Building, Dubai, UAE',
   '+971 50 555 0234', 'n.volkov@novatech-solutions.ae',
   1, 1, 1, 1, 1, 0, 1, 'James Okafor', 1, NOW(), NOW()),

  (3, 'ORP-2024-055', 'Carlos Mendez', 'Operations Manager, GlobalFreight SA', 'CASE-2024-101',
   'LOW', 'Average', 'ready',
   'Subject presents a LOW risk profile. No derogatory findings identified. Online footprint is consistent with stated professional role. No adverse media, sanctions matches, or concerning affiliations identified.',
   'Carlos Eduardo Mendez, male, approx. 35-38 years. Operations Manager at GlobalFreight SA (Buenos Aires). Previously logistics coordinator at DHL Argentina (2012-2018).',
   'Business address: GlobalFreight SA, Av. Corrientes 1234, Buenos Aires, Argentina. Residential address not identified.',
   'LinkedIn: 890 connections. Active in logistics and supply chain groups. No social media concerns identified.',
   'No adverse media identified.',
   'No concerning affiliations identified.',
   'C. Mendez', '1987-11-05', 'Buenos Aires, Argentina', 'Av. Corrientes 1234, Buenos Aires',
   '+54 11 5555 0156', 'c.mendez@globalfreight.com.ar',
   1, 1, 1, 1, 1, 1, 1, 'Priya Nair', 1, NOW(), NOW())
`);
console.log('✓ ORP profiles seeded');

// ─── Investigation Reports ────────────────────────────────────────────────────
await conn.query(`INSERT IGNORE INTO ir_reports
  (id, reportRef, subjectName, titleCompany, caseRef, reportDate, workflowStatus,
   caseName, incidentDate, businessUnit, category, subcategory, isHighPriority,
   investigator, incidentLocation, department,
   basisOfInvestigation, summaryOfInvestigation, findings, timeline, evidence,
   doneExec, doneSubject, doneAddress, doneSocial, doneMedia, doneFamily, doneCyber,
   analyst, createdBy, createdAt, updatedAt) VALUES
  (1, 'IR-2024-018', 'Marcus Webb', 'Senior Engineer, Platform Infrastructure', 'CASE-2024-072',
   '2024-11-15', 'ready',
   'Unauthorised Data Access — Platform Infrastructure', '2024-10-28', 'Platform Infrastructure',
   'Insider Threat', 'Unauthorised Data Access', 1,
   'James Okafor', 'Menlo Park Campus, Building 12', 'Platform Infrastructure',
   'Investigation initiated following automated DLP alert on 28 October 2024 flagging bulk download of confidential infrastructure documentation by subject. Alert escalated to GSII by IT Security on 29 October 2024.',
   'Investigation determined that subject Marcus Webb conducted an unauthorised bulk download of 847 confidential infrastructure documents on 28 October 2024 between 22:14 and 23:47 PST. Subject accessed documents outside normal working hours using valid credentials. Downloads included network topology diagrams, data centre access procedures, and vendor contracts. Subject had submitted resignation on 25 October 2024 with final date of 15 November 2024. Investigation found no evidence of exfiltration to external systems. Subject cooperated with investigation. All downloaded files confirmed deleted from personal devices.',
   'DLP alert confirmed as true positive. Subject accessed 847 documents across 12 restricted SharePoint libraries. Access was within subject''s technical permissions but outside role scope. No evidence of exfiltration to personal email, cloud storage, or removable media. Subject stated downloads were for personal reference during transition. HR notified. Access revoked on 29 October 2024.',
   '[{"date":"2024-10-25","event":"Subject submits resignation, final date 15 November 2024"},{"date":"2024-10-28","event":"DLP alert triggered at 22:14 PST — bulk download of 847 documents"},{"date":"2024-10-29","event":"Alert escalated to GSII by IT Security"},{"date":"2024-10-29","event":"Subject access revoked pending investigation"},{"date":"2024-10-30","event":"Subject interview conducted — cooperated fully"},{"date":"2024-11-01","event":"Device forensics completed — no exfiltration confirmed"},{"date":"2024-11-15","event":"Investigation closed — no further action"}]',
   'DLP alert logs (Exhibit A), SharePoint access logs (Exhibit B), device forensics report (Exhibit C), subject interview transcript (Exhibit D)',
   1, 1, 1, 1, 1, 1, 1, 'James Okafor', 1, NOW(), NOW()),

  (2, 'IR-2024-022', 'Unknown Subject', 'N/A', 'CASE-2024-081',
   '2024-12-03', 'sme_review',
   'Physical Security Breach — Data Centre Access', '2024-11-19', 'Facilities & Physical Security',
   'Physical Security', 'Unauthorised Access', 1,
   'Sarah Chen', 'Singapore Data Centre, Level B2', 'Facilities & Physical Security',
   'Investigation initiated following access control system alert at Singapore Data Centre on 19 November 2024 at 03:22 SGT. Alert indicated tailgating event at Level B2 server room entrance. CCTV review initiated by on-site security team.',
   'CCTV review identified an unknown male individual who gained access to Level B2 server room by tailgating an authorised employee (Employee A) at 03:22 SGT on 19 November 2024. Unknown subject remained in Level B2 for 14 minutes before exiting via emergency stairwell. Subject was not captured on exit CCTV. No equipment was removed from the facility. Server room audit confirmed no physical tampering with hardware.',
   'Unknown subject identified on CCTV — male, approx. 30-35 years, dark clothing, no visible ID badge. Employee A (authorised) did not notice tailgating. Physical inspection of all server racks confirmed no tampering. No evidence of data extraction via physical means. Incident reported to Singapore Police Force on 20 November 2024 (Police Report No. F/20112024/2047). Investigation ongoing pending police response.',
   '[{"date":"2024-11-19","event":"Tailgating event at 03:22 SGT — unknown subject enters Level B2"},{"date":"2024-11-19","event":"Unknown subject exits via emergency stairwell at 03:36 SGT"},{"date":"2024-11-19","event":"On-site security team reviews CCTV footage at 06:00 SGT"},{"date":"2024-11-20","event":"GSII notified — investigation initiated"},{"date":"2024-11-20","event":"Singapore Police Force report filed"},{"date":"2024-11-22","event":"Physical audit of server room completed — no tampering found"},{"date":"2024-12-03","event":"Report submitted for SME review"}]',
   'CCTV footage (Exhibit A — 14 min clip), access control logs (Exhibit B), server room audit report (Exhibit C), police report reference (Exhibit D)',
   1, 1, 1, 0, 1, 0, 1, 'Sarah Chen', 1, NOW(), NOW())
`);
console.log('✓ Investigation reports seeded');

// ─── Risk Assessments (TRA/ERA) ───────────────────────────────────────────────
await conn.query(`INSERT IGNORE INTO ra_reports
  (id, reportRef, reportType, location, country, eventName, venue, eventDate, 
   pubDate, asOfDate, riskRating, workflowStatus,
   execSummary, countryOverview, securityEnvironment, terrorismNotes, crimeNotes,
   civilUnrestNotes, healthNotes, naturalDisasterNotes, transportNotes, recommendations,
   doneExec, doneCountry, doneSecurity, doneTerrorism, doneCrime, doneCivilUnrest,
   doneHealth, doneNaturalDisaster, doneTransport, doneRecommendations,
   analyst, createdBy, createdAt, updatedAt) VALUES
  (1, 'TRA-2024-031', 'TRA', 'Nairobi', 'Kenya', NULL, NULL, NULL,
   '2024-11-01', '2024-10-31', 'Medium', 'ready',
   'Kenya presents a MEDIUM risk environment for business travel. The security situation in Nairobi is generally manageable for experienced travellers with appropriate precautions. Key risks include opportunistic crime, periodic civil unrest, and terrorism (primarily in border regions and the Coast). Standard duty of care protocols apply. No travel restrictions in effect for Nairobi.',
   'Kenya is a stable democracy with a functioning multi-party political system. The country is a regional economic hub with a GDP of approx. USD 118B (2023). Political tensions persist following the 2022 elections, with periodic opposition-led protests. The business environment is generally positive, with Nairobi serving as the headquarters for numerous multinational organisations.',
   'The Kenya Police Service and Kenya Defence Forces maintain a visible security presence in Nairobi. Private security is widely used by businesses and hotels. The security environment in Nairobi CBD and Westlands is generally manageable. Heightened security around government buildings and diplomatic missions.',
   'Al-Shabaab maintains a persistent threat to Kenya, primarily targeting border regions (North Eastern Province) and the Coast. The group has conducted attacks in Nairobi historically (Westgate 2013, DusitD2 2019). Threat level in Nairobi is assessed as LOW-MEDIUM. Vigilance advised around hotels, shopping centres, and public gatherings.',
   'Opportunistic crime (bag snatching, phone theft) is common in Nairobi CBD. Carjacking incidents reported, particularly at night. Avoid displaying valuables. Use reputable transport providers. Avoid walking after dark in unfamiliar areas.',
   'Periodic protests and demonstrations occur in Nairobi, typically related to political or economic grievances. Protests can turn confrontational. Monitor local media. Avoid protest areas.',
   'Malaria risk present — prophylaxis recommended. Yellow fever vaccination required. Medical facilities in Nairobi are adequate for routine care; serious cases may require medical evacuation. Ensure comprehensive travel insurance with medical evacuation cover.',
   'Kenya is located in a seismically active region. Flooding risk during long rains (March-May) and short rains (October-December). No significant volcanic risk.',
   'Road safety is a significant concern — Kenya has a high road traffic accident rate. Use reputable drivers and vehicles. Avoid night driving outside Nairobi. Jomo Kenyatta International Airport (NBO) is the primary international gateway — standard security protocols apply.',
   'Recommended precautions: (1) Register with your embassy upon arrival. (2) Use hotel-recommended or company-approved transport only. (3) Maintain situational awareness in public spaces. (4) Carry copies of travel documents. (5) Ensure 24/7 emergency contact details are available. (6) Brief travellers on emergency procedures and assembly points.',
   1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 'Priya Nair', 1, NOW(), NOW()),

  (2, 'ERA-2024-008', 'ERA', NULL, 'United Arab Emirates', 'GITEX Global 2025', 
   'Dubai World Trade Centre', '2025-10-13',
   '2024-12-01', '2024-11-30', 'Low', 'ready',
   'GITEX Global 2025 at Dubai World Trade Centre presents a LOW risk environment. The UAE maintains a robust security posture and GITEX is a well-established, professionally managed event with comprehensive security arrangements. Standard event security protocols apply. No specific threat intelligence identified for this event.',
   'The UAE is a stable, authoritarian state with a strong security apparatus. Dubai is one of the safest cities in the world for international business events. The political environment is stable. No elections scheduled. Government maintains strict control over public gatherings and demonstrations.',
   'UAE security forces maintain a high-visibility presence at major international events. GITEX has a dedicated security management team with coordination with Dubai Police and UAE State Security. Access control, CCTV, and bag screening are standard at the venue.',
   'The terrorism threat in the UAE is assessed as LOW. The UAE has not experienced a significant domestic terrorism incident since 2022 (Houthi drone attacks on Abu Dhabi, which targeted infrastructure rather than public gatherings). No specific threat intelligence for GITEX.',
   'Crime rates in Dubai are very low. Petty crime targeting tourists and business travellers is rare. Cybercrime and social engineering targeting conference attendees is a more relevant risk — brief attendees on device security and public Wi-Fi risks.',
   'Public demonstrations are prohibited in the UAE without government authorisation. No civil unrest risk.',
   'No significant health risks for UAE travel. Standard travel health precautions apply. Medical facilities in Dubai are excellent.',
   'Seismic activity is low. No significant natural disaster risk during October.',
   'Dubai International Airport (DXB) is a major international hub with excellent connectivity. Road transport in Dubai is generally safe. Taxis and ride-hailing services (Careem, Uber) are reliable.',
   'Recommended precautions: (1) Register attendees with company travel tracking system. (2) Brief on device security — use VPN, avoid public Wi-Fi for sensitive communications. (3) Ensure all attendees have emergency contact details. (4) Standard event security protocols apply — no additional measures required.',
   1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 'James Okafor', 1, NOW(), NOW()),

  (3, 'TRA-2024-035', 'TRA', 'Bogotá', 'Colombia', NULL, NULL, NULL,
   '2024-12-10', '2024-12-09', 'High', 'analyst_draft',
   'Colombia presents a HIGH risk environment for business travel. While Bogotá has improved significantly in recent years, persistent security challenges including organised crime, express kidnapping, and narco-related violence require enhanced precautions. Travellers should follow strict security protocols and use vetted security providers.',
   'Colombia is a middle-income democracy with a GDP of approx. USD 363B (2023). The security situation has improved markedly since the 2016 FARC peace agreement, but armed groups (ELN, FARC dissidents, criminal organisations) remain active. Bogotá is the political and economic centre with a functioning business environment.',
   'Colombian National Police and military maintain security in Bogotá. Private security is essential for business operations. The security environment varies significantly by neighbourhood — Zona Rosa, Chapinero, and Usaquén are relatively safe; La Candelaria and southern districts require heightened caution.',
   'ELN and FARC dissident groups operate primarily in rural areas and border regions. Terrorism risk in Bogotá CBD is LOW-MEDIUM. Car bomb incidents have occurred historically in business districts. Vigilance advised.',
   'Express kidnapping (paseo millonario) is a significant risk — victims are forced to withdraw cash from ATMs. Avoid taxis hailed on the street; use only app-based or hotel-arranged transport. Robbery and assault risk is elevated, particularly after dark.',
   'Periodic strikes and protests occur. Monitor local media. Avoid protest areas.',
   'Yellow fever vaccination recommended for travel outside Bogotá. Altitude sickness possible (Bogotá is at 2,600m). Medical facilities in Bogotá are adequate for routine care.',
   'Bogotá is located in a seismically active zone. Earthquake preparedness protocols apply.',
   'El Dorado International Airport (BOG) is the main gateway. Road transport: use only vetted, company-approved drivers. Avoid night driving outside the city.',
   'Enhanced precautions required: (1) Use vetted security provider for ground transport — no street taxis. (2) Maintain low profile — avoid displaying valuables or discussing travel plans publicly. (3) Vary routes and routines. (4) Ensure 24/7 security support contact available. (5) Brief travellers on express kidnapping awareness. (6) Consider security escort for high-profile individuals.',
   1, 1, 1, 1, 1, 0, 1, 0, 1, 0, 'Sarah Chen', 1, NOW(), NOW())
`);
console.log('✓ Risk assessments seeded');

await conn.end();
console.log('\nAll report demo data seeded successfully!');
