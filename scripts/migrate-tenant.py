"""
Migrate remaining routers to use rawQueryScoped/rawExecuteScoped for tenant isolation.

For each router that:
1. Uses rawQuery for SELECT statements
2. Doesn't already have tenant filtering

This script will:
- Add rawQueryScoped/rawExecuteScoped to the import from rawDb
- Replace rawQuery calls within protectedProcedure blocks with rawQueryScoped + tenantId param
- Replace rawExecute calls for UPDATE/DELETE within protectedProcedure blocks
"""

import os
import re

ROUTERS_DIR = 'server/routers'

# Already done or shouldn't be modified
SKIP = {
    'cms', 'saas', 'reportExport', 'templateManager', 'caseWorkflow',
    'scorecardMetrics', 'sanctionsScreening', 'watchlistScanner',
    'automatedReports', 'entityRegister', 'hoursCapacity', 'kycAml',
    'workspaceSharing', 'compliance', 'razor', 'serviceRequests',
    'crypto', 'fincrime', 'entityGraph', 'gdprCompliance', 'gdprBreach',
    'teamUpdates', 'forgotPassword', 'localAuth', 'sopDownload',
    'notifications', 'regions'
}

# Tables that DON'T have tenantId (system/public tables)
NO_TENANT_TABLES = {
    'demo_leads', 'password_reset_tokens', 'platform_templates', 'playbook_templates'
}

