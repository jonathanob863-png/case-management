import { describe, expect, it, vi, beforeEach } from "vitest";
import { appRouter } from "./routers";
import type { TrpcContext } from "./_core/context";

// Mock rawQuery and rawExecute
vi.mock("./rawDb", () => ({
  rawQuery: vi.fn(),
  rawExecute: vi.fn(),
}));

// Mock LLM
vi.mock("./_core/llm", () => ({
  invokeLLM: vi.fn(),
}));

// Mock notification evaluator
vi.mock("./notificationEvaluator", () => ({
  evaluateNotificationRules: vi.fn(),
}));

// Mock logger
vi.mock("./logger", () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));

import { rawQuery } from "./rawDb";
import { invokeLLM } from "./_core/llm";

type AuthenticatedUser = NonNullable<TrpcContext["user"]>;

function createAuthContext(): TrpcContext {
  const user: AuthenticatedUser = {
    id: 1,
    openId: "sample-user",
    email: "analyst@triveracore.com",
    name: "Test Analyst",
    loginMethod: "manus",
    role: "user",
    createdAt: new Date(),
    updatedAt: new Date(),
    lastSignedIn: new Date(),
  };

  return {
    user,
    req: {
      protocol: "https",
      headers: {},
    } as TrpcContext["req"],
    res: {
      clearCookie: vi.fn(),
    } as unknown as TrpcContext["res"],
  };
}

describe("countryRisk.threatCorridor", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("generates a threat corridor report for two countries", async () => {
    const mockCountryA = {
      id: 1,
      country_name: "United Kingdom",
      country_code: "GB",
      region: "EMEA",
      risk_rating: "Low",
      trend: "Stable",
      terrorism_score: 35,
      crime_score: 30,
      civil_unrest_score: 25,
      health_score: 15,
      natural_disaster_score: 10,
      transport_score: 10,
      summary: "Generally stable.",
      travel_advice: "Normal precautions.",
      key_threats: "Terrorism risk present.",
    };

    const mockCountryB = {
      id: 10,
      country_name: "Russia",
      country_code: "RU",
      region: "EMEA",
      risk_rating: "Critical",
      trend: "Deteriorating",
      terrorism_score: 55,
      crime_score: 50,
      civil_unrest_score: 60,
      health_score: 30,
      natural_disaster_score: 20,
      transport_score: 30,
      summary: "Critical risk due to ongoing conflict.",
      travel_advice: "Do not travel.",
      key_threats: "Armed conflict, sanctions.",
    };

    const mockLLMResponse = {
      executiveSummary: "The UK-Russia corridor presents a significant risk differential.",
      corridorRiskRating: "High",
      corridorRiskScore: 72,
      comparisonTable: [
        { dimension: "Terrorism", countryA: "35/100", countryB: "55/100", delta: "+20" },
        { dimension: "Crime", countryA: "30/100", countryB: "50/100", delta: "+20" },
      ],
      sharedThreats: ["Terrorism risk present in both countries"],
      uniqueThreatsA: ["Lone-wolf attacks"],
      uniqueThreatsB: ["Armed conflict", "International sanctions"],
      travelRecommendations: ["Avoid non-essential travel to Russia"],
      mitigations: ["Enhanced security briefings for Russia travel"],
      analystNotes: "The corridor risk is driven primarily by the Russia side.",
    };

    // Mock rawQuery calls
    const rawQueryMock = rawQuery as unknown as ReturnType<typeof vi.fn>;
    rawQueryMock
      .mockResolvedValueOnce([mockCountryA]) // Country A lookup
      .mockResolvedValueOnce([mockCountryB]) // Country B lookup
      .mockResolvedValueOnce([]) // OSINT for country A
      .mockResolvedValueOnce([]); // OSINT for country B

    // Mock LLM
    const invokeLLMMock = invokeLLM as unknown as ReturnType<typeof vi.fn>;
    invokeLLMMock.mockResolvedValueOnce({
      choices: [{ message: { content: JSON.stringify(mockLLMResponse) } }],
    });

    const ctx = createAuthContext();
    const caller = appRouter.createCaller(ctx);

    const result = await caller.countryRisk.threatCorridor({
      countryA: "United Kingdom",
      countryB: "Russia",
    });

    // Verify structure
    expect(result.countryA).toBe("United Kingdom");
    expect(result.countryB).toBe("Russia");
    expect(result.countryCodeA).toBe("GB");
    expect(result.countryCodeB).toBe("RU");
    expect(result.corridorRiskRating).toBe("High");
    expect(result.corridorRiskScore).toBe(72);
    expect(result.executiveSummary).toContain("UK-Russia corridor");
    expect(result.comparisonTable).toHaveLength(2);
    expect(result.sharedThreats).toHaveLength(1);
    expect(result.uniqueThreatsA).toHaveLength(1);
    expect(result.uniqueThreatsB).toHaveLength(2);
    expect(result.travelRecommendations).toHaveLength(1);
    expect(result.mitigations).toHaveLength(1);
    expect(result.analystNotes).toBeTruthy();
    expect(result.generatedAt).toBeTruthy();
    expect(result.generatedBy).toBe("Test Analyst");
    expect(result.osintCountA).toBe(0);
    expect(result.osintCountB).toBe(0);

    // Verify LLM was called
    expect(invokeLLMMock).toHaveBeenCalledOnce();
  });

  it("handles missing country data gracefully", async () => {
    const rawQueryMock = rawQuery as unknown as ReturnType<typeof vi.fn>;
    rawQueryMock
      .mockResolvedValueOnce([]) // Country A not found
      .mockResolvedValueOnce([]) // Country B not found
      .mockResolvedValueOnce([]) // OSINT A
      .mockResolvedValueOnce([]); // OSINT B

    const invokeLLMMock = invokeLLM as unknown as ReturnType<typeof vi.fn>;
    invokeLLMMock.mockResolvedValueOnce({
      choices: [{
        message: {
          content: JSON.stringify({
            executiveSummary: "Limited data available.",
            corridorRiskRating: "Unknown",
            corridorRiskScore: 0,
            comparisonTable: [],
            sharedThreats: [],
            uniqueThreatsA: [],
            uniqueThreatsB: [],
            travelRecommendations: [],
            mitigations: [],
            analystNotes: "Insufficient data.",
          }),
        },
      }],
    });

    const ctx = createAuthContext();
    const caller = appRouter.createCaller(ctx);

    const result = await caller.countryRisk.threatCorridor({
      countryA: "Atlantis",
      countryB: "Narnia",
    });

    // Should still return a result even with no DB data
    expect(result.countryA).toBe("Atlantis");
    expect(result.countryB).toBe("Narnia");
    expect(result.countryCodeA).toBe("");
    expect(result.countryCodeB).toBe("");
    expect(result.generatedAt).toBeTruthy();
  });
});
