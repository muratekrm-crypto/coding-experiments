"""Write the fictional Demo AVM as an IMDF 1.0.0 archive plus sidecars.

Output (``data/demo-avm/``):

* ``imdf/*.geojson`` + ``imdf/manifest.json`` — the IMDF archive;
* ``provenance.json`` — one record per feature id (source, retrieval date,
  method, verifier, confidence, last-verified date). For this venue every
  record says the same honest thing: synthetic sample, never surveyed;
* ``extension.json`` — what IMDF has no place for: the mall's own floor
  labels and plan status, unit numbers, gate labels and hours, parking zones,
  lift attributes, escalator direction status, unmatched directory entries.

Coordinates are WGS84. The venue is placed in the Sea of Marmara, away from
any land, so that it cannot be mistaken for a building that exists
(DECISIONS.md D-010).
"""

from __future__ import annotations

import json
import math
import uuid
from pathlib import Path
from typing import Any

import numpy as np
import shapely
from pyproj import Transformer
from shapely.geometry import MultiPolygon, Point, mapping
from shapely.geometry.base import BaseGeometry
from shapely.geometry.polygon import orient

from ..vault import REPO_ROOT
from .geometry import largest, union
from .layout import (
    FORECOURT,
    LEVELS,
    LEVELS_WITHOUT_PLAN,
    MALL_HOURS,
    PARKING_OUTLINE,
    RETAIL_OUTLINE,
    Venue,
    build,
)

OUT_DIR = REPO_ROOT / "data" / "demo-avm"
NAMESPACE = uuid.UUID("6f1d3c1e-7d0a-4a55-9a53-0c5d1e0a2f10")

# Fictional position: open water in the Sea of Marmara.
ANCHOR_LON, ANCHOR_LAT = 28.9000, 40.8000
ROTATION_DEG = 17.0  # the building is not aligned with north
GENERATED = "2026-11-17T00:00:00"
DATASET_VERSION = "demo-0.1.0"

_PROJ = Transformer.from_crs(
    f"+proj=aeqd +lat_0={ANCHOR_LAT} +lon_0={ANCHOR_LON} +datum=WGS84 +units=m +no_defs", "EPSG:4326", always_xy=True
)


def fid(key: str) -> str:
    """Stable feature id: the same key always gives the same UUID, so diffs stay small."""
    return str(uuid.uuid5(NAMESPACE, key))


def _to_wgs84(x: float, y: float, z: float | None = None) -> tuple[float, float]:
    a = math.radians(ROTATION_DEG)
    # Centre the building on the anchor before turning it.
    cx, cy = x - 80.0, y - 30.0
    rx, ry = cx * math.cos(a) - cy * math.sin(a), cx * math.sin(a) + cy * math.cos(a)
    lon, lat = _PROJ.transform(rx, ry)
    return (round(lon, 8), round(lat, 8))


def geo(geom: BaseGeometry) -> dict[str, Any]:
    if geom.geom_type == "Polygon":
        geom = orient(geom, 1.0)  # RFC 7946: exterior rings counter-clockwise
    elif geom.geom_type == "MultiPolygon":
        geom = MultiPolygon([orient(g, 1.0) for g in geom.geoms])
    return mapping(shapely.transform(geom, lambda coords: np.array([_to_wgs84(x, y) for x, y in coords])))


def point(p: tuple[float, float] | Point) -> dict[str, Any]:
    if isinstance(p, Point):
        p = (p.x, p.y)
    lon, lat = _to_wgs84(*p)
    return {"type": "Point", "coordinates": [lon, lat]}


def labels(tr: str | None, en: str | None = None) -> dict[str, str] | None:
    if not tr and not en:
        return None
    out = {}
    if tr:
        out["tr"] = tr
    if en:
        out["en"] = en
    return out


def feature(feature_type: str, key: str, geometry: dict[str, Any] | None, properties: dict[str, Any]) -> dict[str, Any]:
    return {"id": fid(key), "type": "Feature", "feature_type": feature_type, "geometry": geometry, "properties": properties}


