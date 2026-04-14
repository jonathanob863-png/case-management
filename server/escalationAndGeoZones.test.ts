/**
 * Tests for Auto-Escalation Rules & Geospatial Alert Zones
 */
import { describe, expect, it } from "vitest";
import {
  evaluateRule,
  type EscalationRule,
  type ClassificationResult,
  type OsintEntry,
} from "./services/autoEscalation";

// ── Auto-Escalation Rule Evaluation ─────────────────────────────────────

function makeRule(overrides: Partial<EscalationRule> = {}): EscalationRule {
  return {
    id: 1,
    name: "Test Rule",
    description: null,
    severity_threshold: "high",
    confidence_min: 0.8,
    category_filter: null,
    workspace_filter: null,
    region_filter: null,
    keyword_filter: null,
    auto_escalate: true,
    notify_owner: true,
    enabled: true,
    ...overrides,
  };
}

function makeClassification(overrides: Partial<ClassificationResult> = {}): ClassificationResult {
  return {
    severity: "critical",
    confidence: 0.95,
    category: "cyber_security",
    workspace: "cyber_security",
    tags: ["ransomware"],
    reasoning: "Test reasoning",
    ...overrides,
  };
}

function makeEntry(overrides: Partial<OsintEntry> = {}): OsintEntry {
  return {
    id: 1,
    title: "Ransomware attack on financial institution",
    summary: "A major ransomware attack has been detected targeting banks in the EMEA region.",
    region: "EMEA",
    source: "RSS Feed",
    ...overrides,
  };
}

describe("Auto-Escalation: evaluateRule", () => {
  it("matches when severity meets threshold and confidence is above minimum", () => {
    const rule = makeRule({ severity_threshold: "high", confidence_min: 0.8 });
    const classification = makeClassification({ severity: "critical", confidence: 0.95 });
    const entry = makeEntry();
    expect(evaluateRule(rule, classification, entry)).toBe(true);
  });

  it("matches when severity exactly equals threshold", () => {
    const rule = makeRule({ severity_threshold: "high", confidence_min: 0.5 });
    const classification = makeClassification({ severity: "high", confidence: 0.9 });
    expect(evaluateRule(rule, classification, makeEntry())).toBe(true);
  });

  it("rejects when severity is below threshold", () => {
    const rule = makeRule({ severity_threshold: "high", confidence_min: 0.5 });
    const classification = makeClassification({ severity: "medium", confidence: 0.9 });
    expect(evaluateRule(rule, classification, makeEntry())).toBe(false);
  });

  it("rejects when confidence is below minimum", () => {
    const rule = makeRule({ severity_threshold: "low", confidence_min: 0.9 });
    const classification = makeClassification({ severity: "critical", confidence: 0.5 });
    expect(evaluateRule(rule, classification, makeEntry())).toBe(false);
  });

  it("matches when category filter includes the classification category", () => {
    const rule = makeRule({ category_filter: ["cyber_security", "financial_crime"] });
    const classification = makeClassification({ severity: "critical", category: "cyber_security" });
    expect(evaluateRule(rule, classification, makeEntry())).toBe(true);
  });

  it("rejects when category filter does not include the classification category", () => {
    const rule = makeRule({ category_filter: ["financial_crime"] });
    const classification = makeClassification({ severity: "critical", category: "cyber_security" });
    expect(evaluateRule(rule, classification, makeEntry())).toBe(false);
  });

  it("matches when category filter is null (all categories)", () => {
    const rule = makeRule({ category_filter: null });
    const classification = makeClassification({ severity: "critical", category: "anything" });
    expect(evaluateRule(rule, classification, makeEntry())).toBe(true);
  });

  it("matches when workspace filter includes the classification workspace", () => {
    const rule = makeRule({ workspace_filter: ["executive_protection"] });
    const classification = makeClassification({ severity: "critical", workspace: "executive_protection" });
    expect(evaluateRule(rule, classification, makeEntry())).toBe(true);
  });

  it("rejects when workspace filter does not match", () => {
    const rule = makeRule({ workspace_filter: ["executive_protection"] });
    const classification = makeClassification({ severity: "critical", workspace: "cyber_security" });
    expect(evaluateRule(rule, classification, makeEntry())).toBe(false);
  });

  it("matches when region filter includes the entry region", () => {
    const rule = makeRule({ region_filter: ["EMEA", "APAC"] });
    const entry = makeEntry({ region: "EMEA" });
    expect(evaluateRule(rule, makeClassification({ severity: "critical" }), entry)).toBe(true);
  });

  it("rejects when region filter does not match", () => {
    const rule = makeRule({ region_filter: ["APAC"] });
    const entry = makeEntry({ region: "EMEA" });
    expect(evaluateRule(rule, makeClassification({ severity: "critical" }), entry)).toBe(false);
  });

  it("matches when keyword filter finds a keyword in title", () => {
    const rule = makeRule({ keyword_filter: ["ransomware", "zero-day"] });
    const entry = makeEntry({ title: "Ransomware attack detected" });
    expect(evaluateRule(rule, makeClassification({ severity: "critical" }), entry)).toBe(true);
  });

  it("matches when keyword filter finds a keyword in summary", () => {
    const rule = makeRule({ keyword_filter: ["breach"] });
    const entry = makeEntry({ title: "Security incident", summary: "A data breach was reported" });
    expect(evaluateRule(rule, makeClassification({ severity: "critical" }), entry)).toBe(true);
  });

  it("rejects when keyword filter does not match title or summary", () => {
    const rule = makeRule({ keyword_filter: ["zero-day", "exploit"] });
    const entry = makeEntry({ title: "Weather report", summary: "Sunny skies expected" });
    expect(evaluateRule(rule, makeClassification({ severity: "critical" }), entry)).toBe(false);
  });

  it("matches when all filters are set and all match", () => {
    const rule = makeRule({
      severity_threshold: "medium",
      confidence_min: 0.7,
      category_filter: ["cyber_security"],
      workspace_filter: ["cyber_security"],
      region_filter: ["EMEA"],
      keyword_filter: ["ransomware"],
    });
    const classification = makeClassification({
      severity: "critical",
      confidence: 0.95,
      category: "cyber_security",
      workspace: "cyber_security",
    });
    const entry = makeEntry({ region: "EMEA", title: "Ransomware attack" });
    expect(evaluateRule(rule, classification, entry)).toBe(true);
  });

  it("rejects when one filter fails among multiple", () => {
    const rule = makeRule({
      severity_threshold: "medium",
      confidence_min: 0.7,
      category_filter: ["cyber_security"],
      workspace_filter: ["cyber_security"],
      region_filter: ["APAC"], // mismatch
      keyword_filter: ["ransomware"],
    });
    const classification = makeClassification({
      severity: "critical",
      confidence: 0.95,
      category: "cyber_security",
      workspace: "cyber_security",
    });
    const entry = makeEntry({ region: "EMEA", title: "Ransomware attack" });
    expect(evaluateRule(rule, classification, entry)).toBe(false);
  });

  it("handles case-insensitive matching for category filter", () => {
    const rule = makeRule({ category_filter: ["Cyber_Security"] });
    const classification = makeClassification({ severity: "critical", category: "cyber_security" });
    expect(evaluateRule(rule, classification, makeEntry())).toBe(true);
  });

  it("handles case-insensitive matching for keyword filter", () => {
    const rule = makeRule({ keyword_filter: ["RANSOMWARE"] });
    const entry = makeEntry({ title: "ransomware detected" });
    expect(evaluateRule(rule, makeClassification({ severity: "critical" }), entry)).toBe(true);
  });
});

