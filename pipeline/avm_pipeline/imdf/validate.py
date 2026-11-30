"""Dataset validation — the gate between "digitised" and "published".

Run on an IMDF archive directory::

    python -m avm_pipeline.imdf.validate data/demo-avm

Every check is either *blocking* (an error: the dataset must not be published)
or a *warning* (publishable, but a reviewer should look). CI fails on errors.

Checks, following the brief's list:

 1  schema        IMDF 1.0.0 structure, geometry types, property keys,
                  category enumerations and references between features
 2  polygons      closed, valid, non-empty polygons
 3  overlap       no two units overlap on a level
 4  containment   every unit lies inside its level outline
 5  anchors       every occupant is anchored inside its unit
 6  connectors    every vertical connector links ≥ 2 levels and its units
                  sit above one another (stacking)
 7  entrances     every entrance lies on the building footprint edge
 8  network       the walking network reaches every public place from every
                  entrance; the step-free variant is reported separately
 9  orphans       no feature is left unreferenced or unreachable by a door
10  provenance    every feature has a complete provenance record
11  guidance      IMDF shopping-centre guidance (no emergency exits or service
                  doors as openings, …); an emergency exit the mall publishes
                  is a sidecar entry that names where it is published, lies
                  on its level and coincides with no opening
12  fidelity      agreement with the source (the brief's Rule #1): the ground
                  footprint lies within 2 m of the reference footprint, and
                  every unit whose area the source states is within ±5 % of it

Distances and areas are computed in metres in the venue's local frame.
"""

from __future__ import annotations

import json
import re
import sys
from collections import Counter, defaultdict
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any

import shapely
from shapely.geometry import shape
from shapely.geometry.base import BaseGeometry
from shapely.ops import unary_union
from shapely.strtree import STRtree

from ..network.build import CONNECTOR_UNIT_CATEGORIES, WALKABLE_UNIT_CATEGORIES, build_network
from .archive import Archive, load_archive, load_spec

UUID_RE = re.compile(r"^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$")
LANGUAGE_RE = re.compile(r"^[a-z]{2,3}(-[A-Za-z0-9]{2,8})*$")

OVERLAP_TOLERANCE_M2 = 0.05
CONTAINMENT_TOLERANCE_M2 = 0.05
ENTRANCE_EDGE_TOLERANCE_M = 0.5
DOOR_ON_WALL_TOLERANCE_M = 0.25
STACKING_MIN_OVERLAP = 0.8  # share of the smaller footprint that must be covered
# Rule #1 of the brief: "aligned to an authoritative footprint … with ≤ 2 m
# deviation" and "where the source lists unit areas (m²), digitized areas match
# within ±5%".
FOOTPRINT_TOLERANCE_M = 2.0
LISTED_AREA_TOLERANCE = 0.05
ENTRANCE_CATEGORIES = {"pedestrian.principal", "pedestrian.transit"}
PROVENANCE_FIELDS = ("source", "retrieved", "method", "verifier", "confidence", "last_verified")
# How a feature got into the dataset. There is deliberately no "drawn by hand"
# or "estimated" value: geometry without a source cannot be described here.
PROVENANCE_METHODS = {
    "official_cad", "official_bim", "official_imdf", "traced_from_official_plan",
    "openstreetmap", "field_survey", "partner_update", "synthetic_sample",
}
PROVENANCE_CONFIDENCE = {"high", "medium", "low", "not_applicable"}
# Units that need no door: nobody is meant to walk into them.
NO_DOOR_NEEDED = {"nonpublic", "opentobelow", "vegetation", "structure", "column", "brick", "concrete", "drywall",
                  "glass", "wood", "walkway", "walkway.island", "unenclosedarea", "road"}
REFERENCE_TARGETS = {
    "level_id": "level", "anchor_id": "anchor", "address_id": "address", "unit_id": "unit",
    "unit_ids": "unit", "building_ids": "building", "level_ids": "level",
}
GEOMETRY_TYPES = {
    "POLYGONAL": {"Polygon", "MultiPolygon"},
    "POINT": {"Point"},
    "LINE-STRING": {"LineString"},
    "LINEAL": {"LineString", "MultiLineString"},
}


@dataclass
class Finding:
    check: str
    severity: str  # error | warning
    message: str
    feature_id: str | None = None

    def as_dict(self) -> dict[str, Any]:
        return {"check": self.check, "severity": self.severity, "message": self.message, "feature_id": self.feature_id}


