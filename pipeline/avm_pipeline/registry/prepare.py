"""Load every source snapshot and prepare the records for matching."""

from __future__ import annotations

import json
from collections import Counter
from dataclasses import dataclass, field
from typing import Any

from shapely.geometry import shape

from ..textnorm import compact_key
from ..vault import REPO_ROOT
from . import match, records as rec
from .districts import Districts, districts

OVERRIDES_PATH = REPO_ROOT / "data" / "registry" / "overrides.json"


@dataclass
class Prepared:
    records: list[rec.SourceRecord]
    districts: Districts
    overrides: dict[str, Any]
    osm_data_date: str | None
    dropped_outside_province: list[rec.SourceRecord] = field(default_factory=list)


def load_overrides() -> dict[str, Any]:
    if OVERRIDES_PATH.exists():
        return json.loads(OVERRIDES_PATH.read_text(encoding="utf-8"))
    return {"merge": [], "keep_separate": []}


def load_second_pass() -> list[rec.SourceRecord]:
    path = rec.SOURCES_DIR / "osm_second_pass.geojson"
    if not path.exists():
        return []
    fc = json.loads(path.read_text(encoding="utf-8"))
    out = []
    for feat in fc["features"]:
        props = feat["properties"]
        tags = props["tags"]
        geom = shape(feat["geometry"])
        area_m2 = None
        if geom.geom_type in ("Polygon", "MultiPolygon"):
            area_m2 = round(geom.area * (111_320 * 0.7547) * 110_574)
        names = rec._dedupe([tags.get("name"), tags.get("official_name"), tags.get("alt_name"), tags.get("name:en")])
        out.append(
            rec.SourceRecord(
                source="osm",
                ref=props["osm"],
                names=names,
                point=tuple(props["point"]),
                match_point=tuple(props["point"]),
                district_claim=tags.get("addr:district"),
                websites=rec._dedupe([tags.get("website"), tags.get("contact:website")]),
                data={
                    "tags": tags,
                    "geometry_type": props["geometry_type"],
                    "has_footprint": props["geometry_type"] in ("Polygon", "MultiPolygon"),
                    "footprint_area_m2": area_m2,
                    "osm_timestamp": props.get("osm_timestamp"),
                    "indoor_signals": {},
                    "wikidata": tags.get("wikidata"),
                    "second_pass": True,
                },
            )
        )
    return out


def prepare_records(include_second_pass: bool = True) -> Prepared:
    d = districts()
    match.register_place_names(d.names)
    osm_records, meta = rec.load_osm()
    known = {r.ref for r in osm_records}
    if include_second_pass:
        osm_records += [r for r in load_second_pass() if r.ref not in known]
    wikidata_records = rec.load_wikidata()
    ayd_records = rec.load_ayd()
    wikipedia_records = rec.load_wikipedia()

    for r in osm_records + wikidata_records:
        if r.point:
            r.district = d.locate(*r.point)
    # A Wikidata item whose coordinates fall outside the province boundary is
    # not an İstanbul mall, whatever its "located in" chain says.
    outside = [r for r in wikidata_records if r.point and not r.district]
    wikidata_records = [r for r in wikidata_records if not (r.point and not r.district)]

    for r in osm_records + wikidata_records + ayd_records + wikipedia_records:
        r.data["district_claim_canonical"] = d.canonical(r.district_claim)

    # Names carried by three or more OSM objects are chain stores tagged
    # shop=mall by mistake, not malls; they are matched only by explicit link.
    first_pass = [r for r in osm_records if not r.data.get("second_pass")]
    counts = Counter(compact_key(r.primary_name) for r in first_pass if r.primary_name)
    for r in first_pass:
        if r.primary_name and counts[compact_key(r.primary_name)] >= 3:
            r.data["fuzzy_excluded"] = True
            r.data["repeated_name_count"] = counts[compact_key(r.primary_name)]
    for r in wikidata_records:
        if not r.data["is_mall_class"]:
            r.data["fuzzy_excluded"] = True

    return Prepared(
        records=osm_records + wikidata_records + ayd_records + wikipedia_records,
        districts=d,
        overrides=load_overrides(),
        osm_data_date=meta.get("osm_data_date"),
        dropped_outside_province=outside,
    )
