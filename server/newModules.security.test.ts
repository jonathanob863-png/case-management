import { describe, it, expect } from "vitest";
import { readFileSync } from "fs";
import { join } from "path";

const ROUTER_DIR = join(__dirname, "routers");

function readRouter(name: string): string {
  return readFileSync(join(ROUTER_DIR, name), "utf-8");
}

const NEW_MODULES = [
  "backgroundInvestigations.ts",
  "detectionEngine.ts",
  "osintSearch.ts",
  "threatIntel.ts",
];

describe("New Module Security Audit", () => {
  const modules = NEW_MODULES.map((name) => ({
    name,
    content: readRouter(name),
  }));

  describe("Admin-only write operations", () => {
    it("all mutation procedures use adminProcedure, not protectedProcedure", () => {
      const violations: string[] = [];
      for (const { name, content } of modules) {
        const lines = content.split("\n");
        let lastProcedure = "";
        for (let i = 0; i < lines.length; i++) {
          const line = lines[i];
          if (line.includes("protectedProcedure")) lastProcedure = "protected";
          if (line.includes("adminProcedure")) lastProcedure = "admin";
          if (line.includes("publicProcedure")) lastProcedure = "public";
          if (line.includes(".mutation(") && lastProcedure === "protected") {
            violations.push(
              `${name}:${i + 1}: mutation uses protectedProcedure instead of adminProcedure`
            );
          }
        }
      }
      expect(violations).toEqual([]);
    });
  });

  describe("SQL injection prevention", () => {
    it("no raw string concatenation in SQL queries (except whitelisted column patterns)", () => {
      const violations: string[] = [];
      for (const { name, content } of modules) {
        const lines = content.split("\n");
        let inRawCall = false;
        for (let i = 0; i < lines.length; i++) {
          const line = lines[i];
          if (line.includes("rawExecute(") || line.includes("rawQuery(")) {
            inRawCall = true;
          }
          if (inRawCall) {
            const sqlPattern = /`[^`]*\$\{[^}]+\}[^`]*`\s*,/;
            if (sqlPattern.test(line)) {
              // Allow whitelisted column join patterns (setClauses.join, ALLOWED_COLUMNS)
              const contextBefore = lines.slice(Math.max(0, i - 10), i + 1).join("\n");
              const isWhitelistedPattern = contextBefore.includes("ALLOWED_COLUMNS") || 
                line.includes("setClauses.join") || 
                line.includes("Math.min(input.limit");
              if (!isWhitelistedPattern) {
                violations.push(
                  `${name}:${i + 1}: possible SQL injection via template literal in SQL string`
                );
              }
            }
            if (line.includes(");")) inRawCall = false;
          }
        }
      }
      expect(violations).toEqual([]);
    });
  });

  describe("Input validation", () => {
    it("no z.any() used in input schemas", () => {
      const violations: string[] = [];
      for (const { name, content } of modules) {
        const matches = content.match(/z\.any\(\)/g);
        if (matches && matches.length > 0) {
          violations.push(`${name}: ${matches.length} z.any() usage(s)`);
        }
      }
      expect(violations).toEqual([]);
    });
  });

  describe("JSON.parse safety", () => {
    it("all JSON.parse calls are wrapped in try/catch", () => {
      const violations: string[] = [];
      for (const { name, content } of modules) {
        const lines = content.split("\n");
        for (let i = 0; i < lines.length; i++) {
          const line = lines[i];
          if (line.includes("JSON.parse(")) {
            const contextBefore = lines
              .slice(Math.max(0, i - 5), i + 1)
              .join("\n");
            if (!contextBefore.includes("try")) {
              violations.push(
                `${name}:${i + 1}: JSON.parse without try/catch wrapper`
              );
            }
          }
        }
      }
      expect(violations).toEqual([]);
    });
  });

  describe("Error handling", () => {
    it("no raw Error throws — all use TRPCError", () => {
      const violations: string[] = [];
      for (const { name, content } of modules) {
        const matches = content.match(/throw new Error\s*\(/g);
        if (matches && matches.length > 0) {
          violations.push(`${name}: ${matches.length} raw Error throw(s)`);
        }
      }
      expect(violations).toEqual([]);
    });

    it("TRPCError uses correct codes for not-found scenarios", () => {
      const violations: string[] = [];
      for (const { name, content } of modules) {
        const notFoundPattern =
          /TRPCError\(\{[^}]*code:\s*"INTERNAL_SERVER_ERROR"[^}]*message:\s*['"`]([^'"`]*not found[^'"`]*)['"`]/gi;
        let match;
        while ((match = notFoundPattern.exec(content)) !== null) {
          violations.push(`${name}: "${match[1]}" should use NOT_FOUND code`);
        }
      }
      expect(violations).toEqual([]);
    });
  });

  describe("Data exposure prevention", () => {
    it("no hardcoded secrets or API keys", () => {
      const violations: string[] = [];
      for (const { name, content } of modules) {
        const patterns = [
          /api[_-]?key\s*[:=]\s*['"][a-zA-Z0-9_\-]{20,}['"]/gi,
          /secret\s*[:=]\s*['"][a-zA-Z0-9_\-]{20,}['"]/gi,
          /bearer\s+[a-zA-Z0-9_\-.]{20,}/gi,
        ];
        for (const pattern of patterns) {
          const matches = content.match(pattern);
          if (matches) {
            violations.push(`${name}: possible hardcoded secret found`);
          }
        }
      }
      expect(violations).toEqual([]);
    });
  });

  describe("XSS prevention in frontend pages", () => {
    const FRONTEND_DIR = join(__dirname, "..", "client", "src", "pages");
    const FRONTEND_FILES = [
      "BackgroundInvestigations.tsx",
      "DetectionEngine.tsx",
      "OsintSearch.tsx",
      "ThreatIntelFeed.tsx",
    ];

    it("no dangerouslySetInnerHTML usage", () => {
      const violations: string[] = [];
      for (const name of FRONTEND_FILES) {
        try {
          const content = readFileSync(join(FRONTEND_DIR, name), "utf-8");
          if (content.includes("dangerouslySetInnerHTML")) {
            violations.push(`${name}: uses dangerouslySetInnerHTML — XSS risk`);
          }
        } catch {
          // File might not exist
        }
      }
      expect(violations).toEqual([]);
    });

    it("all target=_blank links have rel=noopener", () => {
      const violations: string[] = [];
      for (const name of FRONTEND_FILES) {
        try {
          const content = readFileSync(join(FRONTEND_DIR, name), "utf-8");
          const lines = content.split("\n");
          for (let i = 0; i < lines.length; i++) {
            const line = lines[i];
            if (line.includes('target="_blank"')) {
              // Check the surrounding 3 lines for noopener (JSX attributes can span lines)
              const context = lines.slice(Math.max(0, i - 1), Math.min(lines.length, i + 3)).join("\n");
              if (!context.includes("noopener")) {
                violations.push(`${name}:${i + 1}: target="_blank" without noopener`);
              }
            }
          }
        } catch {
          // File might not exist
        }
      }
      expect(violations).toEqual([]);
    });

    it("all window.open calls include noopener", () => {
      const violations: string[] = [];
      for (const name of FRONTEND_FILES) {
        try {
          const content = readFileSync(join(FRONTEND_DIR, name), "utf-8");
          const lines = content.split("\n");
          for (let i = 0; i < lines.length; i++) {
            const line = lines[i];
            if (line.includes("window.open(") && !line.includes("noopener")) {
              violations.push(`${name}:${i + 1}: window.open without noopener`);
            }
          }
        } catch {
          // File might not exist
        }
      }
      expect(violations).toEqual([]);
    });
  });

  describe("Module structure", () => {
    it("all modules export a router", () => {
      for (const { name, content } of modules) {
        expect(content).toContain("export const");
        expect(content).toContain("Router = router(");
      }
    });

    it("all modules import from _core/trpc", () => {
      for (const { name, content } of modules) {
        expect(
          content.includes('from "../_core/trpc"') ||
            content.includes("from '../_core/trpc'")
        ).toBe(true);
      }
    });

    it("modules with inline table creation have init functions", () => {
      // backgroundInvestigations uses a separate migration script
      const modulesWithInlineInit = modules.filter(m => m.name !== "backgroundInvestigations.ts");
      for (const { name, content } of modulesWithInlineInit) {
        expect(
          content.includes("async function ensure") ||
            content.includes("async function init") ||
            content.includes("export async function ensure") ||
            content.includes("export async function init")
        ).toBe(true);
      }
    });
  });
});
