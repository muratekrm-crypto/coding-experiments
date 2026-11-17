"""SPARQL access to the public QLever endpoints (University of Freiburg).

Why QLever rather than Overpass or a PBF extract: from the build environment
Overpass and Geofabrik reset the connection, and download.openstreetmap.fr
publishes ``robots.txt: Disallow: /``. QLever serves the same OpenStreetMap
planet data (converted with osm2rdf) and a Wikidata copy through a documented
query API. See DECISIONS.md D-003/D-004.

The OSM index is rebuilt from a planet dump, so it lags live OSM; the dump date
is read from the endpoint and stored with every result.
"""

from __future__ import annotations

import json
import re
import time
from typing import Any

from ..fetch import PoliteClient

OSM_ENDPOINT = "https://qlever.dev/api/osm-planet"
WIKIDATA_ENDPOINT = "https://qlever.dev/api/wikidata"

OSM_LICENSE = "ODbL 1.0 — © OpenStreetMap contributors"
WIKIDATA_LICENSE = "CC0 1.0 — Wikidata"


def sparql(
    client: PoliteClient,
    endpoint: str,
    query: str,
    *,
    source_id: str,
    license: str,
    extra: dict[str, Any] | None = None,
) -> list[dict[str, Any]]:
    """Run a SELECT query and return simplified bindings (var -> value)."""
    payload = None
    last_error = ""
    for attempt, backoff in enumerate((0, 5, 20)):
        if backoff:
            time.sleep(backoff)
        result = client.request(
            endpoint,
            source_id=source_id,
            kind="api",
            method="POST",
            data={"query": query},
            headers={"Accept": "application/sparql-results+json"},
            license=license,
            terms_note="QLever public SPARQL endpoint (qlever.dev), University of Freiburg",
            min_interval_s=1.0,
            extra={"query": re.sub(r"\s+", " ", query).strip(), "attempt": attempt + 1, **(extra or {})},
        )
        if result.status == 200:
            try:
                payload = json.loads(result.content)
                break
            except json.JSONDecodeError:
                last_error = "response was not JSON"
        else:
            last_error = f"HTTP {result.status}: {result.text[:300]}"
            if 400 <= result.status < 500 and result.status != 429:
                break  # a malformed query will not improve on retry
    if payload is None:
        raise RuntimeError(f"SPARQL {source_id} failed: {last_error}")
    rows = []
    for binding in payload["results"]["bindings"]:
        rows.append({var: cell.get("value") for var, cell in binding.items()})
    return rows


def index_description(client: PoliteClient, endpoint: str, source_id: str) -> dict[str, Any]:
    """Describe the index behind an endpoint (for OSM: which planet dump it was built from)."""
    stats: dict[str, Any] | None = None
    for backoff in (0, 5, 20):
        if backoff:
            time.sleep(backoff)
        result = client.request(
            endpoint + "?cmd=stats",
            source_id=source_id,
            kind="api",
            license=None,
            terms_note="QLever index statistics",
            min_interval_s=1.0,
        )
        try:
            stats = json.loads(result.content)
            break
        except json.JSONDecodeError:
            continue
    if stats is None:
        return {"name_index": None, "error": "index statistics unavailable"}
    name = stats.get("name-index", "")
    info: dict[str, Any] = {"name_index": name}
    match = re.search(r"planet-(\d{2})(\d{2})(\d{2})\.osm\.pbf", name)
    if match:
        yy, mm, dd = match.groups()
        info["planet_dump_date"] = f"20{yy}-{mm}-{dd}"
    return info
