/**
 * Country Risk Register Router
 * Manages country/location risk ratings that feed into ERA/TRA auto-population
 */
import { z } from "zod";
import { router, protectedProcedure } from "../_core/trpc";
import { invokeLLM } from "../_core/llm";
import { evaluateNotificationRules } from "../notificationEvaluator";
import { rawQuery, rawExecute } from "../rawDb";
import { getCountryByCode, searchCountries, getRecentEarthquakes, getWeather, getAirQuality, getFedTreasuryDebt } from "../services/publicApis";
import { logger } from "../logger";

const SEED_COUNTRIES = [
  { countryName: "United Kingdom", countryCode: "GB", region: "EMEA", riskRating: "Low", trend: "Stable", terrorismScore: 35, crimeScore: 30, civilUnrestScore: 25, healthScore: 15, naturalDisasterScore: 10, transportScore: 10, summary: "Generally stable with low-medium threat environment. Terrorism risk remains present but managed. High-quality infrastructure and healthcare." },
  { countryName: "France", countryCode: "FR", region: "EMEA", riskRating: "Low", trend: "Stable", terrorismScore: 40, crimeScore: 35, civilUnrestScore: 40, healthScore: 15, naturalDisasterScore: 15, transportScore: 10, summary: "Stable democratic environment with periodic civil unrest. Terrorism threat remains elevated. Strong infrastructure." },
  { countryName: "Germany", countryCode: "DE", region: "EMEA", riskRating: "Low", trend: "Stable", terrorismScore: 30, crimeScore: 25, civilUnrestScore: 20, healthScore: 15, naturalDisasterScore: 10, transportScore: 10, summary: "Low risk environment. Strong rule of law and security services. Periodic far-right and far-left extremist activity." },
  { countryName: "United States", countryCode: "US", region: "AMER", riskRating: "Low", trend: "Stable", terrorismScore: 35, crimeScore: 40, civilUnrestScore: 35, healthScore: 20, naturalDisasterScore: 30, transportScore: 10, summary: "Generally stable with regional variation. Crime rates vary significantly by city. Natural disaster risk in coastal and tornado-prone areas." },
  { countryName: "Singapore", countryCode: "SG", region: "APAC", riskRating: "Low", trend: "Stable", terrorismScore: 20, crimeScore: 10, civilUnrestScore: 10, healthScore: 15, naturalDisasterScore: 15, transportScore: 5, summary: "Very low risk environment. Strict rule of law, low crime, excellent infrastructure. Regional terrorism risk from SE Asia." },
  { countryName: "Japan", countryCode: "JP", region: "APAC", riskRating: "Low", trend: "Stable", terrorismScore: 15, crimeScore: 15, civilUnrestScore: 10, healthScore: 20, naturalDisasterScore: 70, transportScore: 10, summary: "Very low crime and terrorism risk. Significant natural disaster risk — earthquakes, tsunamis, typhoons. Excellent emergency response capability." },
  { countryName: "India", countryCode: "IN", region: "APAC", riskRating: "Medium", trend: "Stable", terrorismScore: 45, crimeScore: 50, civilUnrestScore: 45, healthScore: 40, naturalDisasterScore: 40, transportScore: 35, summary: "Medium risk with significant regional variation. Terrorism risk in border regions. Civil unrest during political events. Infrastructure quality varies." },
  { countryName: "Brazil", countryCode: "BR", region: "LATAM", riskRating: "High", trend: "Stable", terrorismScore: 20, crimeScore: 75, civilUnrestScore: 50, healthScore: 35, naturalDisasterScore: 30, transportScore: 30, summary: "High crime rate, particularly in urban areas. Gang violence and kidnapping risk. Political instability periods. Significant infrastructure gaps outside major cities." },
  { countryName: "Mexico", countryCode: "MX", region: "LATAM", riskRating: "High", trend: "Deteriorating", terrorismScore: 25, crimeScore: 80, civilUnrestScore: 45, healthScore: 30, naturalDisasterScore: 35, transportScore: 25, summary: "High cartel-related violence, particularly in border regions and certain states. Kidnapping risk. Significant variation by region — Mexico City vs northern states." },
  { countryName: "Russia", countryCode: "RU", region: "EMEA", riskRating: "Critical", trend: "Deteriorating", terrorismScore: 55, crimeScore: 50, civilUnrestScore: 60, healthScore: 30, naturalDisasterScore: 20, transportScore: 30, summary: "Critical risk due to ongoing conflict in Ukraine and international sanctions. Arbitrary detention risk for foreign nationals. Significant cyber threat actor. Travel strongly discouraged." },
  { countryName: "China", countryCode: "CN", region: "APAC", riskRating: "Medium", trend: "Stable", terrorismScore: 25, crimeScore: 30, civilUnrestScore: 35, healthScore: 25, naturalDisasterScore: 35, transportScore: 15, summary: "Medium risk. Low street crime but significant surveillance environment. Arbitrary detention risk. Cyber espionage concerns for business travellers. Regional variation." },
  { countryName: "South Africa", countryCode: "ZA", region: "EMEA", riskRating: "High", trend: "Deteriorating", terrorismScore: 30, crimeScore: 80, civilUnrestScore: 55, healthScore: 35, naturalDisasterScore: 20, transportScore: 30, summary: "High crime rate including violent crime and carjacking. Load-shedding impacts infrastructure. Civil unrest risk. Significant inequality driving crime." },
  { countryName: "Israel", countryCode: "IL", region: "EMEA", riskRating: "Critical", trend: "Deteriorating", terrorismScore: 85, crimeScore: 30, civilUnrestScore: 65, healthScore: 20, naturalDisasterScore: 15, transportScore: 20, summary: "Critical risk due to ongoing conflict. Rocket and missile attacks. Regional escalation risk. Travel to Gaza and border areas strictly prohibited." },
  { countryName: "Ukraine", countryCode: "UA", region: "EMEA", riskRating: "Critical", trend: "Deteriorating", terrorismScore: 90, crimeScore: 40, civilUnrestScore: 60, healthScore: 40, naturalDisasterScore: 20, transportScore: 50, summary: "Critical risk due to active armed conflict with Russia. Ongoing missile and drone attacks across the country. All non-essential travel strongly discouraged." },
  { countryName: "Nigeria", countryCode: "NG", region: "EMEA", riskRating: "High", trend: "Stable", terrorismScore: 65, crimeScore: 70, civilUnrestScore: 55, healthScore: 45, naturalDisasterScore: 30, transportScore: 40, summary: "High risk. Boko Haram and ISWAP activity in north. Kidnapping for ransom risk. Significant crime in Lagos. Infrastructure challenges. Regional variation is significant." },
];

