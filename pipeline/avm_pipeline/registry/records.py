"""Load source snapshots into uniform records for matching."""

from __future__ import annotations

import json
import re
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any
from urllib.parse import urlsplit

from shapely.geometry import shape

from ..sources.wikidata import parse_point
from ..textnorm import fold
from ..vault import REPO_ROOT

SOURCES_DIR = REPO_ROOT / "data" / "registry" / "sources"
PRIVATE_DIR = REPO_ROOT / "data" / "vault" / "derived"

# Hosts that are not a mall's own website (social profiles, operator portals,
# aggregator pages). A shared host of this kind is not evidence of identity.
NON_OFFICIAL_HOSTS = (
    "facebook.com",
    "instagram.com",
    "twitter.com",
    "x.com",
    "youtube.com",
    "linkedin.com",
    "wikipedia.org",
    "google.com",
    "goo.gl",
    "foursquare.com",
    "tripadvisor.com",
    "yandex.com",
)

MALL_CLASSES = {"shopping center", "shopping mall", "outlet mall", "strip mall", "retail park"}


@dataclass
class SourceRecord:
    source: str  # osm | wikidata | ayd | wikipedia
    ref: str  # way/123 | Q123 | ayd:3374 | wikipedia:<district>/<name>
    names: list[str]
    point: tuple[float, float] | None = None  # publishable (lon, lat)
    match_point: tuple[float, float] | None = None  # for matching only
    district_claim: str | None = None  # what the source itself says
    district: str | None = None  # from point-in-polygon, filled later
    websites: list[str] = field(default_factory=list)
    data: dict[str, Any] = field(default_factory=dict)

    @property
    def primary_name(self) -> str | None:
        return self.names[0] if self.names else None

    @property
    def any_point(self) -> tuple[float, float] | None:
        return self.point or self.match_point


def site_key(url: str | None) -> str | None:
    """Host without ``www.`` — or None for hosts that are not a mall's own site."""
    if not url:
        return None
    candidate = url.strip()
    if not re.match(r"^[a-z]+://", candidate, flags=re.I):
        candidate = "http://" + candidate
    try:
        host = urlsplit(candidate).netloc.lower()
    except ValueError:
        return None
    host = host.split("@")[-1].split(":")[0]
    if host.startswith("www."):
        host = host[4:]
    if not host or "." not in host:
        return None
    if any(host == h or host.endswith("." + h) for h in NON_OFFICIAL_HOSTS):
        return None
    return host


def _dedupe(values: list[str | None]) -> list[str]:
    out: list[str] = []
    for v in values:
        if v and v.strip() and v.strip() not in out:
            out.append(v.strip())
    return out


def load_osm() -> tuple[list[SourceRecord], dict[str, Any]]:
    fc = json.loads((SOURCES_DIR / "osm_malls.geojson").read_text(encoding="utf-8"))
    records = []
    for feat in fc["features"]:
        props = feat["properties"]
        tags = props["tags"]
        names = _dedupe(
            [
                tags.get("name"),
                tags.get("name:tr"),
                tags.get("official_name"),
                tags.get("alt_name"),
                tags.get("short_name"),
                tags.get("name:en"),
                tags.get("old_name"),
            ]
        )
        geom = shape(feat["geometry"])
        area_m2 = None
        if geom.geom_type in ("Polygon", "MultiPolygon"):
            # Rough footprint area for triage only (equirectangular at 41°N).
            area_m2 = round(geom.area * (111_320 * 0.7547) * 110_574)
        records.append(
            SourceRecord(
                source="osm",
                ref=props["osm"],
                names=names,
                point=tuple(props["point"]),
                match_point=tuple(props["point"]),
                district_claim=tags.get("addr:district") or tags.get("addr:suburb"),
                websites=_dedupe([tags.get("website"), tags.get("contact:website"), tags.get("url")]),
                data={
                    "tags": tags,
                    "geometry_type": props["geometry_type"],
                    "has_footprint": props["geometry_type"] in ("Polygon", "MultiPolygon"),
                    "footprint_area_m2": area_m2,
                    "osm_timestamp": props.get("osm_timestamp"),
                    "indoor_signals": props.get("indoor_signals") or {},
                    "wikidata": tags.get("wikidata"),
                },
            )
        )
    return records, {"osm_data_date": fc.get("osm_data_date")}


