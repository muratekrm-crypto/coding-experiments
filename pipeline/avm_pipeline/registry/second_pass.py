"""Second OSM pass: positions for malls that are listed but not tagged shop=mall.

After the first clustering some malls known from AYD, Wikidata or Wikipedia
have no publishable position, because OSM maps them with other tags
(``landuse=retail``, ``building=commercial`` …) or not at all. This step
searches OSM names for the identifying words of those malls and stores the
candidates; the normal matcher then decides, with its usual caution, whether a
candidate is the same place.
"""

from __future__ import annotations

import json
from typing import Any

from ..fetch import PoliteClient
from ..sources import osm
from ..textnorm import fold
from ..vault import Vault
from . import match
from .acquire import SOURCES_DIR, _write
from .prepare import prepare_records

# Ordinary words, big brands and neighbourhood names: searching OSM names for
# them returns streets, residential blocks and bus routes rather than malls.
TOO_GENERIC = frozenset(
    """cadde marmara maslak merter meydan green white metro studio design altin
    terminal twins evlilik dekorasyon mobilyacilar anatolia kozyatagi haramidere
    sureyyapasa istiklal taksit carrefour carrefoursa bauhaus koctas dogus beyaz
    wedding colony piazza ritim venezia citys torun espri arissa addres center
    world outlet square istanbul park grand cocuk dunyasi kadir levent atlas pazari
    commercial passage kislik sinemasi selimpasa halic""".split()
)


# A tower, residence block or sales office next to a mall often carries the
# mall's name; it is not the mall.
NOT_THE_MALL = frozenset(
    """tower towers office ofis residence residential rezidans blok blogu sitesi satis
    projesi konutlari etap otopark giris girisi cikis cikisi hotel otel houses suites
    country hill stadi medya butik""".split()
)


def _candidate_ok(tags: dict[str, str]) -> bool:
    if set(fold(tags.get("name", "")).split()) & NOT_THE_MALL:
        return False
    if any(k in tags for k in ("highway", "public_transport", "railway", "route", "tourism", "office")):
        return False
    if tags.get("amenity") or tags.get("leisure"):
        return False
    if tags.get("landuse") in ("residential", "construction", "industrial"):
        return False
    building = tags.get("building")
    if building and building not in ("yes", "commercial", "retail", "roof"):
        return False
    if tags.get("shop") not in (None, "department_store", "yes"):
        return False
    return bool(building) or tags.get("landuse") in ("retail", "commercial") or tags.get("shop") in ("department_store", "yes")


def run() -> dict[str, Any]:
    prepared = prepare_records(include_second_pass=False)
    clusters, _, _ = match.cluster(prepared.records, prepared.overrides)
    tokens: set[str] = set()
    without_point = 0
    for cluster in clusters:
        sources = {r.source for r in cluster}
        listed = bool({"ayd", "wikipedia"} & sources) or any(
            r.source == "wikidata" and r.data.get("is_mall_class") for r in cluster
        )
        has_footprint = any(r.source == "osm" and r.data.get("has_footprint") for r in cluster)
        if not listed or has_footprint:
            continue
        without_point += 1
        for record in cluster:
            for name in record.names:
                tokens |= {t for t in match.identifying_tokens(name) if len(t) >= 5 and t not in TOO_GENERIC}
    client = PoliteClient(vault=Vault())
    objects = osm.fetch_named_objects(client, sorted(tokens), source_id="osm/second-pass-names")
    kept = [o for o in objects if _candidate_ok(o["tags"])]
    snapshot_meta = json.loads((SOURCES_DIR / "snapshot_meta.json").read_text(encoding="utf-8"))
    _write(
        SOURCES_DIR / "osm_second_pass.geojson",
        {
            "type": "FeatureCollection",
            "name": "OSM objects named like listed malls that lack a position (not tagged shop=mall)",
            "attribution": "© OpenStreetMap contributors (ODbL 1.0)",
            "osm_data_date": snapshot_meta["sources"]["osm"]["index"].get("planet_dump_date"),
            "search_tokens": sorted(tokens),
            "candidates_before_filter": len(objects),
            "features": sorted((osm.to_feature(o) for o in kept), key=lambda f: f["id"]),
        },
    )
    snapshot_meta["sources"]["osm"]["second_pass"] = {
        "clusters_without_position": without_point,
        "search_tokens": len(tokens),
        "candidates": len(objects),
        "kept": len(kept),
    }
    _write(SOURCES_DIR / "snapshot_meta.json", snapshot_meta)
    return snapshot_meta["sources"]["osm"]["second_pass"]


if __name__ == "__main__":
    print(json.dumps(run(), ensure_ascii=False, indent=1))
