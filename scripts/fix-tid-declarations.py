"""
Fix missing 'const tid' declarations in router handlers.
For each handler that uses 'tid' but doesn't have 'const tid' declared,
add the declaration right after the handler opening.
Also fixes init functions that use tid.
"""
import re

FILES = [
    "server/routers/piiRemoval.ts",
    "server/routers/osintSearch.ts",
    "server/routers/detectionEngine.ts",
    "server/routers/threatIntel.ts",
    "server/routers/subjectMonitoring.ts",
]

def fix_file(filepath):
    with open(filepath, 'r') as f:
        lines = f.readlines()
    
    changes = 0
    result = []
    i = 0
    
    while i < len(lines):
        line = lines[i]
        result.append(line)
        
        # Check for handler opening patterns
        # Pattern 1: .query(async ({ ctx, input }) => {
        # Pattern 2: .query(async ({ input, ctx }) => {
        # Pattern 3: .query(async ({ ctx }) => {
        # Pattern 4: .mutation(async ({ ctx, input }) => {
        handler_match = re.search(r'\.(query|mutation)\(async\s*\(\{[^}]*ctx[^}]*\}\)\s*=>\s*\{', line)
        if handler_match:
            # Check if tid is used in the next ~50 lines but not declared
            lookahead_end = min(i + 60, len(lines))
            handler_body = ''.join(lines[i+1:lookahead_end])
            
            # Check if tid is used (but not as part of 'tenantId', 'entityId', etc.)
            uses_tid = bool(re.search(r'(?<![a-zA-Z])tid(?![a-zA-Z])', handler_body))
            has_tid_decl = 'const tid' in handler_body[:500]  # Check first ~500 chars of handler
            
            if uses_tid and not has_tid_decl:
                # Determine indentation
                indent = len(line) - len(line.lstrip()) + 6
                result.append(' ' * indent + 'const tid = ctx.user.tenantId ?? 1;\n')
                changes += 1
        
        # Also check for standalone async functions like ensureTables
        func_match = re.search(r'(export\s+)?async\s+function\s+\w+', line)
        if func_match and '{' in line:
            lookahead_end = min(i + 60, len(lines))
            func_body = ''.join(lines[i+1:lookahead_end])
            uses_tid = bool(re.search(r'(?<![a-zA-Z])tid(?![a-zA-Z])', func_body))
            has_tid_decl = 'const tid' in func_body[:500]
            
            if uses_tid and not has_tid_decl:
                indent = len(line) - len(line.lstrip()) + 2
                result.append(' ' * indent + 'const tid = 1; // default tenant for init/seed functions\n')
                changes += 1
        
        i += 1
    
    with open(filepath, 'w') as f:
        f.writelines(result)
    
    print(f"  {filepath}: {changes} tid declarations added")

for f in FILES:
    fix_file(f)
print("\nDone!")
