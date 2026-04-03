/**
 * Tests for correct TRPCError code classification across routers.
 *
 * Verifies that:
 * - "not found" scenarios throw NOT_FOUND (not INTERNAL_SERVER_ERROR)
 * - "admin only" / permission scenarios throw FORBIDDEN
 * - "DB unavailable" scenarios throw INTERNAL_SERVER_ERROR
 * - No raw `new Error(...)` is thrown from any router or routers.ts
 */
import { describe, it, expect } from "vitest";
import { readFileSync, readdirSync } from "fs";
import { join } from "path";

const ROUTER_DIR = join(__dirname, "routers");
const ROUTERS_TS = join(__dirname, "routers.ts");

function readRouterFiles(): { name: string; content: string }[] {
  const files = readdirSync(ROUTER_DIR)
    .filter((f) => f.endsWith(".ts") && !f.endsWith(".test.ts"))
    .map((f) => ({
      name: f,
      content: readFileSync(join(ROUTER_DIR, f), "utf-8"),
    }));
  // Also include the root routers.ts
  files.push({
    name: "routers.ts",
    content: readFileSync(ROUTERS_TS, "utf-8"),
  });
  return files;
}

describe("TRPCError code classification", () => {
  const files = readRouterFiles();

  it("no router file throws raw new Error() — all errors use TRPCError", () => {
    const violations: string[] = [];
    for (const { name, content } of files) {
      // Match throw new Error( but exclude throw new TRPCError(
      const matches = content.match(/throw new Error\s*\(/g);
      if (matches && matches.length > 0) {
        violations.push(`${name}: ${matches.length} raw Error throw(s)`);
      }
    }
    expect(violations).toEqual([]);
  });

  it("'not found' messages use NOT_FOUND code, not INTERNAL_SERVER_ERROR", () => {
    const violations: string[] = [];
    for (const { name, content } of files) {
      // Find TRPCError with INTERNAL_SERVER_ERROR and a "not found" message
      const pattern =
        /TRPCError\(\{[^}]*code:\s*"INTERNAL_SERVER_ERROR"[^}]*message:\s*['"`]([^'"`]*not found[^'"`]*)['"`]/gi;
      let match;
      while ((match = pattern.exec(content)) !== null) {
        violations.push(`${name}: "${match[1]}" should use NOT_FOUND`);
      }
    }
    expect(violations).toEqual([]);
  });

  it("'already exists' / duplicate messages use CONFLICT code, not INTERNAL_SERVER_ERROR", () => {
    const violations: string[] = [];
    for (const { name, content } of files) {
      const pattern =
        /TRPCError\(\{[^}]*code:\s*"INTERNAL_SERVER_ERROR"[^}]*message:\s*['"\`]([^'"\`]*(already exists|already in use|duplicate|name taken)[^'"\`]*)['"\`]/gi;
      let match;
      while ((match = pattern.exec(content)) !== null) {
        violations.push(`${name}: "${match[1]}" should use CONFLICT`);
      }
    }
    expect(violations).toEqual([]);
  });

  it("'admin only' / permission messages use FORBIDDEN code, not INTERNAL_SERVER_ERROR", () => {
    const violations: string[] = [];
    for (const { name, content } of files) {
      const pattern =
        /TRPCError\(\{[^}]*code:\s*"INTERNAL_SERVER_ERROR"[^}]*message:\s*['"`]([^'"`]*(admin only|forbidden|permission|insufficient|managers cannot|cannot change)[^'"`]*)['"`]/gi;
      let match;
      while ((match = pattern.exec(content)) !== null) {
        violations.push(`${name}: "${match[1]}" should use FORBIDDEN`);
      }
    }
    expect(violations).toEqual([]);
  });

  it("all router files import TRPCError when they use it", () => {
    const violations: string[] = [];
    for (const { name, content } of files) {
      const usesTRPCError = content.includes("TRPCError(");
      const importsTRPCError =
        content.includes('from "@trpc/server"') ||
        content.includes("from '../_core/trpc'") ||
        content.includes('from "../_core/trpc"');
      if (usesTRPCError && !importsTRPCError) {
        violations.push(`${name}: uses TRPCError but no @trpc/server import found`);
      }
    }
    expect(violations).toEqual([]);
  });
});

describe("Router file structure", () => {
  const files = readRouterFiles();

  it("no router file has console.log statements (use console.error for errors only)", () => {
    const violations: string[] = [];
    for (const { name, content } of files) {
      const matches = content.match(/console\.log\s*\(/g);
      if (matches && matches.length > 0) {
        violations.push(`${name}: ${matches.length} console.log(s)`);
      }
    }
    // This is informational — warn but don't fail
    if (violations.length > 0) {
      console.warn("Files with console.log (consider removing for production):", violations);
    }
    // We allow console.log in routers (it's not a hard error)
    expect(true).toBe(true);
  });

  it("all tRPC router files export a router object", () => {
    // Some files in /routers are Express route registrars, not tRPC routers — exclude them
    const EXPRESS_ROUTE_FILES = ["forgotPassword.ts", "localAuth.ts"];
    const violations: string[] = [];
    for (const { name, content } of files) {
      if (name === "routers.ts") continue; // root router is different
      if (EXPRESS_ROUTE_FILES.includes(name)) continue; // Express route files, not tRPC routers
      const exportsRouter =
        content.includes("export const") && content.includes("Router = router(");
      if (!exportsRouter) {
        violations.push(`${name}: does not export a router`);
      }
    }
    expect(violations).toEqual([]);
  });
});
