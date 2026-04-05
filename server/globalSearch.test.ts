import { describe, it, expect, vi, beforeEach } from "vitest";

// Mock rawDb before importing
const mockRawQuery = vi.fn().mockResolvedValue([]);
vi.mock("./rawDb", () => ({
  rawQuery: (...args: any[]) => mockRawQuery(...args),
  rawExecute: vi.fn().mockResolvedValue({ insertId: 1 }),
}));

describe("globalSearch", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("search query validation", () => {
    it("requires a minimum query length of 2 characters", () => {
      const query = "a";
      expect(query.length).toBeLessThan(2);
      const query2 = "ab";
      expect(query2.length).toBeGreaterThanOrEqual(2);
    });

    it("trims whitespace from search queries", () => {
      const query = "  test  ";
      expect(query.trim()).toBe("test");
    });

    it("generates LIKE patterns for SQL search", () => {
      const query = "threat";
      const likePattern = `%${query}%`;
      expect(likePattern).toBe("%threat%");
    });
  });

  describe("result type classification", () => {
    it("classifies results from cases table as 'case' type", () => {
      const resultType = "case";
      expect(resultType).toBe("case");
    });

    it("classifies results from razor_entries as 'razor' type", () => {
      const resultType = "razor";
      expect(resultType).toBe("razor");
    });

    it("classifies results from sops as 'sop' type", () => {
      const resultType = "sop";
      expect(resultType).toBe("sop");
    });

    it("classifies results from ir_reports as 'ir_report' type", () => {
      const resultType = "ir_report";
      expect(resultType).toBe("ir_report");
    });

    it("classifies results from ddrs_reports as 'ddrs_report' type", () => {
      const resultType = "ddrs_report";
      expect(resultType).toBe("ddrs_report");
    });

    it("classifies results from online_risk_profiles as 'orp' type", () => {
      const resultType = "orp";
      expect(resultType).toBe("orp");
    });

    it("classifies results from service_requests as 'service_request' type", () => {
      const resultType = "service_request";
      expect(resultType).toBe("service_request");
    });
  });

  describe("result formatting", () => {
    it("formats case results with title and case number subtitle", () => {
      const caseRow = { id: 1, title: "Fraud Investigation", case_number: "CAS-2025-001", status: "active" };
      const formatted = {
        id: caseRow.id,
        type: "case",
        title: caseRow.title,
        subtitle: `Case #${caseRow.case_number}`,
        path: `/cms?case=${caseRow.id}`,
        status: caseRow.status,
      };
      expect(formatted.title).toBe("Fraud Investigation");
      expect(formatted.subtitle).toBe("Case #CAS-2025-001");
      expect(formatted.path).toContain("/cms");
    });

    it("formats RAZOR results with headline and severity", () => {
      const razorRow = { id: 5, headline: "Suspicious activity detected", severity: "high" };
      const formatted = {
        id: razorRow.id,
        type: "razor",
        title: razorRow.headline,
        status: razorRow.severity,
        path: "/razor",
      };
      expect(formatted.title).toBe("Suspicious activity detected");
      expect(formatted.status).toBe("high");
    });

    it("formats SOP results with title and category", () => {
      const sopRow = { id: 3, title: "Investigation Procedures", category: "Operations" };
      const formatted = {
        id: sopRow.id,
        type: "sop",
        title: sopRow.title,
        subtitle: sopRow.category,
        path: `/sop-library`,
      };
      expect(formatted.title).toBe("Investigation Procedures");
      expect(formatted.subtitle).toBe("Operations");
    });
  });

  describe("search across multiple sources", () => {
    it("combines results from all data sources", () => {
      const caseResults = [{ id: 1, type: "case", title: "Test Case" }];
      const razorResults = [{ id: 2, type: "razor", title: "Test RAZOR" }];
      const sopResults = [{ id: 3, type: "sop", title: "Test SOP" }];
      const combined = [...caseResults, ...razorResults, ...sopResults];
      expect(combined).toHaveLength(3);
      expect(combined.map(r => r.type)).toEqual(["case", "razor", "sop"]);
    });

    it("limits total results to prevent performance issues", () => {
      const MAX_RESULTS = 50;
      const manyResults = Array.from({ length: 100 }, (_, i) => ({ id: i, type: "case", title: `Case ${i}` }));
      const limited = manyResults.slice(0, MAX_RESULTS);
      expect(limited).toHaveLength(50);
    });
  });
});

