#!/usr/bin/env python3
"""Build the source appendix of the social-media analysis from the findings files.

For every finding (## CODE-nn title) it prints the code, the title, the evidence type,
the strength and each distinct source once (who, address, publication date, access date).

usage: python3 -I tools/findings_index.py _work/analysis/youtube.md [...] > appendix.md
"""
import re
import sys

EVIDENCE_TR = {
    "platform documentation": "platform belgesi",
    "published research or data": "yayımlanmış araştırma/veri",
    "own observation of a listed sample": "listelenmiş örneğin kendi gözlemimiz",
    "practitioner opinion": "uygulayıcı görüşü",
}
STRENGTH_TR = {"strong": "güçlü", "medium": "orta", "weak": "zayıf"}


def parse(path):
    findings = []
    cur = None
    for line in open(path, encoding="utf-8"):
        s = line.rstrip("\n")
        m = re.match(r"^##\s+([A-Z]{2,4}-\d+)\s+(.*)$", s)
        if m:
            cur = {"code": m.group(1), "title": m.group(2).strip(), "evidence": "", "strength": "", "sources": []}
            findings.append(cur)
            continue
        if s.startswith("## "):
            cur = None
            continue
        if cur is None:
            continue
        m = re.match(r"^\s*-\s*evidence:\s*(.*)$", s)
        if m:
            cur["evidence"] = m.group(1).strip()
            continue
        m = re.match(r"^\s*-\s*strength:\s*(.*)$", s)
        if m:
            cur["strength"] = m.group(1).strip()
            continue
        m = re.match(r"^\s*-\s*source:\s*(.*)$", s)
        if m:
            parts = [p.strip() for p in m.group(1).split("|")]
            if len(parts) >= 3:
                slug, who, url = parts[0], parts[1], parts[2]
                pub = next((p.split(":", 1)[1].strip() for p in parts[3:] if p.startswith("published")), "")
                acc = next((p.split(":", 1)[1].strip() for p in parts[3:] if p.startswith("accessed")), "")
                key = (who, url)
                if key not in [(x[1], x[2]) for x in cur["sources"]]:
                    cur["sources"].append((slug, who, url, pub, acc))
    return findings


def main():
    for path in sys.argv[1:]:
        for f in parse(path):
            ev = EVIDENCE_TR.get(f["evidence"], f["evidence"])
            st = STRENGTH_TR.get(f["strength"], f["strength"])
            print(f"**{f['code']}** {f['title']} — *{ev}; {st}*")
            for slug, who, url, pub, acc in f["sources"]:
                pub_tr = "tarih yok" if pub in ("", "not stated") else pub
                print(f"- {who} — <{url}> (yayım: {pub_tr}; erişim: {acc or '2026-12-09'})")
            print()


if __name__ == "__main__":
    main()
