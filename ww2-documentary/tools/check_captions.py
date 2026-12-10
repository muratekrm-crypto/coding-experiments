#!/usr/bin/env python3
"""Caption length check (Decision 24).

Counts each episode's caption plus one separator plus its hashtags, in both languages.
Limit 2,200 characters (fails); aim 2,100 (reported as ABOVE AIM, not a failure).

    python3 -I tools/check_captions.py            # every episode file present
    python3 -I tools/check_captions.py --only 34  # one or more episodes, comma-separated
"""
import pathlib
import re
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
LIMIT, AIM = 2200, 2100
KEYS = {"en": ("CAPTION", "HASHTAGS"), "tr": ("AÇIKLAMA", "HASHTAG")}


def fields(path):
    cap = tags = None
    ck, hk = KEYS[path.name.split(".")[1]]
    for line in path.read_text(encoding="utf-8").split("\n"):
        m = re.match(r"^-\s*([^:]+):\s*(.*)$", line.strip())
        if not m:
            continue
        key, value = m.group(1).strip(), m.group(2).strip()
        if key == ck:
            cap = value
        elif key == hk:
            tags = value
    return cap, tags


def main(argv):
    only = None
    if "--only" in argv:
        only = {int(x) for x in argv[argv.index("--only") + 1].replace("ep", "").split(",") if x}
    files = sorted((ROOT / "episodes").glob("ep[0-9][0-9].*.md"))
    failed = above = 0
    rows = []
    for p in files:
        n = int(p.name[2:4])
        if only is not None and n not in only:
            continue
        cap, tags = fields(p)
        if cap is None:
            rows.append(f"{p.name:<12} NO CAPTION FOUND")
            failed += 1
            continue
        total = len(cap) + 1 + len(tags or "")
        mark = ""
        if total > LIMIT:
            mark, failed = "  OVER LIMIT", failed + 1
        elif total > AIM:
            mark, above = "  above aim", above + 1
        rows.append(f"{p.name:<12} caption {len(cap):>5} + hashtags {len(tags or ''):>3} = {total:>5}{mark}")
    print("\n".join(rows))
    print(f"\n{len(rows)} captions · limit {LIMIT:,} · aim {AIM:,} · over limit: {failed} · above aim: {above}")
    if failed:
        print("CAPTION CHECK FAILED")
        return 1
    print("CAPTION CHECK PASSED")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
