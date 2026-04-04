/**
 * Fix broken imports where PageLoadingState import was inserted inside another import block.
 * Pattern to fix:
 *   import {
 *   import { PageLoadingState } from "@/components/PageLoadingState";
 *     SomeIcon, OtherIcon
 *   } from "lucide-react";
 * 
 * Should become:
 *   import {
 *     SomeIcon, OtherIcon
 *   } from "lucide-react";
 *   import { PageLoadingState } from "@/components/PageLoadingState";
 */
import fs from "fs";

const files = [
  "client/src/pages/AiGovernanceDashboard.tsx",
  "client/src/pages/AiProviderSettings.tsx",
  "client/src/pages/AttestationWorkflow.tsx",
  "client/src/pages/ComplianceVault.tsx",
  "client/src/pages/GdprComplianceDashboard.tsx",
  "client/src/pages/HrInvestigations.tsx",
  "client/src/pages/InvestigationCaseFiles.tsx",
  "client/src/pages/KycAmlHub.tsx",
  "client/src/pages/LocationMonitor.tsx",
  "client/src/pages/PlatformDocs.tsx",
  "client/src/pages/SaasTenantAdmin.tsx",
];

const IMPORT_LINE = `import { PageLoadingState } from "@/components/PageLoadingState";`;

for (const file of files) {
  let content = fs.readFileSync(file, "utf-8");
  
  // Check if the import is broken (inserted inside another import block)
  const brokenPattern = /import \{\n\s*import \{ PageLoadingState \} from "@\/components\/PageLoadingState";\n/;
  
  if (brokenPattern.test(content)) {
    // Remove the misplaced import line
    content = content.replace(
      /import \{\nimport \{ PageLoadingState \} from "@\/components\/PageLoadingState";\n/,
      "import {\n"
    );
    
    // Find the end of all imports and add the PageLoadingState import there
    const lines = content.split("\n");
    let lastImportEnd = -1;
    let inImport = false;
    
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i].trim();
      if (line.startsWith("import ")) {
        inImport = !line.includes(" from ");
        if (!inImport) lastImportEnd = i;
      }
      if (inImport && line.includes("} from ")) {
        inImport = false;
        lastImportEnd = i;
      }
      // Stop after we hit non-import content
      if (lastImportEnd >= 0 && !inImport && line !== "" && !line.startsWith("import ") && !line.startsWith("//")) {
        break;
      }
    }
    
    // Check if PageLoadingState import already exists elsewhere
    if (!content.includes(IMPORT_LINE) || content.split(IMPORT_LINE).length <= 1) {
      // Only add if not already present (or was the one we removed)
      if (lastImportEnd >= 0) {
        lines.splice(lastImportEnd + 1, 0, IMPORT_LINE);
      }
    }
    
    content = lines.join("\n");
    fs.writeFileSync(file, content);
    console.log(`FIXED: ${file}`);
  } else {
    console.log(`OK: ${file} (not broken)`);
  }
}

console.log("\nDone!");