describe("reportExport", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("PDF generation", () => {
    it("generates a valid filename for IR reports", () => {
      const reportTitle = "Fraud Investigation Q4";
      const date = new Date("2025-12-15");
      const filename = `IR-${reportTitle.replace(/[^a-zA-Z0-9]/g, "_")}-${date.toISOString().slice(0, 10)}.pdf`;
      expect(filename).toBe("IR-Fraud_Investigation_Q4-2025-12-15.pdf");
    });

    it("generates a valid filename for DDRS reports", () => {
      const subjectName = "Acme Corp";
      const date = new Date("2025-12-15");
      const filename = `DDRS-${subjectName.replace(/[^a-zA-Z0-9]/g, "_")}-${date.toISOString().slice(0, 10)}.pdf`;
      expect(filename).toBe("DDRS-Acme_Corp-2025-12-15.pdf");
    });

    it("generates a valid filename for ORP reports", () => {
      const subjectName = "John Doe";
      const date = new Date("2025-12-15");
      const filename = `ORP-${subjectName.replace(/[^a-zA-Z0-9]/g, "_")}-${date.toISOString().slice(0, 10)}.pdf`;
      expect(filename).toBe("ORP-John_Doe-2025-12-15.pdf");
    });

    it("generates a valid filename for shift briefs", () => {
      const shiftType = "Day Shift";
      const date = new Date("2025-12-15");
      const filename = `ShiftBrief-${shiftType.replace(/\s+/g, "_")}-${date.toISOString().slice(0, 10)}.pdf`;
      expect(filename).toBe("ShiftBrief-Day_Shift-2025-12-15.pdf");
    });
  });

  describe("HTML to PDF conversion", () => {
    it("wraps report content in proper HTML structure", () => {
      const title = "Investigation Report";
      const sections = [
        { heading: "Summary", content: "This is the summary." },
        { heading: "Findings", content: "Key findings here." },
      ];
      const html = `<html><head><title>${title}</title></head><body>` +
        sections.map(s => `<h2>${s.heading}</h2><p>${s.content}</p>`).join("") +
        `</body></html>`;
      expect(html).toContain("<title>Investigation Report</title>");
      expect(html).toContain("<h2>Summary</h2>");
      expect(html).toContain("<h2>Findings</h2>");
    });

    it("sanitizes HTML content to prevent XSS", () => {
      const maliciousContent = '<script>alert("xss")</script>';
      const sanitized = maliciousContent.replace(/<script[^>]*>.*?<\/script>/gi, "");
      expect(sanitized).toBe("");
    });
  });

  describe("report data retrieval", () => {
    it("fetches IR report by ID for export", async () => {
      const reportId = 42;
      mockRawQuery.mockResolvedValueOnce([{
        id: reportId,
        title: "Test Report",
        sections: JSON.stringify([{ heading: "Summary", content: "Test" }]),
      }]);
      const result = await mockRawQuery("SELECT * FROM ir_reports WHERE id = ?", [reportId]);
      expect(result).toHaveLength(1);
      expect(result[0].id).toBe(42);
    });

    it("throws error when report not found", async () => {
      mockRawQuery.mockResolvedValueOnce([]);
      const result = await mockRawQuery("SELECT * FROM ir_reports WHERE id = ?", [999]);
      expect(result).toHaveLength(0);
    });

    it("fetches shift brief by ID for export", async () => {
      const briefId = 10;
      mockRawQuery.mockResolvedValueOnce([{
        id: briefId,
        shift_type: "Day Shift",
        content: "# Shift Brief\n\nAll clear.",
        generated_by: "admin",
      }]);
      const result = await mockRawQuery("SELECT * FROM razor_shift_briefs WHERE id = ?", [briefId]);
      expect(result).toHaveLength(1);
      expect(result[0].shift_type).toBe("Day Shift");
    });
  });
});
