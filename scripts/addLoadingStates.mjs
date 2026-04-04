/**
 * Batch-add PageLoadingState to pages that are missing loading indicators.
 * 
 * Strategy: For each page, find the default exported function component,
 * find its primary useQuery calls, extract isLoading/error, and wrap the return.
 * 
 * This script uses simple text transforms — not AST — because the pages follow
 * consistent patterns.
 */
import fs from "fs";

const IMPORT_LINE = `import { PageLoadingState } from "@/components/PageLoadingState";`;

const pages = [
  {
    file: "client/src/pages/AiGovernanceDashboard.tsx",
    queries: ["summaryQuery", "usageQuery", "auditsQuery", "incidentsQuery"],
    pattern: "multi-var", // queries stored in named variables
  },
  {
    file: "client/src/pages/AiProviderSettings.tsx",
    queries: ["configQuery"],
    pattern: "detect",
  },
  {
    file: "client/src/pages/AttestationWorkflow.tsx",
    queries: ["attestationsQuery", "templatesQuery"],
    pattern: "detect",
  },
  {
    file: "client/src/pages/ComplianceVault.tsx",
    queries: ["docsQuery", "statsQuery"],
    pattern: "multi-var",
  },
  {
    file: "client/src/pages/GdprComplianceDashboard.tsx",
    queries: ["dashboard", "records"],
    pattern: "destructured",
  },
  {
    file: "client/src/pages/HoursCapacity.tsx",
    queries: ["hoursQuery"],
    pattern: "detect",
  },
  {
    file: "client/src/pages/HrInvestigations.tsx",
    queries: ["casesQuery"],
    pattern: "detect",
  },
  {
    file: "client/src/pages/IdentityGovernance.tsx",
    // This has sub-components with their own queries; skip main component wrapping
    // and add loading to the sub-tabs instead
    queries: [],
    pattern: "skip",
  },
  {
    file: "client/src/pages/InvestigationCaseFiles.tsx",
    queries: ["filesQuery"],
    pattern: "detect",
  },
  {
    file: "client/src/pages/KycAmlHub.tsx",
    queries: ["checksQuery"],
    pattern: "detect",
  },
  {
    file: "client/src/pages/LocationMonitor.tsx",
    queries: ["alertsQuery"],
    pattern: "detect",
  },
  {
    file: "client/src/pages/PlatformDocs.tsx",
    queries: ["docsQuery"],
    pattern: "detect",
  },
  {
    file: "client/src/pages/SaasTenantAdmin.tsx",
    queries: ["tenantsQuery"],
    pattern: "detect",
  },
  {
    file: "client/src/pages/SubjectMonitoring.tsx",
    queries: ["profilesQuery"],
    pattern: "detect",
  },
  {
    file: "client/src/pages/WorkspaceIntegrations.tsx",
    queries: ["integrationsQuery"],
    pattern: "detect",
  },
  {
    file: "client/src/pages/FinancialIntelligence.tsx",
    queries: ["dataQuery"],
    pattern: "detect",
  },
];

let modified = 0;
let skipped = 0;