@dataclass
class Report:
    venue: str
    findings: list[Finding] = field(default_factory=list)
    stats: dict[str, Any] = field(default_factory=dict)
    checks_run: list[str] = field(default_factory=list)

    def error(self, check: str, message: str, feature_id: str | None = None) -> None:
        self.findings.append(Finding(check, "error", message, feature_id))

    def warn(self, check: str, message: str, feature_id: str | None = None) -> None:
        self.findings.append(Finding(check, "warning", message, feature_id))

    @property
    def errors(self) -> list[Finding]:
        return [f for f in self.findings if f.severity == "error"]

    @property
    def warnings(self) -> list[Finding]:
        return [f for f in self.findings if f.severity == "warning"]

    @property
    def ok(self) -> bool:
        return not self.errors

    def to_json(self) -> dict[str, Any]:
        return {
            "venue": self.venue,
            "publishable": self.ok,
            "errors": len(self.errors),
            "warnings": len(self.warnings),
            "checks_run": self.checks_run,
            "by_check": {
                check: {"errors": sum(1 for f in self.errors if f.check == check),
                        "warnings": sum(1 for f in self.warnings if f.check == check)}
                for check in self.checks_run
            },
            "stats": self.stats,
            "findings": [f.as_dict() for f in self.findings],
        }


def boundary_deviation_m(a: BaseGeometry, b: BaseGeometry) -> float:
    """How far apart two outlines are at their worst point, in metres.

    This is the Hausdorff distance between the two boundaries: the largest
    distance from any point on one outline to the nearest point on the other,
    taken both ways. A shifted, rotated, simplified or partly missing outline
    all show up in it, which a comparison of areas would not catch. The
    boundaries are densified first because the measure is evaluated at
    vertices.
    """
    ba = shapely.segmentize(a.boundary, 0.25)
    bb = shapely.segmentize(b.boundary, 0.25)
    return float(ba.hausdorff_distance(bb))


def _labels_ok(value: Any) -> bool:
    return isinstance(value, dict) and bool(value) and all(
        isinstance(k, str) and LANGUAGE_RE.match(k) and isinstance(v, str) and v.strip() for k, v in value.items()
    )


def _category_type(type_text: str) -> str | None:
    match = re.search(r"([A-Z-]+-CATEGORY)", type_text)
    return match.group(1) if match else None


def check_schema(archive: Archive, spec: dict[str, Any], report: Report) -> None:
    name = "schema"
    report.checks_run.append(name)
    for msg in archive.load_errors:
        report.error(name, msg)
    manifest = archive.manifest or {}
    if manifest:
        if manifest.get("version") != "1.0.0":
            report.error(name, f"manifest version must be '1.0.0', found {manifest.get('version')!r}")
        if not manifest.get("created"):
            report.error(name, "manifest has no 'created' date-time")
        if not isinstance(manifest.get("language"), str) or not LANGUAGE_RE.match(manifest.get("language", "")):
            report.error(name, "manifest 'language' must be a language tag")

    ids: dict[str, str] = {}
    for ftype, feats in archive.collections.items():
        rules = spec["feature_types"][ftype]
        for n, f in enumerate(feats):
            fid = f.get("id") if isinstance(f, dict) else None
            where = fid or f"{ftype}[{n}]"
            if not isinstance(f, dict) or f.get("type") != "Feature":
                report.error(name, f"{where}: not a GeoJSON Feature")
                continue
            if not isinstance(fid, str) or not UUID_RE.match(fid):
                report.error(name, f"{where}: id must be a UUID", fid)
            elif fid in ids:
                report.error(name, f"{where}: id is also used by a {ids[fid]} feature", fid)
            else:
                ids[fid] = ftype
            if f.get("feature_type") != ftype:
                report.error(name, f"{where}: feature_type {f.get('feature_type')!r} in {ftype}.geojson", fid)
            geometry = f.get("geometry")
            expected = rules["geometry"]
            if expected is None:
                if geometry is not None:
                    report.error(name, f"{where}: {ftype} features are unlocated; geometry must be null", fid)
            elif expected == "ANY-OR-NULL":
                pass
            elif not isinstance(geometry, dict) or geometry.get("type") not in GEOMETRY_TYPES[expected]:
                report.error(name, f"{where}: geometry must be {expected}", fid)
            props = f.get("properties")
            if not isinstance(props, dict):
                report.error(name, f"{where}: properties missing", fid)
                continue
            for key, type_text in rules["properties"].items():
                if key not in props:
                    report.error(name, f"{where}: property '{key}' is missing (use null when there is no value)", fid)
                    continue
                value = props[key]
                nullable = type_text.startswith("null")
                if value is None:
                    if not nullable:
                        report.error(name, f"{where}: property '{key}' must not be null", fid)
                    continue
                if "LABELS" in type_text and not _labels_ok(value):
                    report.error(name, f"{where}: '{key}' must be a LABELS object (language tag → text)", fid)
                cat_type = _category_type(type_text)
                if cat_type:
                    allowed = spec["categories"].get(cat_type, [])
                    values = value if isinstance(value, list) else [value]
                    for v in values:
                        if v not in allowed:
                            report.error(name, f"{where}: '{key}' value {v!r} is not a {cat_type}", fid)
                if ftype == "footprint" and key == "category" and value not in spec["categories"]["FOOTPRINT-CATEGORY"]:
                    report.error(name, f"{where}: footprint category {value!r} is not valid", fid)
            if ftype == "level" and not isinstance(props.get("ordinal"), int):
                report.error(name, f"{where}: level ordinal must be an integer", fid)
            if ftype == "relationship":
                if props.get("direction") not in ("directed", "undirected"):
                    report.error(name, f"{where}: direction must be 'directed' or 'undirected'", fid)
                if props.get("origin") is None and props.get("destination") is None:
                    report.error(name, f"{where}: origin and destination cannot both be null", fid)
            door = props.get("door") if ftype == "opening" else None
            if door is not None:
                if not isinstance(door, dict) or door.get("type") not in spec["categories"]["DOOR-TYPE"]:
                    report.error(name, f"{where}: door.type is not a valid door type", fid)

    # references
    for ftype, feats in archive.collections.items():
        for f in feats:
            props = f.get("properties") if isinstance(f, dict) else None
            if not isinstance(props, dict):
                continue
            fid = f.get("id")
            for key, target in REFERENCE_TARGETS.items():
                if key not in props or props[key] is None:
                    continue
                refs = props[key] if isinstance(props[key], list) else [props[key]]
                for ref in refs:
                    if ids.get(ref) != target:
                        report.error(name, f"{fid}: {key} → {ref} is not a {target} in this archive", fid)
            if ftype == "relationship":
                for key in ("origin", "destination"):
                    ref = props.get(key)
                    if ref is not None and ids.get(ref.get("id")) != ref.get("feature_type"):
                        report.error(name, f"{fid}: {key} references a missing {ref.get('feature_type')}", fid)
                for ref in props.get("intermediary") or []:
                    if ids.get(ref.get("id")) != ref.get("feature_type"):
                        report.error(name, f"{fid}: intermediary references a missing {ref.get('feature_type')}", fid)
    ordinals = Counter(f["properties"].get("ordinal") for f in archive.features("level") if isinstance(f.get("properties"), dict))
    for ordinal, count in ordinals.items():
        if count > 1:
            report.error(name, f"level ordinal {ordinal} is used by {count} levels")
    if len(archive.features("venue")) != 1:
        report.error(name, f"an archive describes exactly one venue; found {len(archive.features('venue'))}")


