import os, re

schema = open('drizzle/schema.ts').read()
tables_with = set()
tables_without = set()

pattern = re.compile(r'export const \w+\s*=\s*mysqlTable\("([\w_]+)"')
for m in pattern.finditer(schema):
    table_name = m.group(1)
    start = m.start()
    depth = 0
    for i in range(start, min(start+3000, len(schema))):
        if schema[i] == '{': depth += 1
        elif schema[i] == '}':
            depth -= 1
            if depth == 0:
                block = schema[start:i+1]
                if 'tenantId' in block:
                    tables_with.add(table_name)
                else:
                    tables_without.add(table_name)
                break

print(f"Tables WITH tenantId: {len(tables_with)}")
for t in sorted(tables_with):
    print(f"  + {t}")
print(f"\nTables WITHOUT tenantId: {len(tables_without)}")
for t in sorted(tables_without):
    print(f"  - {t}")
