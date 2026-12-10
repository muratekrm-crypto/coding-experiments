#!/usr/bin/env python3
"""Gather the figures and lists REPORT.md needs, from the ledgers, the episodes and the working notes.

    python3 -I tools/report_data.py counts     ledger rows by status, Removed entries, disagreements, per episode
    python3 -I tools/report_data.py removed    every "Removed (could not be verified)" entry, per episode
    python3 -I tools/report_data.py archive    every ARCHIVE scene: what it shows, catalogue or "search for:", licence
    python3 -I tools/report_data.py closed     every "Closed doors" entry of the research notes (_work/, not committed)

Output is Markdown, to be read and summarised by hand; nothing here is a finding of its own.
"""
import glob
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def episodes() -> list[int]:
    out = []
    for p in glob.glob(os.path.join(ROOT, "verification", "ep*.md")):
        m = re.search(r"ep(\d+)\.md$", p)
        if m:
            out.append(int(m.group(1)))
    return sorted(out)


def sections(text: str) -> dict[str, list[str]]:
    """Split a ledger into its '## ' sections; values are the section's lines."""
    out: dict[str, list[str]] = {}
    cur = None
    for line in text.split("\n"):
        if line.startswith("## "):
            cur = line[3:].strip()
            out[cur] = []
        elif cur is not None:
            out[cur].append(line)
    return out


def bullets(lines: list[str]) -> list[str]:
    """Top-level '- ' entries, with their continuation lines joined."""
    items: list[str] = []
    for line in lines:
        if line.startswith("- "):
            items.append(line[2:].strip())
        elif items and line.startswith("  ") and line.strip():
            items[-1] += " " + line.strip()
    return items


def ledger(n: int) -> str:
    return open(os.path.join(ROOT, "verification", f"ep{n:02d}.md"), encoding="utf-8").read()


def counts() -> None:
    tot = dict(rows=0, verified=0, corrected=0, cut=0, open=0, removed=0, disagree=0, passages=0)
    print("| Episode | Rows | verified | corrected | cut | open | Removed | Disagreements | Passages |")
    print("|---|---|---|---|---|---|---|---|---|")
    for n in episodes():
        t = ledger(n)
        st = re.findall(r"^- status:\s*(\w+)", t, re.M)
        sec = sections(t)
        rem = [s for k, v in sec.items() if k.lower().startswith("removed") for s in bullets(v)]
        dis = [s for k, v in sec.items() if k.lower().startswith("where the sources disagree") for s in bullets(v)]
        pas = len(re.findall(r"^- passage:", t, re.M))
        row = dict(rows=len(st), verified=st.count("verified"), corrected=st.count("corrected"),
                   cut=st.count("cut"), open=st.count("open"), removed=len(rem), disagree=len(dis), passages=pas)
        for k in tot:
            tot[k] += row[k]
        print(f"| {n:02d} | {row['rows']} | {row['verified']} | {row['corrected']} | {row['cut']} | {row['open']} | "
              f"{row['removed']} | {row['disagree']} | {row['passages']} |")
    print(f"| all | {tot['rows']} | {tot['verified']} | {tot['corrected']} | {tot['cut']} | {tot['open']} | "
          f"{tot['removed']} | {tot['disagree']} | {tot['passages']} |")


def removed() -> None:
    for n in episodes():
        sec = sections(ledger(n))
        rem = [s for k, v in sec.items() if k.lower().startswith("removed") for s in bullets(v)]
        print(f"\n### Episode {n:02d} ({len(rem)})")
        for s in rem:
            print(f"- {s}")


SCENE_RE = re.compile(r"^SCENE (\d+) · ([0-9:]+)–([0-9:]+) · (.+)$")


def archive() -> None:
    for n in episodes():
        p = os.path.join(ROOT, "episodes", f"ep{n:02d}.en.md")
        if not os.path.exists(p):
            continue
        cur = None
        scenes = []
        for line in open(p, encoding="utf-8"):
            line = line.rstrip("\n")
            m = SCENE_RE.match(line)
            if m:
                cur = dict(n=int(m.group(1)), label=m.group(4), visual="", text="")
                scenes.append(cur)
            elif cur is not None and line.startswith("VISUAL:"):
                cur["visual"] = line[7:].strip()
            elif cur is not None and line.startswith("ON-SCREEN TEXT:"):
                cur["text"] = line[15:].strip()
            elif line.startswith("## ") and cur is not None and scenes and not line.startswith("## SCENES"):
                cur = None
        arch = [s for s in scenes if "ARCHIVE" in s["label"]]
        if not arch:
            continue
        print(f"\n### Episode {n:02d}")
        for s in arch:
            v = s["visual"]
            first = v[:240] + ("…" if len(v) > 240 else "")
            search = re.search(r"search for:([^.]*)", v)
            lic = [k for k in ("not free of charge", "check the licence", "public domain", "Use: Unrestricted",
                               "Copyright", "agency agreement") if k.lower() in v.lower()]
            labels = [x for x in re.findall(r"“([^”]*)”", s["text"]) if x.startswith(("ARCHIVE", "PHOTOGRAPHED", "FILMED"))]
            state = "OPEN (search for)" if search else "catalogued"
            print(f"- scene {s['n']} · {state} · {first}")
            if search:
                print(f"  - search for:{search.group(1).strip()}")
            if labels:
                print(f"  - label: {labels[0]}")
            if lic:
                print(f"  - licence: {', '.join(lic)}")


def closed() -> None:
    for p in sorted(glob.glob(os.path.join(ROOT, "_work", "research", "ep*-notes.md"))):
        n = int(re.search(r"ep(\d+)-notes", p).group(1))
        sec = sections(open(p, encoding="utf-8").read())
        items = [s for k, v in sec.items() if k.lower().startswith("closed") for s in bullets(v)]
        print(f"\n### Episode {n:02d} ({len(items)})")
        for s in items:
            print(f"- {s}")


def main(argv: list[str]) -> int:
    cmds = dict(counts=counts, removed=removed, archive=archive, closed=closed)
    if len(argv) != 1 or argv[0] not in cmds:
        print(__doc__)
        return 2
    cmds[argv[0]]()
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
