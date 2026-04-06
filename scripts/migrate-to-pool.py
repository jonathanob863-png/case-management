#!/usr/bin/env python3
"""
Migrate createConnection calls in routers.ts and isoAudit.ts to use rawQuery/rawExecute from shared pool.

Pattern to replace:
  const conn = await mysql.createConnection(process.env.DATABASE_URL!);
  try {
    const [rows] = await conn.execute("SQL", [params]);
    ...
  } finally {
    await conn.end();
  }

Becomes:
  const [rows] = await rawQuery("SQL", [params]);
  ...

For isoAudit.ts:
  const conn = await (await import('mysql2/promise')).createConnection(process.env.DATABASE_URL!);
  Same pattern.
"""
import re
import sys

def migrate_file(filepath):
    with open(filepath, 'r') as f:
        content = f.read()
    
    original = content
    changes = 0
    
    # Step 1: Replace conn.execute with rawQuery or rawExecute
    # conn.execute used for SELECT → rawQuery
    # conn.execute used for INSERT/UPDATE/DELETE → rawExecute
    
    # First, remove the createConnection + try/finally wrapper pattern
    # Pattern: const conn = await mysql.createConnection(process.env.DATABASE_URL!);
    # Also: const conn = await (await import('mysql2/promise')).createConnection(process.env.DATABASE_URL!);
    
    # Remove createConnection lines
    patterns_to_remove = [
        r'^\s*const conn = await mysql\.createConnection\(process\.env\.DATABASE_URL!\);\s*\n',
        r'^\s*const conn = await \(await import\([\'"]mysql2/promise[\'"]\)\)\.createConnection\(process\.env\.DATABASE_URL!\);\s*\n',
        r'^\s*conn = await mysql\.createConnection\(process\.env\.DATABASE_URL!\);\s*\n',
        r'^\s*conn = await \(await import\([\'"]mysql2/promise[\'"]\)\)\.createConnection\(process\.env\.DATABASE_URL!\);\s*\n',
    ]
    
    for pat in patterns_to_remove:
        count = len(re.findall(pat, content, re.MULTILINE))
        content = re.sub(pat, '', content, flags=re.MULTILINE)
        changes += count
    
    # Remove try { and matching } finally { await conn.end(); }
    # This is tricky - we need to handle nested try blocks
    # Simpler approach: remove standalone try { lines that follow createConnection removal
    # and } finally { await conn.end(); } blocks
    
    # Remove "try {" lines that are now orphaned (preceded by blank line or procedure start)
    content = re.sub(r'(\n\s*)(try \{\s*\n)', r'\1', content)
    
    # Remove finally blocks with conn.end()
    finally_patterns = [
        r'\s*\} finally \{\s*\n\s*await conn\.end\(\)(?:\.catch\(\(\) => \{\}\))?;\s*\n\s*\}',
        r'\s*\} finally \{ await conn\.end\(\); \}',
        r'\s*\} finally \{\s*\n\s*if \(conn\) \{ try \{ await conn\.end\(\); \} catch \{\} \}\s*\n\s*\}',
        r'\s*\} finally \{\s*\n\s*if \(conn\) await conn\.end\(\)\.catch\(\(\) => \{\}\);\s*\n\s*\}',
    ]
    
    for pat in finally_patterns:
        count = len(re.findall(pat, content))
        content = re.sub(pat, '', content)
        changes += count
    
    # Now replace conn.execute with rawQuery or rawExecute
    # For SELECT queries → rawQuery
    # For INSERT/UPDATE/DELETE/CREATE/ALTER → rawExecute
    
    # Find all conn.execute calls and determine if they're SELECT or not
    def replace_conn_execute(match):
        full = match.group(0)
        # Check if the SQL is a SELECT
        # Look for the SQL string after conn.execute(
        sql_match = re.search(r'conn\.execute\(\s*[`"\']?\s*(SELECT|INSERT|UPDATE|DELETE|CREATE|ALTER|REPLACE|DROP|TRUNCATE)', full, re.IGNORECASE)
        if sql_match:
            sql_type = sql_match.group(1).upper()
            if sql_type == 'SELECT':
                return full.replace('conn.execute', 'rawQuery')
            else:
                return full.replace('conn.execute', 'rawExecute')
        # If we can't determine, check if it's assigned to a variable (likely SELECT)
        if re.match(r'\s*const \[', full):
            return full.replace('conn.execute', 'rawQuery')
        return full.replace('conn.execute', 'rawExecute')
    
    # Replace all conn.execute calls
    content = re.sub(r'(?:const \[.*?\] = )?await conn\.execute\([^)]*\)', replace_conn_execute, content)
    
    # Also handle multi-line conn.execute calls
    # Pattern: await conn.execute(`...`, [...])
    lines = content.split('\n')
    new_lines = []
    i = 0
    while i < len(lines):
        line = lines[i]
        if 'conn.execute' in line:
            # Determine if SELECT or not by looking at the SQL
            # Look ahead for the SQL content
            context = line
            j = i + 1
            while j < len(lines) and j < i + 10:
                context += lines[j]
                j += 1
            
            sql_match = re.search(r'(SELECT|INSERT|UPDATE|DELETE|CREATE|ALTER|REPLACE|DROP|TRUNCATE)', context, re.IGNORECASE)
            if sql_match:
                sql_type = sql_match.group(1).upper()
                if sql_type == 'SELECT':
                    line = line.replace('conn.execute', 'rawQuery')
                else:
                    line = line.replace('conn.execute', 'rawExecute')
            else:
                # Default to rawQuery if assigned to variable
                if 'const [' in line or '= await' in line:
                    line = line.replace('conn.execute', 'rawQuery')
                else:
                    line = line.replace('conn.execute', 'rawExecute')
            changes += 1
        new_lines.append(line)
        i += 1
    
    content = '\n'.join(new_lines)
    
    # Clean up any remaining conn references
    # Remove "let conn: any;" declarations
    content = re.sub(r'^\s*let conn(?:: any)?;\s*\n', '', content, flags=re.MULTILINE)
    
    if content != original:
        with open(filepath, 'w') as f:
            f.write(content)
        print(f"  ✅ {filepath}: {changes} changes applied")
    else:
        print(f"  ⏭️  {filepath}: no changes needed")

if __name__ == '__main__':
    files = [
        'server/routers.ts',
        'server/routers/isoAudit.ts',
    ]
    for f in files:
        print(f"Processing {f}...")
        migrate_file(f)
