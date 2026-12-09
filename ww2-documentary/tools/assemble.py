#!/usr/bin/env python3
"""Assemble SCRIPT_EN.md and SENARYO_TR.md from the episode files, and make Word copies.

The front matter of each script (series title, statement, key to the labels) is kept in
tools/front.en.md and tools/front.tr.md; the list of episodes with lengths and the total
is generated here from the episode files, so it cannot drift from them.

Usage: python3 -I tools/assemble.py [--docx]
"""
import glob
import os
import re
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import epparse  # noqa: E402

ROOT = os.path.dirname(HERE)
OUT = {"en": "SCRIPT_EN.md", "tr": "SENARYO_TR.md"}
T = {
    "en": {"list": "## Episodes", "cols": "| No. | Period | Title | Length |", "total": "**Total running time: {mm} ({s} seconds) · {n} episodes**",
           "sep": "|---|---|---|---|"},
    "tr": {"list": "## Bölümler", "cols": "| No | Dönem | Başlık | Süre |", "total": "**Toplam süre: {mm} ({s} saniye) · {n} bölüm**",
           "sep": "|---|---|---|---|"},
}


def mmss(s: int) -> str:
    return f"{s // 60}:{s % 60:02d}"


def build(lang: str) -> str:
    files = sorted(glob.glob(os.path.join(ROOT, "episodes", f"ep[0-9][0-9].{lang}.md")))
    front = open(os.path.join(HERE, f"front.{lang}.md"), encoding="utf-8").read().rstrip()
    rows, bodies, total = [], [], 0
    for f in files:
        ep = epparse.parse(f)
        length = ep["scenes"][-1]["end"] if ep["scenes"] else 0
        total += length
        parts = [p.strip() for p in ep["title_line"].split("·")]
        num = parts[0] if parts else ""
        period = parts[1] if len(parts) > 1 else ""
        title = " · ".join(parts[2:]) if len(parts) > 2 else ""
        num_short = re.sub(r"^(EPISODE|BÖLÜM)\s*", "", num)
        unit = "s" if lang == "en" else "sn"
        rows.append(f"| {num_short} | {period} | {title} | {length} {unit} |")
        bodies.append(open(f, encoding="utf-8").read().strip())
    t = T[lang]
    parts = [front, "", t["list"], "", t["cols"], t["sep"], *rows, "",
             t["total"].format(mm=mmss(total), s=total, n=len(files)), ""]
    for b in bodies:
        parts += ["", "---", "", b, ""]
    return "\n".join(parts).rstrip() + "\n"


def main() -> int:
    for lang, name in OUT.items():
        text = build(lang)
        path = os.path.join(ROOT, name)
        open(path, "w", encoding="utf-8").write(text)
        print(f"wrote {name}: {len(text.splitlines())} lines")
        if "--docx" in sys.argv:
            docx = path[:-3] + ".docx"
            r = subprocess.run(["pandoc", path, "-f", "markdown-smart+hard_line_breaks", "-o", docx,
                                "--metadata", f"lang={'en-GB' if lang == 'en' else 'tr-TR'}"],
                               capture_output=True, text=True)
            print(("wrote " + os.path.basename(docx)) if r.returncode == 0 else ("pandoc failed: " + r.stderr[-300:]))
    return 0


if __name__ == "__main__":
    sys.exit(main())