export const countryRiskRouter = router({
  list: protectedProcedure
    .input(z.object({ region: z.string().max(1024).optional(), riskRating: z.string().optional() }))
    .query(async ({ input, ctx }) => {
      
        let sql = "SELECT * FROM country_risk_register WHERE 1=1";
        const params: any[] = [];
        if (input.region) { sql += " AND region = ?"; params.push(input.region); }
        if (input.riskRating) { sql += " AND risk_rating = ?"; params.push(input.riskRating); }
        sql += " ORDER BY risk_rating DESC, country_name ASC";
        const rows = await rawQuery(sql, params) as any[];
        return rows as any[];
    }),

  get: protectedProcedure
    .input(z.object({ id: z.number() }))
    .query(async ({ input, ctx }) => {
      
        const rows = await rawQuery("SELECT * FROM country_risk_register WHERE id = ? LIMIT 1", [input.id]) as any[];
        return rows[0] ?? null;
    }),

  getByCountry: protectedProcedure
    .input(z.object({ countryName: z.string() }))
    .query(async ({ input, ctx }) => {
      
        const rows = await rawQuery(
          "SELECT * FROM country_risk_register WHERE country_name LIKE ? LIMIT 1",
          [`%${input.countryName}%`]
        ) as any[];
        return rows[0] ?? null;
    }),

  create: protectedProcedure
    .input(z.object({
      countryName: z.string().min(1),
      countryCode: z.string().min(2).max(8),
      region: z.string().max(64).optional(),
      riskRating: z.enum(["Low", "Medium", "High", "Critical"]),
      trend: z.enum(["Improving", "Stable", "Deteriorating"]).optional(),
      terrorismScore: z.number().min(0).max(100).optional(),
      crimeScore: z.number().min(0).max(100).optional(),
      civilUnrestScore: z.number().min(0).max(100).optional(),
      healthScore: z.number().min(0).max(100).optional(),
      naturalDisasterScore: z.number().min(0).max(100).optional(),
      transportScore: z.number().min(0).max(100).optional(),
      summary: z.string().max(100000).optional(),
      travelAdvice: z.string().max(1024).optional(),
      keyThreats: z.string().max(1024).optional(),
      analyst: z.string().max(1024).optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      
        await rawExecute(
        `INSERT INTO country_risk_register 
           (country_name, country_code, region, risk_rating, trend, terrorism_score, crime_score, civil_unrest_score, health_score, natural_disaster_score, transport_score, summary, travel_advice, key_threats, analyst, created_by, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW(), NOW())`,
          [
            input.countryName, input.countryCode, input.region ?? "",
            input.riskRating, input.trend ?? "Stable",
            input.terrorismScore ?? 0, input.crimeScore ?? 0, input.civilUnrestScore ?? 0,
            input.healthScore ?? 0, input.naturalDisasterScore ?? 0, input.transportScore ?? 0,
            input.summary ?? null, input.travelAdvice ?? null, input.keyThreats ?? null,
            input.analyst ?? null, ctx.user.id,
          ]
        );
        return { success: true };
    }),

  update: protectedProcedure
    .input(z.object({
      id: z.number(),
      riskRating: z.enum(["Low", "Medium", "High", "Critical"]).optional(),
      trend: z.enum(["Improving", "Stable", "Deteriorating"]).optional(),
      terrorismScore: z.number().min(0).max(100).optional(),
      crimeScore: z.number().min(0).max(100).optional(),
      civilUnrestScore: z.number().min(0).max(100).optional(),
      healthScore: z.number().min(0).max(100).optional(),
      naturalDisasterScore: z.number().min(0).max(100).optional(),
      transportScore: z.number().min(0).max(100).optional(),
      summary: z.string().max(100000).optional(),
      travelAdvice: z.string().max(1024).optional(),
      keyThreats: z.string().max(1024).optional(),
      analyst: z.string().max(1024).optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      
        const { id, ...fields } = input;

        // Fetch old risk rating for change detection
        let oldRating: string | undefined;
        let countryName: string | undefined;
        if (fields.riskRating) {
          const existing = await rawQuery(
            "SELECT risk_rating, country_name FROM country_risk_register WHERE id = ? LIMIT 1",
            [id]
          ) as any[];
          if (existing.length > 0) {
            oldRating = existing[0].risk_rating;
            countryName = existing[0].country_name;
          }
        }

        const setClauses = Object.keys(fields).map(k => {
          const col = k.replace(/([A-Z])/g, '_$1').toLowerCase();
          return `${col} = ?`;
        });
        const values = [...Object.values(fields), id];
        await rawExecute(
        `UPDATE country_risk_register SET ${setClauses.join(', ')}, last_reviewed_at = NOW(), updated_at = NOW() WHERE id = ?`,
          values
        );

        // Fire notification rules if risk rating changed
        if (fields.riskRating && oldRating && fields.riskRating !== oldRating) {
          evaluateNotificationRules("country_risk_changed", {
            countryName,
            oldRating,
            newRating: fields.riskRating,
            title: `${countryName}: risk changed ${oldRating} → ${fields.riskRating}`,
          }).catch(() => {});
        }

        return { success: true };
    }),

  delete: protectedProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input, ctx }) => {
      
        await rawExecute(
        "DELETE FROM country_risk_register WHERE id = ?", [input.id]);
        return { success: true };
    }),

  // Seed default countries
  seed: protectedProcedure.mutation(async ({ ctx }) => {
    
      let seeded = 0;
      for (const c of SEED_COUNTRIES) {
        const existing = await rawQuery(
          "SELECT id FROM country_risk_register WHERE country_code = ? LIMIT 1",
          [c.countryCode]
        ) as any[];
        if (existing.length > 0) continue;
        await rawExecute(
        `INSERT INTO country_risk_register (country_name, country_code, region, risk_rating, trend, terrorism_score, crime_score, civil_unrest_score, health_score, natural_disaster_score, transport_score, summary, created_by, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW(), NOW())`,
          [c.countryName, c.countryCode, c.region, c.riskRating, c.trend, c.terrorismScore, c.crimeScore, c.civilUnrestScore, c.healthScore, c.naturalDisasterScore, c.transportScore, c.summary, ctx.user.id]
        );
        seeded++;
      }
      return { seeded };
  }),

  // AI: auto-generate a risk assessment for a country/location
  aiAutoPopulate: protectedProcedure
    .input(z.object({
      countryName: z.string().max(1024),
      eventName: z.string().max(1024).optional(),
      eventDate: z.string().max(1024).optional(),
      reportType: z.enum(["ERA", "TRA"]),
    }))
    .mutation(async ({ input, ctx }) => {
      
        // Get country risk data
        const countryRows = await rawQuery(
          "SELECT * FROM country_risk_register WHERE country_name LIKE ? LIMIT 1",
          [`%${input.countryName}%`]
        ) as any[];
        const country = countryRows[0];

        // Get recent RAZOR entries for this region
        const region = country?.region ?? "GLOBAL";
        const since = Date.now() - 30 * 24 * 60 * 60 * 1000; // last 30 days
        const razorRows = await rawQuery(
          "SELECT title, summary, severity, category, created_at FROM razor_osint_entries WHERE (region = ? OR region = 'GLOBAL') AND created_at > ? AND dismissed = 0 ORDER BY created_at DESC LIMIT 15",
          [region, since]
        ) as any[];

        const countryContext = country
          ? `Country: ${country.country_name} (${country.country_code})
Risk Rating: ${country.risk_rating} | Trend: ${country.trend}
Terrorism Score: ${country.terrorism_score}/100 | Crime Score: ${country.crime_score}/100
Civil Unrest Score: ${country.civil_unrest_score}/100 | Health Score: ${country.health_score}/100
Natural Disaster Score: ${country.natural_disaster_score}/100 | Transport Score: ${country.transport_score}/100
Summary: ${country.summary ?? "No summary available"}
Travel Advice: ${country.travel_advice ?? "No specific travel advice on record"}
Key Threats: ${country.key_threats ?? "No specific threats recorded"}`
          : `Country: ${input.countryName} — No risk register entry found. Use general knowledge.`;

        const razorContext = razorRows.length > 0
          ? `Recent Intelligence (Last 30 Days):\n${razorRows.map((r: any) => `- [${r.severity?.toUpperCase()}] ${r.title}: ${r.summary?.slice(0, 200) ?? ""}`).join("\n")}`
          : "No recent intelligence entries for this region.";

        const isERA = input.reportType === "ERA";
        const eventContext = isERA && input.eventName
          ? `Event: ${input.eventName}${input.eventDate ? ` on ${input.eventDate}` : ""}`
          : "";

        const resp = await invokeLLM({
          messages: [
            {
              role: "system",
              content: `You are a senior security risk analyst completing a ${input.reportType} (${isERA ? "Event Risk Assessment" : "Travel Risk Assessment"}) report. Generate comprehensive, professional content for all 9 sections based on the country risk data and recent intelligence provided. Be specific, actionable, and evidence-based. Format each section clearly.`,
            },
            {
              role: "user",
              content: `${eventContext ? eventContext + "\n\n" : ""}${countryContext}\n\n${razorContext}\n\nGenerate complete content for these 9 sections:\n1. Executive Summary\n2. ${isERA ? "Event & Venue Overview" : "Destination Overview"}\n3. Terrorism & Extremism\n4. Crime & Personal Safety\n5. Civil Unrest & Political Stability\n6. Health & Medical\n7. Natural Disaster & Environmental\n8. Transport & Infrastructure\n9. Recommendations & Mitigations\n\nFormat each section with its number and title as a heading.`,
            },
          ],
        });

        const content = String(resp.choices?.[0]?.message?.content ?? "");
        return {
          content,
          countryRisk: country ?? null,
          razorEntriesUsed: razorRows.length,
          region,
        };
    }),

  // AI: run all 15 structured risk assessment questions for a country
  runAssessment: protectedProcedure
    .input(z.object({
      country: z.string().min(1),
      context: z.string().max(1024).optional(), // optional extra context (event, date, etc.)
    }))
    .mutation(async ({ input, ctx }) => {
      const QUESTIONS = [
        { id: 'q1', category: 'Transport', label: 'Public Transportation Safety', question: 'Is public transportation (buses, subway systems, etc) considered safe?', options: ['Yes, public transit is considered safe and opportunistic crimes are rare.', 'Public transit is considered safe but opportunistic crimes occur occasionally.', 'Somewhat, public transit is acceptable but some forms are safer than others and opportunistic crimes are common.', 'No, public transit may be acceptable for locals, but foreigners are often targeted.', 'No, public transit is not safe and opportunistic crime and/or violence occurs frequently.', 'Not Applicable'] },
        { id: 'q2', category: 'Transport', label: 'Taxi Safety', question: 'Is taking a taxi considered safe?', options: ['Taxis are safe and readily available - hailing street taxis is considered safe.', 'Travelers should only use official taxis. Taxis will usually try to overcharge foreigners.', 'Taxis are suitable but travelers should not hail street taxis. Use official radio taxis or hotel-recommended taxis.', 'Taxi travel at night should be avoided and/or taxis should be avoided due to robbery/assault incidents.', 'Only travel in private transport with a trusted local contact; Taxis should be avoided.', 'Not Applicable'] },
        { id: 'q3', category: 'Transport', label: 'Ride-Share Safety', question: 'Is it safe to use app-based ride-share services (Uber, Lyft, Cabify, etc.)?', options: ['App-based ride-share services are considered safe to use.', 'App-based ride-share services are considered safe but may be unreliable.', 'App-based ride-share services are safe but taxi drivers have been known to attack drivers.', 'App-based ride-share services are not safe due to the risk of criminal incidents and assault.', 'App-based ride-share services are not safe due to the risk of murder.', 'App-based ride-share services do not exist in this location.'] },
        { id: 'q4', category: 'Security', label: 'Insurgency / Armed Groups', question: 'Is there currently an insurgency in the country? How widespread is active fighting? Consider criminal organizations (cartels, gangs, militia).', options: ['No, None', 'Yes, A small, sparsely populated area', 'Yes, Up to a quarter of the country, including up to 1 urban area', 'Yes, Up to half of the country', 'Active civil war including major urban areas', 'Not Applicable'] },
        { id: 'q5', category: 'Security', label: 'Targets of Violence', question: 'What are the targets of criminal organization or ideological-driven violence?', options: ['Targets government infrastructure or employees only in areas that do not risk collateral damage to civilians', 'Targeting certain groups of civilians (e.g. religious or ethnic minorities), or businesses targeted rarely (less than once every 3 years)', 'General soft targets (e.g. grocery shopping, retail, concerts) or businesses targeted consistently (1-2 times per year)', 'Civilian transportation (e.g. airports, subways, etc.) or technology businesses targeted consistently', 'Social media companies are targeted regularly', 'Not Applicable'] },
        { id: 'q6', category: 'Civil Unrest', label: 'Protest Activity', question: 'Is protest activity in the country/location typically peaceful or does it escalate to violence?', options: ['Protest activity is peaceful, with no history of escalating to violence', 'Protest activity is generally peaceful, with infrequent incidents of vandalism or violence', 'These can be confrontational and occasionally turn violent.', 'Protest activity frequently escalates', 'Protest activity almost always escalated to violence and vandalism', 'Not Applicable'] },
        { id: 'q7', category: 'Civil Unrest', label: 'Office Protest History', question: 'Have there been any protests at company offices in the past year in this country?', options: ['There have never been any protests at the office.', '3 or less small (20 or fewer people) peaceful protests have occurred in the last year.', 'Between 3 and 10 small (20 or fewer people) peaceful protests have occurred in the last year.', 'Either protests frequently occur (more than 10 in the last year) or a few protests are medium-large (20+ people).', 'Several protests have occurred and/or protest activity has escalated to vandalism and/or violence', 'There are no offices in this country'] },
        { id: 'q8', category: 'Infrastructure', label: 'Infrastructure Quality', question: 'What is the standard/quality of the country\'s infrastructure - considering more than just major cities?', options: ['Infrastructure is of high quality and disruptions are rare. (e.g. United States, United Kingdom)', 'Infrastructure is generally stable but disruptions are sometimes reported. (e.g. Turkey)', 'Infrastructure varies in quality and disruptions occur with regular frequency. (e.g. Argentina, Mexico)', 'Infrastructure is of poor quality and disruptions are constant. Backup measures not easily available. (e.g. Venezuela)', 'Infrastructure either does not exist or is deteriorating without likelihood of improvement. (e.g. Afghanistan, Haiti)', 'Not Applicable'] },
        { id: 'q9', category: 'Natural Hazards', label: 'Seismic / Volcanic Risk', question: 'Risk from Volcano, Earthquake, or Tsunami activity', options: ['No, the location never or almost never experiences seismic activity, volcanic activity or tsunamis', 'Sometimes, the location historically has experienced such activity and it sometimes impacts local infrastructure', 'Yes, the location often experiences such activity, though it typically does not have a significant impact', 'Yes, the location often experiences such activity, and sometimes it has a significant impact on infrastructure and safety', 'Yes, the location often experiences such activity and it frequently results in heavy destruction', 'Not Applicable'] },
        { id: 'q10', category: 'Health', label: 'Infectious Disease Outbreak', question: 'Is there currently an outbreak of an infectious disease in this location?', options: ['No, there are no current outbreaks at the location', 'Yes, outbreak present but vaccines/measures available; medical infrastructure adequate', 'Yes, outbreak present; vaccines available but medical infrastructure limited OR multiple outbreaks with adequate medical infrastructure', 'Yes, severe outbreak or multiple outbreaks; medical infrastructure limited', 'Yes, outbreaks of several diseases with limited infrastructure OR a novel disease outbreak', 'Not Applicable'] },
        { id: 'q11', category: 'Legal & Cultural', label: 'LGBTQ+ Traveler Considerations', question: 'Are there important legal or cultural considerations for LGBTQ+ travelers?', options: ['No, there are no local laws against homosexuality and social attitudes are generally accepting.', 'Some, there are no local laws but social attitudes towards the LGBTQ+ community are NOT accepting', 'Some, no local laws but it is not socially acceptable and LGBTQ+ travelers may face discrimination or harassment.', 'Yes, homosexuality and/or homosexual relations are illegal. LGBTQ+ travelers may face discrimination or harassment.', 'Yes, homosexuality is illegal with severe penalties including fines, jail time, or death.', 'Not Applicable'] },
        { id: 'q12', category: 'Legal & Cultural', label: 'Female Traveler Considerations', question: 'Are there important cultural considerations for female travelers?', options: ['No legal restrictions on women\'s rights; sexual harassment in public spaces is infrequent.', 'No legal restrictions and sexual harassment occurs occasionally or is limited to nighttime/isolated areas.', 'Country imposes legal limits on women\'s rights and/or sexual harassment is common.', 'Country imposes strict legal limits on women\'s rights and travelers have been targets of sexual assault. Women should not travel alone.', 'Not Applicable'] },
        { id: 'q13', category: 'Human Rights', label: 'Atrocity Crimes', question: 'Have there been verified atrocity crimes in the country within the last 10 years (genocide, crimes against humanity, war crimes)?', options: ['No, there have been no verified atrocities recorded in the country in the last 10 years', 'Serious Concern: There is a serious risk of occurrence or recurrence of mass atrocity crimes within the foreseeable future.', 'Imminent Risk: The situation is reaching a critical threshold and the risk of mass atrocity crimes is very high.', 'Current Crisis: Mass atrocity crimes are occurring'] },
        { id: 'q14', category: 'Conflict', label: 'Conflict Intensity (HIIK)', question: 'What is the country\'s current conflict intensity? (HIIK Conflict Barometer methodology)', options: ['No Conflict', '1 - Dispute', '2 - Non-Violent Crisis', '3 - Violent Crisis', '4 - Limited War', '5 - War', 'Not Applicable'] },
        { id: 'q15', category: 'Sanctions', label: 'International Sanctions', question: 'Has the United States, the European Union or the United Nations imposed economic sanctions against the country?', options: ['There are no sanctions imposed on the country', 'One body has imposed sanctions against the country', 'Two of the bodies have imposed sanctions on the country', 'All three bodies have imposed sanctions on the country', 'Not Applicable'] },
      ];

      const questionsText = QUESTIONS.map((q, i) =>
        `Q${i + 1}. [${q.category}] ${q.label}: ${q.question}\nOptions:\n${q.options.map((o, j) => `  ${j + 1}. ${o}`).join('\n')}`
      ).join('\n\n');

      const llmMessages = [
        {
          role: 'system' as const,
          content: `You are a Geopolitical Specialist embedded within an Intelligence team. You are completing a structured country risk assessment form. For each question, select the most appropriate answer option based on current, verified information from reputable sources (US State Dept, UK FCDO, Canadian travel advisories, Australian Smartraveller, ISOS, Crisis Group, HIIK Conflict Barometer, CDC, UN sanctions lists). Be accurate, evidence-based, and conservative in your assessments. If uncertain, select the more cautious option.`,
        },
        {
          role: 'user' as const,
          content: `Country being assessed: ${input.country}${input.context ? '\nAdditional context: ' + input.context : ''}\n\nPlease answer all 15 questions below. For each question, respond with:\n- The question ID (e.g. q1)\n- The selected option number (1-6)\n- The selected option text (exact match from the list)\n- A brief 1-2 sentence justification citing your source or reasoning\n- A risk score for this question from 1 (lowest risk) to 5 (highest risk)\n\nRespond ONLY with valid JSON matching this structure:\n{ "answers": [{ "id": "q1", "selectedOption": 1, "selectedText": "...", "justification": "...", "riskScore": 1 }], "overallRiskRating": "Low|Medium|High|Critical", "overallRiskScore": 1, "executiveSummary": "...", "keyThreats": ["..."], "travelRecommendations": ["..."] }\n\nQuestions:\n${questionsText}`,
        },
      ];

      let resp: any;
      try {
        resp = await invokeLLM({
          messages: llmMessages,
          response_format: {
            type: 'json_schema',
            json_schema: {
              name: 'country_risk_assessment',
              strict: true,
              schema: {
                type: 'object',
                properties: {
                  answers: {
                    type: 'array',
                    items: {
                      type: 'object',
                      properties: {
                        id: { type: 'string' },
                        selectedOption: { type: 'integer' },
                        selectedText: { type: 'string' },
                        justification: { type: 'string' },
                        riskScore: { type: 'integer' },
                      },
                      required: ['id', 'selectedOption', 'selectedText', 'justification', 'riskScore'],
                      additionalProperties: false,
                    },
                  },
                  overallRiskRating: { type: 'string' },
                  overallRiskScore: { type: 'integer' },
                  executiveSummary: { type: 'string' },
                  keyThreats: { type: 'array', items: { type: 'string' } },
                  travelRecommendations: { type: 'array', items: { type: 'string' } },
                },
                required: ['answers', 'overallRiskRating', 'overallRiskScore', 'executiveSummary', 'keyThreats', 'travelRecommendations'],
                additionalProperties: false,
              },
            },
          },
        });
      } catch (schemaErr) {
        // Fallback: retry without strict json_schema (some models don't support it)
        logger.warn({ err: (schemaErr as Error).message }, '[CountryRisk] json_schema failed, retrying with json_object:');
        resp = await invokeLLM({
          messages: llmMessages,
          response_format: { type: 'json_object' },
        });
      }

      const raw = String(resp.choices?.[0]?.message?.content ?? '{}');
      let parsed: any;
      try { parsed = JSON.parse(raw); } catch { parsed = { answers: [], overallRiskRating: 'Unknown', overallRiskScore: 0, executiveSummary: raw, keyThreats: [], travelRecommendations: [] }; }

      return {
        country: input.country,
        questions: QUESTIONS,
        answers: parsed.answers ?? [],
        overallRiskRating: parsed.overallRiskRating ?? 'Unknown',
        overallRiskScore: parsed.overallRiskScore ?? 0,
        executiveSummary: parsed.executiveSummary ?? '',
        keyThreats: parsed.keyThreats ?? [],
        travelRecommendations: parsed.travelRecommendations ?? [],
        generatedAt: new Date().toISOString(),
      };
    }),

  // ─── Public API Enrichment ───────────────────────────────────────────────────

  /** REST Countries — enrich country data with population, GDP, borders, etc. */
  getCountryInfo: protectedProcedure
    .input(z.object({ code: z.string().min(2).max(3) }))
    .query(async ({ input }) => getCountryByCode(input.code)),

  /** REST Countries — search countries by name */
  searchCountries: protectedProcedure
    .input(z.object({ name: z.string().min(1).max(100) }))
    .mutation(async ({ input }) => searchCountries(input.name)),

  /** USGS Earthquake — recent seismic events for geo risk */
  getRecentEarthquakes: protectedProcedure
    .input(z.object({ minMagnitude: z.number().optional(), maxResults: z.number().optional(), days: z.number().optional() }).optional())
    .query(async ({ input }) => getRecentEarthquakes(input ?? undefined)),

  /** OpenWeatherMap — current weather for travel risk */
  getWeather: protectedProcedure
    .input(z.object({ lat: z.number(), lon: z.number() }))
    .mutation(async ({ input }) => getWeather(input.lat, input.lon)),

  /** IQAir — air quality for travel risk */
  getAirQuality: protectedProcedure
    .input(z.object({ lat: z.number(), lon: z.number() }))
    .mutation(async ({ input }) => getAirQuality(input.lat, input.lon)),

  /** US Fed Treasury — macroeconomic debt data */
  getFedTreasuryDebt: protectedProcedure
    .query(async () => getFedTreasuryDebt()),

  /** Get recent OSINT activity for a country (by location match + region) */
  getCountryActivity: protectedProcedure
    .input(z.object({
      countryCode: z.string().min(2).max(3),
      countryName: z.string().min(1),
      region: z.string().optional(),
      limit: z.number().min(1).max(50).default(20),
    }))
    .query(async ({ input }) => {
      const locationRows = await rawQuery(
        `SELECT id, title, summary, source, severity, category, location, region, created_at, ai_category, ai_severity
         FROM razor_osint_entries
         WHERE (location LIKE ? OR location LIKE ?)
           AND dismissed = 0
         ORDER BY created_at DESC
         LIMIT ?`,
        [`%${input.countryName}%`, `%${input.countryCode}%`, input.limit]
      ) as any[];

      let regionRows: any[] = [];
      if (input.region && locationRows.length < input.limit) {
        const remaining = input.limit - locationRows.length;
        const existingIds = locationRows.map((r: any) => r.id);
        const placeholders = existingIds.length > 0 ? `AND id NOT IN (${existingIds.join(',')})` : '';
        regionRows = await rawQuery(
          `SELECT id, title, summary, source, severity, category, location, region, created_at, ai_category, ai_severity
           FROM razor_osint_entries
           WHERE region = ? AND dismissed = 0 ${placeholders}
           ORDER BY created_at DESC
           LIMIT ?`,
          [input.region, remaining]
        ) as any[];
      }

      const allEvents = [...locationRows, ...regionRows];
      const severityCounts: Record<string, number> = {};
      const categoryCounts: Record<string, number> = {};
      for (const evt of allEvents) {
        const sev = (evt.severity ?? evt.ai_severity ?? 'medium').toLowerCase();
        severityCounts[sev] = (severityCounts[sev] ?? 0) + 1;
        const cat = evt.ai_category ?? evt.category ?? 'uncategorised';
        categoryCounts[cat] = (categoryCounts[cat] ?? 0) + 1;
      }

      return {
        events: allEvents,
        totalLocationMatches: locationRows.length,
        totalRegionMatches: regionRows.length,
        severityBreakdown: severityCounts,
        categoryBreakdown: categoryCounts,
      };
    }),

  /**
   * Threat Corridor Report — two-country comparison
   * Generates a structured intelligence comparison between two countries
   * using country risk register data + recent RAZOR OSINT activity.
   */
  threatCorridor: protectedProcedure
    .input(z.object({
      countryA: z.string().min(1).max(128),
      countryB: z.string().min(1).max(128),
    }))
    .mutation(async ({ input, ctx }) => {
      // Fetch both country risk profiles
      const [rowsA, rowsB] = await Promise.all([
        rawQuery("SELECT * FROM country_risk_register WHERE country_name LIKE ? OR country_code = ? LIMIT 1", [`%${input.countryA}%`, input.countryA]) as Promise<any[]>,
        rawQuery("SELECT * FROM country_risk_register WHERE country_name LIKE ? OR country_code = ? LIMIT 1", [`%${input.countryB}%`, input.countryB]) as Promise<any[]>,
      ]);
      const cA = rowsA[0];
      const cB = rowsB[0];

      // Fetch recent OSINT for both
      const [osintA, osintB] = await Promise.all([
        rawQuery(
          `SELECT title, summary, severity, category, created_at FROM razor_osint_entries
           WHERE (location LIKE ? OR location LIKE ?) AND dismissed = 0
           ORDER BY created_at DESC LIMIT 10`,
          [`%${cA?.country_name ?? input.countryA}%`, `%${cA?.country_code ?? input.countryA}%`]
        ) as Promise<any[]>,
        rawQuery(
          `SELECT title, summary, severity, category, created_at FROM razor_osint_entries
           WHERE (location LIKE ? OR location LIKE ?) AND dismissed = 0
           ORDER BY created_at DESC LIMIT 10`,
          [`%${cB?.country_name ?? input.countryB}%`, `%${cB?.country_code ?? input.countryB}%`]
        ) as Promise<any[]>,
      ]);

      const buildProfile = (c: any, name: string) => {
        if (!c) return `${name}: No risk register entry found.`;
        return `${c.country_name} (${c.country_code}) — Region: ${c.region}\nRisk Rating: ${c.risk_rating} | Trend: ${c.trend}\nTerrorism: ${c.terrorism_score}/100 | Crime: ${c.crime_score}/100 | Civil Unrest: ${c.civil_unrest_score}/100\nHealth: ${c.health_score}/100 | Natural Disaster: ${c.natural_disaster_score}/100 | Transport: ${c.transport_score}/100\nSummary: ${c.summary ?? "N/A"}\nTravel Advice: ${c.travel_advice ?? "N/A"}\nKey Threats: ${c.key_threats ?? "N/A"}`;
      };

      const buildOsint = (entries: any[]) => {
        if (entries.length === 0) return "No recent OSINT activity.";
        return entries.map((e: any) => `- [${(e.severity ?? "medium").toUpperCase()}] ${e.title}: ${(e.summary ?? "").slice(0, 200)}`).join("\n");
      };

      const resp = await invokeLLM({
        messages: [
          {
            role: "system",
            content: `You are a senior intelligence analyst producing a Threat Corridor Report — a structured comparison of two countries for travel risk, operational planning, and executive briefing. Produce a professional, evidence-based report in JSON format.`,
          },
          {
            role: "user",
            content: `Generate a Threat Corridor Report comparing:\n\n--- COUNTRY A ---\n${buildProfile(cA, input.countryA)}\n\nRecent OSINT:\n${buildOsint(osintA)}\n\n--- COUNTRY B ---\n${buildProfile(cB, input.countryB)}\n\nRecent OSINT:\n${buildOsint(osintB)}\n\nReturn JSON with these keys:\n- executiveSummary (string, 3-4 sentences)\n- corridorRiskRating ("Low" | "Medium" | "High" | "Critical")\n- corridorRiskScore (1-100)\n- comparisonTable (array of { dimension: string, countryA: string, countryB: string, delta: string })\n  Include dimensions: Terrorism, Crime, Civil Unrest, Health, Natural Disaster, Transport, Overall Rating, Trend\n- sharedThreats (array of strings — threats common to both)\n- uniqueThreatsA (array of strings — threats unique to country A)\n- uniqueThreatsB (array of strings — threats unique to country B)\n- travelRecommendations (array of strings)\n- mitigations (array of strings)\n- analystNotes (string, 2-3 sentences of additional context)`,
          },
        ],
        response_format: {
          type: "json_schema",
          json_schema: {
            name: "threat_corridor_report",
            strict: true,
            schema: {
              type: "object",
              properties: {
                executiveSummary: { type: "string" },
                corridorRiskRating: { type: "string" },
                corridorRiskScore: { type: "integer" },
                comparisonTable: {
                  type: "array",
                  items: {
                    type: "object",
                    properties: {
                      dimension: { type: "string" },
                      countryA: { type: "string" },
                      countryB: { type: "string" },
                      delta: { type: "string" },
                    },
                    required: ["dimension", "countryA", "countryB", "delta"],
                    additionalProperties: false,
                  },
                },
                sharedThreats: { type: "array", items: { type: "string" } },
                uniqueThreatsA: { type: "array", items: { type: "string" } },
                uniqueThreatsB: { type: "array", items: { type: "string" } },
                travelRecommendations: { type: "array", items: { type: "string" } },
                mitigations: { type: "array", items: { type: "string" } },
                analystNotes: { type: "string" },
              },
              required: ["executiveSummary", "corridorRiskRating", "corridorRiskScore", "comparisonTable", "sharedThreats", "uniqueThreatsA", "uniqueThreatsB", "travelRecommendations", "mitigations", "analystNotes"],
              additionalProperties: false,
            },
          },
        },
      });

      const raw = String(resp.choices?.[0]?.message?.content ?? "{}");
      let parsed: any;
      try { parsed = JSON.parse(raw); } catch { parsed = { executiveSummary: raw, corridorRiskRating: "Unknown", corridorRiskScore: 0, comparisonTable: [], sharedThreats: [], uniqueThreatsA: [], uniqueThreatsB: [], travelRecommendations: [], mitigations: [], analystNotes: "" }; }

      const countryAName = cA?.country_name ?? input.countryA;
      const countryBName = cB?.country_name ?? input.countryB;
      const countryCodeAVal = cA?.country_code ?? "";
      const countryCodeBVal = cB?.country_code ?? "";
      const generatedAt = new Date().toISOString();
      const generatedBy = ctx.user.name ?? ctx.user.email ?? "System";

      // Persist to DB
      try {
        await rawExecute(
          `INSERT INTO corridor_reports
           (country_a, country_b, country_code_a, country_code_b, corridor_risk_rating, corridor_risk_score,
            executive_summary, comparison_table_json, shared_threats_json, unique_threats_a_json,
            unique_threats_b_json, travel_recommendations_json, mitigations_json, analyst_notes,
            osint_count_a, osint_count_b, created_by, created_by_name, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW())`,
          [
            countryAName, countryBName, countryCodeAVal, countryCodeBVal,
            parsed.corridorRiskRating ?? "Unknown", parsed.corridorRiskScore ?? 0,
            parsed.executiveSummary ?? "",
            JSON.stringify(parsed.comparisonTable ?? []),
            JSON.stringify(parsed.sharedThreats ?? []),
            JSON.stringify(parsed.uniqueThreatsA ?? []),
            JSON.stringify(parsed.uniqueThreatsB ?? []),
            JSON.stringify(parsed.travelRecommendations ?? []),
            JSON.stringify(parsed.mitigations ?? []),
            parsed.analystNotes ?? "",
            osintA.length, osintB.length,
            ctx.user.id, generatedBy,
          ]
        );
      } catch (dbErr) {
        logger.warn({ err: (dbErr as Error).message }, "[CorridorReport] Failed to persist report to DB");
      }

      return {
        countryA: countryAName,
        countryB: countryBName,
        countryCodeA: countryCodeAVal,
        countryCodeB: countryCodeBVal,
        ...parsed,
        osintCountA: osintA.length,
        osintCountB: osintB.length,
        generatedAt,
        generatedBy,
      };
    }),

  /** List saved corridor reports (newest first) */
  corridorHistory: protectedProcedure
    .input(z.object({
      limit: z.number().min(1).max(100).default(20),
      offset: z.number().min(0).default(0),
      countryFilter: z.string().max(128).optional(),
    }))
    .query(async ({ input }) => {
      let sql = "SELECT * FROM corridor_reports WHERE 1=1";
      const params: any[] = [];
      if (input.countryFilter) {
        sql += " AND (country_a LIKE ? OR country_b LIKE ?)";
        params.push(`%${input.countryFilter}%`, `%${input.countryFilter}%`);
      }
      sql += " ORDER BY created_at DESC LIMIT ? OFFSET ?";
      params.push(input.limit, input.offset);
      const rows = await rawQuery(sql, params) as any[];

      // Parse JSON fields
      return rows.map((r: any) => ({
        id: r.id,
        countryA: r.country_a,
        countryB: r.country_b,
        countryCodeA: r.country_code_a,
        countryCodeB: r.country_code_b,
        corridorRiskRating: r.corridor_risk_rating,
        corridorRiskScore: r.corridor_risk_score,
        executiveSummary: r.executive_summary,
        comparisonTable: JSON.parse(r.comparison_table_json || "[]"),
        sharedThreats: JSON.parse(r.shared_threats_json || "[]"),
        uniqueThreatsA: JSON.parse(r.unique_threats_a_json || "[]"),
        uniqueThreatsB: JSON.parse(r.unique_threats_b_json || "[]"),
        travelRecommendations: JSON.parse(r.travel_recommendations_json || "[]"),
        mitigations: JSON.parse(r.mitigations_json || "[]"),
        analystNotes: r.analyst_notes,
        osintCountA: r.osint_count_a,
        osintCountB: r.osint_count_b,
        createdBy: r.created_by,
        createdByName: r.created_by_name,
        createdAt: r.created_at,
      }));
    }),

  /** Get a single corridor report by ID */
  corridorGet: protectedProcedure
    .input(z.object({ id: z.number() }))
    .query(async ({ input }) => {
      const rows = await rawQuery("SELECT * FROM corridor_reports WHERE id = ? LIMIT 1", [input.id]) as any[];
      if (rows.length === 0) return null;
      const r = rows[0];
      return {
        id: r.id,
        countryA: r.country_a,
        countryB: r.country_b,
        countryCodeA: r.country_code_a,
        countryCodeB: r.country_code_b,
        corridorRiskRating: r.corridor_risk_rating,
        corridorRiskScore: r.corridor_risk_score,
        executiveSummary: r.executive_summary,
        comparisonTable: JSON.parse(r.comparison_table_json || "[]"),
        sharedThreats: JSON.parse(r.shared_threats_json || "[]"),
        uniqueThreatsA: JSON.parse(r.unique_threats_a_json || "[]"),
        uniqueThreatsB: JSON.parse(r.unique_threats_b_json || "[]"),
        travelRecommendations: JSON.parse(r.travel_recommendations_json || "[]"),
        mitigations: JSON.parse(r.mitigations_json || "[]"),
        analystNotes: r.analyst_notes,
        osintCountA: r.osint_count_a,
        osintCountB: r.osint_count_b,
        createdBy: r.created_by,
        createdByName: r.created_by_name,
        createdAt: r.created_at,
      };
    }),

  /** Delete a corridor report */
  corridorDelete: protectedProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input }) => {
      await rawExecute("DELETE FROM corridor_reports WHERE id = ?", [input.id]);
      return { success: true };
    }),

  /** Update editable fields of a corridor report */
  corridorUpdate: protectedProcedure
    .input(z.object({
      id: z.number(),
      executiveSummary: z.string().max(10000).optional(),
      analystNotes: z.string().max(10000).optional(),
      mitigations: z.array(z.string()).optional(),
      travelRecommendations: z.array(z.string()).optional(),
      sharedThreats: z.array(z.string()).optional(),
      uniqueThreatsA: z.array(z.string()).optional(),
      uniqueThreatsB: z.array(z.string()).optional(),
    }))
    .mutation(async ({ input }) => {
      const sets: string[] = [];
      const params: any[] = [];
      if (input.executiveSummary !== undefined) { sets.push("executive_summary = ?"); params.push(input.executiveSummary); }
      if (input.analystNotes !== undefined) { sets.push("analyst_notes = ?"); params.push(input.analystNotes); }
      if (input.mitigations !== undefined) { sets.push("mitigations_json = ?"); params.push(JSON.stringify(input.mitigations)); }
      if (input.travelRecommendations !== undefined) { sets.push("travel_recommendations_json = ?"); params.push(JSON.stringify(input.travelRecommendations)); }
      if (input.sharedThreats !== undefined) { sets.push("shared_threats_json = ?"); params.push(JSON.stringify(input.sharedThreats)); }
      if (input.uniqueThreatsA !== undefined) { sets.push("unique_threats_a_json = ?"); params.push(JSON.stringify(input.uniqueThreatsA)); }
      if (input.uniqueThreatsB !== undefined) { sets.push("unique_threats_b_json = ?"); params.push(JSON.stringify(input.uniqueThreatsB)); }
      if (sets.length === 0) return { success: true };
      params.push(input.id);
      await rawExecute(`UPDATE corridor_reports SET ${sets.join(", ")} WHERE id = ?`, params);
      return { success: true };
    }),

  /** AI polish — grammar/spelling fix for a text section */
  /** List all corridor reports for the dashboard matrix */
  corridorAll: protectedProcedure
    .input(z.object({
      limit: z.number().min(1).max(500).default(200),
      sortBy: z.enum(["created_at", "corridor_risk_score", "country_a", "country_b"]).default("created_at"),
      sortDir: z.enum(["asc", "desc"]).default("desc"),
    }))
    .query(async ({ input }) => {
      const sql = `SELECT id, country_a, country_b, country_code_a, country_code_b,
        corridor_risk_rating, corridor_risk_score, executive_summary,
        created_by_name, created_at
        FROM corridor_reports ORDER BY ${input.sortBy} ${input.sortDir} LIMIT ?`;
      const rows = await rawQuery(sql, [input.limit]) as any[];
      return rows.map((r: any) => ({
        id: r.id,
        countryA: r.country_a,
        countryB: r.country_b,
        countryCodeA: r.country_code_a,
        countryCodeB: r.country_code_b,
        corridorRiskRating: r.corridor_risk_rating,
        corridorRiskScore: r.corridor_risk_score,
        executiveSummary: r.executive_summary,
        createdByName: r.created_by_name,
        createdAt: r.created_at,
      }));
    }),

  corridorAiPolish: protectedProcedure
    .input(z.object({
      text: z.string().max(10000),
      instruction: z.string().max(500).default("Fix grammar, spelling, and improve clarity. Keep the same tone and meaning. Return only the corrected text."),
    }))
    .mutation(async ({ input }) => {
      const resp = await invokeLLM({
        messages: [
          { role: "system", content: input.instruction },
          { role: "user", content: input.text },
        ],
      });
      const polished = resp.choices?.[0]?.message?.content?.trim() || input.text;
      return { polished };
    }),
});
