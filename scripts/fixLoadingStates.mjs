/**
 * Fix loading states that were incorrectly placed in sub-components.
 * 
 * For each broken file:
 * 1. Remove _pageLoading/_pageError vars and <PageLoadingState> wrapper from sub-components
 * 2. Add proper loading state to the main exported component
 */
import fs from "fs";

const brokenFiles = [
  {
    file: "client/src/pages/GdprComplianceDashboard.tsx",
    mainQueryPattern: /const \{ data: dashboard(.*?)\} = trpc\.gdpr\.getDashboard\.useQuery/,
    queryName: "dashboard",
  },
  {
    file: "client/src/pages/HoursCapacity.tsx",
    mainQueryPattern: null, // will detect
    queryName: "hours",
  },
  {
    file: "client/src/pages/HrInvestigations.tsx",
    mainQueryPattern: null,
    queryName: "cases",
  },
  {
    file: "client/src/pages/InvestigationCaseFiles.tsx",
    mainQueryPattern: null,
    queryName: "files",
  },
  {
    file: "client/src/pages/KycAmlHub.tsx",
    mainQueryPattern: null,
    queryName: "checks",
  },
  {
    file: "client/src/pages/LocationMonitor.tsx",
    mainQueryPattern: null,
    queryName: "alerts",
  },
];

for (const { file } of brokenFiles) {
  let content = fs.readFileSync(file, "utf-8");
  
  // Step 1: Remove ALL _pageLoading/_pageError declarations and <PageLoadingState> wrappers
  // Remove the variable declarations
  content = content.replace(/\s*const _pageLoading = \w+;\n?/g, "\n");
  content = content.replace(/\s*const _pageError = \w+;+\n?/g, "\n");
  
  // Remove <PageLoadingState ...> opening tags (but not the import)
  content = content.replace(/\s*<PageLoadingState isLoading=\{_pageLoading\} error=\{_pageError\}>\n?/g, "\n");
  
  // Remove </PageLoadingState> closing tags
  content = content.replace(/\s*<\/PageLoadingState>\n?/g, "\n");
  
  // Clean up extra blank lines
  content = content.replace(/\n{4,}/g, "\n\n");
  
  // Step 2: Find the main export default function and add loading state there
  const exportMatch = content.match(/export default function (\w+)\(\)/);
  if (!exportMatch) {
    console.log(`SKIP: ${file} (no export default function found)`);
    continue;
  }
  
  // Find the first useQuery in the main component
  const exportIdx = content.indexOf(exportMatch[0]);
  const mainBody = content.slice(exportIdx);
  
  // Find all useQuery calls in the main component
  const queryMatches = [...mainBody.matchAll(/const\s+\{([^}]+)\}\s*=\s*trpc\.\w+\.\w+\.useQuery/g)];
  
  if (queryMatches.length === 0) {
    console.log(`SKIP: ${file} (no useQuery in main component)`);
    continue;
  }
  
  // Get the first query and add isLoading/error to its destructuring
  const firstQuery = queryMatches[0];
  const destructured = firstQuery[1];
  
  // Check if isLoading is already there
  if (!destructured.includes("isLoading")) {
    const oldDestructure = firstQuery[0];
    const newDestructure = oldDestructure.replace(
      /\}\s*=\s*trpc/,
      ", isLoading: _mainLoading, error: _mainError } = trpc"
    );
    content = content.replace(oldDestructure, newDestructure);
  }
  
  // Find the main component's return statement and wrap it
  // We need to find the return that belongs to the main component, not sub-components
  const lines = content.split("\n");
  const exportLineIdx = lines.findIndex(l => l.includes(exportMatch[0]));
  
  // Find the return statement in the main component
  let braceDepth = 0;
  let foundReturn = -1;
  for (let i = exportLineIdx; i < lines.length; i++) {
    const line = lines[i];
    braceDepth += (line.match(/{/g) || []).length;
    braceDepth -= (line.match(/}/g) || []).length;
    
    if (braceDepth >= 1 && line.trim().startsWith("return (")) {
      foundReturn = i;
      break;
    }
  }
  
  if (foundReturn === -1) {
    console.log(`SKIP: ${file} (couldn't find main return)`);
    continue;
  }
  
  // Insert loading check before the return
  const indent = lines[foundReturn].match(/^(\s*)/)[1];
  lines.splice(foundReturn, 0, 
    `${indent}if (_mainLoading) {`,
    `${indent}  return (`,
    `${indent}    <div className="flex items-center justify-center min-h-[50vh]">`,
    `${indent}      <div className="h-8 w-8 animate-spin rounded-full border-2 border-muted-foreground border-t-transparent" />`,
    `${indent}    </div>`,
    `${indent}  );`,
    `${indent}}`,
    ``
  );
  
  content = lines.join("\n");
  fs.writeFileSync(file, content);
  console.log(`FIXED: ${file}`);
}

console.log("\nDone!");
