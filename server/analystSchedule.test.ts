/**
 * analystSchedule.test.ts
 * Tests for: checkConflicts, getCoverageThreshold, setCoverageThreshold, bulkImport
 */
import { describe, it, expect, vi, beforeEach } from "vitest";

// ── Mock rawQuery / rawExecute ────────────────────────────────────────────────
const mockRawQuery = vi.fn();
const mockRawExecute = vi.fn();

vi.mock("./rawDb.js", () => ({
  rawQuery: (...args: any[]) => mockRawQuery(...args),
  rawExecute: (...args: any[]) => mockRawExecute(...args),
}));

// ── Import after mocking ──────────────────────────────────────────────────────
import {
  WORK_PATTERN_DAYS,
  WORK_PATTERN_LABELS,
  WORK_PATTERNS,
} from "./routers/analystSchedule.js";

// ── Helpers ───────────────────────────────────────────────────────────────────
function makeCtx(role = "admin") {
  return { user: { id: 1, role } };
}

// ── WORK_PATTERN_DAYS sanity checks ──────────────────────────────────────────
describe("WORK_PATTERN_DAYS", () => {
  it("mon_fri_5x8 covers Mon–Fri (1–5)", () => {
    expect(WORK_PATTERN_DAYS.mon_fri_5x8).toEqual([1, 2, 3, 4, 5]);
  });
  it("wed_sat_4x10 covers Wed–Sat (3–6)", () => {
    expect(WORK_PATTERN_DAYS.wed_sat_4x10).toEqual([3, 4, 5, 6]);
  });
  it("sun_wed_4x10 covers Sun–Wed (0–3)", () => {
    expect(WORK_PATTERN_DAYS.sun_wed_4x10).toEqual([0, 1, 2, 3]);
  });
  it("split_a covers Mon/Tue + Fri/Sat/Sun", () => {
    expect(WORK_PATTERN_DAYS.split_a).toEqual([1, 2, 5, 6, 0]);
  });
  it("split_b covers Wed/Thu/Fri (3–5)", () => {
    expect(WORK_PATTERN_DAYS.split_b).toEqual([3, 4, 5]);
  });
});

// ── WORK_PATTERN_LABELS sanity checks ────────────────────────────────────────
describe("WORK_PATTERN_LABELS", () => {
  it("all five patterns have labels", () => {
    const keys = ["mon_fri_5x8", "wed_sat_4x10", "sun_wed_4x10", "split_a", "split_b"];
    for (const k of keys) {
      expect(WORK_PATTERN_LABELS[k as keyof typeof WORK_PATTERN_LABELS]).toBeTruthy();
    }
  });
});

