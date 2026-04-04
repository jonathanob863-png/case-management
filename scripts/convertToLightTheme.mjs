/**
 * Batch convert hardcoded dark-theme colors to CSS variables
 * across all page files. This handles the most common patterns.
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const pagesDir = path.join(__dirname, '..', 'client', 'src', 'pages');
const componentsDir = path.join(__dirname, '..', 'client', 'src', 'components');

// Replacements: [pattern, replacement]
const replacements = [
  // ── Background colors ──
  // Dark page backgrounds → CSS variable
  [/background:\s*["']oklch\(0\.09[0-9]\s+0\.01[0-9]\s+250\)["']/g, 'background: "var(--background)"'],
  [/background:\s*["']oklch\(0\.10[0-9]\s+0\.01[0-9]\s+250\)["']/g, 'background: "var(--background)"'],
  [/background:\s*["']oklch\(0\.11[0-9]\s+0\.01[0-9]\s+250\)["']/g, 'background: "var(--background)"'],
  [/background:\s*["']oklch\(0\.12[0-9]\s+0\.01[0-9]\s+250\)["']/g, 'background: "var(--background)"'],
  // Dark card backgrounds → CSS variable
  [/background:\s*["']oklch\(0\.13[0-9]\s+0\.01[0-9]\s+250\)["']/g, 'background: "var(--card)"'],
  [/background:\s*["']oklch\(0\.14[0-9]\s+0\.01[0-9]\s+250\)["']/g, 'background: "var(--card)"'],
  [/background:\s*["']oklch\(0\.15[0-9]\s+0\.01[0-9]\s+250\)["']/g, 'background: "var(--card)"'],
  [/background:\s*["']oklch\(0\.16[0-9]\s+0\.01[0-9]\s+250\)["']/g, 'background: "var(--card)"'],
  [/background:\s*["']oklch\(0\.17[0-9]\s+0\.01[0-9]\s+250\)["']/g, 'background: "var(--card)"'],
  [/background:\s*["']oklch\(0\.18[0-9]\s+0\.01[0-9]\s+250\)["']/g, 'background: "var(--card)"'],
  [/background:\s*["']oklch\(0\.19[0-9]\s+0\.01[0-9]\s+250\)["']/g, 'background: "var(--card)"'],
  [/background:\s*["']oklch\(0\.20[0-9]\s+0\.0[12][0-9]\s+250\)["']/g, 'background: "var(--card)"'],
  
  // White backgrounds (already light) — keep as is or use variable
  [/background:\s*["']#fff["']/g, 'background: "var(--card)"'],
  [/background:\s*["']#ffffff["']/g, 'background: "var(--card)"'],
  [/background:\s*["']white["']/g, 'background: "var(--card)"'],
  
  // ── Text colors ──
  // Light text on dark bg → dark text on light bg
  [/color:\s*["']oklch\(0\.92[0-9]\s+0\.00[0-9]\s+250\)["']/g, 'color: "var(--foreground)"'],
  [/color:\s*["']oklch\(0\.90[0-9]\s+0\.00[0-9]\s+250\)["']/g, 'color: "var(--foreground)"'],
  [/color:\s*["']oklch\(0\.88[0-9]\s+0\.00[0-9]\s+250\)["']/g, 'color: "var(--foreground)"'],
  [/color:\s*["']oklch\(0\.85[0-9]\s+0\.0[01][0-9]\s+250\)["']/g, 'color: "var(--foreground)"'],
  [/color:\s*["']oklch\(0\.82[0-9]\s+0\.0[01][0-9]\s+250\)["']/g, 'color: "var(--foreground)"'],
  [/color:\s*["']oklch\(0\.80[0-9]\s+0\.0[01][0-9]\s+250\)["']/g, 'color: "var(--foreground)"'],
  [/color:\s*["']oklch\(0\.78[0-9]\s+0\.0[01][0-9]\s+250\)["']/g, 'color: "var(--foreground)"'],
  
  // Muted text (gray on dark bg) → muted foreground
  [/color:\s*["']oklch\(0\.54[0-9]\s+0\.01[0-9]\s+250\)["']/g, 'color: "var(--muted-foreground)"'],
  [/color:\s*["']oklch\(0\.50[0-9]\s+0\.01[0-9]\s+250\)["']/g, 'color: "var(--muted-foreground)"'],
  [/color:\s*["']oklch\(0\.48[0-9]\s+0\.01[0-9]\s+250\)["']/g, 'color: "var(--muted-foreground)"'],
  [/color:\s*["']oklch\(0\.45[0-9]\s+0\.01[0-9]\s+250\)["']/g, 'color: "var(--muted-foreground)"'],
  [/color:\s*["']oklch\(0\.40[0-9]\s+0\.01[0-9]\s+250\)["']/g, 'color: "var(--muted-foreground)"'],
  [/color:\s*["']oklch\(0\.42[0-9]\s+0\.01[0-9]\s+250\)["']/g, 'color: "var(--muted-foreground)"'],
  [/color:\s*["']oklch\(0\.44[0-9]\s+0\.01[0-9]\s+250\)["']/g, 'color: "var(--muted-foreground)"'],
  
  // ── Primary accent colors ──
  // Bright blue accent → primary
  [/color:\s*["']oklch\(0\.62[0-9]\s+0\.23[0-9]\s+250\)["']/g, 'color: "var(--primary)"'],
  [/color:\s*["']oklch\(0\.72[0-9]\s+0\.18[0-9]\s+250\)["']/g, 'color: "var(--primary)"'],
  [/color:\s*["']oklch\(0\.78[0-9]\s+0\.16[0-9]\s+250\)["']/g, 'color: "var(--primary)"'],
  
  // ── Border colors ──
  // White-opacity borders → CSS variable
  [/border:\s*["']1px solid oklch\(1\s+0\s+0\s*\/\s*[5-9]%\)["']/g, 'border: "1px solid var(--border)"'],
  [/border:\s*["']1px solid oklch\(1\s+0\s+0\s*\/\s*1[0-5]%\)["']/g, 'border: "1px solid var(--border)"'],
  [/borderColor:\s*["']oklch\(1\s+0\s+0\s*\/\s*[5-9]%\)["']/g, 'borderColor: "var(--border)"'],
  [/borderColor:\s*["']oklch\(1\s+0\s+0\s*\/\s*1[0-5]%\)["']/g, 'borderColor: "var(--border)"'],
  
  // ── Tailwind class replacements ──
  [/bg-\[oklch\(0\.09[0-9]_0\.01[0-9]_250\)\]/g, 'bg-background'],
  [/bg-\[oklch\(0\.10[0-9]_0\.01[0-9]_250\)\]/g, 'bg-background'],
  [/bg-\[oklch\(0\.13[0-9]_0\.01[0-9]_250\)\]/g, 'bg-card'],
  [/bg-\[oklch\(0\.15[0-9]_0\.01[0-9]_250\)\]/g, 'bg-card'],
  [/bg-\[oklch\(0\.17[0-9]_0\.01[0-9]_250\)\]/g, 'bg-card'],
  [/text-\[oklch\(0\.92[0-9]_0\.00[0-9]_250\)\]/g, 'text-foreground'],
  [/text-\[oklch\(0\.54[0-9]_0\.01[0-9]_250\)\]/g, 'text-muted-foreground'],
  
  // ── Hex color replacements ──
  [/color:\s*["']#e2e8f0["']/g, 'color: "var(--foreground)"'],
  [/color:\s*["']#94a3b8["']/g, 'color: "var(--muted-foreground)"'],
  [/color:\s*["']#64748b["']/g, 'color: "var(--muted-foreground)"'],
  [/color:\s*["']#f8fafc["']/g, 'color: "var(--foreground)"'],
  [/color:\s*["']#f1f5f9["']/g, 'color: "var(--foreground)"'],
  [/color:\s*["']#cbd5e1["']/g, 'color: "var(--muted-foreground)"'],
  [/background:\s*["']#0f172a["']/g, 'background: "var(--background)"'],
  [/background:\s*["']#1e293b["']/g, 'background: "var(--card)"'],
  [/background:\s*["']#334155["']/g, 'background: "var(--card)"'],
  [/background:\s*["']#1a1a2e["']/g, 'background: "var(--background)"'],
  [/background:\s*["']#16213e["']/g, 'background: "var(--background)"'],
  [/background:\s*["']#0a0a0a["']/g, 'background: "var(--background)"'],
  [/background:\s*["']#111["']/g, 'background: "var(--background)"'],
  [/background:\s*["']#111111["']/g, 'background: "var(--background)"'],
  [/background:\s*["']#0d1117["']/g, 'background: "var(--background)"'],
  [/background:\s*["']#161b22["']/g, 'background: "var(--card)"'],
  [/background:\s*["']#21262d["']/g, 'background: "var(--card)"'],
  
  // ── Tailwind hex class replacements ──
  [/bg-\[#0f172a\]/g, 'bg-background'],
  [/bg-\[#1e293b\]/g, 'bg-card'],
  [/bg-\[#0a0a0a\]/g, 'bg-background'],
  [/bg-\[#111\]/g, 'bg-background'],
  [/bg-slate-900/g, 'bg-background'],
  [/bg-slate-800/g, 'bg-card'],
  [/bg-gray-900/g, 'bg-background'],
  [/bg-gray-800/g, 'bg-card'],
  [/bg-zinc-900/g, 'bg-background'],
  [/bg-zinc-800/g, 'bg-card'],
  [/text-slate-100/g, 'text-foreground'],
  [/text-slate-200/g, 'text-foreground'],
  [/text-slate-300/g, 'text-foreground'],
  [/text-slate-400/g, 'text-muted-foreground'],
  [/text-gray-100/g, 'text-foreground'],
  [/text-gray-200/g, 'text-foreground'],
  [/text-gray-300/g, 'text-foreground'],
  [/text-gray-400/g, 'text-muted-foreground'],
  [/text-zinc-100/g, 'text-foreground'],
  [/text-zinc-200/g, 'text-foreground'],
  [/text-zinc-300/g, 'text-foreground'],
  [/text-zinc-400/g, 'text-muted-foreground'],
  [/text-white/g, 'text-foreground'],
  [/border-slate-700/g, 'border-border'],
  [/border-slate-600/g, 'border-border'],
  [/border-gray-700/g, 'border-border'],
  [/border-gray-600/g, 'border-border'],
  [/border-zinc-700/g, 'border-border'],
  [/border-zinc-600/g, 'border-border'],
];

function processFile(filePath) {
  let content = fs.readFileSync(filePath, 'utf-8');
  let changeCount = 0;
  
  for (const [pattern, replacement] of replacements) {
    const matches = content.match(pattern);
    if (matches) {
      changeCount += matches.length;
      content = content.replace(pattern, replacement);
    }
  }
  
  if (changeCount > 0) {
    fs.writeFileSync(filePath, content, 'utf-8');
    console.log(`  ✓ ${path.basename(filePath)}: ${changeCount} replacements`);
  }
  return changeCount;
}

function processDirectory(dir) {
  const files = fs.readdirSync(dir);
  let totalChanges = 0;
  let filesChanged = 0;
  
  for (const file of files) {
    const filePath = path.join(dir, file);
    const stat = fs.statSync(filePath);
    
    if (stat.isDirectory()) {
      const sub = processDirectory(filePath);
      totalChanges += sub.totalChanges;
      filesChanged += sub.filesChanged;
    } else if (file.endsWith('.tsx') || file.endsWith('.ts')) {
      const changes = processFile(filePath);
      if (changes > 0) {
        totalChanges += changes;
        filesChanged++;
      }
    }
  }
  
  return { totalChanges, filesChanged };
}

console.log('Converting dark theme to CSS variables...\n');
console.log('Pages:');
const pagesResult = processDirectory(pagesDir);
console.log(`\nComponents:`);
const componentsResult = processDirectory(componentsDir);

const total = pagesResult.totalChanges + componentsResult.totalChanges;
const files = pagesResult.filesChanged + componentsResult.filesChanged;
console.log(`\n═══════════════════════════════════`);
console.log(`Total: ${total} replacements across ${files} files`);
