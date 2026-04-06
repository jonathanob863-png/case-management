"""
Systematically adds tenant scoping to remaining router files.
Strategy:
1. Ensure import includes rawQueryScoped, rawExecuteScoped
2. For each procedure handler (.query/.mutation), inject `const tid = ctx.user.tenantId ?? 1;`
3. Convert rawQuery SELECT calls to rawQueryScoped where table has tenantId
4. Convert rawExecute UPDATE/DELETE calls to rawExecuteScoped
5. Add tenantId to INSERT column/value lists
"""
import re
import sys

ROUTERS = [
    "server/routers/subjectMonitoring.ts",
    "server/routers/piiRemoval.ts",
    "server/routers/detectionEngine.ts",
    "server/routers/osintSearch.ts",
    "server/routers/threatIntel.ts",
]

def fix_import(content):
    """Ensure rawQueryScoped and rawExecuteScoped are imported"""
    if "rawQueryScoped" in content:
        return content
    content = content.replace(
        'import { rawQuery, rawExecute } from "../rawDb";',
        'import { rawQuery, rawExecute, rawQueryScoped, rawExecuteScoped } from "../rawDb";'
    )
    return content

def inject_tid_in_handlers(content):
    """Add `const tid = ctx.user.tenantId ?? 1;` at the start of each handler that uses rawQuery/rawExecute"""
    # Find handler patterns: .query(async ({ ctx, input }) => {  or  .mutation(async ({ ctx, input }) => {
    # and inject tid declaration if not already present
    lines = content.split('\n')
    result = []
    i = 0
    while i < len(lines):
        line = lines[i]
        result.append(line)
        
        # Check if this line starts a handler
        if re.search(r'\.(query|mutation)\(async\s*\(\{.*ctx', line):
            # Check if next few lines already have tid declaration
            lookahead = '\n'.join(lines[i+1:i+5])
            if 'const tid' not in lookahead and 'tenantId' not in lookahead:
                # Check if handler body uses rawQuery or rawExecute
                # Find the end of this handler by counting braces
                handler_body = '\n'.join(lines[i+1:i+50])
                if 'rawQuery' in handler_body or 'rawExecute' in handler_body:
                    # Find the opening brace line and add tid after it
                    if '{' in line and line.strip().endswith('{'):
                        indent = len(line) - len(line.lstrip()) + 6
                        result.append(' ' * indent + 'const tid = ctx.user.tenantId ?? 1;')
                    elif i + 1 < len(lines) and '{' in lines[i+1]:
                        pass  # Will be handled when we process the next line
        
        i += 1
    
    return '\n'.join(result)

def convert_select_queries(content):
    """Convert rawQuery SELECT calls to use rawQueryScoped"""
    # Pattern: rawQuery("SELECT ... FROM table WHERE ...", [...]) 
    # Replace with: rawQueryScoped("SELECT ... FROM table WHERE ...", [...], tid)
    
    # Simple approach: find rawQuery( calls that are SELECTs and add tid parameter
    # We need to be careful about multi-line calls
    
    # First, handle single-line rawQuery calls
    content = re.sub(
        r'(await\s+)rawQuery\((\s*"SELECT[^"]*"\s*)\)\s*as\s+any\[\]',
        r'\1rawQueryScoped(\2, [], tid) as any[]',
        content
    )
    
    # Handle rawQuery with params: rawQuery("SELECT...", [params]) -> rawQueryScoped("SELECT...", [params], tid)
    content = re.sub(
        r'(await\s+)rawQuery\((\s*"SELECT[^"]*"\s*,\s*\[[^\]]*\]\s*)\)\s*as\s+any\[\]',
        r'\1rawQueryScoped(\2, tid) as any[]',
        content
    )
    
    # Handle multi-line rawQuery with backtick strings
    # Pattern: rawQuery(`SELECT...`, [params]) as any[]
    content = re.sub(
        r'(await\s+)rawQuery\((\s*`[^`]*`\s*)\)\s*as\s+any\[\]',
        r'\1rawQueryScoped(\2, [], tid) as any[]',
        content
    )
    content = re.sub(
        r'(await\s+)rawQuery\((\s*`[^`]*`\s*,\s*\[[^\]]*\]\s*)\)\s*as\s+any\[\]',
        r'\1rawQueryScoped(\2, tid) as any[]',
        content
    )
    
    return content

def convert_update_delete(content):
    """Convert rawExecute UPDATE/DELETE calls to rawExecuteScoped"""
    # Pattern: rawExecute("UPDATE/DELETE ...", [...])
    # Replace with: rawExecuteScoped("UPDATE/DELETE ...", [...], tid)
    
    # Single-line UPDATE
    content = re.sub(
        r'(await\s+)rawExecute\((\s*"(?:UPDATE|DELETE)[^"]*"\s*,\s*\[[^\]]*\]\s*)\)',
        r'\1rawExecuteScoped(\2, tid)',
        content
    )
    
    # Multi-line UPDATE with backtick
    content = re.sub(
        r'(await\s+)rawExecute\((\s*`(?:UPDATE|DELETE)[^`]*`\s*,\s*\[[^\]]*\]\s*)\)',
        r'\1rawExecuteScoped(\2, tid)',
        content
    )
    
    return content

def add_tenant_to_inserts(content):
    """Add tenantId to INSERT statements"""
    # This is complex - we need to add tenantId column and ? value
    # Pattern: INSERT INTO table (col1, col2, ...) VALUES (?, ?, ...)
    # We'll handle this by finding INSERT patterns and adding tenantId
    
    lines = content.split('\n')
    result = []
    i = 0
    while i < len(lines):
        line = lines[i]
        
        # Check for INSERT INTO pattern
        if 'INSERT INTO' in line and 'tenantId' not in line:
            # Look for the VALUES line
            # Could be single line or multi-line
            if 'VALUES' in line:
                # Single line INSERT - add tenantId before the closing paren of columns
                line = re.sub(
                    r'(\)\s*VALUES\s*\()',
                    r', tenantId) VALUES (',
                    line
                )
                # Add ? for tenantId value - find the last ? and add another
                # This is tricky for single line, skip for now
            elif i + 1 < len(lines) and 'VALUES' in lines[i+1]:
                # Column list is on this line, VALUES on next
                line = line.rstrip()
                if line.endswith(')'):
                    line = line[:-1] + ', tenantId)'
        
        result.append(line)
        i += 1
    
    return '\n'.join(result)

def process_file(filepath):
    with open(filepath, 'r') as f:
        content = f.read()
    
    original = content
    
    # Step 1: Fix imports
    content = fix_import(content)
    
    # Step 2: Convert SELECT queries
    content = convert_select_queries(content)
    
    # Step 3: Convert UPDATE/DELETE
    content = convert_update_delete(content)
    
    # Count changes
    changes = 0
    for a, b in zip(original.split('\n'), content.split('\n')):
        if a != b:
            changes += 1
    
    with open(filepath, 'w') as f:
        f.write(content)
    
    print(f"  {filepath}: {changes} lines changed")

if __name__ == "__main__":
    for router in ROUTERS:
        process_file(router)
    print("\nDone! Now manually review and add tid declarations where needed.")
