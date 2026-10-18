#!/usr/bin/env python3
"""Spell out dates, numbers and abbreviations in English narration text.

TTS front ends read digits inconsistently. espeak-ng (used by Kokoro, Piper,
Kitten and Matcha for out-of-lexicon words) says "1939" as "nineteen hundred
thirty-nine", and some models skip or garble ordinals and abbreviations. Running
the text through normalize() first gives every engine plain words.

    >>> normalize("On 6 June 1944, more than 156,000 troops landed.")
    'On the sixth of June, nineteen forty-four, more than one hundred and fifty-six thousand troops landed.'
"""

from __future__ import annotations

import re
import sys

from num2words import num2words

MONTHS = ("January|February|March|April|May|June|July|August|September|"
          "October|November|December")

ABBREVIATIONS = [
    (r"\bGen\.", "General"), (r"\bAdm\.", "Admiral"), (r"\bLt\.", "Lieutenant"),
    (r"\bCol\.", "Colonel"), (r"\bCapt\.", "Captain"), (r"\bMaj\.", "Major"),
    (r"\bSgt\.", "Sergeant"), (r"\bCpl\.", "Corporal"), (r"\bPvt\.", "Private"),
    (r"\bPres\.", "President"), (r"\bDr\.", "Doctor"), (r"\bMt\.", "Mount"),
    (r"\bNo\.(?=\s*\d)", "Number"), (r"\bapprox\.", "approximately"),
    (r"\bWWII\b|\bWW2\b", "World War Two"), (r"\bWWI\b|\bWW1\b", "World War One"),
    (r"\bV-E Day\b", "V E Day"), (r"\bV-J Day\b", "V J Day"),
    (r"\bU\.S\.S\.R\.", "U S S R"), (r"\bU\.S\.A\.", "U S A"),
    (r"\bU\.S\.", "U S"), (r"\bU\.K\.", "U K"),
    (r"\bkm\b", "kilometres"), (r"\bmph\b", "miles per hour"),
]


def year(n: int) -> str:
    return num2words(n, to="year")


def ordinal(n: int) -> str:
    return num2words(n, to="ordinal")


def cardinal(text: str) -> str:
    return num2words(int(text.replace(",", "")))


def decade(n: int) -> str:
    words = year(n)
    return words[:-1] + "ies" if words.endswith("y") else words + "s"


def normalize(text: str) -> str:
    for pattern, repl in ABBREVIATIONS:
        text = re.sub(pattern, repl, text)
    text = re.sub(r"\s+[–—]\s+", ", ", text)
    # 6 June 1944 -> the sixth of June, nineteen forty-four
    text = re.sub(rf"\b(\d{{1,2}})(?:st|nd|rd|th)? ({MONTHS}),? (\d{{4}})\b",
                  lambda m: f"the {ordinal(int(m[1]))} of {m[2]}, {year(int(m[3]))}", text)
    # December 7th, 1941 -> December seventh, nineteen forty-one
    text = re.sub(rf"\b({MONTHS}) (\d{{1,2}})(?:st|nd|rd|th)?,? (\d{{4}})\b",
                  lambda m: f"{m[1]} {ordinal(int(m[2]))}, {year(int(m[3]))}", text)
    text = re.sub(rf"\b(\d{{1,2}})(?:st|nd|rd|th)? ({MONTHS})\b",
                  lambda m: f"the {ordinal(int(m[1]))} of {m[2]}", text)
    text = re.sub(rf"\b({MONTHS}) (\d{{1,2}})(?:st|nd|rd|th)?\b(?!,? \d)",
                  lambda m: f"{m[1]} {ordinal(int(m[2]))}", text)
    # 1939-1945 -> nineteen thirty-nine to nineteen forty-five
    text = re.sub(r"\b(1\d{3}|20\d{2})\s*[–-]\s*(1\d{3}|20\d{2})\b",
                  lambda m: f"{year(int(m[1]))} to {year(int(m[2]))}", text)
    text = re.sub(r"\b(1\d{3}|20\d{2})s\b", lambda m: decade(int(m[1])), text)
    text = re.sub(r"\b(\d+(?:\.\d+)?)\s?%", lambda m: f"{num2words(float(m[1]) if '.' in m[1] else int(m[1]))} percent", text)
    # and 9th -> and ninth (ordinals after a month word were handled above)
    text = re.sub(r"\b(\d+)(?:st|nd|rd|th)\b", lambda m: ordinal(int(m[1])), text)
    text = re.sub(r"\b\d{1,3}(?:,\d{3})+\b", lambda m: cardinal(m[0]), text)
    text = re.sub(r"\b\d+\.\d+\b", lambda m: num2words(float(m[0])), text)
    # bare four-digit numbers read as years (1500 men -> fifteen hundred men)
    text = re.sub(r"\b(1\d{3}|20\d{2})\b", lambda m: year(int(m[1])), text)
    text = re.sub(r"\b\d+\b", lambda m: cardinal(m[0]), text)
    return text


if __name__ == "__main__":
    print(normalize(sys.stdin.read() if len(sys.argv) < 2 else " ".join(sys.argv[1:])))