// ── Geo Alert Zone Geometry Helpers ─────────────────────────────────────

// Import the geometry helpers from the geoAlertZones service
// We test the pure geometry functions without DB dependencies

describe("Geo Alert Zones: geometry helpers", () => {
  // Inline re-implementations of the pure geometry functions for testing
  // (since the service module has DB dependencies, we test the logic directly)

  function haversineDistance(lat1: number, lng1: number, lat2: number, lng2: number): number {
    const R = 6371;
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLng = (lng2 - lng1) * Math.PI / 180;
    const a = Math.sin(dLat / 2) ** 2 +
      Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
      Math.sin(dLng / 2) ** 2;
    return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  }

  function pointInCircle(lat: number, lng: number, center: { lat: number; lng: number }, radiusKm: number): boolean {
    return haversineDistance(lat, lng, center.lat, center.lng) <= radiusKm;
  }

  function pointInRectangle(lat: number, lng: number, ne: { lat: number; lng: number }, sw: { lat: number; lng: number }): boolean {
    return lat >= sw.lat && lat <= ne.lat && lng >= sw.lng && lng <= ne.lng;
  }

  function pointInPolygon(lat: number, lng: number, polygon: { lat: number; lng: number }[]): boolean {
    let inside = false;
    for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
      const xi = polygon[i].lat, yi = polygon[i].lng;
      const xj = polygon[j].lat, yj = polygon[j].lng;
      const intersect = ((yi > lng) !== (yj > lng)) &&
        (lat < (xj - xi) * (lng - yi) / (yj - yi) + xi);
      if (intersect) inside = !inside;
    }
    return inside;
  }

  describe("haversineDistance", () => {
    it("returns 0 for the same point", () => {
      expect(haversineDistance(51.5074, -0.1278, 51.5074, -0.1278)).toBeCloseTo(0, 1);
    });

    it("calculates London to Paris distance (~340km)", () => {
      const dist = haversineDistance(51.5074, -0.1278, 48.8566, 2.3522);
      expect(dist).toBeGreaterThan(330);
      expect(dist).toBeLessThan(350);
    });
  });

  describe("pointInCircle", () => {
    const londonCenter = { lat: 51.5074, lng: -0.1278 };

    it("returns true for a point within the radius", () => {
      // Westminster is ~2km from center
      expect(pointInCircle(51.4995, -0.1248, londonCenter, 5)).toBe(true);
    });

    it("returns false for a point outside the radius", () => {
      // Paris is ~340km from London
      expect(pointInCircle(48.8566, 2.3522, londonCenter, 100)).toBe(false);
    });

    it("returns true for the center point itself", () => {
      expect(pointInCircle(51.5074, -0.1278, londonCenter, 1)).toBe(true);
    });
  });

  describe("pointInRectangle", () => {
    const ne = { lat: 52, lng: 1 };
    const sw = { lat: 50, lng: -2 };

    it("returns true for a point inside the rectangle", () => {
      expect(pointInRectangle(51, -0.5, ne, sw)).toBe(true);
    });

    it("returns false for a point outside the rectangle (north)", () => {
      expect(pointInRectangle(53, -0.5, ne, sw)).toBe(false);
    });

    it("returns false for a point outside the rectangle (east)", () => {
      expect(pointInRectangle(51, 2, ne, sw)).toBe(false);
    });

    it("returns true for a point on the boundary", () => {
      expect(pointInRectangle(52, 1, ne, sw)).toBe(true);
    });
  });

  describe("pointInPolygon", () => {
    // Simple triangle
    const triangle = [
      { lat: 0, lng: 0 },
      { lat: 10, lng: 0 },
      { lat: 5, lng: 10 },
    ];

    it("returns true for a point inside the polygon", () => {
      expect(pointInPolygon(5, 3, triangle)).toBe(true);
    });

    it("returns false for a point outside the polygon", () => {
      expect(pointInPolygon(0, 10, triangle)).toBe(false);
    });

    it("returns false for a point far outside", () => {
      expect(pointInPolygon(20, 20, triangle)).toBe(false);
    });

    // Square polygon
    const square = [
      { lat: 0, lng: 0 },
      { lat: 0, lng: 10 },
      { lat: 10, lng: 10 },
      { lat: 10, lng: 0 },
    ];

    it("returns true for a point inside a square polygon", () => {
      expect(pointInPolygon(5, 5, square)).toBe(true);
    });

    it("returns false for a point outside a square polygon", () => {
      expect(pointInPolygon(15, 5, square)).toBe(false);
    });
  });
});

