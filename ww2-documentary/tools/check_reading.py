"""Reading time of on-screen lines (HANDBOOK §7, rule of 2026-12-10, episode 19).

A headline, a figure line or a quotation stays on screen at least as long as its words take at the narration's pace
(English 140, Turkish 115 words a minute; a number is one word). In a scene without narration, every line counts except
the date stamp, labels and small source credits.

This check is a necessary condition only: it compares each line with the whole scene's length, because the script does
not time each line's appearance. A line flagged here cannot be read in its scene; a line not flagged may still appear
too late. Lines are classified from the ON-SCREEN TEXT entry:
  - the first quoted item is the date stamp (not counted);
  - an item that starts with a label word (ARCHIVE, MAP, DOCUMENT, RECONSTRUCTION, TITLE, PHOTOGRAPHED, FILMED, and
    their Turkish forms) is a label (not counted);
  - an item of at most four words with no capital letter, not starting with a quotation mark or an ellipsis, is a map
    label (not counted); a lower-case quotation ("‘…mutually to respect…’") is counted;
  - in any other item, only the words before "SOURCE:" / "KAYNAK:" / "TRANSLATION:" / "ÇEVİRİ:" / "TÜRKÇE METİN" are
    counted, and an item that starts with one of those is a credit (not counted).

Usage: python3 -I tools/check_reading.py [--only 19,21] [--quiet]
"""
import json
import os
import re
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import epparse  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
QUOTE_RE = re.compile(r"“([^”]*)”")
LABEL_WORDS = (
    "ARCHIVE", "MAP", "DOCUMENT", "RECONSTRUCTION", "TITLE", "PHOTOGRAPHED", "PHOTOGRAPH:", "FILMED", "RELEASED",
    "ARŞİV", "HARİTA", "BELGE", "CANLANDIRMA", "BAŞLIK", "FOTOĞRAF", "ÇEKİM", "GÖSTERİM", "YAYIM",
)
CREDIT_RE = re.compile(r"\b(?:(?:SOURCE|KAYNAK|TRANSLATION|ÇEVİRİ)\s*:|TÜRKÇE METİN\b)")
# A map label is a short place or date name in lower case; a quotation in lower case
# (“‘…mutually to respect…’”) starts with a quotation mark or an ellipsis and is counted.
QUOTE_START = ("‘", "’", "'", '"', "…", "...")
MAP_MAX_WORDS = 4


def counted_words(item: str) -> int:
    m = CREDIT_RE.search(item)
    body = item[: m.start()] if m else item
    body = body.strip(" ·")
    if not body:
        return 0
    toks = [w for w in re.split(r"[\s·]+", body.replace("—", " ").replace("–", " ")) if re.search(r"[0-9A-Za-zÀ-ɏ]", w)]
    return len(toks)


def classify(items: list[str]) -> list[tuple[str, str, int]]:
    out = []
    for i, it in enumerate(items):
        s = it.strip()
        if i == 0:
            out.append(("stamp", s, 0))
        elif s.upper().startswith(LABEL_WORDS):
            out.append(("label", s, 0))
        elif (not re.search(r"[A-ZÀ-ÞİĞÜŞÖÇ]", s) and not s.startswith(QUOTE_START)
              and len(s.split()) <= MAP_MAX_WORDS):
            out.append(("map", s, 0))
        elif CREDIT_RE.match(s):
            out.append(("credit", s, 0))
        else:
            out.append(("line", s, counted_words(s)))
    return out


def check(path: str, pace: int) -> list[str]:
    ep = epparse.parse(path)
    flags = []
    for sc in ep["scenes"]:
        dur = sc["end"] - sc["start"]
        text = sc["text"].strip()
        if not text or text in ("—", "-"):
            continue
        items = QUOTE_RE.findall(text)
        lines = [c for c in classify(items) if c[0] == "line" and c[2] > 0]
        if not lines:
            continue
        if epparse.narrated(sc):
            for _, s, w in lines:
                need = w * 60.0 / pace
                if need > dur + 1e-9:
                    flags.append(f"scene {sc['n']} ({dur} s, narrated): “{s[:70]}” {w} words need {need:.1f} s")
        else:
            w = sum(c[2] for c in lines)
            need = w * 60.0 / pace
            if need > dur + 1e-9:
                flags.append(f"scene {sc['n']} ({dur} s, no narration): {len(lines)} line(s), {w} words need {need:.1f} s")
    return flags


def main(argv: list[str]) -> int:
    only = None
    quiet = "--quiet" in argv
    if "--only" in argv:
        only = {int(x) for x in argv[argv.index("--only") + 1].replace("ep", "").split(",") if x.strip()}
    cfg = json.load(open(os.path.join(ROOT, "tools", "config.json"), encoding="utf-8"))
    pace = {"en": cfg.get("wpm_en", 140), "tr": cfg.get("wpm_tr", 115)}
    total = 0
    for n in range(1, 46):
        if only and n not in only:
            continue
        for lang in ("en", "tr"):
            p = os.path.join(ROOT, "episodes", f"ep{n:02d}.{lang}.md")
            if not os.path.exists(p):
                continue
            flags = check(p, pace[lang])
            total += len(flags)
            for f in flags:
                print(f"ep{n:02d}.{lang}: {f}")
            if not flags and not quiet:
                print(f"ep{n:02d}.{lang}: ok")
    print(f"READING-TIME CHECK: {total} line(s) or silent scene(s) too short to read" if total
          else "READING-TIME CHECK PASSED (necessary condition: each counted line fits its scene)")
    return 1 if total else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