def export(venue: Venue | None = None, out_dir: Path = OUT_DIR) -> dict[str, Any]:
    venue = venue or build()
    collections: dict[str, list[dict[str, Any]]] = {
        name: [] for name in (
            "address", "amenity", "anchor", "building", "detail", "fixture", "footprint", "geofence", "kiosk",
            "level", "occupant", "opening", "relationship", "section", "unit", "venue",
        )
    }
    ext: dict[str, Any] = {
        "schema": "istanbul-avm venue extension 0.1.0",
        "venue": {
            "slug": "demo-avm",
            "sample_data": True,
            "notice_tr": "Örnek veri — Demo AVM gerçek bir alışveriş merkezi değildir; mağaza adları uydurmadır.",
            "notice_en": "Sample data — Demo AVM is not a real shopping mall; shop names are invented.",
            "dataset_version": DATASET_VERSION,
            "last_verified": None,
            "rotation_deg": ROTATION_DEG,
        },
        "levels": [],
        "units": {},
        "openings": {},
        "amenities": {},
        "connectors": [],
        "directory_unmatched": [],
        # Emergency exits the mall publishes. Deliberately not IMDF features:
        # an exit that is no opening can never become a door of the network.
        "emergency_exits": [],
    }
    keys: dict[str, str] = {}  # feature id -> readable key (for provenance)

    def add(collection: str, feat: dict[str, Any], key: str) -> str:
        collections[collection].append(feat)
        keys[feat["id"]] = key
        return feat["id"]

    # --- address, venue, building, footprints --------------------------
    venue_address = add("address", feature("address", "address/venue", None, {
        "address": "Deneme Caddesi No: 0 (kurgusal adres)",
        "unit": None,
        "locality": "İstanbul",
        "province": "TR-34",
        "country": "TR",
        "postal_code": "00000",
        "postal_code_ext": None,
        "postal_code_vanity": None,
    }), "address/venue")
    site = union(RETAIL_OUTLINE, FORECOURT, PARKING_OUTLINE).convex_hull.buffer(14, join_style="mitre")
    add("venue", feature("venue", "venue", geo(site), {
        "category": "shoppingcenter",
        "restriction": None,
        "name": labels("Demo AVM", "Demo AVM"),
        "alt_name": labels("Demo AVM (örnek veri)", "Demo AVM (sample data)"),
        "hours": MALL_HOURS,
        "phone": None,
        "website": None,
        "display_point": point((60, 35)),
        "address_id": venue_address,
    }), "venue")
    building_id = add("building", feature("building", "building/main", None, {
        "name": labels("Demo AVM", "Demo AVM"),
        "alt_name": None,
        "category": "unspecified",
        "restriction": None,
        "display_point": point((60, 35)),
        "address_id": venue_address,
    }), "building/main")
    add("footprint", feature("footprint", "footprint/ground", geo(RETAIL_OUTLINE), {
        "category": "ground", "name": labels("Demo AVM", "Demo AVM"), "building_ids": [building_id],
    }), "footprint/ground")
    # What the digitised outline is checked against (validator check 12). For
    # a real mall this is an official site plan, cadastral data or a checked
    # OpenStreetMap footprint; the sample venue has no building, so its
    # reference is synthetic and says so.
    ext["reference_footprint"] = {
        "geometry": geo(RETAIL_OUTLINE),
        "source": "Demo AVM generator (pipeline/avm_pipeline/demo)",
        "method": "synthetic_sample",
        "retrieved": None,
        "note": "Synthetic: there is no real building. Present so that the footprint check runs on the sample venue.",
    }
    add("footprint", feature("footprint", "footprint/subterranean", geo(largest(union(RETAIL_OUTLINE, PARKING_OUTLINE))), {
        "category": "subterranean", "name": labels("Demo AVM bodrum katlar", "Demo AVM basements"),
        "building_ids": [building_id],
    }), "footprint/subterranean")

    # --- levels ---------------------------------------------------------
    level_ids: dict[int, str] = {}
    for ordinal, level in sorted(venue.levels.items()):
        info = LEVELS[ordinal]
        level_ids[ordinal] = add("level", feature("level", f"level/{ordinal}", geo(level.outline), {
            "category": info["category"],
            "restriction": None,
            "outdoor": False,
            "ordinal": ordinal,
            "name": labels(info["name"], info["name_en"]),
            "short_name": labels(info["short"], info["short"]),
            "display_point": point(level.outline.representative_point()),
            "address_id": None,
            "building_ids": [building_id],
        }), f"level/{ordinal}")
        ext["levels"].append({
            "ordinal": ordinal, "label": info["name"], "label_en": info["name_en"], "short": info["short"],
            "plan_status": "published", "level_id": level_ids[ordinal],
        })
    for ordinal, info in LEVELS_WITHOUT_PLAN.items():
        ext["levels"].append({
            "ordinal": ordinal, "label": info["name"], "label_en": info["name_en"], "short": info["short"],
            "plan_status": info["plan_status"], "level_id": None,
        })
        for entry in info["directory"]:
            ext["directory_unmatched"].append({
                "name": entry["name"], "category": entry["category"], "unit_number": entry["unit_number"],
                "level_ordinal": ordinal, "level_label": info["name"],
                "reason": "Kat planı henüz sayısallaştırılmadı / floor plan not digitised yet",
            })

    # --- units ----------------------------------------------------------
    unit_ids: dict[str, str] = {}
    unit_geoms: dict[str, BaseGeometry] = {}
    for ordinal, level in sorted(venue.levels.items()):
        for unit in level.units:
            needs_point = unit.category not in ("walkway", "nonpublic", "opentobelow", "vegetation")
            uid = add("unit", feature("unit", f"unit/{unit.key}", geo(unit.geom), {
                "category": unit.category,
                "restriction": "employeesonly" if unit.restriction else None,
                "accessibility": unit.accessibility,
                "name": labels(unit.name, unit.name_en),
                "alt_name": None,
                "level_id": level_ids[ordinal],
                "display_point": point(unit.geom.representative_point()) if needs_point else None,
            }), f"unit/{unit.key}")
            unit_ids[unit.key] = uid
            unit_geoms[unit.key] = unit.geom
            record: dict[str, Any] = {}
            if unit.unit_number:
                record["unit_number"] = unit.unit_number
                # A leasing plan usually states each numbered unit's area; the
                # validator compares it with the digitised area (±5 %).
                record["source_area_m2"] = round(unit.geom.area, 1)
            record.update(unit.ext)
            if record:
                ext["units"][uid] = record

    # --- openings --------------------------------------------------------
    opening_ids: dict[str, str] = {}
    for op in venue.openings:
        oid = add("opening", feature("opening", f"opening/{op.key}", geo(op.geom), {
            "category": op.category,
            "accessibility": op.accessibility,
            "access_control": None,
            "door": {k: v for k, v in (op.door or {}).items()} if op.door else None,
            "name": labels(op.name, op.name_en),
            "alt_name": None,
            "display_point": point(op.geom.interpolate(0.5, normalized=True)),
            "level_id": level_ids[op.level],
        }), f"opening/{op.key}")
        opening_ids[op.key] = oid
        record = {"connects": [unit_ids[op.a], unit_ids[op.b] if op.b else None]}
        record.update(op.ext)
        if op.b is None:
            record["exterior"] = True
        ext["openings"][oid] = record

    # --- occupants (address -> anchor -> occupant) ------------------------
    def anchor_for(key: str, unit_key: str, at: Point, unit_number: str | None) -> str:
        address_id = None
        if unit_number:
            address_id = add("address", feature("address", f"address/{key}", None, {
                "address": "Deneme Caddesi No: 0 (kurgusal adres)",
                "unit": unit_number,
                "locality": "İstanbul",
                "province": "TR-34",
                "country": "TR",
                "postal_code": "00000",
                "postal_code_ext": None,
                "postal_code_vanity": None,
            }), f"address/{key}")
        return add("anchor", feature("anchor", f"anchor/{key}", point(at), {
            "address_id": address_id, "unit_id": unit_ids[unit_key],
        }), f"anchor/{key}")

    unit_by_key = {u.key: u for level in venue.levels.values() for u in level.units}
    for occ in venue.occupants:
        unit = unit_by_key[occ.unit]
        anchor_id = anchor_for(occ.key, occ.unit, unit.geom.representative_point(), unit.unit_number)
        add("occupant", feature("occupant", f"occupant/{occ.key}", None, {
            "name": labels(occ.name),  # brand names are never translated
            "category": occ.category,
            "anchor_id": anchor_id,
            "hours": occ.hours,
            "phone": None,
            "website": None,
            "validity": None,
            "correlation_id": None,
        }), f"occupant/{occ.key}")

    # --- overlays: kiosks, fixtures, sections ------------------------------
    for ov in venue.overlays:
        level = venue.levels[ov.level]
        host = next(u for u in level.units if u.geom.buffer(0.01).contains(ov.geom.representative_point()))
        if ov.kind == "kiosk":
            anchor_id = anchor_for(ov.key, host.key, ov.geom.representative_point(), ov.name)
            add("kiosk", feature("kiosk", f"kiosk/{ov.key}", geo(ov.geom), {
                "name": labels(ov.name), "alt_name": None, "anchor_id": anchor_id, "level_id": level_ids[ov.level],
                "display_point": point(ov.geom.representative_point()),
            }), f"kiosk/{ov.key}")
            if ov.occupant:
                add("occupant", feature("occupant", f"occupant/{ov.key}", None, {
                    "name": labels(ov.occupant[0]), "category": ov.occupant[1], "anchor_id": anchor_id,
                    "hours": MALL_HOURS, "phone": None, "website": None, "validity": None, "correlation_id": None,
                }), f"occupant/{ov.key}")
        elif ov.kind == "fixture":
            add("fixture", feature("fixture", f"fixture/{ov.key}", geo(ov.geom), {
                "category": ov.category, "name": labels(ov.name, ov.name_en), "alt_name": None, "anchor_id": None,
                "level_id": level_ids[ov.level], "display_point": point(ov.geom.representative_point()),
            }), f"fixture/{ov.key}")
        else:
            add("section", feature("section", f"section/{ov.key}", geo(ov.geom), {
                "category": ov.category, "restriction": None, "accessibility": None,
                "name": labels(ov.name, ov.name_en), "alt_name": None,
                "display_point": point(ov.geom.representative_point()), "level_id": level_ids[ov.level],
                "address_id": None, "correlation_id": None, "parents": None,
            }), f"section/{ov.key}")

    # --- amenities ----------------------------------------------------------
    for am in venue.amenities:
        aid = add("amenity", feature("amenity", f"amenity/{am.key}", point(am.point), {
            "category": am.category,
            "accessibility": am.accessibility,
            "name": labels(am.name, am.name_en),
            "alt_name": None,
            "hours": am.hours,
            "phone": None,
            "website": None,
            "unit_ids": [unit_ids[k] for k in am.units],
            "address_id": None,
            "correlation_id": None,
        }), f"amenity/{am.key}")
        if am.ext:
            ext["amenities"][aid] = dict(am.ext)

    # --- published emergency exits (sidecar only, never an IMDF opening) -------
    for ex in venue.emergency_exits:
        exit_id = fid(f"emergency-exit/{ex.key}")
        keys[exit_id] = f"emergency-exit/{ex.key}"
        ext["emergency_exits"].append({
            "id": exit_id,
            "level_id": level_ids[ex.level],
            "level_ordinal": ex.level,
            "geometry": point(ex.point),
            "name": labels(ex.name, ex.name_en),
            "published_in": ex.published_in,
        })

    # --- relationships (vertical and same-level connectors) -------------------
    def ref(feature_type: str, feature_id: str) -> dict[str, str]:
        return {"id": feature_id, "feature_type": feature_type}

    def walkway_of(opening_key: str) -> str:
        op = next(o for o in venue.openings if o.key == opening_key)
        other = op.b if unit_by_key[op.a].category != "walkway" else op.a
        return unit_ids[other if other else op.a]

    for con in venue.connectors:
        levels = sorted(con.units)
        low, high = levels[0], levels[-1]
        relationship_id = None
        unit_refs = [ref("unit", unit_ids[con.units[lv]]) for lv in levels]
        if con.kind == "elevator":
            relationship_id = add("relationship", feature("relationship", f"relationship/{con.key}", None, {
                "category": "elevator", "direction": "undirected",
                "origin": ref("unit", walkway_of(con.openings[low][0])),
                "intermediary": unit_refs,
                "destination": ref("unit", walkway_of(con.openings[high][0])),
                "hours": None,
            }), f"relationship/{con.key}")
        elif con.kind == "stairs":
            relationship_id = add("relationship", feature("relationship", f"relationship/{con.key}", None, {
                "category": "stairs", "direction": "undirected",
                "origin": ref("opening", opening_ids[con.openings[low][0]]),
                "intermediary": unit_refs,
                "destination": ref("opening", opening_ids[con.openings[high][0]]),
                "hours": None,
            }), f"relationship/{con.key}")
        elif con.kind in ("escalator", "movingwalkway") and con.direction in ("up", "down"):
            start, end = (low, high) if con.direction == "up" else (high, low)
            relationship_id = add("relationship", feature("relationship", f"relationship/{con.key}", None, {
                "category": con.kind, "direction": "directed",
                "origin": ref("opening", opening_ids[con.openings[start][0]]),
                "intermediary": [ref("unit", unit_ids[con.units[start]]), ref("unit", unit_ids[con.units[end]])],
                "destination": ref("opening", opening_ids[con.openings[end][0]]),
                "hours": None,
            }), f"relationship/{con.key}")
        elif con.kind == "ramp":
            a, b = con.openings[low]
            relationship_id = add("relationship", feature("relationship", f"relationship/{con.key}", None, {
                "category": "ramp", "direction": "undirected",
                "origin": ref("opening", opening_ids[a]),
                "intermediary": unit_refs,
                "destination": ref("opening", opening_ids[b]),
                "hours": None,
            }), f"relationship/{con.key}")
        # An escalator whose direction is unknown gets NO relationship: IMDF can
        # only say "directed" or "undirected", and either would be a guess.
        ext["connectors"].append({
            "key": con.key,
            "kind": con.kind,
            "name": con.name,
            "name_en": con.name_en,
            "units": {str(lv): unit_ids[con.units[lv]] for lv in levels},
            "openings": {str(lv): [opening_ids[k] for k in con.openings[lv]] for lv in levels},
            "direction": con.direction,
            "relationship_id": relationship_id,
            **con.ext,
        })

    # Street doors: "outside the map" ↔ walkway through the gate.
    for op in venue.openings:
        if op.b is None and op.category.startswith("pedestrian"):
            add("relationship", feature("relationship", f"relationship/gate/{op.key}", None, {
                "category": "traversal", "direction": "undirected", "origin": None,
                "intermediary": [ref("opening", opening_ids[op.key])],
                "destination": ref("unit", unit_ids[op.a]), "hours": op.ext.get("hours"),
            }), f"relationship/gate/{op.key}")

    # --- write ------------------------------------------------------------
    imdf_dir = out_dir / "imdf"
    imdf_dir.mkdir(parents=True, exist_ok=True)
    for name, feats in collections.items():
        payload = {"type": "FeatureCollection", "name": name, "features": feats}
        (imdf_dir / f"{name}.geojson").write_text(json.dumps(payload, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    manifest = {
        "version": "1.0.0",
        "created": GENERATED,
        "generated_by": "avm_pipeline.demo.export_imdf 0.1.0",
        "language": "tr",
        "extensions": [
            "imdf:extension:istanbul-avm:provenance#0.1.0",
            "imdf:extension:istanbul-avm:venue-ext#0.1.0",
        ],
    }
    (imdf_dir / "manifest.json").write_text(json.dumps(manifest, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")

    provenance = {
        "schema": "istanbul-avm provenance 0.1.0",
        "note": "Demo AVM is fictional. Every record states that plainly; nothing here was surveyed or sourced.",
        "records": {
            feature_id: {
                "key": key,
                "source": "synthetic — generated by avm_pipeline.demo.layout",
                "source_url": None,
                "retrieved": None,
                "method": "synthetic_sample",
                "verifier": None,
                "confidence": "not_applicable",
                "last_verified": None,
                "note": "Fictional venue: not traced, not surveyed, not verified.",
                "status": "sample",
            }
            for feature_id, key in sorted(keys.items(), key=lambda kv: kv[1])
        },
    }
    # The escalator with an unknown direction is flagged for a field check.
    for con in ext["connectors"]:
        if con["direction"] == "unknown":
            for unit_id in con["units"].values():
                provenance["records"][unit_id]["status"] = "sample — direction unknown, flagged for field verification"
    (out_dir / "provenance.json").write_text(json.dumps(provenance, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    (out_dir / "extension.json").write_text(json.dumps(ext, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    return {name: len(feats) for name, feats in collections.items()}


if __name__ == "__main__":
    print(json.dumps(export(), indent=1))