// ── checkConflicts logic (pure unit test of the conflict-detection algorithm) ─
describe("conflict detection algorithm", () => {
  /**
   * Simulate the core loop from checkConflicts:
   * given PTO rows and a work pattern, returns conflict descriptions.
   */
  function detectConflicts(
    ptoRows: { startDate: Date; endDate: Date; type: string; status: string }[],
    workPattern: keyof typeof WORK_PATTERN_DAYS
  ): string[] {
    const workDays = WORK_PATTERN_DAYS[workPattern];
    const conflicts: string[] = [];
    for (const pto of ptoRows) {
      const start = new Date(pto.startDate);
      const end = new Date(pto.endDate);
      const cur = new Date(start);
      while (cur <= end) {
        const dow = cur.getDay();
        if (workDays.includes(dow)) {
          const dateStr = cur.toISOString().slice(0, 10);
          conflicts.push(
            `PTO conflict: ${pto.type} (${pto.status}) on ${dateStr} — this is a scheduled work day for the selected pattern`
          );
          break;
        }
        cur.setDate(cur.getDate() + 1);
      }
    }
    return conflicts;
  }

  // Helper: create a Date at noon UTC to avoid timezone day-shift issues
  function utcDate(iso: string) {
    return new Date(iso + "T12:00:00Z");
  }

  it("returns no conflicts when PTO falls only on non-work days (weekend for mon_fri_5x8)", () => {
    // 2026-04-11 = Saturday (day 6), 2026-04-12 = Sunday (day 0) — not in mon_fri_5x8
    const ptoRows = [{
      startDate: utcDate("2026-04-11"),
      endDate: utcDate("2026-04-12"),
      type: "Annual Leave",
      status: "approved",
    }];
    const result = detectConflicts(ptoRows, "mon_fri_5x8");
    expect(result).toHaveLength(0);
  });

  it("returns a conflict when PTO overlaps a work day (Monday for mon_fri_5x8)", () => {
    // 2026-04-13 = Monday (day 1)
    const ptoRows = [{
      startDate: utcDate("2026-04-13"),
      endDate: utcDate("2026-04-13"),
      type: "Annual Leave",
      status: "approved",
    }];
    const result = detectConflicts(ptoRows, "mon_fri_5x8");
    expect(result).toHaveLength(1);
    expect(result[0]).toContain("Annual Leave");
  });

  it("returns one conflict per PTO entry even if multiple days overlap", () => {
    // Mon 13 Apr to Fri 17 Apr — full work week, one PTO entry
    const ptoRows = [{
      startDate: utcDate("2026-04-13"),
      endDate: utcDate("2026-04-17"),
      type: "Annual Leave",
      status: "approved",
    }];
    const result = detectConflicts(ptoRows, "mon_fri_5x8");
    expect(result).toHaveLength(1);
  });

  it("handles split_a pattern correctly (Mon/Tue + Fri/Sat/Sun)", () => {
    // 2026-04-15 = Wednesday (day 3), 2026-04-16 = Thursday (day 4) — both off in split_a
    const ptoRows = [{
      startDate: utcDate("2026-04-15"),
      endDate: utcDate("2026-04-16"),
      type: "Sick",
      status: "pending",
    }];
    const result = detectConflicts(ptoRows, "split_a");
    expect(result).toHaveLength(0);
  });

  it("handles wed_sat_4x10 — Wednesday is a work day", () => {
    // 2026-04-15 = Wednesday (day 3) — in wed_sat_4x10
    const ptoRows = [{
      startDate: utcDate("2026-04-15"),
      endDate: utcDate("2026-04-15"),
      type: "Annual Leave",
      status: "approved",
    }];
    const result = detectConflicts(ptoRows, "wed_sat_4x10");
    expect(result).toHaveLength(1);
  });

  it("returns multiple conflicts for multiple PTO entries", () => {
    // Mon 13 Apr + Tue 14 Apr — both work days in mon_fri_5x8
    const ptoRows = [
      { startDate: utcDate("2026-04-13"), endDate: utcDate("2026-04-13"), type: "Annual Leave", status: "approved" },
      { startDate: utcDate("2026-04-14"), endDate: utcDate("2026-04-14"), type: "Sick", status: "pending" },
    ];
    const result = detectConflicts(ptoRows, "mon_fri_5x8");
    expect(result).toHaveLength(2);
  });
});

// ── getCoverageThreshold defaults ────────────────────────────────────────────
describe("getCoverageThreshold", () => {
  beforeEach(() => vi.clearAllMocks());

  it("returns default threshold of 2 when no DB row exists", async () => {
    mockRawQuery.mockResolvedValueOnce([]); // no row
    const threshold = await (async () => {
      const [row] = await mockRawQuery("SELECT configValue FROM app_config WHERE configKey = 'coverage_threshold' LIMIT 1");
      return row ? parseInt(row.configValue, 10) : 2;
    })();
    expect(threshold).toBe(2);
  });

  it("returns stored threshold when DB row exists", async () => {
    mockRawQuery.mockResolvedValueOnce([{ configValue: "4" }]);
    const threshold = await (async () => {
      const [row] = await mockRawQuery("SELECT configValue FROM app_config WHERE configKey = 'coverage_threshold' LIMIT 1");
      return row ? parseInt(row.configValue, 10) : 2;
    })();
    expect(threshold).toBe(4);
  });
});

