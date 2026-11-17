"""Turkish Wikipedia list of İstanbul malls — a lead source only.

Per the brief, Wikipedia is never evidence on its own. Each list entry becomes
a lead that must be confirmed by another source before the registry treats the
mall as established. Text is CC BY-SA 4.0.

Only the article page under ``/wiki/`` is fetched; Wikipedia's robots.txt
disallows ``/w/`` and ``/api/`` for generic clients, so the API is not used.
"""

from __future__ import annotations

import re
from typing import Any
from urllib.parse import quote, unquote

from bs4 import BeautifulSoup

from ..fetch import PoliteClient

TITLE = "İstanbul'daki_alışveriş_merkezleri_listesi"
URL = "https://tr.wikipedia.org/wiki/" + quote(TITLE)
SOURCE_ID = "wikipedia/tr/istanbul-avm-listesi"
LICENSE = "CC BY-SA 4.0 — Vikipedi katkıda bulunanları"

STATUS_NOTES = {
    "kapatıldı": "closed",
    "kapandı": "closed",
    "yıkıldı": "demolished",
    "satıldı": "sold",
    "inşa halinde": "under_construction",
    "yapım aşamasında": "under_construction",
    "tadilat": "renovating",
}


def fetch(client: PoliteClient) -> dict[str, Any]:
    result = client.request(URL, source_id=SOURCE_ID, kind="web", license=LICENSE,
                            terms_note="Wikipedia article page; lead only")
    if result.status != 200:
        raise RuntimeError(f"Wikipedia list returned HTTP {result.status}")
    parsed = parse(result.text)
    parsed["url"] = URL
    parsed["sha256"] = result.sha256
    parsed["retrieved_at"] = result.acquisition.retrieved_at if result.acquisition else None
    return parsed


def parse(html: str) -> dict[str, Any]:
    soup = BeautifulSoup(html, "lxml")
    content = soup.select_one("#mw-content-text .mw-parser-output")
    if content is None:
        raise RuntimeError("Wikipedia page layout changed: content container not found")
    revision = re.search(r'"wgRevisionId":(\d+)', html)
    entries: list[dict[str, Any]] = []
    district = None
    for el in content.descendants:
        name = getattr(el, "name", None)
        if name == "h2":
            district = el.get_text(" ", strip=True)
        elif name == "li" and district and district != "Kaynakça":
            if el.find_parent(class_="navbox") or el.find_parent(class_="reflist") or el.find_parent("ol"):
                continue
            raw = el.get_text(" ", strip=True)
            text = re.sub(r"\[\s*\d+\s*\]", "", raw)  # footnote markers
            note = None
            status_hint = None
            paren = re.findall(r"\(([^)]*)\)", text)
            for p in paren:
                key = p.strip().lower()
                if key in STATUS_NOTES:
                    status_hint = STATUS_NOTES[key]
                    note = p.strip()
                    text = text.replace(f"({p})", "")
            text = re.sub(r"\s+", " ", text).strip()
            article = None
            for a in el.find_all("a"):
                href = a.get("href", "")
                if href.startswith("/wiki/") and ":" not in href[6:] and "redlink" not in href:
                    article = unquote(href[6:])
                    break
            if text:
                entries.append(
                    {
                        "name": text,
                        "district": district,
                        "status_hint": status_hint,
                        "note": note,
                        "article": article,
                        "raw": raw,
                    }
                )
    return {"revision_id": int(revision.group(1)) if revision else None, "entries": entries}
