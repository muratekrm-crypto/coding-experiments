#!/usr/bin/env python3
"""Print a findings file in brief: title, finding, evidence, strength, short source names, note (cut)."""
import re, sys
N = int(sys.argv[1]) if sys.argv[1].isdigit() else 400
paths = sys.argv[2:] if sys.argv[1].isdigit() else sys.argv[1:]
for path in paths:
    srcs = []
    def flush():
        global srcs
        if srcs:
            print("  src: " + " ; ".join(srcs))
            srcs = []
    for line in open(path, encoding="utf-8"):
        s = line.rstrip()
        if re.match(r"^\s*-\s*passage:", s):
            continue
        m = re.match(r"^\s*-\s*source:\s*(.*)$", s)
        if m:
            parts = [p.strip() for p in m.group(1).split("|")]
            who = parts[1] if len(parts) > 1 else parts[0]
            pub = next((p.replace("published:", "").strip() for p in parts if p.startswith("published")), "")
            srcs.append(f"{who[:70]} ({pub[:20]})")
            continue
        m = re.match(r"^\s*-\s*note:\s*(.*)$", s)
        if m:
            flush()
            print("  note: " + m.group(1)[:N])
            continue
        if s.startswith("## "):
            flush()
        if s.strip():
            print(s if len(s) < 900 else s[:900] + " […]")
    flush()