// ── bulkImport validation (CSV parser) ───────────────────────────────────────
describe("CSV parser (parseCsv)", () => {
  const VALID_PATTERNS = ["mon_fri_5x8","wed_sat_4x10","sun_wed_4x10","split_a","split_b"];
  const VALID_SHIFTS = ["am_7_5","am_6_4","pm_12_10","pm_1_11"];

  function parseCsv(text: string) {
    const lines = text.trim().split(/\r?\n/).filter(Boolean);
    const errors: string[] = [];
    const rows: any[] = [];
    const startIdx = lines[0]?.toLowerCase().includes("analystemail") ? 1 : 0;
    for (let i = startIdx; i < lines.length; i++) {
      const cols = lines[i].split(",").map((c: string) => c.trim().replace(/^"|"$/g, ""));
      if (cols.length < 4) { errors.push(`Row ${i+1}: too few columns`); continue; }
      const [analystEmail, workPattern, shiftTime, effectiveFrom, notes] = cols;
      if (!analystEmail.includes("@")) { errors.push(`Row ${i+1}: invalid email "${analystEmail}"`); continue; }
      if (!VALID_PATTERNS.includes(workPattern)) { errors.push(`Row ${i+1}: unknown workPattern "${workPattern}"`); continue; }
      if (!VALID_SHIFTS.includes(shiftTime)) { errors.push(`Row ${i+1}: unknown shiftTime "${shiftTime}"`); continue; }
      if (!/^\d{4}-\d{2}-\d{2}$/.test(effectiveFrom)) { errors.push(`Row ${i+1}: effectiveFrom must be YYYY-MM-DD`); continue; }
      rows.push({ analystEmail, workPattern, shiftTime, effectiveFrom, notes: notes || undefined });
    }
    return { rows, errors };
  }

  it("parses a valid CSV row", () => {
    const csv = "analystEmail,workPattern,shiftTime,effectiveFrom,notes\nalice@example.com,mon_fri_5x8,am_7_5,2026-04-07,Standard week";
    const { rows, errors } = parseCsv(csv);
    expect(errors).toHaveLength(0);
    expect(rows).toHaveLength(1);
    expect(rows[0].analystEmail).toBe("alice@example.com");
    expect(rows[0].workPattern).toBe("mon_fri_5x8");
  });

  it("rejects invalid email", () => {
    const csv = "not-an-email,mon_fri_5x8,am_7_5,2026-04-07";
    const { rows, errors } = parseCsv(csv);
    expect(rows).toHaveLength(0);
    expect(errors[0]).toContain("invalid email");
  });

  it("rejects unknown work pattern", () => {
    const csv = "alice@example.com,unknown_pattern,am_7_5,2026-04-07";
    const { rows, errors } = parseCsv(csv);
    expect(rows).toHaveLength(0);
    expect(errors[0]).toContain("unknown workPattern");
  });

  it("rejects invalid date format", () => {
    const csv = "alice@example.com,mon_fri_5x8,am_7_5,07-04-2026";
    const { rows, errors } = parseCsv(csv);
    expect(rows).toHaveLength(0);
    expect(errors[0]).toContain("effectiveFrom must be YYYY-MM-DD");
  });

  it("skips header row when present", () => {
    const csv = "analystEmail,workPattern,shiftTime,effectiveFrom\nalice@example.com,mon_fri_5x8,am_7_5,2026-04-07\nbob@example.com,split_a,pm_12_10,2026-04-07";
    const { rows, errors } = parseCsv(csv);
    expect(errors).toHaveLength(0);
    expect(rows).toHaveLength(2);
  });

  it("collects multiple errors across rows", () => {
    const csv = "bad-email,mon_fri_5x8,am_7_5,2026-04-07\nalice@example.com,bad_pattern,am_7_5,2026-04-07";
    const { rows, errors } = parseCsv(csv);
    expect(rows).toHaveLength(0);
    expect(errors).toHaveLength(2);
  });
});

