#!/bin/bash
# Auto-answer all drizzle-kit generate prompts with Enter (create column)
cd /home/ubuntu/team-portal-showcase

# Use script to create a pseudo-TTY, piping in lots of newlines
python3 -c "
import subprocess, os, time, select

proc = subprocess.Popen(
    ['npx', 'drizzle-kit', 'generate'],
    stdin=subprocess.PIPE,
    stdout=subprocess.PIPE,
    stderr=subprocess.STDOUT,
    env={**os.environ, 'TERM': 'dumb'}
)

# Send many newlines to auto-select defaults
for i in range(200):
    try:
        proc.stdin.write(b'\n')
        proc.stdin.flush()
        time.sleep(0.05)
    except:
        break

try:
    out, _ = proc.communicate(timeout=60)
    print(out.decode('utf-8', errors='replace')[-3000:])
except:
    proc.kill()
    out, _ = proc.communicate()
    print(out.decode('utf-8', errors='replace')[-3000:])
print('Exit code:', proc.returncode)
"
