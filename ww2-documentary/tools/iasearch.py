#!/usr/bin/env python3
"""Read short passages of a scanned book through the Internet Archive's full-text search.

The Internet Archive (a library) indexes the OCR text of the books it holds, including lending-library
copies of scholarly books. For a given item this tool asks the full-text search for a phrase and saves the
passages the library returns (its own preview of the page text), together with the book's catalogue data.
The fragments are short, so a claim resting on them must be equally narrow.

Usage:
    python3 -I tools/iasearch.py find "kotkin stalin paradoxes"            # list matching items
    python3 -I tools/iasearch.py IDENTIFIER "exact phrase" ["second phrase" …] --id SLUG

Saves _sources/<SLUG>/text.txt (catalogue data + fragments) and appends to the manifest.
"""
import datetime
import json
import os
import re
import subprocess
import sys
from urllib.parse import quote

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
SRC = os.path.join(ROOT, "_sources")
UA = "Mozilla/5.0 (compatible; research-reader/1.0)"


def get(url: str) -> str:
    r = subprocess.run(["curl", "-sS", "-L", "--max-time", "60", "--retry", "2", "-A", UA, url],
                       capture_output=True, text=True)
    return r.stdout


def main() -> int:
    args = sys.argv[1:]
    if not args:
        print(__doc__)
        return 1
    if args[0] == "find":
        q = quote(" ".join(args[1:]))
        d = json.loads(get(f"https://archive.org/advancedsearch.php?q={q}+AND+mediatype%3Atexts&fl%5B%5D=identifier&fl%5B%5D=title&fl%5B%5D=creator&fl%5B%5D=year&fl%5B%5D=publisher&rows=25&output=json"))
        for x in d["response"]["docs"]:
            print(x.get("identifier"), "|", x.get("title"), "|", x.get("creator"), "|", x.get("year"), "|", x.get("publisher"))
        return 0
    slug = None
    if "--id" in args:
        i = args.index("--id")
        slug = args[i + 1]
        args = args[:i] + args[i + 2:]
    ident, phrases = args[0], args[1:]
    if not phrases:
        print("give at least one phrase")
        return 1
    slug = slug or f"ia-{ident}"
    d = os.path.join(SRC, slug)
    os.makedirs(d, exist_ok=True)
    meta = json.loads(get(f"https://archive.org/metadata/{ident}")).get("metadata", {})
    out = [f"INTERNET ARCHIVE — full-text search inside a scanned book (library preview of page text)",
           f"Item: https://archive.org/details/{ident}",
           f"Title: {meta.get('title')}", f"Author: {meta.get('creator')}", f"Publisher: {meta.get('publisher')}",
           f"Date: {meta.get('date') or meta.get('year')}", f"ISBN: {meta.get('isbn')}", ""]
    path = os.path.join(d, "text.txt")
    old = open(path, encoding="utf-8").read() if os.path.exists(path) else ""
    n = 0
    for ph in phrases:
        q = quote(f'identifier:{ident} AND "{ph}"')
        try:
            res = json.loads(get(f"https://be-api.us.archive.org/fts/v1/search?q={q}&size=3"))
        except Exception:
            print("no JSON for", ph)
            continue
        frags = []
        for h in res.get("hits", {}).get("hits", []):
            if not h.get("_id", "").startswith(ident + "|"):
                continue
            for t in h.get("highlight", {}).get("text", []):
                frags.append(re.sub(r"\{\{\{|\}\}\}", "", t))
        out.append(f"--- search phrase: {ph!r} — {len(frags)} fragment(s)")
        for f in frags:
            out.append(f)
            out.append("")
            n += 1
            print("…", re.sub(r"\s+", " ", f)[:400])
    text = "\n".join(out) + "\n"
    with open(path, "w", encoding="utf-8") as fh:
        fh.write((old + "\n" if old else "") + text)
    json.dump({"slug": slug, "url": f"https://archive.org/details/{ident}", "status": "200",
               "fetched_utc": datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
               "title": str(meta.get("title")), "via": "internet-archive full-text search", "closed": False},
              open(os.path.join(d, "meta.json"), "w"), ensure_ascii=False, indent=1)
    with open(os.path.join(SRC, "manifest.tsv"), "a", encoding="utf-8") as fh:
        fh.write("\t".join([slug, f"https://archive.org/details/{ident}", "", "200", "ia-fts", str(len(text)), "", str(meta.get("title"))]) + "\n")
    print(f"OK {slug}: {n} fragment(s) saved -> {path}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
