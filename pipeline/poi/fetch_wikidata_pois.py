#!/usr/bin/env python3
"""Resolve the POI seed list against Wikidata and emit a provenance-stamped POI file.

Coordinates are NEVER typed in by hand: every position comes from Wikidata (P625, CC0).
These positions are for map/teleport convenience only. They are NOT survey-grade and
NOT AIP data; see docs/DATA_SOURCES.md (DS-001).

Usage:
    python3 pipeline/poi/fetch_wikidata_pois.py \
        --seed pipeline/poi/poi_seed.csv --out data/poi/istanbul_pois.json
"""
from __future__ import annotations

import argparse
import csv
import datetime as dt
import json
import sys
import urllib.parse
import urllib.request

SPARQL_ENDPOINT = "https://query.wikidata.org/sparql"
USER_AGENT = "geo-poi-pipeline/0.1 (research prototype)"

# Search window: Istanbul Province plus margin (degrees, WGS84). Used only to
# disambiguate same-named items elsewhere in the world, not as a data value.
BBOX = {"lat_min": 40.70, "lat_max": 41.70, "lon_min": 27.90, "lon_max": 30.00}


def build_query(labels: list[tuple[str, str]]) -> str:
    values = " ".join(
        '"%s"@%s' % (label.replace('"', '\\"'), lang) for label, lang in labels
    )
    return f"""
SELECT ?item ?label ?lat ?lon ?elev ?icao WHERE {{
  VALUES ?label {{ {values} }}
  {{ ?item rdfs:label ?label }} UNION {{ ?item skos:altLabel ?label }}
  ?item p:P625/psv:P625 ?node .
  ?node wikibase:geoLatitude ?lat ; wikibase:geoLongitude ?lon ;
        wikibase:geoGlobe wd:Q2 .
  OPTIONAL {{ ?item wdt:P2044 ?elev }}
  OPTIONAL {{ ?item wdt:P239 ?icao }}
  FILTER(?lat > {BBOX['lat_min']} && ?lat < {BBOX['lat_max']} &&
         ?lon > {BBOX['lon_min']} && ?lon < {BBOX['lon_max']})
}}"""


def run_query(query: str) -> list[dict]:
    url = SPARQL_ENDPOINT + "?" + urllib.parse.urlencode({"query": query, "format": "json"})
    req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
    with urllib.request.urlopen(req, timeout=90) as resp:
        return json.load(resp)["results"]["bindings"]


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--seed", required=True)
    ap.add_argument("--out", required=True)
    args = ap.parse_args()

    with open(args.seed, newline="", encoding="utf-8") as fh:
        seed = list(csv.DictReader(fh))

    rows = run_query(build_query([(s["label"], s["lang"]) for s in seed]))
    by_label: dict[str, dict[str, dict]] = {}
    for r in rows:
        qid = r["item"]["value"].rsplit("/", 1)[1]
        by_label.setdefault(r["label"]["value"], {})[qid] = r

    pois, unresolved, ambiguous = [], [], []
    for s in seed:
        hits = by_label.get(s["label"], {})
        if not hits:
            unresolved.append(s["id"])
            continue
        if len(hits) > 1:
            # Never guess between candidates: report and skip.
            ambiguous.append({"id": s["id"], "candidates": sorted(hits)})
            continue
        qid, r = next(iter(hits.items()))
        pois.append(
            {
                "id": s["id"],
                "name": s["label"],
                "tier": s["tier"],
                "category": s["category"],
                "lat_deg": float(r["lat"]["value"]),
                "lon_deg": float(r["lon"]["value"]),
                "icao": r.get("icao", {}).get("value"),
                "source": {"dataset": "DS-001", "wikidata_qid": qid},
            }
        )

    out = {
        "schema": "istanbul-skies/poi/v1",
        "generated_utc": dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "provenance": {
            "dataset": "DS-001",
            "source": "Wikidata (P625 coordinate location)",
            "license": "CC0 1.0",
            "accuracy": "unspecified, typically 1-100 m; NOT survey-grade, NOT AIP",
            "use": "map markers and teleport targets only",
        },
        "pois": pois,
        "unresolved": unresolved,
        "ambiguous": ambiguous,
    }
    with open(args.out, "w", encoding="utf-8") as fh:
        json.dump(out, fh, ensure_ascii=False, indent=2)
        fh.write("\n")

    print(f"resolved={len(pois)} unresolved={unresolved} ambiguous={ambiguous}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
