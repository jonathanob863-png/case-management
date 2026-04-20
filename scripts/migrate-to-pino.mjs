/**
 * Migrate console.log/warn/error → structured pino logger across server/ files.
 *
 * Strategy:
 * - Detect the [Module] prefix pattern in console strings and use child loggers
 * - Map console.log → logger.info, console.warn → logger.warn, console.error → logger.error
 * - Add `import { logger } from "../logger";` (or correct relative path) if not present
 * - Skip test files (*.test.ts) and _core/index.ts (entry point with startup logging)
 * - Skip files that already import from logger.ts
 */

import { readFileSync, writeFileSync, readdirSync, statSync } from "fs";
import { join, relative, dirname } from "path";

const SERVER_DIR = join(process.cwd(), "server");
const LOGGER_PATH = "server/logger";

// Module prefix → child logger name mapping
const MODULE_LOGGERS = {
  RSS: "rssLog",
  RAZOR: "razorLog",
  Auth: "authLog",
  AI: "aiLog",
  Health: "healthLog",
  HealthAlerting: "healthLog",
  Cron: "cronLog",
  Webhook: "webhookLog",
  Database: "dbLog",
  DB: "dbLog",
};

function getAllTsFiles(dir) {
  const results = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const fullPath = join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...getAllTsFiles(fullPath));
    } else if (entry.name.endsWith(".ts") && !entry.name.endsWith(".test.ts") && !entry.name.endsWith(".d.ts")) {
      results.push(fullPath);
    }
  }
  return results;
}

function getRelativeImport(filePath) {
  const fileDir = dirname(filePath);
  let rel = relative(fileDir, join(SERVER_DIR, "logger"));
  if (!rel.startsWith(".")) rel = "./" + rel;
  return rel;
}

function detectModulePrefix(str) {
  // Match patterns like [RSS], [RAZOR], [Auth], etc.
  const match = str.match(/\[([A-Za-z]+)\]/);
  if (match) {
    const prefix = match[1];
    for (const [key, loggerName] of Object.entries(MODULE_LOGGERS)) {
      if (prefix.toLowerCase() === key.toLowerCase()) return loggerName;
    }
  }
  return null;
}

let totalReplaced = 0;
let filesModified = 0;

const files = getAllTsFiles(SERVER_DIR);

// Skip entry point and files that already use logger
const SKIP_FILES = ["server/_core/index.ts"];

for (const filePath of files) {
  const relPath = relative(process.cwd(), filePath);
  
  if (SKIP_FILES.some(s => relPath.endsWith(s.replace(/\//g, "/")))) continue;
  
  let content = readFileSync(filePath, "utf-8");
  
  // Skip if already imports from logger
  if (content.includes('from "../logger"') || content.includes('from "./logger"') || content.includes('from "../../logger"') || content.includes("from '../logger'") || content.includes("from './logger'")) {
    continue;
  }
  
  // Count console statements
  const consoleCount = (content.match(/console\.(log|warn|error)\(/g) || []).length;
  if (consoleCount === 0) continue;
  
  const importPath = getRelativeImport(filePath);
  
  // Detect which child loggers are needed
  const childLoggersNeeded = new Set();
  const consoleMatches = content.matchAll(/console\.(log|warn|error)\(([^)]*(?:\([^)]*\))*[^)]*)\)/g);
  for (const m of consoleMatches) {
    const firstArg = m[2];
    const childLogger = detectModulePrefix(firstArg);
    if (childLogger) childLoggersNeeded.add(childLogger);
  }
  
  // Build import statement
  const imports = ["logger"];
  for (const cl of childLoggersNeeded) {
    imports.push(cl);
  }
  const importStatement = `import { ${imports.join(", ")} } from "${importPath}";\n`;
  
  let replaced = 0;
  
  // Replace console.error → logger.error
  content = content.replace(/console\.error\(([^)]*(?:\([^)]*\))*[^)]*)\)/g, (match, args) => {
    const childLogger = detectModulePrefix(args);
    const loggerName = childLogger || "logger";
    replaced++;
    return `${loggerName}.error(${args})`;
  });
  
  // Replace console.warn → logger.warn
  content = content.replace(/console\.warn\(([^)]*(?:\([^)]*\))*[^)]*)\)/g, (match, args) => {
    const childLogger = detectModulePrefix(args);
    const loggerName = childLogger || "logger";
    replaced++;
    return `${loggerName}.warn(${args})`;
  });
  
  // Replace console.log → logger.info
  content = content.replace(/console\.log\(([^)]*(?:\([^)]*\))*[^)]*)\)/g, (match, args) => {
    const childLogger = detectModulePrefix(args);
    const loggerName = childLogger || "logger";
    replaced++;
    return `${loggerName}.info(${args})`;
  });
  
  if (replaced > 0) {
    // Add import at top of file (after existing imports)
    const lastImportIdx = content.lastIndexOf("\nimport ");
    if (lastImportIdx >= 0) {
      const endOfLine = content.indexOf("\n", lastImportIdx + 1);
      content = content.slice(0, endOfLine + 1) + importStatement + content.slice(endOfLine + 1);
    } else {
      content = importStatement + content;
    }
    
    writeFileSync(filePath, content);
    totalReplaced += replaced;
    filesModified++;
    console.log(`  ${relPath}: ${replaced} replacements`);
  }
}

console.log(`\nDone: ${totalReplaced} console statements replaced across ${filesModified} files`);