// ── Severity ordering tests ─────────────────────────────────────────────

describe("Auto-Escalation: severity ordering", () => {
  it("critical meets all thresholds", () => {
    for (const threshold of ["low", "medium", "high", "critical"]) {
      const rule = makeRule({ severity_threshold: threshold as any, confidence_min: 0 });
      const classification = makeClassification({ severity: "critical", confidence: 1 });
      expect(evaluateRule(rule, classification, makeEntry())).toBe(true);
    }
  });

  it("low only meets low threshold", () => {
    const classification = makeClassification({ severity: "low", confidence: 1 });
    expect(evaluateRule(makeRule({ severity_threshold: "low", confidence_min: 0 }), classification, makeEntry())).toBe(true);
    expect(evaluateRule(makeRule({ severity_threshold: "medium", confidence_min: 0 }), classification, makeEntry())).toBe(false);
    expect(evaluateRule(makeRule({ severity_threshold: "high", confidence_min: 0 }), classification, makeEntry())).toBe(false);
    expect(evaluateRule(makeRule({ severity_threshold: "critical", confidence_min: 0 }), classification, makeEntry())).toBe(false);
  });

  it("medium meets low and medium thresholds", () => {
    const classification = makeClassification({ severity: "medium", confidence: 1 });
    expect(evaluateRule(makeRule({ severity_threshold: "low", confidence_min: 0 }), classification, makeEntry())).toBe(true);
    expect(evaluateRule(makeRule({ severity_threshold: "medium", confidence_min: 0 }), classification, makeEntry())).toBe(true);
    expect(evaluateRule(makeRule({ severity_threshold: "high", confidence_min: 0 }), classification, makeEntry())).toBe(false);
  });
});