for (const page of pages) {
  if (page.pattern === "skip") {
    console.log(`SKIP: ${page.file} (complex sub-component structure)`);
    skipped++;
    continue;
  }

  const filePath = page.file;
  let content = fs.readFileSync(filePath, "utf-8");

  // Skip if already has PageLoadingState
  if (content.includes("PageLoadingState")) {
    console.log(`SKIP: ${filePath} (already has PageLoadingState)`);
    skipped++;
    continue;
  }

  // 1. Add import
  // Find the last import line
  const lines = content.split("\n");
  let lastImportIdx = -1;
  for (let i = 0; i < lines.length; i++) {
    if (lines[i].startsWith("import ") || lines[i].match(/^} from /)) {
      lastImportIdx = i;
    }
    // Stop after we hit a non-import, non-blank line
    if (i > 0 && lastImportIdx >= 0 && !lines[i].startsWith("import ") && !lines[i].match(/^} from /) && lines[i].trim() !== "" && !lines[i].startsWith("//")) {
      break;
    }
  }

  if (lastImportIdx >= 0) {
    lines.splice(lastImportIdx + 1, 0, IMPORT_LINE);
    content = lines.join("\n");
  }

  // 2. Find the default export function and its primary return statement
  // We need to find the main component's return and wrap it
  
  // Find the main exported component function
  const exportMatch = content.match(/export default function (\w+)/);
  if (!exportMatch) {
    console.log(`SKIP: ${filePath} (no default export function found)`);
    skipped++;
    continue;
  }

  const funcName = exportMatch[1];
  
  // Find the first useQuery in the main component
  // Add _pageLoading and _pageError variables after the queries
  const queryVarNames = [];
  const queryRegex = /const\s+(?:\{[^}]+\}|(\w+))\s*=\s*trpc\.\w+\.\w+\.useQuery/g;
  let match;
  
  // Find the position of the export default function
  const funcStart = content.indexOf(exportMatch[0]);
  const funcBody = content.slice(funcStart);
  
  // Find all useQuery calls in the main function (before any sub-function or return)
  const queryLines = [];
  const funcLines = funcBody.split("\n");
  let braceDepth = 0;
  let inMainFunc = false;
  
  for (let i = 0; i < funcLines.length; i++) {
    const line = funcLines[i];
    if (line.includes(exportMatch[0])) {
      inMainFunc = true;
    }
    if (inMainFunc) {
      braceDepth += (line.match(/{/g) || []).length;
      braceDepth -= (line.match(/}/g) || []).length;
      
      if (line.includes("useQuery")) {
        // Extract the variable name
        const varMatch = line.match(/const\s+(\w+)\s*=/);
        const destructMatch = line.match(/const\s+\{([^}]+)\}\s*=/);
        if (varMatch) {
          queryVarNames.push(varMatch[1]);
        } else if (destructMatch) {
          // For destructured queries, we need the data variable
          const dataMatch = destructMatch[1].match(/data:\s*(\w+)/);
          if (dataMatch) {
            queryVarNames.push(`__destructured_${dataMatch[1]}`);
          }
        }
      }
      
      // Stop at the first return statement in the main function
      if (line.trim().startsWith("return (") || line.trim().startsWith("return(")) {
        break;
      }
    }
  }

  // Simple approach: find the LAST return ( in the main function and wrap it
  // Find the main component's return
  const returnRegex = new RegExp(`export default function ${funcName}[\\s\\S]*?\\n(\\s+)return \\(`);
  const returnMatch = content.match(returnRegex);
  
  if (!returnMatch) {
    console.log(`SKIP: ${filePath} (couldn't find return statement)`);
    skipped++;
    continue;
  }

  const indent = returnMatch[1];
  
  // For pages with named query variables (like summaryQuery, docsQuery),
  // add loading/error extraction
  if (page.queries.length > 0) {
    const loadingExpr = page.queries.length === 1
      ? `${page.queries[0]}.isLoading`
      : page.queries.map(q => `${q}.isLoading`).join(" || ");
    const errorExpr = page.queries.length === 1
      ? `${page.queries[0]}.error`
      : page.queries.map(q => `${q}.error`).join(" || ");
    
    // Check if these are named variables (like summaryQuery) or destructured (like { data: dashboard })
    const isNamedVar = page.queries.every(q => {
      const re = new RegExp(`const\\s+${q}\\s*=\\s*trpc`);
      return re.test(content);
    });
    
    if (isNamedVar) {
      // Named variables — can use .isLoading directly
      // Find the return and add loading wrapper
      const oldReturn = `${indent}return (`;
      const newReturn = `${indent}const _pageLoading = ${loadingExpr};\n${indent}const _pageError = ${errorExpr};\n\n${indent}return (\n${indent}  <PageLoadingState isLoading={_pageLoading} error={_pageError}>`;
      content = content.replace(oldReturn, newReturn);
      
      // Find the matching closing of the return
      // Find the last );  at the right indent level before the closing }
      const funcEndRegex = new RegExp(`\\n${indent}\\);\\n}`);
      const funcEndMatch = content.match(funcEndRegex);
      if (funcEndMatch) {
        content = content.replace(funcEndMatch[0], `\n${indent}  </PageLoadingState>\n${indent});\n}`);
      }
    } else {
      // Destructured — need to add isLoading/error to destructuring
      // This is more complex, so we'll use a simpler approach
      // Just add isLoading check at the top of the return
      for (const q of page.queries) {
        // Try to add isLoading to existing destructuring
        const destructRegex = new RegExp(`const\\s*\\{\\s*data:\\s*${q}`);
        if (destructRegex.test(content)) {
          content = content.replace(
            new RegExp(`(const\\s*\\{\\s*data:\\s*${q})`),
            `$1, isLoading: ${q}Loading, error: ${q}Error`
          );
        }
      }
      
      const loadingNames = page.queries.map(q => `${q}Loading`);
      const errorNames = page.queries.map(q => `${q}Error`);
      const loadingExpr2 = loadingNames.join(" || ");
      const errorExpr2 = errorNames.join(" || ");
      
      const oldReturn = `${indent}return (`;
      const newReturn = `${indent}const _pageLoading = ${loadingExpr2};\n${indent}const _pageError = ${errorExpr2};\n\n${indent}return (\n${indent}  <PageLoadingState isLoading={_pageLoading} error={_pageError}>`;
      content = content.replace(oldReturn, newReturn);
      
      const funcEndRegex = new RegExp(`\\n${indent}\\);\\n}`);
      const funcEndMatch = content.match(funcEndRegex);
      if (funcEndMatch) {
        content = content.replace(funcEndMatch[0], `\n${indent}  </PageLoadingState>\n${indent});\n}`);
      }
    }
  }

  fs.writeFileSync(filePath, content);
  console.log(`OK: ${filePath} (queries: ${page.queries.join(", ") || "none"})`);
  modified++;
}

console.log(`\nDone: ${modified} modified, ${skipped} skipped`);
