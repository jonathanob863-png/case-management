import { describe, it, expect } from "vitest";
import { gdprModules, gdprAssignments, gdprTrack } from "./training/gdpr-curriculum";
import { modules, practiceAssignments, tracks, curriculum } from "./training/curriculum";

// ─── GDPR Curriculum Data Integrity Tests ────────────────────────────────────

describe("GDPR Curriculum — Module Structure", () => {
  it("should have exactly 6 GDPR modules", () => {
    expect(gdprModules).toHaveLength(6);
  });

  it("should have unique module IDs", () => {
    const ids = gdprModules.map(m => m.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("all module IDs should start with 'gdpr-m'", () => {
    for (const m of gdprModules) {
      expect(m.id).toMatch(/^gdpr-m\d+$/);
    }
  });

  it("each module should have a title, content, and estimatedMinutes", () => {
    for (const m of gdprModules) {
      expect(m.title).toBeTruthy();
      expect(m.content).toBeTruthy();
      expect(m.estimatedMinutes).toBeGreaterThan(0);
    }
  });

  it("each module should have exactly 5 quiz questions", () => {
    for (const m of gdprModules) {
      expect(m.quiz).toHaveLength(5);
    }
  });

  it("total quiz questions should be 30 (6 modules x 5 questions)", () => {
    const total = gdprModules.reduce((sum, m) => sum + m.quiz.length, 0);
    expect(total).toBe(30);
  });

  it("all quiz question IDs should be unique", () => {
    const allIds = gdprModules.flatMap(m => m.quiz.map(q => q.id));
    expect(new Set(allIds).size).toBe(allIds.length);
  });

  it("each quiz question should have valid correctIndex within options range", () => {
    for (const m of gdprModules) {
      for (const q of m.quiz) {
        expect(q.correctIndex).toBeGreaterThanOrEqual(0);
        expect(q.correctIndex).toBeLessThan(q.options.length);
      }
    }
  });

  it("each quiz question should have exactly 4 options", () => {
    for (const m of gdprModules) {
      for (const q of m.quiz) {
        expect(q.options).toHaveLength(4);
      }
    }
  });

  it("each quiz question should have an explanation", () => {
    for (const m of gdprModules) {
      for (const q of m.quiz) {
        expect(q.explanation).toBeTruthy();
        expect(q.explanation.length).toBeGreaterThan(20);
      }
    }
  });
});

describe("GDPR Curriculum — Module Content Quality", () => {
  it("Module 1 should cover GDPR foundations and key principles", () => {
    const m1 = gdprModules.find(m => m.id === "gdpr-m1")!;
    expect(m1.title).toContain("Foundations");
    expect(m1.content).toContain("Article 5");
    expect(m1.content).toContain("personal data");
    expect(m1.content).toContain("data controller");
    expect(m1.content).toContain("data processor");
  });

  it("Module 2 should cover lawful basis for processing", () => {
    const m2 = gdprModules.find(m => m.id === "gdpr-m2")!;
    expect(m2.title).toContain("Lawful Basis");
    expect(m2.content).toContain("Article 6");
    expect(m2.content).toContain("Legitimate Interests");
    expect(m2.content).toContain("Consent");
    expect(m2.content).toContain("Legal obligation");
  });

  it("Module 3 should cover data subject rights and DSARs", () => {
    const m3 = gdprModules.find(m => m.id === "gdpr-m3")!;
    expect(m3.title).toContain("Data Subject Rights");
    expect(m3.content).toContain("DSAR");
    expect(m3.content).toContain("Right to erasure");
    expect(m3.content).toContain("Right of access");
  });

  it("Module 4 should cover breach notification", () => {
    const m4 = gdprModules.find(m => m.id === "gdpr-m4")!;
    expect(m4.title).toContain("Breach");
    expect(m4.content).toContain("72");
    expect(m4.content).toContain("Article 33");
    expect(m4.content).toContain("Article 34");
  });

  it("Module 5 should cover DPIAs", () => {
    const m5 = gdprModules.find(m => m.id === "gdpr-m5")!;
    expect(m5.title).toContain("Impact Assessment");
    expect(m5.content).toContain("Article 35");
    expect(m5.content).toContain("prior consultation");
  });

  it("Module 6 should cover international transfers", () => {
    const m6 = gdprModules.find(m => m.id === "gdpr-m6")!;
    expect(m6.title).toContain("International");
    expect(m6.content).toContain("Standard Contractual Clauses");
    expect(m6.content).toContain("adequacy");
    expect(m6.content).toContain("Transfer Impact Assessment");
  });
});

describe("GDPR Curriculum — Scenario-Based Questions", () => {
  it("Module 1 questions should be scenario-based (start with 'Scenario:' or present a real situation)", () => {
    const m1 = gdprModules.find(m => m.id === "gdpr-m1")!;
    const scenarioQuestions = m1.quiz.filter(q =>
      q.question.includes("Scenario:") || q.question.includes("scenario")
    );
    // At least 4 out of 5 should be scenario-based
    expect(scenarioQuestions.length).toBeGreaterThanOrEqual(4);
  });

  it("Module 2 questions should reference real-world intelligence scenarios", () => {
    const m2 = gdprModules.find(m => m.id === "gdpr-m2")!;
    const scenarioQuestions = m2.quiz.filter(q =>
      q.question.includes("Scenario:") || q.question.includes("firm") || q.question.includes("client")
    );
    expect(scenarioQuestions.length).toBeGreaterThanOrEqual(3);
  });

  it("Module 4 breach questions should include realistic breach scenarios", () => {
    const m4 = gdprModules.find(m => m.id === "gdpr-m4")!;
    const breachScenarios = m4.quiz.filter(q =>
      q.question.includes("breach") || q.question.includes("email") || q.question.includes("ransomware")
    );
    expect(breachScenarios.length).toBeGreaterThanOrEqual(3);
  });
});

describe("GDPR Curriculum — Practice Assignments", () => {
  it("should have exactly 2 GDPR practice assignments", () => {
    expect(gdprAssignments).toHaveLength(2);
  });

  it("first assignment should have id 'pa-gdpr'", () => {
    expect(gdprAssignments[0].id).toBe("pa-gdpr");
  });

  it("second assignment should have id 'pa-gdpr-dpia' (DPIA exercise)", () => {
    expect(gdprAssignments[1].id).toBe("pa-gdpr-dpia");
  });

  it("each assignment should have a brief and grading rubric", () => {
    for (const a of gdprAssignments) {
      expect(a.brief).toBeTruthy();
      expect(a.gradingRubric).toBeTruthy();
    }
  });

  it("first assignment brief should cover all 4 parts", () => {
    const brief = gdprAssignments[0].brief;
    expect(brief).toContain("Part 1");
    expect(brief).toContain("Part 2");
    expect(brief).toContain("Part 3");
    expect(brief).toContain("Part 4");
  });

  it("DPIA assignment should cover DPIA-specific content", () => {
    const dpia = gdprAssignments[1];
    expect(dpia.title).toContain("Data Protection Impact Assessment");
    expect(dpia.brief).toContain("Data Protection Impact Assessment");
    expect(dpia.brief).toContain("DPIA");
    expect(dpia.brief).toContain("Scenario");
    expect(dpia.gradingRubric).toBeTruthy();
  });

  it("grading rubrics should have scoring criteria", () => {
    for (const a of gdprAssignments) {
      const rubric = a.gradingRubric;
      expect(rubric).toContain("Excellent");
      expect(rubric).toContain("Good");
    }
  });
});

describe("GDPR Curriculum — Track Definition", () => {
  it("track should have id 'gdpr'", () => {
    expect(gdprTrack.id).toBe("gdpr");
  });

  it("track should be 4 weeks duration", () => {
    expect(gdprTrack.durationWeeks).toBe(4);
  });

  it("track should include all 6 module IDs", () => {
    expect(gdprTrack.moduleIds).toEqual([
      "gdpr-m1", "gdpr-m2", "gdpr-m3", "gdpr-m4", "gdpr-m5", "gdpr-m6"
    ]);
  });

  it("track should include both GDPR practice assignments", () => {
    expect(gdprTrack.assignmentIds).toEqual(["pa-gdpr", "pa-gdpr-dpia"]);
  });

  it("track target audience should mention analysts and compliance", () => {
    expect(gdprTrack.targetAudience).toContain("analyst");
    expect(gdprTrack.targetAudience).toContain("compliance");
  });
});

describe("GDPR Curriculum — Integration with Main Curriculum", () => {
  it("GDPR modules should be included in the main modules array", () => {
    const gdprInMain = modules.filter(m => m.id.startsWith("gdpr-"));
    expect(gdprInMain).toHaveLength(6);
  });

  it("GDPR assignment should be included in the main practiceAssignments array", () => {
    const gdprAssignment = practiceAssignments.find(a => a.id === "pa-gdpr");
    expect(gdprAssignment).toBeDefined();
  });

  it("GDPR track should be included in the main tracks array", () => {
    const gdprTrackInMain = tracks.find(t => t.id === "gdpr");
    expect(gdprTrackInMain).toBeDefined();
    expect(gdprTrackInMain!.name).toBe("GDPR & Data Protection Compliance");
  });

  it("GDPR curriculum object should exist with correct week structure", () => {
    const gdprCurr = (curriculum as any)["gdpr"];
    expect(gdprCurr).toBeDefined();
    expect(gdprCurr.weeks).toHaveLength(4);
    expect(gdprCurr.weeks[0].title).toContain("Foundations");
    expect(gdprCurr.weeks[1].title).toContain("Data Subject Rights");
    expect(gdprCurr.weeks[2].title).toContain("DPIA");
    expect(gdprCurr.weeks[3].title).toContain("Assessment");
  });

  it("GDPR week 1 should have 2 modules", () => {
    const gdprCurr = (curriculum as any)["gdpr"];
    expect(gdprCurr.weeks[0].modules).toHaveLength(2);
  });

  it("GDPR week 2 should have 2 modules", () => {
    const gdprCurr = (curriculum as any)["gdpr"];
    expect(gdprCurr.weeks[1].modules).toHaveLength(2);
  });

  it("GDPR week 3 should have 2 modules", () => {
    const gdprCurr = (curriculum as any)["gdpr"];
    expect(gdprCurr.weeks[2].modules).toHaveLength(2);
  });

  it("GDPR week 4 (assessment) should have 0 modules", () => {
    const gdprCurr = (curriculum as any)["gdpr"];
    expect(gdprCurr.weeks[3].modules).toHaveLength(0);
  });

  it("all GDPR module IDs in track should exist in the main modules array", () => {
    const mainModuleIds = new Set(modules.map(m => m.id));
    for (const id of gdprTrack.moduleIds) {
      expect(mainModuleIds.has(id)).toBe(true);
    }
  });

  it("GDPR assignment ID in track should exist in the main assignments array", () => {
    const mainAssignmentIds = new Set(practiceAssignments.map(a => a.id));
    for (const id of gdprTrack.assignmentIds) {
      expect(mainAssignmentIds.has(id)).toBe(true);
    }
  });
});
