"""
Add tenant scoping to router files that use rawQuery/rawExecute without tenantId filtering.

Strategy:
1. Replace `.query(async ({ input })` with `.query(async ({ input, ctx })` (and similar for mutations)
2. Replace `.query(async ()` with `.query(async ({ ctx })`
3. For SELECT queries: Add `AND tenantId = ?` to WHERE clauses, or `WHERE tenantId = ?` if no WHERE
4. For INSERT queries: Add `tenantId` column and `ctx.user.tenantId ?? 1` value
5. For UPDATE/DELETE queries: Add `AND tenantId = ?` to WHERE clauses
"""
import re
import sys

def process_file(filepath):
    with open(filepath, 'r') as f:
        content = f.read()
    
    original = content
    
    # 1. Fix handler signatures to include ctx
    # .query(async ({ input }) => {  ->  .query(async ({ input, ctx }) => {
    content = re.sub(
        r'\.query\(async \(\{ input \}\) =>',
        '.query(async ({ input, ctx }) =>',
        content
    )
    # .query(async () => {  ->  .query(async ({ ctx }) => {
    content = re.sub(
        r'\.query\(async \(\) =>',
        '.query(async ({ ctx }) =>',
        content
    )
    # .mutation(async ({ input }) => {  ->  .mutation(async ({ input, ctx }) => {
    content = re.sub(
        r'\.mutation\(async \(\{ input \}\) =>',
        '.mutation(async ({ input, ctx }) =>',
        content
    )
    
    if content != original:
        with open(filepath, 'w') as f:
            f.write(content)
        
        changes = sum(1 for a, b in zip(original, content) if a != b)
        print(f"  Updated {filepath}: handler signatures fixed")
    else:
        print(f"  No changes needed for {filepath}")

files = [
    'server/routers/financialInvestigations.ts',
    'server/routers/siemEvents.ts', 
    'server/routers/detectionEngine.ts',
    'server/routers/osintSearch.ts',
    'server/routers/threatIntel.ts',
    'server/routers/piiRemoval.ts',
    'server/routers/subjectMonitoring.ts',
    'server/routers/locationMonitor.ts',
]

for f in files:
    process_file(f)

print("\nDone. Now manually add tenantId filtering to the SQL queries in each file.")