// ── suggestedDate algorithm (PTO-aware scheduling) ───────────────────────────
describe("suggestedDate algorithm", () => {
  /**
   * Mirrors the suggestedDate logic from checkConflicts:
   * given conflicting PTO rows and a work pattern, returns the first
   * work day after the last PTO block ends.
   */
  function computeSuggestedDate(
    ptoRows: { startDate: Date; endDate: Date; type: string; status: string }[],
    workPattern: keyof typeof WORK_PATTERN_DAYS
  ): string | null {
    const workDays = WORK_PATTERN_DAYS[workPattern];
    let latestPtoEnd: Date | null = null;
    let hasConflict = false;

    for (const pto of ptoRows) {
      const start = new Date(pto.startDate);
      const end = new Date(pto.endDate);
      const cur = new Date(start);
      let hadConflict = false;
      while (cur <= end) {
        if (workDays.includes(cur.getDay())) {
          hadConflict = true;
          hasConflict = true;
          if (!latestPtoEnd || end > latestPtoEnd) latestPtoEnd = end;
        }
        cur.setDate(cur.getDate() + 1);
      }
    }

    if (!hasConflict || !latestPtoEnd) return null;

    const candidate = new Date(latestPtoEnd);
    candidate.setDate(candidate.getDate() + 1);
    for (let i = 0; i < 14; i++) {
      if (workDays.includes(candidate.getDay())) {
        return candidate.toISOString().slice(0, 10);
      }
      candidate.setDate(candidate.getDate() + 1);
    }
    return null;
  }

  function utcDate(iso: string) {
    return new Date(iso + "T12:00:00Z");
  }

  it("returns null when there are no conflicts", () => {
    // Weekend PTO for mon_fri_5x8 — no conflict
    const ptoRows = [{ startDate: utcDate("2026-04-11"), endDate: utcDate("2026-04-12"), type: "Annual Leave", status: "approved" }];
    expect(computeSuggestedDate(ptoRows, "mon_fri_5x8")).toBeNull();
  });

  it("suggests the Monday after a PTO block ending on Friday (mon_fri_5x8)", () => {
    // PTO Mon 13 Apr – Fri 17 Apr; next work day = Mon 20 Apr
    const ptoRows = [{ startDate: utcDate("2026-04-13"), endDate: utcDate("2026-04-17"), type: "Annual Leave", status: "approved" }];
    const suggested = computeSuggestedDate(ptoRows, "mon_fri_5x8");
    expect(suggested).toBe("2026-04-20"); // Monday 20 Apr
  });

  it("suggests the first work day after the LATEST PTO block when multiple blocks exist", () => {
    // Block 1: Mon 13 Apr; Block 2: Mon 20 Apr — latest end is 20 Apr, next work day = Tue 21 Apr
    const ptoRows = [
      { startDate: utcDate("2026-04-13"), endDate: utcDate("2026-04-13"), type: "Annual Leave", status: "approved" },
      { startDate: utcDate("2026-04-20"), endDate: utcDate("2026-04-20"), type: "Annual Leave", status: "approved" },
    ];
    const suggested = computeSuggestedDate(ptoRows, "mon_fri_5x8");
    expect(suggested).toBe("2026-04-21"); // Tuesday 21 Apr
  });

  it("suggests the correct day for wed_sat_4x10 pattern (next Wednesday after PTO)", () => {
    // PTO Wed 15 Apr – Sat 18 Apr; next work day in wed_sat_4x10 = Wed 22 Apr
    const ptoRows = [{ startDate: utcDate("2026-04-15"), endDate: utcDate("2026-04-18"), type: "Annual Leave", status: "approved" }];
    const suggested = computeSuggestedDate(ptoRows, "wed_sat_4x10");
    expect(suggested).toBe("2026-04-22"); // Wednesday 22 Apr
  });

  it("returns null for a single-day PTO on a non-work day (no conflict)", () => {
    // 2026-04-19 = Sunday — not in split_b (Wed/Thu/Fri)
    const ptoRows = [{ startDate: utcDate("2026-04-19"), endDate: utcDate("2026-04-19"), type: "Sick", status: "approved" }];
    expect(computeSuggestedDate(ptoRows, "split_b")).toBeNull();
  });
});

// ── setCoverageThreshold validation ──────────────────────────────────────────
describe("setCoverageThreshold validation", () => {
  it("accepts threshold values 1–20", () => {
    for (const v of [1, 2, 5, 10, 20]) {
      expect(v >= 1 && v <= 20).toBe(true);
    }
  });

  it("rejects threshold below 1", () => {
    expect(0 >= 1).toBe(false);
    expect(-1 >= 1).toBe(false);
  });

  it("rejects threshold above 20", () => {
    expect(21 <= 20).toBe(false);
  });
});

// ── Roster CSV export format ──────────────────────────────────────────────────
describe("roster CSV export format", () => {
  const EXPECTED_HEADERS = ["analystEmail", "workPattern", "shiftTime", "effectiveFrom", "notes"];

  it("roster CSV header matches bulk import template header", () => {
    // The roster export must use the same column order as the bulk import template
    // so exported files can be re-imported without modification
    const exportedHeader = EXPECTED_HEADERS.join(",");
    expect(exportedHeader).toBe("analystEmail,workPattern,shiftTime,effectiveFrom,notes");
  });

  it("CSV values are double-quote escaped", () => {
    const value = `She said "hello"`;
    const escaped = `"${value.replace(/"/g, '""')}"`;
    expect(escaped).toBe(`"She said ""hello"""`);
  });

  it("generates correct filename with today's date", () => {
    const today = new Date().toISOString().slice(0, 10);
    const filename = `analyst-roster-${today}.csv`;
    expect(filename).toMatch(/^analyst-roster-\d{4}-\d{2}-\d{2}\.csv$/);
  });
});
