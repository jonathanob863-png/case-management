#!/usr/bin/env python3
"""
Carefully migrate createConnection blocks to rawQuery/rawExecute.
Only removes try/finally blocks that are paired with createConnection,
NOT try/catch blocks.
"""
import re

def migrate_file(filepath):
    with open(filepath, 'r') as f:
        lines = f.readlines()
    
    new_lines = []
    i = 0
    changes = 0
    conn_lines = set()  # track which lines have createConnection
    finally_targets = []  # (try_line, finally_start, finally_end)
    
    # First pass: identify createConnection lines and their try/finally blocks
    create_conn_indices = []
    for idx, line in enumerate(lines):
        if 'createConnection' in line and 'mysql' in line:
            create_conn_indices.append(idx)
    
    # For each createConnection, find the matching try { and } finally { await conn.end(); }
    skip_lines = set()
    
    for cc_idx in create_conn_indices:
        # The createConnection line itself should be removed
        skip_lines.add(cc_idx)
        
        # Find the try { line (usually next non-blank line after createConnection)
        try_idx = None
        for j in range(cc_idx + 1, min(cc_idx + 3, len(lines))):
            stripped = lines[j].strip()
            if stripped == 'try {':
                try_idx = j
                break
        
        if try_idx is not None:
            skip_lines.add(try_idx)
            
            # Now find the matching } finally { ... conn.end() ... } block
            # We need to track brace depth from the try { line
            depth = 1
            for j in range(try_idx + 1, len(lines)):
                for ch in lines[j]:
                    if ch == '{':
                        depth += 1
                    elif ch == '}':
                        depth -= 1
                        if depth == 0:
                            # This is the closing } of the try block
                            # Check if this line or next lines contain 'finally'
                            rest = lines[j].strip()
                            if 'finally' in rest:
                                # Single-line finally: } finally { await conn.end(); }
                                skip_lines.add(j)
                            elif j + 1 < len(lines) and 'finally' in lines[j + 1]:
                                # Multi-line: } \n finally { \n await conn.end(); \n }
                                skip_lines.add(j)  # closing }
                                # Find the finally block end
                                for k in range(j + 1, min(j + 5, len(lines))):
                                    skip_lines.add(k)
                                    if 'conn.end()' in lines[k] or ('}' in lines[k] and k > j + 1):
                                        # Check if this closes the finally
                                        if lines[k].strip().startswith('}') and k > j + 2:
                                            break
                                        if 'conn.end()' in lines[k] and '}' in lines[k]:
                                            break
                            break
                if depth == 0:
                    break
    
    # Second pass: build output, skipping identified lines and replacing conn.execute
    for idx, line in enumerate(lines):
        if idx in skip_lines:
            changes += 1
            continue
        
        # Replace conn.execute with rawQuery or rawExecute
        if 'conn.execute' in line:
            # Look at the SQL to determine if it's a SELECT
            # Check this line and next few lines for the SQL
            context = line
            for j in range(idx + 1, min(idx + 5, len(lines))):
                context += lines[j]
            
            # Determine query type from SQL
            sql_match = re.search(r'(?:conn\.execute\s*\(\s*(?:[`"\'])\s*)(SELECT|INSERT|UPDATE|DELETE|CREATE|ALTER|REPLACE|DROP|TRUNCATE)', context, re.IGNORECASE)
            if not sql_match:
                # Check if it's assigned to a variable (likely SELECT)
                if re.match(r'\s*const\s+\[', line):
                    line = line.replace('conn.execute', 'rawQuery')
                else:
                    line = line.replace('conn.execute', 'rawExecute')
            else:
                sql_type = sql_match.group(1).upper()
                if sql_type == 'SELECT':
                    line = line.replace('conn.execute', 'rawQuery')
                else:
                    line = line.replace('conn.execute', 'rawExecute')
            changes += 1
        
        new_lines.append(line)
    
    if changes > 0:
        with open(filepath, 'w') as f:
            f.writelines(new_lines)
        print(f"  ✅ {filepath}: {changes} lines modified/removed")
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
