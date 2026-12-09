#!/usr/bin/env python3
"""Brief view of a findings file: headings, findings, evidence, strength and the first N characters of each note."""
import re, sys
n = int(sys.argv[1]); path = sys.argv[2]
out = []
for line in open(path, encoding="utf-8"):
    s = line.rstrip()
    if re.match(r"^\s*-\s*(passage|source):", s):
        continue
    m = re.match(r"^\s*-\s*note:\s*(.*)$", s)
    if m:
        out.append("  note: " + m.group(1)[:n]); continue
    if s.strip():
        out.append(s)
print("\n".join(out))
