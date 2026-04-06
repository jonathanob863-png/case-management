#!/usr/bin/env python3
"""
Fix destructuring patterns for rawQuery calls in routers.ts.

rawQuery returns T[] (just the rows array), NOT [rows, fields].
So:
  - `const [x] = await rawQuery(...)` → gets first element of rows array (correct for COUNT(*) single-row)
  - `const [[x]] = await rawQuery(...)` → WRONG, tries to destructure first row
  - `const [rows] = await rawQuery(...)` → gets first row only (WRONG for list queries)

Fixes needed:
  - `const [[x]] = await rawQuery(...)` → `const [x] = await rawQuery(...)`
  - For list queries: `const [rows] = await rawQuery(...)` → `const rows = await rawQuery(...)`
  - For trend queries: `const [_trend] = await rawQuery(...)` → `const _trend = await rawQuery(...)`
"""
import re

def fix_file(filepath):
    with open(filepath, 'r') as f:
        content = f.read()
    
    original = content
    changes = 0
    
    # Fix 1: const [[x]] = await rawQuery → const [x] = await rawQuery
    # These are single-row queries (COUNT, AVG, etc.)
    pattern1 = re.compile(r'const \[\[(\w+)\]\] = await rawQuery')
    count1 = len(pattern1.findall(content))
    content = pattern1.sub(r'const [\1] = await rawQuery', content)
    changes += count1
    
    # Fix 2: Trend/list queries that use [varName] but need the full array
    # Pattern: const [_trendXxx] = await rawQuery  → const _trendXxx = await rawQuery
    # These are queries that return multiple rows (GROUP BY, ORDER BY, etc.)
    trend_vars = [
        '_trend30Completed', '_trend30Sla', '_caseTrend', '_slaTrend',
        '_completedTrend', '_srTrend', 'trendRows', 'regionRows',
        'priorityRows', 'caseRows', 'capRows', 'recentRows'
    ]
    for var in trend_vars:
        old = f'const [{var}] = await rawQuery'
        new = f'const {var} = await rawQuery'
        if old in content:
            content = content.replace(old, new)
            changes += 1
    
    # Fix 3: const [rows] = await rawQuery for list queries (hub_snapshots, hub_user_prefs, reassignments)
    # These need to become const rows = await rawQuery
    # But be careful: some [rows] patterns are correct (getting first element)
    # Look for specific patterns where [rows] is used as an array later
    
    # For listSnapshots: const [rows] = await rawQuery('SELECT * FROM hub_snapshots
    content = content.replace(
        "const [rows] = await rawQuery(\n          'SELECT * FROM hub_snapshots",
        "const rows = await rawQuery(\n          'SELECT * FROM hub_snapshots"
    )
    if "const rows = await rawQuery(\n          'SELECT * FROM hub_snapshots" in content:
        changes += 1
    
    # For getPrefs: const [rows] = await rawQuery('SELECT * FROM hub_user_prefs
    content = content.replace(
        "const [rows] = await rawQuery('SELECT * FROM hub_user_prefs",
        "const rows = await rawQuery('SELECT * FROM hub_user_prefs"
    )
    if "const rows = await rawQuery('SELECT * FROM hub_user_prefs" in content:
        changes += 1
    
    # For listReassignments: const [rows] = await rawQuery(\n            'SELECT * FROM case_reassignment_history
    content = content.replace(
        "const [rows] = await rawQuery(\n            'SELECT * FROM case_reassignment_history",
        "const rows = await rawQuery(\n            'SELECT * FROM case_reassignment_history"
    )
    if "const rows = await rawQuery(\n            'SELECT * FROM case_reassignment_history" in content:
        changes += 1
    
    if content != original:
        with open(filepath, 'w') as f:
            f.write(content)
        print(f"  ✅ {filepath}: {changes} patterns fixed")
    else:
        print(f"  ⏭️  {filepath}: no changes needed")

if __name__ == '__main__':
    fix_file('server/routers.ts')
