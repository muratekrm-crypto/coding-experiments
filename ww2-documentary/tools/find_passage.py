#!/usr/bin/env python3
"""Find words in the saved sources and print the exact span the ledger check will accept.

    python3 -I tools/find_passage.py "words to find" [--in e03-] [--width 200] [--max 20]

The search ignores case, line breaks and spacing, and the style of quotation marks; "…" in the query
matches any text between its parts (in order). For every hit it prints the source's slug, its URL and
the span in the form the check reads (one line, single spaces) with some context either side. Copy the
span — or a part of it — into a `passage:` line: the check finds it word for word. --in limits the
search to slugs starting with the given text (default: every saved source; reuse sources other
episodes have already downloaded before fetching a page again — see _sources/manifest.tsv).
"""
import argparse
import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from textnorm import SRC, norm, source_text, split_ellipsis, passage_in_source  # noqa: E402


def low(s: str) -> str:
    """Lower case without changing the length of the string (so positions still match)."""
    return "".join((c.lower() or c)[0] for c in s)


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("query")
    ap.add_argument("--in", dest="prefix", default="")
    ap.add_argument("--width", type=int, default=200)
    ap.add_argument("--max", type=int, default=20)
    a = ap.parse_args()
    parts = [low(p) for p in split_ellipsis(a.query)]
    if not parts:
        print("empty query")
        return 2
    hits = 0
    for slug in sorted(os.listdir(SRC)):
        if not slug.startswith(a.prefix) or not os.path.isdir(os.path.join(SRC, slug)):
            continue
        st = source_text(slug)
        if not st:
            continue
        seen = set()
        for hay in st:
            lh = low(hay)
            pos = 0
            while True:
                i = lh.find(parts[0], pos)
                if i < 0:
                    break
                j, end, ok = i + len(parts[0]), i + len(parts[0]), True
                for p in parts[1:]:
                    k = lh.find(p, j)
                    if k < 0 or k - j > 3000:
                        ok = False
                        break
                    j = end = k + len(p)
                pos = i + 1
                if not ok:
                    continue
                span = hay[i:end]
                if span in seen:
                    continue
                seen.add(span)
                url = ""
                mp = os.path.join(SRC, slug, "meta.json")
                if os.path.exists(mp):
                    try:
                        m = json.load(open(mp))
                        url = m.get("url", "")
                    except Exception:
                        pass
                before = hay[max(0, i - a.width):i]
                after = hay[end:end + a.width]
                exact = passage_in_source(span, slug, allow_ellipsis=False)
                print(f"== {slug} | {url}")
                print(f"   …{before}⟦{span}⟧{after}…")
                print(f"   span accepted by the check as written: {'yes' if exact else 'NO (copy a shorter part)'}")
                hits += 1
                if hits >= a.max:
                    print(f"(stopped after {a.max} hits; use --max or --in to narrow)")
                    return 0
    if not hits:
        print("no hit (try fewer or different words; the search is literal apart from case and spacing)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
