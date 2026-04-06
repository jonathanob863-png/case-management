#!/usr/bin/env python3
"""
Fix the double-unwrap pattern in routers.ts.

The migration from conn.execute to rawQuery changed the return type:
- conn.execute returns [rows, fields] → const [rows] = ... gives the rows array
- rawQuery returns T[] directly → const [x] = ... gives the first element

So the old pattern:
  const [_rows_x] = await rawQuery(...)
  const x = (_rows_x as any[])[0]
  
Now _rows_x IS the first row object, and [0] tries to index into it → undefined.

Fix approach: Change from destructuring to direct assignment for single-row queries,
then the second line becomes correct.

Actually, the cleanest fix is:
  const [_rows_x] = await rawQuery(...)  →  const rows_x = await rawQuery(...)
  const x = (_rows_x as any[])[0]        →  const x = (rows_x as any[])[0]

This way rawQuery returns T[], and [0] gets the first element correctly.
"""
import re

def fix_file(filepath):
    with open(filepath, 'r') as f:
        lines = f.readlines()
    
    changes = 0
    i = 0
    while i < len(lines):
        line = lines[i]
        
        # Pattern: const [_varName] = await rawQuery(
        # Followed by (possibly after some lines): const varName = (_varName as any[])[0]
        m = re.match(r'^(\s+)const \[(_\w+)\] = await rawQuery', line)
        if m:
            indent = m.group(1)
            var_name = m.group(2)
            
            # Change: const [_var] → const _var_arr
            arr_name = var_name + '_arr'
            lines[i] = line.replace(f'const [{var_name}]', f'const {arr_name}')
            
            # Now find the line that uses (_var as any[])[0] within the next 10 lines
            for j in range(i+1, min(i+10, len(lines))):
                if f'({var_name} as any[])[0]' in lines[j]:
                    lines[j] = lines[j].replace(f'({var_name} as any[])[0]', f'({arr_name} as any[])[0]')
                    changes += 1
                    break
                # Also handle: Number((_var as any[])[0]?.cnt ?? 0)
                if f'({var_name} as any[])[0]' in lines[j]:
                    lines[j] = lines[j].replace(f'({var_name} as any[])[0]', f'({arr_name} as any[])[0]')
                    changes += 1
                    break
            
            changes += 1
        
        i += 1
    
    if changes > 0:
        with open(filepath, 'w') as f:
            f.writelines(lines)
        print(f"  ✅ {filepath}: {changes} patterns fixed")
    else:
        print(f"  ⏭️  {filepath}: no changes needed")

if __name__ == '__main__':
    fix_file('server/routers.ts')
