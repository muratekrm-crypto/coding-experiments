"""Turkish-aware text normalisation.

Turkish has four distinct letters where English has two: dotted ``İ/i`` and
dotless ``I/ı``. ``str.lower()`` maps ``I`` to ``i`` and ``İ`` to ``i`` plus a
combining dot, both wrong for Turkish, so casing is done explicitly here.

Three levels are provided:

* :func:`tr_lower` / :func:`tr_upper` — correct Turkish casing, nothing else;
* :func:`fold` — a comparison key that ignores case, diacritics and
  punctuation and treats ``&`` as ``ve``. Used for search and matching only;
  it is never shown to a user and never replaces a stored name;
* :func:`core_tokens` / :func:`compact_key` — ``fold`` minus generic words
  such as "AVM" or "Alışveriş Merkezi", for matching the same mall across
  sources that name it differently.

Brand names are never translated or altered: these functions produce keys, and
the original string is always what gets stored and displayed.

The same rules are implemented in TypeScript for the app's search
(``packages/core/src/text/turkish.ts``); both are tested against
``data/testvectors/turkish_normalization.json``.
"""

from __future__ import annotations

import re
import unicodedata

_LOWER_MAP = str.maketrans({"I": "ı", "İ": "i"})
_UPPER_MAP = str.maketrans({"i": "İ", "ı": "I"})

# Letters folded to their base form for comparison keys.
_FOLD_MAP = str.maketrans(
    {
        "ı": "i",
        "ş": "s",
        "ğ": "g",
        "ü": "u",
        "ö": "o",
        "ç": "c",
        "â": "a",
        "î": "i",
        "û": "u",
        "ê": "e",
        "ô": "o",
    }
)

_APOSTROPHES = "'’‘`´ʼ"

# Words that describe "a shopping centre" rather than naming one.
GENERIC_TOKENS = frozenset(
    {
        "avm",
        "avym",
        "alisveris",
        "merkezi",
        "yasam",
        "eglence",
        "ve",
        "shopping",
        "center",
        "centre",
        "mall",
        "the",
    }
)

# Words common to many malls: a match that rests only on these is not a match.
WEAK_TOKENS = frozenset(
    {
        "istanbul",
        "park",
        "city",
        "plaza",
        "outlet",
        "carsi",
        "carsisi",
        "marina",
        "forum",
        "mega",
        "life",
        "world",
        "port",
        "point",
        "garden",
        "square",
        "tower",
        "towers",
        "merkez",
        "pasaj",
        "pasaji",
        "is",
        "hani",
        "han",
        "premium",
        "power",
        "of",
        "residence",
        "rezidans",
        "anadolu",
        "avrupa",
    }
)


def tr_lower(text: str) -> str:
    """Lower-case with Turkish rules: I→ı, İ→i."""
    return text.translate(_LOWER_MAP).lower().replace("̇", "")


def tr_upper(text: str) -> str:
    """Upper-case with Turkish rules: i→İ, ı→I."""
    return text.translate(_UPPER_MAP).upper()


def fold(text: str) -> str:
    """Case-, diacritic- and punctuation-insensitive comparison key."""
    if not text:
        return ""
    s = unicodedata.normalize("NFC", text)
    s = tr_lower(s)
    for ch in _APOSTROPHES:
        s = s.replace(ch, "")
    s = s.replace("&", " ve ")
    s = s.translate(_FOLD_MAP)
    # Remove any remaining diacritics (é, ñ, …) without touching base letters.
    s = "".join(c for c in unicodedata.normalize("NFKD", s) if not unicodedata.combining(c))
    s = re.sub(r"[^a-z0-9]+", " ", s)
    return re.sub(r"\s+", " ", s).strip()


def tokens(text: str) -> list[str]:
    return fold(text).split()


def core_tokens(text: str) -> list[str]:
    """Tokens of ``fold(text)`` without generic shopping-centre words.

    If nothing would remain (a mall literally called "AVM"), the full token
    list is returned so the name is not reduced to an empty key.
    """
    all_tokens = _merge_initialisms(tokens(text))
    core = [t for t in all_tokens if t not in GENERIC_TOKENS]
    return core or all_tokens


def _merge_initialisms(toks: list[str]) -> list[str]:
    """Join runs of single letters: "a v m" (from "A.V.M.") -> "avm"."""
    out: list[str] = []
    run: list[str] = []
    for tok in toks:
        if len(tok) == 1 and tok.isalpha():
            run.append(tok)
            continue
        if run:
            out.append("".join(run))
            run = []
        out.append(tok)
    if run:
        out.append("".join(run))
    return out


def core_key(text: str) -> str:
    return " ".join(core_tokens(text))


def compact_key(text: str) -> str:
    """Core tokens joined without spaces: "İstinye Park" and "İstinyePark" agree."""
    return "".join(core_tokens(text))


def strong_tokens(text: str) -> set[str]:
    """Core tokens that actually identify a place (not 'park', 'city', 'istanbul' …)."""
    return {t for t in core_tokens(text) if t not in WEAK_TOKENS and len(t) > 1}
