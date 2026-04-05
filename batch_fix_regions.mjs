/**
 * Batch fix all remaining frontend files to use dynamic regions.
 * This handles:
 * 1. Adding useRegions import if missing
 * 2. Adding hook call inside component
 * 3. Replacing inline region arrays in JSX
 * 4. Fixing type annotations
 * 5. Fixing default values
 */
import fs from 'fs';

const PAGES = '/home/ubuntu/team-portal-showcase/client/src/pages';

// Files and their specific fixes
const fixes = {
  'BulkTeamUpload.tsx': {
    removeConst: 'const DEFAULT_REGIONS = ["EMEA", "APAC", "AMER", "LATAM", "Global"];',
    componentName: 'BulkTeamUpload',
    hookAlias: 'regions: DEFAULT_REGIONS',
    defaultFixes: [
      [/region: "EMEA"/g, 'region: ""'],
    ],
  },
  'CmsAdmin.tsx': {
    componentName: 'CmsAdmin',
    hookAlias: 'regions: REGIONS',
    defaultFixes: [
      [/region: "EMEA" as "EMEA" \| "APAC" \| "AMER"/g, 'region: ""'],
      [/region: "EMEA"/g, 'region: ""'],
      [/onValueChange=\{\(v: "EMEA" \| "APAC" \| "AMER"\) =>/g, 'onValueChange={(v: string) =>'],
    ],
    inlineReplace: true,
  },
  'CmsArchive.tsx': {
    componentName: 'CmsArchive',
    hookAlias: 'regions: REGIONS',
    inlineReplace: true,
  },
  'CmsDashboard.tsx': {
    componentName: 'CmsDashboard',
    hookAlias: 'regions: REGIONS',
    defaultFixes: [
      [/region: "EMEA" as "EMEA" \| "APAC" \| "AMER"/g, 'region: ""'],
      [/region: "EMEA"/g, 'region: ""'],
    ],
    inlineReplace: true,
  },
  'CmsPto.tsx': {
    componentName: 'CmsPto',
    hookAlias: 'regions: REGIONS',
    defaultFixes: [
      [/region: "EMEA" as "EMEA" \| "APAC" \| "AMER"/g, 'region: ""'],
      [/region: "EMEA"/g, 'region: ""'],
    ],
    inlineReplace: true,
  },
  'CmsSom.tsx': {
    componentName: 'CmsSom',
    hookAlias: 'regions: REGIONS',
    defaultFixes: [
      [/useState<"EMEA" \| "APAC" \| "AMER" \| "LATAM" \| "Global">\("EMEA"\)/g, 'useState<string>("")'],
    ],
    inlineReplace: true,
  },
  'CmsTeam.tsx': {
    componentName: 'CmsTeam',
    hookAlias: 'regions: REGIONS',
    defaultFixes: [
      [/region: "EMEA" as "EMEA" \| "APAC" \| "AMER"/g, 'region: ""'],
      [/region: "EMEA"/g, 'region: ""'],
    ],
    inlineReplace: true,
  },
  'CountryRiskRegister.tsx': {
    componentName: 'CountryRiskRegister',
    hookAlias: 'regions: REGIONS',
    defaultFixes: [
      [/region: "EMEA" as any/g, 'region: "" as any'],
    ],
    inlineReplace: true,
  },
  'ExecIntelDashboard.tsx': {
    componentName: 'ExecIntelDashboard',
    hookAlias: 'regions: REGIONS',
    inlineReplace: true,
  },
  'FinancialInvestigations.tsx': {
    componentName: 'FinancialInvestigations',
    hookAlias: 'regions: REGIONS',
    // Has <option> tags instead of SelectItem
    customReplace: [
      [/<option value="APAC">APAC<\/option>/g, '{REGIONS.map(r => <option key={r} value={r}>{r}</option>)}'],
    ],
  },
  'HoursCapacity.tsx': {
    componentName: 'HoursCapacity',
    hookAlias: 'regions: REGIONS',
    defaultFixes: [
      [/region: "EMEA"/g, 'region: ""'],
    ],
    inlineReplace: true,
  },
  'Onboarding.tsx': {
    componentName: 'Onboarding',
    hookAlias: 'regions: REGIONS',
    defaultFixes: [
      [/region: "AMER"/g, 'region: ""'],
    ],
  },
  'TeamAnalytics.tsx': {
    componentName: 'TeamAnalytics',
    hookAlias: 'regions: REGIONS',
    customReplace: [
      // Replace individual SelectItem lines with dynamic map
      [/\s*<SelectItem value="AMER">AMER<\/SelectItem>\s*\n\s*<SelectItem value="LATAM">LATAM<\/SelectItem>\s*\n\s*<SelectItem value="EMEA">EMEA<\/SelectItem>\s*\n\s*<SelectItem value="APAC">APAC<\/SelectItem>/,
       '\n              {REGIONS.map(r => <SelectItem key={r} value={r}>{r}</SelectItem>)}'],
    ],
  },
  'Razor.tsx': {
    componentName: 'Razor',
    hookAlias: 'regions: REGIONS',
    defaultFixes: [
      [/region: "EMEA" as "EMEA" \| "APAC" \| "AMER"/g, 'region: ""'],
      [/Record<string, "EMEA" \| "APAC" \| "AMER">/g, 'Record<string, string>'],
    ],
  },
};

// Inline region array pattern: {["EMEA", "APAC", ...].map(r => <SelectItem ...
const INLINE_PATTERN = /\{(?:\()?(?:\[(?:"(?:EMEA|APAC|AMER|LATAM|Global|MPK|NORAM|MENA|Africa|US|EU|NA|UK|GLOBAL)"(?:,\s*)?)+\])(?:\s*as\s*const)?\.map\(r\s*=>\s*(?:\(?\s*)?<SelectItem/g;

function addImportIfMissing(content) {
  if (content.includes('useRegions')) return content;
  // Add after the first import line
  return content.replace(
    /^(import .+\n)/m,
    '$1import { useRegions } from "@/hooks/useRegions";\n'
  );
}

function addHookCallIfMissing(content, componentName, hookAlias) {
  if (!componentName) return content;
  // Find the component function and add hook call after the first line
  const funcPattern = new RegExp(`((?:export default )?function ${componentName}\\([^)]*\\)\\s*\\{\\n)`);
  const match = content.match(funcPattern);
  if (match && !content.includes(`useRegions()`)) {
    // Find the position after the function opening and add hook
    content = content.replace(funcPattern, `$1  const { ${hookAlias} } = useRegions();\n`);
  }
  return content;
}

function replaceInlineArrays(content) {
  // Replace {["EMEA", "APAC", "AMER", "LATAM", "Global"].map(r => <SelectItem
  // with {REGIONS.map(r => <SelectItem
  content = content.replace(
    /\{(?:\()?(?:\[(?:"(?:EMEA|APAC|AMER|LATAM|Global|MPK|NORAM|MENA|Africa|US|EU|NA|UK|GLOBAL)"(?:,\s*)?)+\])(?:\s*as\s*const)?\.map\(/g,
    '{REGIONS.map('
  );
  return content;
}

let totalModified = 0;

for (const [fileName, config] of Object.entries(fixes)) {
  const filePath = `${PAGES}/${fileName}`;
  if (!fs.existsSync(filePath)) {
    console.log(`⚠️  ${fileName}: Not found`);
    continue;
  }
  
  let content = fs.readFileSync(filePath, 'utf8');
  const original = content;
  
  // Remove const if specified
  if (config.removeConst) {
    content = content.replace(config.removeConst, '// Regions derived dynamically via useRegions()');
  }
  
  // Add import
  content = addImportIfMissing(content);
  
  // Add hook call
  content = addHookCallIfMissing(content, config.componentName, config.hookAlias);
  
  // Apply default fixes
  if (config.defaultFixes) {
    for (const [pattern, replacement] of config.defaultFixes) {
      content = content.replace(pattern, replacement);
    }
  }
  
  // Replace inline arrays
  if (config.inlineReplace) {
    content = replaceInlineArrays(content);
  }
  
  // Apply custom replacements
  if (config.customReplace) {
    for (const [pattern, replacement] of config.customReplace) {
      content = content.replace(pattern, replacement);
    }
  }
  
  if (content !== original) {
    fs.writeFileSync(filePath, content);
    console.log(`✅ ${fileName}: Updated`);
    totalModified++;
  } else {
    console.log(`⏭️  ${fileName}: No changes needed`);
  }
}

console.log(`\n=== ${totalModified} files modified ===`);

// Final check
console.log('\n=== Remaining hardcoded region references ===');
const allFiles = fs.readdirSync(PAGES).filter(f => f.endsWith('.tsx'));
for (const f of allFiles) {
  const content = fs.readFileSync(`${PAGES}/${f}`, 'utf8');
  const matches = content.match(/"EMEA"|"APAC"|"AMER"|"LATAM"|"MPK"/g);
  if (matches) {
    console.log(`  ${f}: ${matches.length} references`);
  }
}
