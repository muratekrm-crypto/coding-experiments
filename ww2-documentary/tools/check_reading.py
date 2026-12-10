"""Reading time of on-screen lines (HANDBOOK §7, rule of 2026-12-10, episode 19).

A headline, a figure line or a quotation stays on screen at least as long as its words take at the narration's pace
(English 140, Turkish 115 words a minute; a number is one word). In a scene without narration, every line counts except
the date stamp, labels and small source credits.

This check is a necessary condition only: it compares each line with the whole scene's length, because the script does
not time each line's appearance. A line flagged here cannot be read in its scene; a line not flagged may still appear
too late. Lines are read in turn (HANDBOOK §7, decided 2026-12-10, episode 22), so all the counted lines of a scene
need their summed time inside it, whatever their order: a narrated scene whose lines together need more than the scene
is listed BY HAND. It does not fail the check, because only the VISUAL can say whether a line is carried across a cut
and read partly in the next or the previous scene. A line whose words the narration speaks
(an on-screen quotation read aloud) is read along with the voice and not counted. A headline carried across a cut
(EPISODE_WORKFLOW, episode 19: "say so in the VISUAL and count its time across both") is given the time from its
scene's start to its fade when the scene's TRANSITION says "the headline stays on over the cut and fades out at M:SS",
that time falls after the scene's end, and the next scene's ON-SCREEN TEXT lists the same line (decided 2026-12-10,
episode 31). Lines are classified from the ON-SCREEN TEXT entry:
  - the first quoted item is the date stamp when it carries a year or a month, and so is any item that is only a date
    ("OCTOBER 1942") (not counted);
  - an item that starts with a label word (ARCHIVE, MAP, DOCUMENT, RECONSTRUCTION, TITLE, PHOTOGRAPHED, FILMED, and
    their Turkish forms, and the quotation labels of HANDBOOK §3: DIRECT QUOTATION / DOĞRUDAN ALINTI, RECOLLECTION /
    HATIRA, REPORTED SPEECH / AKTARILAN SÖZ; the last two added 2026-12-10, episode 36) is a label (not counted);
  - an item of at most four words with no capital letter, not starting with a quotation mark or an ellipsis, is a map
    label (not counted); a lower-case quotation ("‘…mutually to respect…’") is counted;
  - in any other item, only the words before "SOURCE(S):" / "KAYNAK(LAR):" / "TRANSLATION:" / "ÇEVİRİ:" / "TÜRKÇE
    METİN", or before a closing "· TRANSLATION" / "· ÇEVİRİ" marker, are counted, and an item that starts with one of
    those is a credit (not counted); the closing marker may name the language ("· ALMANCADAN ÇEVİRİ").
  - Turkish capitals are folded ("İ", "I" → "i") when a line is compared with the narration.
  - An item may quote inside itself (“‘…by the term “Associated Nations” was meant…’”): a “ inside an item opens a
    nested quotation and its ” closes it, so the item runs to the ” that matches its own “ (decided 2026-12-10,
    episode 38).

Usage: python3 -I tools/check_reading.py [--only 19,21] [--quiet]
"""
import json
import os
import re
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import epparse  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CARRY_RE = re.compile(r"headline stays on (?:over|across) the cut and fades out at (\d+):(\d{2}(?:\.\d+)?)")
LABEL_WORDS = (
    "ARCHIVE", "MAP", "DOCUMENT", "RECONSTRUCTION", "TITLE", "PHOTOGRAPHED", "PHOTOGRAPH:", "FILMED", "RELEASED",
    "ARŞİV", "HARİTA", "BELGE", "CANLANDIRMA", "BAŞLIK", "FOTOĞRAF", "ÇEKİM", "GÖSTERİM", "YAYIM",
    "DIRECT QUOTATION", "DOĞRUDAN ALINTI", "RECOLLECTION", "HATIRA", "REPORTED SPEECH", "AKTARILAN SÖZ",
)
CREDIT_RE = re.compile(r"\b(?:(?:SOURCES?|KAYNAK(?:LAR)?|TRANSLATION|ÇEVİRİ)\s*:|TÜRKÇE METİN\b)"
                       r"|·\s*(?:[A-ZÇĞİÖŞÜ]+(?:DAN|DEN|TAN|TEN)\s+)?(?:TRANSLATION|ÇEVİRİ)\s*$")
MONTHS = ("JANUARY|FEBRUARY|MARCH|APRIL|MAY|JUNE|JULY|AUGUST|SEPTEMBER|OCTOBER|NOVEMBER|DECEMBER|"
          "OCAK|ŞUBAT|MART|NİSAN|MAYIS|HAZİRAN|TEMMUZ|AĞUSTOS|EYLÜL|EKİM|KASIM|ARALIK")