def load_wikidata() -> list[SourceRecord]:
    payload = json.loads((SOURCES_DIR / "wikidata_items.json").read_text(encoding="utf-8"))
    records = []
    for item in payload["items"]:
        names = _dedupe(
            [item.get("label_tr"), *item.get("official_name", []), item.get("label_en"),
             *item.get("aliases_tr", []), *item.get("aliases_en", [])]
        )
        point = None
        for wkt in item.get("coordinates", []):
            point = parse_point(wkt)
            if point:
                break
        classes = [c.get("label_en") for c in item.get("instance_of", []) if c.get("label_en")]
        admin = [a.get("label_tr") or a.get("label_en") for a in item.get("located_in", [])]
        records.append(
            SourceRecord(
                source="wikidata",
                ref=item["qid"],
                names=names,
                point=point,
                match_point=point,
                district_claim=next((a for a in admin if a), None),
                websites=_dedupe(item.get("official_website", [])),
                data={
                    "classes": classes,
                    "is_mall_class": bool(set(classes) & MALL_CLASSES),
                    "item": item,
                    "osm_links": [f"relation/{v}" for v in item.get("osm_relation_id", [])]
                    + [f"way/{v}" for v in item.get("osm_way_id", [])]
                    + [f"node/{v}" for v in item.get("osm_node_id", [])],
                },
            )
        )
    return records


def load_ayd() -> list[SourceRecord]:
    payload = json.loads((SOURCES_DIR / "ayd_istanbul.json").read_text(encoding="utf-8"))
    points: dict[str, list[float]] = {}
    private = PRIVATE_DIR / "ayd_match_points.json"
    if private.exists():
        points = json.loads(private.read_text(encoding="utf-8"))
    records = []
    for row in payload["records"]:
        # "VENERIS AVM / (TAKSIT CENTER)" -> main name plus the alias AYD gives in brackets.
        raw_name = row["name"] or ""
        alias = re.findall(r"\(([^)]+)\)", raw_name)
        main = re.sub(r"\s*/?\s*\([^)]*\)", "", raw_name).strip(" /")
        match_point = points.get(str(row["ayd_id"]))
        records.append(
            SourceRecord(
                source="ayd",
                ref=f"ayd:{row['ayd_id']}",
                names=_dedupe([main, raw_name if raw_name != main else None, *alias]),
                point=None,
                match_point=tuple(match_point) if match_point else None,
                district_claim=row.get("district"),
                websites=_dedupe([row.get("website")]),
                data={"row": row, "display_name": raw_name},
            )
        )
    return records


def wikipedia_refs(entries: list[dict[str, Any]]) -> list[str]:
    """One stable reference per list entry: ``wikipedia:<district>/<name>``.

    The reference is built from what the entry says, never from its position:
    the list is edited all the time, and a position-based reference silently
    starts to mean a different mall as soon as someone inserts a line above
    it (this happened between the 2026-11-17 and 2026-11-30 revisions, and
    moved three reviewed decisions onto the wrong malls). Two entries with the
    same district and name get ``~2``, ``~3`` … in list order.
    """
    seen: dict[str, int] = {}
    refs = []
    for entry in entries:
        district = "-".join(fold(entry.get("district") or "").split()) or "unknown"
        name = "-".join(fold(entry.get("name") or "").split()) or "unnamed"
        key = f"wikipedia:{district}/{name}"
        seen[key] = seen.get(key, 0) + 1
        refs.append(key if seen[key] == 1 else f"{key}~{seen[key]}")
    return refs


def load_wikipedia() -> list[SourceRecord]:
    payload = json.loads((SOURCES_DIR / "wikipedia_leads.json").read_text(encoding="utf-8"))
    records = []
    for ref, entry in zip(wikipedia_refs(payload["entries"]), payload["entries"]):
        alias = re.findall(r"\(([^)]+)\)", entry["name"])
        main = re.sub(r"\s*\([^)]*\)", "", entry["name"]).strip()
        records.append(
            SourceRecord(
                source="wikipedia",
                ref=ref,
                names=_dedupe([main, *alias]),
                district_claim=entry["district"],
                data={"entry": entry, "source_url": payload["source"], "revision_id": payload["revision_id"]},
            )
        )
    return records
