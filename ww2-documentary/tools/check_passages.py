#!/usr/bin/env python3
"""Confirm that every passage copied into a notes file or a ledger really is in
the saved text of the source it is attributed to.

Convention (notes, analysis findings and ledgers all use it):

    - source: <slug> | <who/what> | <url> [| published: ... | accessed: ...]
    - passage: "<text copied from _sources/<slug>/text.txt>"

A `passage:` line belongs to the nearest `source:` line above it.  A passage may
be shortened with … ; its parts must then appear in the source in that order.

Usage: python3 -I tools/check_passages.py FILE [FILE ...]
Exit status 1 if any passage is missing from its source or its source is not saved.
"""
import re
import sys
import os

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from textnorm import passage_in_source  # noqa: E402

SRC_RE = re.compile(r"^\s*-\s*source:\s*([A-Za-z0-9._-]+)\s*(?:\||$)")
PAS_RE = re.compile(r"^\s*-\s*(passage|quote-original|quote):\s*(.+?)\s*$")


def strip_outer_quotes(s: str) -> str:
    s = s.strip()
    pairs = [('"', '"'), ("“", "”"), ("«", "»"), ("„", "“")]
    for a, b in pairs:
        if s.startswith(a) and s.endswith(b) and len(s) >= 2:
            return s[len(a):-len(b)]
    return s


def check_file(path: str):
    ok = bad = nosrc = 0
    problems = []
    slug = None
    head = ""
    for n, line in enumerate(open(path, encoding="utf-8"), 1):
        if line.startswith("#"):
            head = line.strip("# \n")
            slug = None
        m = SRC_RE.match(line)
        if m:
            slug = m.group(1)
            continue
        m = PAS_RE.match(line)
        if m:
            kind, text = m.group(1), strip_outer_quotes(m.group(2))
            if slug is None:
                bad += 1
                problems.append(f"{path}:{n} [{head}] {kind} without a source line above it")
                continue
            res = passage_in_source(text, slug)
            if res is None:
                nosrc += 1
                problems.append(f"{path}:{n} [{head}] source not saved locally: {slug}")
            elif res:
                ok += 1
            else:
                bad += 1
                problems.append(f"{path}:{n} [{head}] NOT FOUND in {slug}: {text[:110]!r}")
    return ok, bad, nosrc, problems


def main() -> int:
    tot_ok = tot_bad = tot_nosrc = 0
    for path in sys.argv[1:]:
        ok, bad, nosrc, problems = check_file(path)
        tot_ok += ok
        tot_bad += bad
        tot_nosrc += nosrc
        for p in problems:
            print(p)
        print(f"{path}: {ok} passages found, {bad} not found, {nosrc} with no saved source")
    print(f"TOTAL: {tot_ok} found · {tot_bad} not found · {tot_nosrc} source not saved")
    return 1 if (tot_bad or tot_nosrc) else 0


if __name__ == "__main__":
    sys.exit(main())
