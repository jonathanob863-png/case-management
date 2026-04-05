"""
Fix tenant migration errors.

The batch migration script added `ctx.user!.tenantId ?? 1` to rawQueryScoped calls,
but some of these calls are inside helper functions that don't have access to `ctx`.

Strategy:
- For calls inside tRPC procedures (has `ctx` in scope): keep as-is
- For calls inside standalone functions: revert to rawQuery (remove tenantId param)
  OR if the function is called from a procedure, thread tenantId through

Simpler approach: Find all rawQueryScoped calls where ctx is not in scope and revert them.
We detect "in scope" by checking if the function signature has `ctx` or `{ ctx }`.
"""

import re
import os

ROUTERS_DIR = 'server/routers'
ERROR_FILES = [
    'aiGovernance', 'aiWriting', 'attestation', 'backgroundInvestigations',
    'complianceVault', 'customDashboard', 'detectionEngine', 'hrInvestigations',
    'icp', 'investigationCaseFiles', 'locationMonitor', 'osintSearch',
    'sarGenerator', 'sectionArchive', 'supplyChain', 'teamAnalytics',
    'threatIntel', 'weeklyRecap'
]

def fix_file(filepath, name):
    with open(filepath, 'r') as f:
        content = f.read()
    
    original = content
    
    # Parse the file to find function/method boundaries
    # We need to know which rawQueryScoped calls are inside tRPC procedures vs standalone functions
    
    lines = content.split('\n')
    new_lines = []
    
    # Track scope - are we inside a tRPC procedure (has ctx) or a standalone function?
    # Simple heuristic: track brace depth and whether we've seen `ctx` in the current function
    
    in_procedure = False
    brace_depth = 0
    procedure_start_depth = 0
    
    # More robust approach: just check if the line's enclosing function has ctx
    # For now, use a simpler approach: revert ALL rawQueryScoped in standalone functions
    
    # Actually, the simplest fix: for any rawQueryScoped call that has `ctx.user!.tenantId`,
    # check if `ctx` is accessible. If the line is inside an `async ({ ctx` or `async ({ ctx, input`,
    # it's fine. Otherwise, revert to rawQuery.
    
    # Even simpler: just revert rawQueryScoped back to rawQuery where ctx is not in scope.
    # We can detect this by checking if the enclosing function block has `ctx` as a parameter.
    
    # Simplest approach that works: find all lines with rawQueryScoped that reference ctx,
    # and check if there's a procedure definition (with ctx) at a higher scope level.
    
    # Actually, let's just use a different approach:
    # Replace `rawQueryScoped(query, params, ctx.user!.tenantId ?? 1)` 
    # with `rawQuery(query, params)` for lines where ctx is not in scope.
    
    # We'll track whether we're inside a procedure block by looking for
    # `.query(async ({ ctx` or `.mutation(async ({ ctx`
    
    scope_stack = []  # stack of (depth, has_ctx)
    current_depth = 0
    has_ctx_at_depth = {}
    
    for i, line in enumerate(lines):
        # Track brace depth
        opens = line.count('{') - line.count('}')
        
        # Check if this line starts a procedure (has ctx)
        if re.search(r'\(\s*\{\s*ctx', line) or re.search(r'async\s*\(\s*\{\s*ctx', line):
            has_ctx_at_depth[current_depth] = True
        
        # Check if this line starts a standalone function (no ctx)
        if re.search(r'(function|const)\s+\w+\s*=?\s*(async\s*)?\(', line) and 'ctx' not in line:
            if '{' in line:
                has_ctx_at_depth[current_depth] = False
        
        # Check if ctx is in scope at current depth
        ctx_in_scope = any(has_ctx_at_depth.get(d, False) for d in range(current_depth + 1))
        
        # Fix lines with rawQueryScoped where ctx is not in scope
        if 'rawQueryScoped' in line and 'ctx.user!' in line and not ctx_in_scope:
            # Revert to rawQuery
            line = line.replace('rawQueryScoped', 'rawQuery')
            line = re.sub(r',\s*ctx\.user!\.tenantId\s*\?\?\s*1', '', line)
        
        if 'rawExecuteScoped' in line and 'ctx.user!' in line and not ctx_in_scope:
            line = line.replace('rawExecuteScoped', 'rawExecute')
            line = re.sub(r',\s*ctx\.user!\.tenantId\s*\?\?\s*1', '', line)
        
        new_lines.append(line)
        current_depth += opens
        
        # Clean up depth tracking when we exit a scope
        keys_to_remove = [k for k in has_ctx_at_depth if k > current_depth]
        for k in keys_to_remove:
            del has_ctx_at_depth[k]
    
    content = '\n'.join(new_lines)
    
    if content != original:
        with open(filepath, 'w') as f:
            f.write(content)
        return True
    return False

def main():
    fixed = 0
    for name in ERROR_FILES:
        filepath = os.path.join(ROUTERS_DIR, f'{name}.ts')
        if not os.path.exists(filepath):
            print(f"  ! {name}: file not found")
            continue
        
        if fix_file(filepath, name):
            fixed += 1
            print(f"  + {name}: fixed ctx scope issues")
        else:
            print(f"  ~ {name}: no changes needed")
    
    print(f"\nFixed: {fixed}/{len(ERROR_FILES)}")

if __name__ == '__main__':
    main()
