/**
 * Country Risk Register Router
 * Manages country/location risk ratings that feed into ERA/TRA auto-population
 */
import { z } from "zod";
import { router, protectedProcedure } from "../_core/trpc";
import { invokeLLM } from "../_core/llm";
import mysql from "mysql2/promise";

async function getRawConn() {
  return mysql.createConnection(process.env.DATABASE_URL!);
}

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
    .input(z.object({ region: z.string().optional(), riskRating: z.string().optional() }))
    .query(async ({ input }) => {
      const conn = await getRawConn();
      try {
        let sql = "SELECT * FROM country_risk_register WHERE 1=1";
        const params: any[] = [];
        if (input.region) { sql += " AND region = ?"; params.push(input.region); }
        if (input.riskRating) { sql += " AND risk_rating = ?"; params.push(input.riskRating); }
        sql += " ORDER BY risk_rating DESC, country_name ASC";
        const [rows] = await conn.execute(sql, params) as [any[], any];
        return rows as any[];
      } finally {
        await conn.end();
      }
    }),

  get: protectedProcedure
    .input(z.object({ id: z.number() }))
    .query(async ({ input }) => {
      const conn = await getRawConn();
      try {
        const [rows] = await conn.execute("SELECT * FROM country_risk_register WHERE id = ? LIMIT 1", [input.id]) as [any[], any];
        return rows[0] ?? null;
      } finally {
        await conn.end();
      }
    }),

  getByCountry: protectedProcedure
    .input(z.object({ countryName: z.string() }))
    .query(async ({ input }) => {
      const conn = await getRawConn();
      try {
        const [rows] = await conn.execute(
          "SELECT * FROM country_risk_register WHERE country_name LIKE ? LIMIT 1",
          [`%${input.countryName}%`]
        ) as [any[], any];
        return rows[0] ?? null;
      } finally {
        await conn.end();
      }
    }),

  create: protectedProcedure
    .input(z.object({
      countryName: z.string().min(1),
      countryCode: z.string().min(2).max(8),
      region: z.enum(["EMEA", "APAC", "AMER", "LATAM", "Global"]).optional(),
      riskRating: z.enum(["Low", "Medium", "High", "Critical"]),
      trend: z.enum(["Improving", "Stable", "Deteriorating"]).optional(),
      terrorismScore: z.number().min(0).max(100).optional(),
      crimeScore: z.number().min(0).max(100).optional(),
      civilUnrestScore: z.number().min(0).max(100).optional(),
      healthScore: z.number().min(0).max(100).optional(),
      naturalDisasterScore: z.number().min(0).max(100).optional(),
      transportScore: z.number().min(0).max(100).optional(),
      summary: z.string().optional(),
      travelAdvice: z.string().optional(),
      keyThreats: z.string().optional(),
      analyst: z.string().optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      const conn = await getRawConn();
      try {
        await conn.execute(
          `INSERT INTO country_risk_register 
           (country_name, country_code, region, risk_rating, trend, terrorism_score, crime_score, civil_unrest_score, health_score, natural_disaster_score, transport_score, summary, travel_advice, key_threats, analyst, created_by, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW(), NOW())`,
          [
            input.countryName, input.countryCode, input.region ?? "EMEA",
            input.riskRating, input.trend ?? "Stable",
            input.terrorismScore ?? 0, input.crimeScore ?? 0, input.civilUnrestScore ?? 0,
            input.healthScore ?? 0, input.naturalDisasterScore ?? 0, input.transportScore ?? 0,
            input.summary ?? null, input.travelAdvice ?? null, input.keyThreats ?? null,
            input.analyst ?? null, ctx.user.id,
          ]
        );
        return { success: true };
      } finally {
        await conn.end();
      }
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
      summary: z.string().optional(),
      travelAdvice: z.string().optional(),
      keyThreats: z.string().optional(),
      analyst: z.string().optional(),
    }))
    .mutation(async ({ input }) => {
      const conn = await getRawConn();
      try {
        const { id, ...fields } = input;
        const setClauses = Object.keys(fields).map(k => {
          const col = k.replace(/([A-Z])/g, '_$1').toLowerCase();
          return `${col} = ?`;
        });
        const values = [...Object.values(fields), id];
        await conn.execute(
          `UPDATE country_risk_register SET ${setClauses.join(', ')}, last_reviewed_at = NOW(), updated_at = NOW() WHERE id = ?`,
          values
        );
        return { success: true };
      } finally {
        await conn.end();
      }
    }),

  delete: protectedProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input }) => {
      const conn = await getRawConn();
      try {
        await conn.execute("DELETE FROM country_risk_register WHERE id = ?", [input.id]);
        return { success: true };
      } finally {
        await conn.end();
      }
    }),

  // Seed default countries
  seed: protectedProcedure.mutation(async ({ ctx }) => {
    const conn = await getRawConn();
    try {
      let seeded = 0;
      for (const c of SEED_COUNTRIES) {
        const [existing] = await conn.execute(
          "SELECT id FROM country_risk_register WHERE country_code = ? LIMIT 1",
          [c.countryCode]
        ) as [any[], any];
        if (existing.length > 0) continue;
        await conn.execute(
          `INSERT INTO country_risk_register (country_name, country_code, region, risk_rating, trend, terrorism_score, crime_score, civil_unrest_score, health_score, natural_disaster_score, transport_score, summary, created_by, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW(), NOW())`,
          [c.countryName, c.countryCode, c.region, c.riskRating, c.trend, c.terrorismScore, c.crimeScore, c.civilUnrestScore, c.healthScore, c.naturalDisasterScore, c.transportScore, c.summary, ctx.user.id]
        );
        seeded++;
      }
      return { seeded };
    } finally {
      await conn.end();
    }
  }),

  // AI: auto-generate a risk assessment for a country/location
  aiAutoPopulate: protectedProcedure
    .input(z.object({
      countryName: z.string(),
      eventName: z.string().optional(),
      eventDate: z.string().optional(),
      reportType: z.enum(["ERA", "TRA"]),
    }))
    .mutation(async ({ input }) => {
      const conn = await getRawConn();
      try {
        // Get country risk data
        const [countryRows] = await conn.execute(
          "SELECT * FROM country_risk_register WHERE country_name LIKE ? LIMIT 1",
          [`%${input.countryName}%`]
        ) as [any[], any];
        const country = countryRows[0];

        // Get recent RAZOR entries for this region
        const region = country?.region ?? "GLOBAL";
        const since = Date.now() - 30 * 24 * 60 * 60 * 1000; // last 30 days
        const [razorRows] = await conn.execute(
          "SELECT title, summary, severity, category, created_at FROM razor_osint_feed WHERE (region = ? OR region = 'GLOBAL') AND created_at > ? AND dismissed = 0 ORDER BY created_at DESC LIMIT 15",
          [region, since]
        ) as [any[], any];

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
      } finally {
        await conn.end();
      }
    }),
});
