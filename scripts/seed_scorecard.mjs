import mysql from "mysql2/promise";
import dotenv from "dotenv";
dotenv.config();

const DATABASE_URL = process.env.DATABASE_URL;
if (!DATABASE_URL) { console.error("No DATABASE_URL"); process.exit(1); }

const conn = await mysql.createConnection(DATABASE_URL);

const REGIONS = ["Global", "APAC", "EMEA", "MPK"];
const ANALYSTS = {
  Global: ["Sarah Chen", "Marcus Webb"],
  APAC:   ["Yuki Tanaka", "Priya Nair"],
  EMEA:   ["Luca Rossi", "Amara Diallo"],
  MPK:    ["Jordan Blake", "Riley Kim"],
};

// 4 weeks of data — W11 through W14 of 2026
const WEEKS = ["2026-W11", "2026-W12", "2026-W13", "2026-W14"];

// Realistic baseline values per region per metric
const BASELINES = {
  Global: { highPriorityCompleted: 28, avgTimeHighPriority: 1.8, avgTimeToComplete: 3.2, avgTimeAllProducts: 4.1, customerSatisfaction: 91, threatsReviewed: 142, threatsEscalated: 12 },
  APAC:   { highPriorityCompleted: 11, avgTimeHighPriority: 2.1, avgTimeToComplete: 3.8, avgTimeAllProducts: 4.7, customerSatisfaction: 88, threatsReviewed: 54,  threatsEscalated: 5  },
  EMEA:   { highPriorityCompleted: 10, avgTimeHighPriority: 1.6, avgTimeToComplete: 2.9, avgTimeAllProducts: 3.8, customerSatisfaction: 93, threatsReviewed: 51,  threatsEscalated: 4  },
  MPK:    { highPriorityCompleted: 7,  avgTimeHighPriority: 1.9, avgTimeToComplete: 3.5, avgTimeAllProducts: 4.4, customerSatisfaction: 90, threatsReviewed: 37,  threatsEscalated: 3  },
};

// Week-over-week drift factors (simulate realistic trends)
const DRIFTS = [
  { highPriorityCompleted: 0,   avgTimeHighPriority: 0,     avgTimeToComplete: 0,    avgTimeAllProducts: 0,    customerSatisfaction: 0,   threatsReviewed: 0,   threatsEscalated: 0  },
  { highPriorityCompleted: 3,   avgTimeHighPriority: -0.2,  avgTimeToComplete: -0.3, avgTimeAllProducts: -0.2, customerSatisfaction: 1,   threatsReviewed: 8,   threatsEscalated: 1  },
  { highPriorityCompleted: -1,  avgTimeHighPriority: 0.1,   avgTimeToComplete: 0.2,  avgTimeAllProducts: 0.1,  customerSatisfaction: -2,  threatsReviewed: -5,  threatsEscalated: 2  },
  { highPriorityCompleted: 4,   avgTimeHighPriority: -0.3,  avgTimeToComplete: -0.4, avgTimeAllProducts: -0.3, customerSatisfaction: 3,   threatsReviewed: 12,  threatsEscalated: -1 },
];

const rows = [];

for (let wi = 0; wi < WEEKS.length; wi++) {
  const week = WEEKS[wi];
  const drift = DRIFTS[wi];

  for (const region of REGIONS) {
    const base = BASELINES[region];
    const analysts = ANALYSTS[region];

    for (const [metric, baseVal] of Object.entries(base)) {
      const regionVal = Math.max(0, +(baseVal + drift[metric]).toFixed(1));

      // Region-level row (no analyst)
      rows.push([week, null, region, metric, regionVal, null, null]);

      // Per-analyst rows (split the count roughly evenly with some variance)
      for (let ai = 0; ai < analysts.length; ai++) {
        const analyst = analysts[ai];
        let analystVal;
        if (metric.startsWith("avg") || metric === "customerSatisfaction") {
          // For averages/percentages, each analyst gets a slightly different value
          const variance = (ai === 0 ? -0.2 : 0.2);
          analystVal = Math.max(0, +(regionVal + variance).toFixed(1));
        } else {
          // For counts, split between analysts with some variance
          const split = ai === 0 ? Math.ceil(regionVal * 0.55) : Math.floor(regionVal * 0.45);
          analystVal = Math.max(0, split);
        }
        rows.push([week, analyst, region, metric, analystVal, null, null]);
      }
    }
  }
}

// Clear existing seeded data first
await conn.execute("DELETE FROM scorecard_metrics WHERE weekKey IN ('2026-W11','2026-W12','2026-W13','2026-W14')");

// Insert all rows
for (const row of rows) {
  await conn.execute(
    "INSERT INTO scorecard_metrics (weekKey, analyst, region, metricType, value, target, notes) VALUES (?, ?, ?, ?, ?, ?, ?)",
    row
  );
}

console.log(`✅ Seeded ${rows.length} scorecard rows across ${WEEKS.length} weeks, ${REGIONS.length} regions`);
await conn.end();