def process_router(filepath, router_name):
    with open(filepath, 'r') as f:
        content = f.read()
    
    original = content
    
    # Skip if already has scoped queries
    if 'rawQueryScoped' in content or 'rawExecuteScoped' in content:
        return False, "already has scoped queries"
    
    # Skip if no rawQuery usage
    if 'rawQuery' not in content and 'rawExecute' not in content:
        return False, "no raw queries"
    
    # Check if it imports from rawDb
    has_rawdb_import = "from '../rawDb'" in content or 'from "../rawDb"' in content
    if not has_rawdb_import:
        # Check if it uses rawQuery from somewhere else
        if 'rawQuery' in content:
            return False, "uses rawQuery but not from rawDb"
        return False, "no rawDb import"
    
    # Step 1: Update the import to include scoped versions
    # Find the rawDb import line
    import_pattern = re.compile(
        r'import\s*\{([^}]+)\}\s*from\s*["\']\.\.\/rawDb["\'];?'
    )
    match = import_pattern.search(content)
    if match:
        imports = match.group(1)
        new_imports = imports.strip()
        
        if 'rawQuery' in imports and 'rawQueryScoped' not in imports:
            new_imports = new_imports.rstrip().rstrip(',') + ', rawQueryScoped'
        if 'rawExecute' in imports and 'rawExecuteScoped' not in imports:
            new_imports = new_imports.rstrip().rstrip(',') + ', rawExecuteScoped'
        
        if new_imports != imports.strip():
            content = content[:match.start(1)] + ' ' + new_imports + ' ' + content[match.end(1):]
    
    # Step 2: Replace rawQuery SELECT calls with rawQueryScoped
    # Pattern: rawQuery(`SELECT ...`, [...params])
    # or: rawQuery(`SELECT ...`, params)
    # Replace with: rawQueryScoped(`SELECT ...`, [...params], ctx.user!.tenantId ?? 1)
    
    # Find all rawQuery calls that contain SELECT
    def replace_raw_query(m):
        full = m.group(0)
        # Check if it's a SELECT query
        if 'SELECT' not in full.upper():
            return full
        
        # Check if it queries a table without tenantId
        for table in NO_TENANT_TABLES:
            if table in full:
                return full
        
        # Replace rawQuery( with rawQueryScoped(
        # and add tenantId as the last parameter
        # Find the closing parenthesis
        result = full.replace('rawQuery(', 'rawQueryScoped(', 1)
        
        # Find the last ) and add tenantId before it
        last_paren = result.rfind(')')
        if last_paren > 0:
            result = result[:last_paren] + ', ctx.user!.tenantId ?? 1' + result[last_paren:]
        
        return result
    
    # Simple approach: replace rawQuery( with rawQueryScoped( for SELECT queries
    # We need to be careful about nested parentheses
    
    # Find all rawQuery calls
    lines = content.split('\n')
    new_lines = []
    modified = False
    
    for line in lines:
        if 'rawQuery(' in line and 'SELECT' in line.upper() and 'rawQueryScoped' not in line:
            # Check it's not in a comment
            stripped = line.lstrip()
            if stripped.startswith('//') or stripped.startswith('*'):
                new_lines.append(line)
                continue
            
            # Check if any NO_TENANT_TABLES are referenced
            skip_line = False
            for table in NO_TENANT_TABLES:
                if table in line:
                    skip_line = True
                    break
            if skip_line:
                new_lines.append(line)
                continue
            
            # Replace rawQuery with rawQueryScoped
            new_line = line.replace('rawQuery(', 'rawQueryScoped(', 1)
            
            # Check if the line ends with ); - simple single-line query
            if line.rstrip().endswith(');'):
                # Add tenantId before the last );
                idx = new_line.rfind(');')
                if idx > 0:
                    new_line = new_line[:idx] + ', ctx.user!.tenantId ?? 1);'
                    modified = True
            elif line.rstrip().endswith(')'):
                idx = new_line.rfind(')')
                if idx > 0:
                    new_line = new_line[:idx] + ', ctx.user!.tenantId ?? 1)'
                    modified = True
            else:
                # Multi-line query - just replace the function name, 
                # we'll need to handle the closing paren separately
                # For safety, skip multi-line queries
                new_line = line  # revert
            
            new_lines.append(new_line)
        elif 'rawExecute(' in line and ('UPDATE' in line.upper() or 'DELETE' in line.upper()) and 'rawExecuteScoped' not in line:
            stripped = line.lstrip()
            if stripped.startswith('//') or stripped.startswith('*'):
                new_lines.append(line)
                continue
            
            skip_line = False
            for table in NO_TENANT_TABLES:
                if table in line:
                    skip_line = True
                    break
            if skip_line:
                new_lines.append(line)
                continue
            
            new_line = line.replace('rawExecute(', 'rawExecuteScoped(', 1)
            
            if line.rstrip().endswith(');'):
                idx = new_line.rfind(');')
                if idx > 0:
                    new_line = new_line[:idx] + ', ctx.user!.tenantId ?? 1);'
                    modified = True
            elif line.rstrip().endswith(')'):
                idx = new_line.rfind(')')
                if idx > 0:
                    new_line = new_line[:idx] + ', ctx.user!.tenantId ?? 1)'
                    modified = True
            else:
                new_line = line
            
            new_lines.append(new_line)
        else:
            new_lines.append(line)
    
    content = '\n'.join(new_lines)
    
    if content != original:
        with open(filepath, 'w') as f:
            f.write(content)
        
        # Count changes
        scoped_count = content.count('rawQueryScoped') + content.count('rawExecuteScoped')
        return True, f"{scoped_count} scoped calls"
    
    return False, "no single-line queries to migrate"

def main():
    modified = 0
    skipped = 0
    errors = []
    
    for f in sorted(os.listdir(ROUTERS_DIR)):
        if not f.endswith('.ts'):
            continue
        
        name = f.replace('.ts', '')
        if name in SKIP:
            skipped += 1
            continue
        
        filepath = os.path.join(ROUTERS_DIR, f)
        try:
            changed, reason = process_router(filepath, name)
            if changed:
                modified += 1
                print(f"  + {name}: {reason}")
            else:
                print(f"  ~ {name}: {reason}")
        except Exception as e:
            errors.append((name, str(e)))
            print(f"  ! {name}: ERROR - {e}")
    
    print(f"\nModified: {modified}, Skipped: {skipped}, Errors: {len(errors)}")

if __name__ == '__main__':
    main()
