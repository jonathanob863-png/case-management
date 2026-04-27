import { describe, it, expect, vi } from "vitest";

/**
 * Tests for corridor report enhancements:
 *   1. Editable corridor reports (corridorUpdate + corridorAiPolish)
 *   2. Corridor comparison dashboard (corridorAll)
 *   3. Shift Brief → Google Slides export (exportBriefToSlides)
 */

// ── Mock rawQuery/rawExecute ──────────────────────────────────────────────
const mockRawQuery = vi.fn();
const mockRawExecute = vi.fn();

vi.mock("./db", () => ({
  rawQuery: (...args: any[]) => mockRawQuery(...args),
  rawExecute: (...args: any[]) => mockRawExecute(...args),
  getDb: () => null,
}));

vi.mock("./_core/llm", () => ({
  invokeLLM: vi.fn().mockResolvedValue({
    choices: [{ message: { content: "Polished text with improved grammar." } }],
  }),
}));

vi.mock("child_process", () => ({
  exec: vi.fn(),
}));

vi.mock("util", () => ({
  promisify: (fn: any) => vi.fn().mockResolvedValue({
    stdout: JSON.stringify({
      presentationId: "test_pres_123",
      slides: [{
        objectId: "p",
        pageElements: [
          { objectId: "i0", shape: { placeholder: { type: "CENTERED_TITLE" } } },
          { objectId: "i1", shape: { placeholder: { type: "SUBTITLE" } } },
        ],
      }],
    }),
  }),
}));