# A second date item (“OCTOBER 1942”, “31 JULY 1932”, “1933–1945”) is a stamp, not a line to read.
DATE_RE = re.compile(r"^(?:(?:\d{1,2}(?:[–-]\d{1,2})? )?(?:%s)(?: \d{4})?|\d{4}(?:[–-]\d{4})?)$" % MONTHS)
# A map label is a short place or date name in lower case; a quotation in lower case
# (“‘…mutually to respect…’”) starts with a quotation mark or an ellipsis and is counted.
QUOTE_START = ("‘", "’", "'", '"', "…", "...")
MAP_MAX_WORDS = 4


def screen_items(text: str) -> list[str]:
    """The ON-SCREEN TEXT items: each runs from its “ to the ” that matches it, so a quotation nested inside an item
    stays in it. Text outside any item is ignored."""
    out, buf, depth = [], [], 0
    for ch in text:
        if ch == "“":
            if depth:
                buf.append(ch)
            depth += 1
        elif ch == "”" and depth:
            depth -= 1
            if depth:
                buf.append(ch)
            else:
                out.append("".join(buf))
                buf = []
        elif depth:
            buf.append(ch)
    return out


def _norm(t: str) -> str:
    t = re.sub(r"\[[^\]]*\]", " ", t)          # drop [direct quotation · …] tags of the narration
    # Turkish capitals: "İ".lower() is "i" + U+0307, and "ı" is lower-case "I"; fold both to "i" so that a line in
    # capitals matches the narration's spelling.
    t = t.lower().replace("\u0307", "").replace("ı", "i")
    t = re.sub(r"[^\w\s]", " ", t)
    return " ".join(t.split())


def spoken(item: str, narration: str) -> bool:
    """A line the narrator reads aloud at the same time (an on-screen quotation) is read along with the voice:
    the narration's own timing gives it its time, so it is not counted again."""
    m = CREDIT_RE.search(item)
    body = _norm(item[: m.start()] if m else item)
    return len(body.split()) >= 3 and body in _norm(narration)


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
        # The first item is the date stamp when it carries a year or a month ("C. 1932", "MID-NOVEMBER 1942");
        # an opening item without one (a scene that has no stamp of its own) is read like any other line.
        if (i == 0 and re.search(r"\d{4}|\b(?:%s)\b" % MONTHS, s.upper())) or DATE_RE.match(s.upper()):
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


def check(path: str, pace: int, hand: list | None = None) -> list[str]:
    ep = epparse.parse(path)
    flags = []
    scenes = ep["scenes"]
    for k, sc in enumerate(scenes):
        dur = sc["end"] - sc["start"]
        text = sc["text"].strip()
        if not text or text in ("—", "-"):
            continue
        items = screen_items(text)
        lines = [c for c in classify(items) if c[0] == "line" and c[2] > 0 and not spoken(c[1], sc["narr"])]
        if not lines:
            continue
        # A headline carried across the cut: its time runs from this scene's start to its fade.
        fade = None
        for ln in sc["lines"]:
            m = CARRY_RE.search(ln) if ln.startswith("TRANSITION:") else None
            if m:
                t = int(m.group(1)) * 60 + float(m.group(2))
                if t > sc["end"]:
                    fade = t
        nxt = screen_items(scenes[k + 1]["text"]) if k + 1 < len(scenes) else []
        carried = {s for _, s, _ in lines if fade is not None and s in nxt}
        extra = (fade - sc["end"]) if carried else 0.0
        if epparse.narrated(sc):
            for _, s, w in lines:
                need = w * 60.0 / pace
                avail = (fade - sc["start"]) if s in carried else dur
                if need > avail + 1e-9:
                    flags.append(f"scene {sc['n']} ({dur} s, narrated): “{s[:70]}” {w} words need {need:.1f} s")
            if len(lines) > 1 and hand is not None:
                w = sum(c[2] for c in lines)
                need = w * 60.0 / pace
                if need > dur + extra + 1e-9:
                    hand.append(f"scene {sc['n']} ({dur} s, narrated): {len(lines)} lines, {w} words together need "
                                f"{need:.1f} s — read in turn, they need their summed time inside the scene: cut "
                                f"words or add seconds, unless the VISUAL carries a line across a cut")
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
    by_hand = 0
    for n in range(1, 46):
        if only and n not in only:
            continue
        for lang in ("en", "tr"):
            p = os.path.join(ROOT, "episodes", f"ep{n:02d}.{lang}.md")
            if not os.path.exists(p):
                continue
            hand: list[str] = []
            flags = check(p, pace[lang], hand)
            total += len(flags)
            by_hand += len(hand)
            for f in flags:
                print(f"ep{n:02d}.{lang}: {f}")
            for h in hand:
                print(f"ep{n:02d}.{lang}: BY HAND {h}")
            if not flags and not hand and not quiet:
                print(f"ep{n:02d}.{lang}: ok")
    if by_hand:
        print(f"TO ANSWER BY HAND: {by_hand} narrated scene(s) whose lines together need more than the scene; "
              f"answer each in the report (words cut, seconds added, or a line carried across a cut)")
    print(f"READING-TIME CHECK: {total} line(s) or silent scene(s) too short to read" if total
          else "READING-TIME CHECK PASSED (necessary condition: each counted line fits its scene)")
    return 1 if total else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
