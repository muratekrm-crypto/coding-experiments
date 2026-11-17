"""AYD (Alışveriş Merkezleri ve Yatırımcıları Derneği) directory of operating malls.

The page https://ayd.org.tr/alisveris-merkezleri embeds the whole directory as
a JavaScript array. AYD states it compiled the list from malls "in operation"
and that names, details or locations may contain errors, so every value taken
from it is a lead to confirm against the mall's own website.

Two deliberate restrictions:

* The coordinates in the directory are plotted on a Google map and may come
  from Google's geocoder. They are never written to the registry; they are used
  only as a tie-breaker when matching an AYD entry to an OSM/Wikidata record.
  Registry coordinates always come from OSM or Wikidata. (DECISIONS.md D-006)
* Phone numbers and e-mail addresses are not copied.
"""

from __future__ import annotations

import json
import re
from typing import Any

from ..fetch import PoliteClient

URL = "https://ayd.org.tr/alisveris-merkezleri"
SOURCE_ID = "ayd/alisveris-merkezleri"
TERMS_NOTE = (
    "© AYD. No robots.txt (404) and no terms-of-use page found on 2026-11-17. "
    "Used as a cross-reference; written permission should be requested before "
    "any AYD-derived value is published."
)


def fetch_raw(client: PoliteClient) -> tuple[list[dict[str, Any]], dict[str, Any]]:
    result = client.request(URL, source_id=SOURCE_ID, kind="web", license="© AYD — all rights reserved", terms_note=TERMS_NOTE)
    if result.status != 200:
        raise RuntimeError(f"AYD page returned HTTP {result.status}")
    return parse(result.text), {"sha256": result.sha256, "retrieved_at": result.acquisition.retrieved_at if result.acquisition else None}


def parse(html: str) -> list[dict[str, Any]]:
    match = re.search(r"var\s+jsonAvms\s*=\s*(\[.*?\]);", html, flags=re.S)
    if not match:
        raise RuntimeError("AYD page layout changed: 'jsonAvms' array not found")
    return json.loads(match.group(1))


def _clean(value: Any) -> str | None:
    text = re.sub(r"\s+", " ", str(value or "")).strip(" ,")
    return text or None


def istanbul_records(raw: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """Public fields for İstanbul entries (no contact data, no coordinates)."""
    out = []
    for row in raw:
        if _clean(row.get("city")) != "İSTANBUL":
            continue
        address = " ".join(p for p in (_clean(row.get("address1")), _clean(row.get("address2"))) if p) or None
        year = _clean(row.get("startYear"))
        out.append(
            {
                "ayd_id": row["Id"],
                "name": _clean(row.get("avmName")),
                "district": _clean(row.get("country")),  # the field is named "country" but holds the ilçe
                "start_year": int(year) if year and year.isdigit() else None,
                "website": _clean(row.get("webAdress")),
                "address": address,
                "postcode": _clean(row.get("postCode")),
            }
        )
    return out


def istanbul_match_points(raw: list[dict[str, Any]]) -> dict[int, tuple[float, float]]:
    """AYD id -> (lon, lat). For matching only; never exported (see module docstring)."""
    points: dict[int, tuple[float, float]] = {}
    for row in raw:
        if _clean(row.get("city")) != "İSTANBUL":
            continue
        try:
            lat, lon = float(row["ltd"]), float(row["lng"])
        except (KeyError, TypeError, ValueError):
            continue
        if 40.5 < lat < 41.8 and 27.5 < lon < 30.2:
            points[row["Id"]] = (lon, lat)
    return points