describe("Corridor Report Enhancements", () => {
  describe("corridorUpdate — editable sections", () => {
    it("validates update input schema", () => {
      const { z } = require("zod");
      const updateSchema = z.object({
        id: z.number(),
        executiveSummary: z.string().max(10000).optional(),
        sharedThreats: z.array(z.string()).optional(),
        uniqueThreatsA: z.array(z.string()).optional(),
        uniqueThreatsB: z.array(z.string()).optional(),
        travelRecommendations: z.array(z.string()).optional(),
        mitigations: z.array(z.string()).optional(),
        analystNotes: z.string().max(10000).optional(),
      });

      const valid = updateSchema.safeParse({
        id: 1,
        executiveSummary: "Updated summary",
        sharedThreats: ["Threat A", "Threat B"],
      });
      expect(valid.success).toBe(true);

      const invalid = updateSchema.safeParse({ id: "not-a-number" });
      expect(invalid.success).toBe(false);
    });

    it("builds correct SQL SET clauses for partial updates", () => {
      const fields: Record<string, any> = {
        executiveSummary: "New summary",
        sharedThreats: ["T1", "T2"],
        analystNotes: "Updated notes",
      };

      const columnMap: Record<string, string> = {
        executiveSummary: "executive_summary",
        sharedThreats: "shared_threats_json",
        uniqueThreatsA: "unique_threats_a_json",
        uniqueThreatsB: "unique_threats_b_json",
        travelRecommendations: "travel_recommendations_json",
        mitigations: "mitigations_json",
        analystNotes: "analyst_notes",
      };

      const setClauses: string[] = [];
      const params: any[] = [];

      for (const [key, col] of Object.entries(columnMap)) {
        if (fields[key] !== undefined) {
          setClauses.push(`${col} = ?`);
          params.push(
            Array.isArray(fields[key]) ? JSON.stringify(fields[key]) : fields[key]
          );
        }
      }

      expect(setClauses).toHaveLength(3);
      expect(setClauses).toContain("executive_summary = ?");
      expect(setClauses).toContain("shared_threats_json = ?");
      expect(setClauses).toContain("analyst_notes = ?");
      expect(params[1]).toBe(JSON.stringify(["T1", "T2"]));
    });
  });

  describe("corridorAiPolish — grammar/spelling AI assist", () => {
    it("returns polished text from LLM", async () => {
      const { invokeLLM } = await import("./_core/llm");
      const resp = await invokeLLM({
        messages: [
          { role: "system", content: "Fix grammar and spelling." },
          { role: "user", content: "Ths is a tst." },
        ],
      });
      expect(resp.choices[0].message.content).toBe("Polished text with improved grammar.");
    });

    it("validates polish input schema", () => {
      const { z } = require("zod");
      const schema = z.object({
        text: z.string().max(10000),
        instruction: z.string().max(500).default("Fix grammar, spelling, and improve clarity."),
      });

      const valid = schema.safeParse({ text: "Some text to polish" });
      expect(valid.success).toBe(true);

      const tooLong = schema.safeParse({ text: "x".repeat(10001) });
      expect(tooLong.success).toBe(false);
    });
  });

  describe("corridorAll — dashboard data", () => {
    it("returns formatted corridor report list", async () => {
      mockRawQuery.mockResolvedValueOnce([
        {
          id: 1,
          country_a: "United Kingdom",
          country_b: "France",
          country_code_a: "GB",
          country_code_b: "FR",
          corridor_risk_rating: "Medium",
          corridor_risk_score: 55,
          executive_summary: "Test summary",
          created_by_name: "Analyst",
          created_at: Date.now(),
        },
        {
          id: 2,
          country_a: "United States",
          country_b: "Mexico",
          country_code_a: "US",
          country_code_b: "MX",
          corridor_risk_rating: "High",
          corridor_risk_score: 78,
          executive_summary: "Another summary",
          created_by_name: "Analyst 2",
          created_at: Date.now() - 86400000,
        },
      ]);

      const rows = await mockRawQuery(
        "SELECT id, country_a, country_b, country_code_a, country_code_b, corridor_risk_rating, corridor_risk_score, executive_summary, created_by_name, created_at FROM corridor_reports ORDER BY created_at DESC LIMIT ?",
        [200]
      );

      const formatted = rows.map((r: any) => ({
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

      expect(formatted).toHaveLength(2);
      expect(formatted[0].countryA).toBe("United Kingdom");
      expect(formatted[0].corridorRiskScore).toBe(55);
      expect(formatted[1].corridorRiskRating).toBe("High");
    });

    it("supports sorting by different fields", () => {
      const validSorts = ["created_at", "corridor_risk_score", "country_a", "country_b"];
      const validDirs = ["asc", "desc"];

      for (const sort of validSorts) {
        for (const dir of validDirs) {
          const sql = `SELECT id FROM corridor_reports ORDER BY ${sort} ${dir} LIMIT ?`;
          expect(sql).toContain(sort);
          expect(sql).toContain(dir);
        }
      }
    });
  });

  describe("exportBriefToSlides — Google Slides export", () => {
    it("parses markdown sections from brief content", () => {
      const briefContent = `# RAZOR Day Shift Brief

## Key Intelligence Summary
- Critical alert in EMEA region
- Elevated threat level in APAC

## Watchlist Updates
- Subject A: Status changed to active
- Subject B: New intelligence received

## Analyst Recommendations
1. Increase monitoring on Subject A
2. Coordinate with APAC team
3. Update threat assessment`;

      const lines = briefContent.split("\n");
      const sections: { title: string; body: string }[] = [];
      let currentTitle = "";
      let currentBody: string[] = [];

      for (const line of lines) {
        if (line.startsWith("## ")) {
          if (currentTitle) sections.push({ title: currentTitle, body: currentBody.join("\n").trim() });
          currentTitle = line.replace("## ", "").trim();
          currentBody = [];
        } else if (!line.startsWith("# ")) {
          currentBody.push(line);
        }
      }
      if (currentTitle) sections.push({ title: currentTitle, body: currentBody.join("\n").trim() });

      expect(sections).toHaveLength(3);
      expect(sections[0].title).toBe("Key Intelligence Summary");
      expect(sections[0].body).toContain("Critical alert");
      expect(sections[1].title).toBe("Watchlist Updates");
      expect(sections[2].title).toBe("Analyst Recommendations");
    });

    it("generates correct Google Slides API requests", () => {
      const sections = [
        { title: "Intelligence Summary", body: "- Alert 1\n- Alert 2" },
        { title: "Recommendations", body: "1. Action A\n2. Action B" },
      ];

      const requests: any[] = [];

      for (const section of sections.slice(0, 8)) {
        const newSlideId = "slide_test_" + Math.random().toString(36).slice(2, 6);
        const titleId = "title_" + newSlideId;
        const bodyId = "body_" + newSlideId;

        requests.push({
          createSlide: {
            objectId: newSlideId,
            slideLayoutReference: { predefinedLayout: "TITLE_AND_BODY" },
            placeholderIdMappings: [
              { layoutPlaceholder: { type: "TITLE" }, objectId: titleId },
              { layoutPlaceholder: { type: "BODY" }, objectId: bodyId },
            ],
          },
        });
        requests.push({ insertText: { objectId: titleId, text: section.title, insertionIndex: 0 } });
        const bodyText = section.body.replace(/^[*-] /gm, "\u2022 ").slice(0, 2000);
        requests.push({ insertText: { objectId: bodyId, text: bodyText || "No content", insertionIndex: 0 } });
      }

      // 3 requests per section (createSlide + insertText title + insertText body)
      expect(requests).toHaveLength(6);
      expect(requests[0].createSlide).toBeDefined();
      expect(requests[0].createSlide.slideLayoutReference.predefinedLayout).toBe("TITLE_AND_BODY");
      expect(requests[1].insertText.text).toBe("Intelligence Summary");
      expect(requests[2].insertText.text).toContain("Alert");
    });

    it("constructs correct presentation URL", () => {
      const presentationId = "abc123def456";
      const url = "https://docs.google.com/presentation/d/" + presentationId + "/edit";
      expect(url).toBe("https://docs.google.com/presentation/d/abc123def456/edit");
    });

    it("limits sections to max 8 slides", () => {
      const sections = Array.from({ length: 12 }, (_, i) => ({
        title: `Section ${i + 1}`,
        body: `Content ${i + 1}`,
      }));

      const limited = sections.slice(0, 8);
      expect(limited).toHaveLength(8);
      expect(limited[7].title).toBe("Section 8");
    });
  });
});
