#!/usr/bin/env node
/**
 * Import Path Auditor
 * Scans all .ts/.tsx files for @/ and @shared/ imports and verifies
 * each resolves to an actual file on disk.
 *
 * Usage: node scripts/audit-imports.mjs
 * Exit code 0 = all imports valid, 1 = broken imports found
 */

import { readFileSync, existsSync, readdirSync, statSync } from "fs";
import { join, resolve } from "path";

const ROOT = resolve(import.meta.dirname, "..");
const ALIAS_MAP = {
  "@/": join(ROOT, "client/src/"),
  "@shared/": join(ROOT, "shared/"),
};
const EXTENSIONS = [".ts", ".tsx", ".js", ".jsx"];
const IMPORT_RE = /from\s+["'](@\/[^"']+|@shared\/[^"']+)["']/g;

function walk(dir, files = []) {
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (entry === "node_modules" || entry === "dist" || entry === ".git") continue;
    if (statSync(full).isDirectory()) {
      walk(full, files);
    } else if (/\.(ts|tsx)$/.test(entry) && !entry.endsWith(".test.ts")) {
      files.push(full);
    }
  }
  return files;
}

function resolveAlias(importPath) {
  for (const [alias, target] of Object.entries(ALIAS_MAP)) {
    if (importPath.startsWith(alias)) {
      return join(target, importPath.slice(alias.length));
    }
  }
  return null;
}

function fileExists(basePath) {
  // Direct file with extension
  for (const ext of EXTENSIONS) {
    if (existsSync(basePath + ext)) return true;
  }
  // Index file in directory
  for (const ext of EXTENSIONS) {
    if (existsSync(join(basePath, `index${ext}`))) return true;
  }
  // Already has extension
  if (existsSync(basePath)) return true;
  return false;
}

// ── Main ──────────────────────────────────────────────────────────────────────

const srcDirs = [join(ROOT, "client/src"), join(ROOT, "server"), join(ROOT, "shared")];
const allFiles = [];
for (const dir of srcDirs) {
  if (existsSync(dir)) walk(dir, allFiles);
}

let broken = 0;
const issues = [];

for (const filePath of allFiles) {
  const content = readFileSync(filePath, "utf-8");
  let match;
  IMPORT_RE.lastIndex = 0;
  while ((match = IMPORT_RE.exec(content)) !== null) {
    const importPath = match[1];
    const resolved = resolveAlias(importPath);
    if (resolved && !fileExists(resolved)) {
      const rel = filePath.replace(ROOT + "/", "");
      const line = content.slice(0, match.index).split("\n").length;
      issues.push({ file: rel, line, importPath, resolved: resolved.replace(ROOT + "/", "") });
      broken++;
    }
  }
}

if (broken === 0) {
  console.log(`✅ All imports valid — scanned ${allFiles.length} files`);
  process.exit(0);
} else {
  console.error(`❌ Found ${broken} broken import(s):\n`);
  for (const { file, line, importPath, resolved } of issues) {
    console.error(`  ${file}:${line}`);
    console.error(`    import: ${importPath}`);
    console.error(`    expected: ${resolved}(.ts|.tsx)\n`);
  }
  process.exit(1);
}