def validate(venue_dir: Path) -> Report:
    archive = load_archive(venue_dir)
    spec = load_spec()
    report = Report(venue=str(Path(venue_dir).name))
    check_schema(archive, spec, report)
    if report.errors:
        # Geometry checks on a structurally broken archive would only add noise.
        report.stats["note"] = "schema errors found; geometric checks skipped"
        return report

    frame = archive.frame()
    levels = {f["id"]: f for f in archive.features("level")}
    ordinal = {lid: f["properties"]["ordinal"] for lid, f in levels.items()}
    level_geom = {lid: frame.project(shape(f["geometry"])) for lid, f in levels.items()}
    units = {f["id"]: f for f in archive.features("unit")}
    unit_geom: dict[str, BaseGeometry] = {}

    # 2 — polygons --------------------------------------------------------
    report.checks_run.append("polygons")
    for ftype in ("venue", "footprint", "level", "unit", "fixture", "kiosk", "section", "geofence"):
        for f in archive.features(ftype):
            raw = shape(f["geometry"])
            geom = frame.project(raw)
            if raw.is_empty or geom.area <= 0:
                report.error("polygons", f"{ftype} {f['id']}: empty geometry", f["id"])
                continue
            if not raw.is_valid:
                from shapely.validation import explain_validity

                report.error("polygons", f"{ftype} {f['id']}: invalid polygon ({explain_validity(raw)})", f["id"])
            for poly in getattr(raw, "geoms", [raw]):
                for ring in [poly.exterior, *poly.interiors]:
                    if ring.coords[0] != ring.coords[-1]:
                        report.error("polygons", f"{ftype} {f['id']}: ring is not closed", f["id"])
                if not poly.exterior.is_ccw:
                    report.warn("polygons", f"{ftype} {f['id']}: exterior ring is clockwise (RFC 7946 asks for counter-clockwise)", f["id"])
            if ftype == "unit":
                unit_geom[f["id"]] = geom if raw.is_valid else geom.buffer(0)
    for f in archive.features("opening"):
        line = frame.project(shape(f["geometry"]))
        if line.length < 0.3:
            report.error("polygons", f"opening {f['id']}: shorter than 0.3 m", f["id"])
    for ftype in ("venue", "level", "unit", "fixture", "kiosk", "section"):
        for f in archive.features(ftype):
            dp = f["properties"].get("display_point")
            if dp:
                p = frame.project(shape(dp))
                geom = frame.project(shape(f["geometry"]))
                if geom.distance(p) > 0.05:
                    report.error("polygons", f"{ftype} {f['id']}: display_point lies outside the feature", f["id"])

    units_by_level: dict[str, list[str]] = defaultdict(list)
    for uid, f in units.items():
        units_by_level[f["properties"]["level_id"]].append(uid)

    # 3 — overlap ---------------------------------------------------------
    report.checks_run.append("overlap")
    for lid, uids in units_by_level.items():
        geoms = [unit_geom[u] for u in uids if u in unit_geom]
        ids = [u for u in uids if u in unit_geom]
        tree = STRtree(geoms)
        for i, g in enumerate(geoms):
            for j in tree.query(g):
                if j <= i:
                    continue
                area = g.intersection(geoms[j]).area
                if area > OVERLAP_TOLERANCE_M2:
                    report.error("overlap", f"units {ids[i]} and {ids[j]} overlap by {area:.2f} m² on level {ordinal[lid]}", ids[i])

    # 4 — containment -----------------------------------------------------
    report.checks_run.append("containment")
    for lid, uids in units_by_level.items():
        outline = level_geom[lid]
        for u in uids:
            if u not in unit_geom:
                continue
            outside = unit_geom[u].difference(outline).area
            if outside > CONTAINMENT_TOLERANCE_M2:
                report.error("containment", f"unit {u} extends {outside:.2f} m² outside the outline of level {ordinal[lid]}", u)
        covered = unary_union([unit_geom[u] for u in uids if u in unit_geom])
        gap = outline.difference(covered).area
        if gap > 1.0:
            report.warn("containment", f"level {ordinal[lid]}: {gap:.1f} m² of the outline is not covered by any unit")
    for ftype in ("fixture", "kiosk", "section"):
        for f in archive.features(ftype):
            lid = f["properties"]["level_id"]
            geom = frame.project(shape(f["geometry"]))
            if geom.difference(level_geom[lid]).area > CONTAINMENT_TOLERANCE_M2:
                report.error("containment", f"{ftype} {f['id']} extends outside the outline of level {ordinal[lid]}", f["id"])

    # 5 — anchors ---------------------------------------------------------
    report.checks_run.append("anchors")
    anchors = {f["id"]: f for f in archive.features("anchor")}
    for f in archive.features("anchor"):
        unit_id = f["properties"]["unit_id"]
        p = frame.project(shape(f["geometry"]))
        if unit_id in unit_geom and unit_geom[unit_id].distance(p) > 0.05:
            report.error("anchors", f"anchor {f['id']} lies {unit_geom[unit_id].distance(p):.2f} m outside its unit {unit_id}", f["id"])
    occupied: dict[str, list[str]] = defaultdict(list)
    kiosk_anchors = {k["properties"].get("anchor_id") for k in archive.features("kiosk")}
    for f in archive.features("occupant"):
        anchor = anchors.get(f["properties"]["anchor_id"])
        if anchor is None:
            report.error("anchors", f"occupant {f['id']} has no anchor", f["id"])
            continue
        if anchor["id"] not in kiosk_anchors:
            occupied[anchor["properties"]["unit_id"]].append(f["id"])
    for unit_id, occupants in occupied.items():
        if len(occupants) > 1:
            report.warn("anchors", f"unit {unit_id} has {len(occupants)} occupants anchored in it", unit_id)
    for f in archive.features("amenity"):
        p = frame.project(shape(f["geometry"]))
        hosts = [u for u in f["properties"].get("unit_ids") or [] if u in unit_geom]
        if not hosts:
            report.error("anchors", f"amenity {f['id']} references no unit", f["id"])
        elif min(unit_geom[u].distance(p) for u in hosts) > 0.05:
            report.error("anchors", f"amenity {f['id']} lies outside the unit(s) it references", f["id"])

    # 6 — connectors ------------------------------------------------------
    report.checks_run.append("connectors")
    vertical = {"elevator", "escalator", "stairs", "movingwalkway"}

    def stacked(unit_ids: list[str], what: str, ref_id: str) -> None:
        present = [u for u in unit_ids if u in unit_geom]
        level_set = {ordinal[units[u]["properties"]["level_id"]] for u in present}
        if len(level_set) < 2:
            report.error("connectors", f"{what} links {len(level_set)} level(s); a vertical connector must link at least 2", ref_id)
            return
        ordered = sorted(present, key=lambda u: ordinal[units[u]["properties"]["level_id"]])
        for a, b in zip(ordered, ordered[1:]):
            ga, gb = unit_geom[a], unit_geom[b]
            share = ga.intersection(gb).area / min(ga.area, gb.area)
            if share < STACKING_MIN_OVERLAP:
                la, lb = ordinal[units[a]["properties"]["level_id"]], ordinal[units[b]["properties"]["level_id"]]
                report.error(
                    "connectors",
                    f"{what}: its units on levels {la} and {lb} overlap only {share:.0%} in plan "
                    f"(centres {ga.centroid.distance(gb.centroid):.2f} m apart) — floors do not stack",
                    ref_id,
                )
        categories = {units[u]["properties"]["category"] for u in present}
        if len(categories) > 1:
            report.error("connectors", f"{what} mixes unit categories {sorted(categories)}", ref_id)

    for rel in archive.features("relationship"):
        props = rel["properties"]
        if props["category"] in vertical:
            inter = [r["id"] for r in props.get("intermediary") or [] if r.get("feature_type") == "unit"]
            stacked(inter, f"{props['category']} relationship {rel['id']}", rel["id"])
            if props["category"] in ("escalator", "movingwalkway") and props["direction"] != "directed":
                report.error("connectors", f"{props['category']} {rel['id']} must be 'directed' (IMDF convention)", rel["id"])
            if props["category"] == "elevator" and props["direction"] != "undirected":
                report.error("connectors", f"elevator {rel['id']} must be 'undirected' (IMDF convention)", rel["id"])
    unknown_direction = 0
    for con in archive.extension.get("connectors", []):
        if con.get("kind") in vertical:
            stacked(list(con.get("units", {}).values()), f"connector '{con.get('key')}'", next(iter(con.get("units", {}).values()), None))
            if con.get("direction") == "unknown":
                unknown_direction += 1
                if con.get("relationship_id") is not None:
                    report.error("connectors", f"connector '{con['key']}' has an unknown direction but carries a relationship — routing would assume a direction")
                else:
                    report.warn("connectors", f"connector '{con['key']}' ({con.get('name')}): direction unknown — excluded from routing, flagged for field verification")

    # 7 — entrances -------------------------------------------------------
    report.checks_run.append("entrances")
    footprints = [frame.project(shape(f["geometry"])) for f in archive.features("footprint")]
    edge_lines = unary_union([fp.boundary for fp in footprints]) if footprints else None
    level_edges = {lid: g.boundary for lid, g in level_geom.items()}
    entrances = []
    exterior_ids = {oid for oid, rec in archive.extension.get("openings", {}).items() if rec.get("exterior")}
    for f in archive.features("opening"):
        cat = f["properties"]["category"]
        if cat in ENTRANCE_CATEGORIES or cat == "automobile" or f["id"] in exterior_ids:
            line = frame.project(shape(f["geometry"]))
            mid = line.interpolate(0.5, normalized=True)
            d_fp = edge_lines.distance(mid) if edge_lines is not None else float("inf")
            d_lv = level_edges[f["properties"]["level_id"]].distance(mid)
            if min(d_fp, d_lv) > ENTRANCE_EDGE_TOLERANCE_M:
                report.error("entrances", f"entrance {f['id']} is {min(d_fp, d_lv):.2f} m from the building edge", f["id"])
            elif d_fp > ENTRANCE_EDGE_TOLERANCE_M:
                report.warn("entrances", f"entrance {f['id']} is on its level's edge but {d_fp:.2f} m from any footprint", f["id"])
            if cat != "automobile":
                entrances.append(f)
    if not entrances:
        report.error("entrances", "the venue has no pedestrian entrance")
    spec_sc = spec["shopping_center_guidance"]

    # 8 — network ---------------------------------------------------------
    report.checks_run.append("network")
    net, index = build_network(archive)
    for w in net.warnings:
        report.warn("network", w)
    entrance_nodes = {f["id"]: index["opening_node"].get(f["id"]) for f in entrances}
    for oid, node in entrance_nodes.items():
        if node is None:
            report.error("network", f"entrance {oid} is not connected to any walkway", oid)
    # public places = units a visitor may want to reach
    place_nodes: dict[str, list[int]] = {}
    for uid, f in units.items():
        cat = f["properties"]["category"]
        if cat in NO_DOOR_NEEDED or cat in CONNECTOR_UNIT_CATEGORIES or f["properties"].get("restriction"):
            continue
        place_nodes[uid] = index["access"].get(uid, [])
    for collection in ("amenity", "kiosk"):
        for f in archive.features(collection):
            if f["id"] in index["access"]:
                place_nodes[f["id"]] = index["access"][f["id"]]
    unreachable_fastest: dict[str, list[str]] = defaultdict(list)
    step_free_reach: set[str] = set()
    for oid, node in entrance_nodes.items():
        if node is None:
            continue
        reach = net.reachable(node, "fastest")
        reach_sf = net.reachable(node, "step_free")
        for pid, nodes in place_nodes.items():
            if not nodes:
                continue
            if not any(n in reach for n in nodes):
                unreachable_fastest[pid].append(oid)
            if any(n in reach_sf for n in nodes):
                step_free_reach.add(pid)
    # Step-free coverage per entrance: an entrance behind steps with no ramp
    # or lift is worth knowing about even if other entrances are fine.
    step_free_by_entrance: dict[str, int] = {}
    all_with_nodes = [pid for pid, nodes in place_nodes.items() if nodes]
    for oid, node in entrance_nodes.items():
        if node is None:
            continue
        reach_sf = net.reachable(node, "step_free")
        count = sum(1 for pid in all_with_nodes if any(n in reach_sf for n in place_nodes[pid]))
        step_free_by_entrance[oid] = count
        if count < len(all_with_nodes):
            report.warn("network", f"entrance {oid}: {len(all_with_nodes) - count} of {len(all_with_nodes)} places "
                                   "cannot be reached step-free from this entrance", oid)
    for pid, from_entrances in unreachable_fastest.items():
        report.error("network", f"place {pid} cannot be reached from {len(from_entrances)} entrance(s)", pid)
    with_nodes = [pid for pid, nodes in place_nodes.items() if nodes]
    not_step_free = [pid for pid in with_nodes if pid not in step_free_reach]
    for pid in not_step_free:
        report.warn("network", f"place {pid} has no step-free route from any entrance", pid)
    for uid in index["connector_units_without_relationship"]:
        report.error("network", f"connector unit {uid} ({units[uid]['properties']['category']}) belongs to no relationship and no pending connector", uid)

    # 9 — orphans ---------------------------------------------------------
    report.checks_run.append("orphans")
    doors_of: dict[str, int] = Counter()
    for oid, touching in index["opening_units"].items():
        if not touching:
            report.error("orphans", f"opening {oid} touches no unit", oid)
        elif len(touching) > 2:
            report.warn("orphans", f"opening {oid} touches {len(touching)} units", oid)
        for uid in touching:
            doors_of[uid] += 1
    for f in archive.features("opening"):
        line = frame.project(shape(f["geometry"]))
        mid = line.interpolate(0.5, normalized=True)
        lid = f["properties"]["level_id"]
        nearest = min((unit_geom[u].boundary.distance(mid) for u in units_by_level[lid] if u in unit_geom), default=99)
        if nearest > DOOR_ON_WALL_TOLERANCE_M:
            report.error("orphans", f"opening {f['id']} is {nearest:.2f} m from the nearest unit boundary — a door must sit on a wall", f["id"])
    for uid, f in units.items():
        cat = f["properties"]["category"]
        if cat in NO_DOOR_NEEDED:
            continue
        if doors_of[uid] == 0:
            report.error("orphans", f"unit {uid} ({cat}) has no opening — nobody could enter it", uid)
    referenced_anchors = {f["properties"]["anchor_id"] for f in archive.features("occupant")}
    referenced_anchors |= {f["properties"].get("anchor_id") for ft in ("kiosk", "fixture") for f in archive.features(ft)}
    for aid in anchors:
        if aid not in referenced_anchors:
            report.warn("orphans", f"anchor {aid} is not used by any occupant, kiosk or fixture", aid)
    referenced_addresses = {f["properties"].get("address_id") for ft in ("venue", "building", "level", "anchor", "amenity", "section")
                            for f in archive.features(ft)}
    for f in archive.features("address"):
        if f["id"] not in referenced_addresses:
            report.warn("orphans", f"address {f['id']} is not referenced", f["id"])
    for f in archive.features("kiosk"):
        geom = frame.project(shape(f["geometry"]))
        lid = f["properties"]["level_id"]
        hosts = [u for u in units_by_level[lid] if u in unit_geom and units[u]["properties"]["category"] in WALKABLE_UNIT_CATEGORIES
                 and unit_geom[u].buffer(0.05).covers(geom)]
        if not hosts:
            report.error("orphans", f"kiosk {f['id']} does not stand inside a walkway unit", f["id"])
    walk_levels = {units[u]["properties"]["level_id"] for u in units if units[u]["properties"]["category"] in WALKABLE_UNIT_CATEGORIES}
    for lid in levels:
        if lid not in walk_levels:
            report.error("orphans", f"level {ordinal[lid]} has no walkable unit")

    # 10 — provenance -----------------------------------------------------
    report.checks_run.append("provenance")
    records = archive.provenance.get("records", {})
    sample = bool(archive.extension.get("venue", {}).get("sample_data"))
    missing = 0
    # Published emergency exits live in the sidecar only (they are not IMDF
    # features); they need a provenance record like everything else.
    emergency_exits = [ex for ex in archive.extension.get("emergency_exits") or [] if isinstance(ex, dict)]
    subjects = dict(archive.by_id())
    for ex in emergency_exits:
        subjects.setdefault(str(ex.get("id")), {"feature_type": "emergency exit"})
    for fid, f in subjects.items():
        rec = records.get(fid)
        if rec is None:
            missing += 1
            if missing <= 25:
                report.error("provenance", f"{f.get('feature_type')} {fid} has no provenance record", fid)
            continue
        for key in PROVENANCE_FIELDS:
            if key not in rec:
                report.error("provenance", f"{fid}: provenance record lacks '{key}'", fid)
        if not rec.get("source") or not rec.get("method"):
            report.error("provenance", f"{fid}: provenance must name a source and a method", fid)
            continue
        method = rec["method"]
        if method not in PROVENANCE_METHODS:
            report.error("provenance", f"{fid}: unknown provenance method '{method}'", fid)
        if rec.get("confidence") not in PROVENANCE_CONFIDENCE:
            report.error("provenance", f"{fid}: unknown confidence '{rec.get('confidence')}'", fid)
        # Sample data and real data never mix. A real venue cannot contain a
        # synthetic feature, and a sample venue cannot claim a real source.
        if sample and method != "synthetic_sample":
            report.error("provenance", f"{fid}: a sample venue may only contain synthetic_sample features", fid)
        if not sample:
            if method == "synthetic_sample":
                report.error("provenance", f"{fid}: synthetic feature in a venue that is not flagged as sample data", fid)
            if not rec.get("retrieved"):
                report.error("provenance", f"{fid}: provenance must give the date the source was retrieved", fid)
            if rec.get("last_verified") and not rec.get("verifier"):
                report.error("provenance", f"{fid}: a verification date needs a verifier", fid)
    if missing > 25:
        report.error("provenance", f"… and {missing - 25} more features without a provenance record")
    for fid in records:
        if fid not in subjects:
            report.warn("provenance", f"provenance record {fid} refers to no feature", fid)
    unverified = sum(1 for r in records.values() if not r.get("last_verified"))
    if unverified and not sample:
        report.warn("provenance", f"{unverified} feature(s) have never been verified (last_verified is empty)")

    # 11 — shopping-centre guidance ---------------------------------------
    report.checks_run.append("guidance")
    for f in archive.features("venue"):
        if f["properties"]["category"] != spec_sc["venue_category"]:
            report.error("guidance", f"venue category must be '{spec_sc['venue_category']}'", f["id"])
    for f in archive.features("opening"):
        if ["opening", f["properties"]["category"]] in spec_sc["must_not_capture"]:
            report.error("guidance", f"opening {f['id']}: '{f['properties']['category']}' openings must not be captured for a shopping centre", f["id"])
    for uid, f in units.items():
        if f["properties"]["category"] == "parking":
            for key in spec_sc["parking_unit_must_have"]:
                if not f["properties"].get(key):
                    report.error("guidance", f"parking unit {uid} must have '{key}'", uid)
    # The brief: emergency exits are shown "only if the mall publishes them",
    # and are never used in routing. So a published exit is a point in the
    # sidecar and nothing more: it must say where the mall publishes it, lie on
    # its level, and coincide with no opening (an opening would give it a door
    # in the walking network).
    openings_on: dict[str, list[tuple[str, BaseGeometry]]] = defaultdict(list)
    for f in archive.features("opening"):
        openings_on[f["properties"]["level_id"]].append((f["id"], frame.project(shape(f["geometry"]))))
    for ex in emergency_exits:
        eid = str(ex.get("id"))
        if not str(ex.get("published_in") or "").strip():
            report.error("guidance", f"emergency exit {eid}: it may be shown only if the mall publishes it — "
                                     "'published_in' must say where", eid)
        outline = level_geom.get(ex.get("level_id"))
        geometry = ex.get("geometry") or {}
        if outline is None or geometry.get("type") != "Point":
            report.error("guidance", f"emergency exit {eid}: needs a known level and a point", eid)
            continue
        spot = frame.project(shape(geometry))
        if outline.buffer(1.0).distance(spot) > 0:
            report.error("guidance", f"emergency exit {eid} lies outside its level", eid)
        for oid, line in openings_on[ex["level_id"]]:
            if line.distance(spot) < 0.5:
                report.error("guidance", f"emergency exit {eid} coincides with opening {oid}: an emergency exit "
                                         "must not be an opening, or it becomes a door of the walking network", eid)

    # 12 — fidelity: agreement with the source ----------------------------
    report.checks_run.append("fidelity")
    footprint_deviation: float | None = None
    reference = archive.extension.get("reference_footprint") or {}
    ground = [frame.project(shape(f["geometry"])) for f in archive.features("footprint")
              if f["properties"]["category"] == "ground"]
    if not reference.get("geometry"):
        message = ("no reference footprint is recorded, so the building outline cannot be checked against "
                   "an authoritative source (site plan, cadastral data or a checked OpenStreetMap footprint)")
        if sample:
            report.warn("fidelity", message)
        else:
            report.error("fidelity", message)
    elif not ground:
        report.error("fidelity", "the venue has no ground footprint to compare with the reference footprint")
    else:
        ref_method = reference.get("method")
        if not reference.get("source") or ref_method not in PROVENANCE_METHODS:
            report.error("fidelity", "the reference footprint must name its source and a method from the provenance vocabulary")
        elif sample != (ref_method == "synthetic_sample"):
            report.error("fidelity", "a sample venue needs a synthetic reference footprint and a real venue a real one; they never mix")
        if not sample and not reference.get("retrieved"):
            report.error("fidelity", "the reference footprint must give the date it was retrieved")
        footprint_deviation = boundary_deviation_m(unary_union(ground), frame.project(shape(reference["geometry"])))
        if footprint_deviation > FOOTPRINT_TOLERANCE_M:
            report.error(
                "fidelity",
                f"the ground footprint deviates {footprint_deviation:.2f} m from the reference footprint "
                f"({reference.get('source')}); the limit is {FOOTPRINT_TOLERANCE_M:.0f} m",
            )
    listed_areas = 0
    worst_area_deviation = 0.0
    for uid, rec in archive.extension.get("units", {}).items():
        listed = rec.get("source_area_m2")
        if listed is None:
            continue
        if uid not in unit_geom:
            report.error("fidelity", f"an area is listed for unit {uid}, which is not in the dataset", uid)
            continue
        if isinstance(listed, bool) or not isinstance(listed, (int, float)) or listed <= 0:
            report.error("fidelity", f"unit {uid}: the listed area must be a positive number of square metres", uid)
            continue
        listed_areas += 1
        digitised = unit_geom[uid].area
        deviation = abs(digitised - listed) / listed
        worst_area_deviation = max(worst_area_deviation, deviation)
        if deviation > LISTED_AREA_TOLERANCE:
            report.error(
                "fidelity",
                f"unit {uid}: digitised area {digitised:.1f} m² differs by {deviation:.1%} from the {listed:.1f} m² "
                f"the source lists; the limit is {LISTED_AREA_TOLERANCE:.0%}",
                uid,
            )

    report.stats = {
        "published_emergency_exits": len(emergency_exits),
        "levels": sorted(ordinal.values()),
        "units": len(units),
        "openings": len(archive.features("opening")),
        "occupants": len(archive.features("occupant")),
        "amenities": len(archive.features("amenity")),
        "relationships": len(archive.features("relationship")),
        "entrances": len(entrances),
        "network_nodes": len(net.nodes),
        "network_edges": len(net.edges),
        "public_places": len(with_nodes),
        "places_reachable_step_free": len(with_nodes) - len(not_step_free),
        "connectors_with_unknown_direction": unknown_direction,
        "footprint_deviation_m": None if footprint_deviation is None else round(footprint_deviation, 3),
        "units_with_listed_area": listed_areas,
        "largest_listed_area_deviation_pct": round(worst_area_deviation * 100, 2),
        "sample_data": sample,
    }
    return report


def main(argv: list[str]) -> int:
    if not argv:
        print("usage: python -m avm_pipeline.imdf.validate <venue directory> [--json report.json]")
        return 2
    venue_dir = Path(argv[0])
    report = validate(venue_dir)
    if "--json" in argv:
        out = Path(argv[argv.index("--json") + 1])
        out.parent.mkdir(parents=True, exist_ok=True)
        out.write_text(json.dumps(report.to_json(), ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print(f"venue: {report.venue}")
    for check in report.checks_run:
        e = sum(1 for f in report.errors if f.check == check)
        w = sum(1 for f in report.warnings if f.check == check)
        mark = "FAIL" if e else ("warn" if w else "ok")
        print(f"  {check:12} {mark:5} errors={e} warnings={w}")
    for finding in report.findings[:60]:
        print(f"  [{finding.severity}] {finding.check}: {finding.message}")
    if len(report.findings) > 60:
        print(f"  … {len(report.findings) - 60} more findings")
    print(f"stats: {json.dumps(report.stats, ensure_ascii=False)}")
    print("RESULT:", "publishable (no blocking errors)" if report.ok else f"BLOCKED — {len(report.errors)} error(s)")
    return 0 if report.ok else 1


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
