"""Shared text normalisation for the verbatim checks.

A passage or quotation counts as present in a saved source when it appears
word for word, apart from line breaks, spacing and the style of the quotation
marks (brief, 3.3).  Nothing else is forgiven: not case, not punctuation,
not a changed or missing word.
"""
import os
import re
import unicodedata

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
SRC = os.path.join(ROOT, "_sources")

_QUOTES = {
    "‘": "'", "’": "'", "‚": "'", "‛": "'", "′": "'", "ʼ": "'", "`": "'", "´": "'",
    "“": '"', "”": '"', "„": '"', "‟": '"', "″": '"', "«": '"', "»": '"',
    "‹": "'", "›": "'",
}


def norm(s: str) -> str:
    s = unicodedata.normalize("NFC", s)
    s = s.replace("­", "").replace("​", "").replace("﻿", "")
    s = "".join(_QUOTES.get(ch, ch) for ch in s)
    s = re.sub(r"[\s     ]+", " ", s)
    return s.strip()


def dehyphenate(raw: str) -> str:
    """Join words split across lines by a hyphen in PDF text (Ger-\\nmany)."""
    return re.sub(r"(\w)-\s*\n\s*(\w)", r"\1\2", raw)


_cache: dict[str, tuple[str, str]] = {}


def source_text(slug: str):
    """Return (normalised, normalised-dehyphenated) text of a saved source, or None."""
    if slug in _cache:
        return _cache[slug]
    p = os.path.join(SRC, slug, "text.txt")
    if not os.path.exists(p):
        return None
    raw = open(p, encoding="utf-8", errors="replace").read()
    val = (norm(raw), norm(dehyphenate(raw)))
    _cache[slug] = val
    return val


def split_ellipsis(q: str) -> list[str]:
    """A quotation shortened with … is checked as its parts, in order."""
    parts = re.split(r"\s*(?:…|\.\.\.|\[…\]|\[\.\.\.\])\s*", q)
    return [p for p in (norm(x) for x in parts) if p]


def find_in_order(parts: list[str], hay: str) -> bool:
    pos = 0
    for part in parts:
        i = hay.find(part, pos)
        if i < 0:
            return False
        pos = i + len(part)
    return True


def passage_in_source(passage: str, slug: str, allow_ellipsis: bool = True):
    """True/False, or None when the source text is not saved locally."""
    st = source_text(slug)
    if st is None:
        return None
    parts = split_ellipsis(passage) if allow_ellipsis else [norm(passage)]
    if not parts:
        return False
    return any(find_in_order(parts, hay) for hay in st)
