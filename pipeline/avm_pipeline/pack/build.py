"""Build a mall pack: everything the app needs for one venue, in one file.

A pack is what the app downloads for offline use (map, search and routing all
work from it). It is derived from a *validated* IMDF archive and its sidecars;
this module refuses to build a pack from an archive with blocking errors.

Contents: levels with the mall's own floor labels and plan status, render
features, the list of places (stores, food, facilities, entrances) that search
and routing work on, the walking network, and for every place a short
provenance summary so the app can show "verified / not verified / sample".
"""

from __future__ import annotations

import json
import math
import sys
from collections import defaultdict
from pathlib import Path
from typing import Any

from shapely.geometry import shape

from ..imdf.archive import load_archive
from ..imdf.validate import validate
from ..network.build import build_network
from ..vault import REPO_ROOT

DEFAULT_OUT = REPO_ROOT / "apps" / "web" / "public" / "packs"
FONTS_DIR = REPO_ROOT / "apps" / "web" / "public" / "fonts"


def _varint(data: bytes, pos: int) -> tuple[int, int]:
    value = shift = 0
    while True:
        byte = data[pos]
        pos += 1
        value |= (byte & 0x7F) << shift
        if not byte & 0x80:
            return value, pos
        shift += 7


def _fields(data: bytes):
    """(field number, wire type, value) for each field of one protobuf message."""
    pos = 0
    while pos < len(data):
        key, pos = _varint(data, pos)
        number, wire = key >> 3, key & 7
        if wire == 0:
            value, pos = _varint(data, pos)
        elif wire == 2:
            length, pos = _varint(data, pos)
            value, pos = data[pos:pos + length], pos + length
        elif wire == 1:
            value, pos = data[pos:pos + 8], pos + 8
        elif wire == 5:
            value, pos = data[pos:pos + 4], pos + 4
        else:
            raise ValueError(f"unsupported protobuf wire type {wire}")
        yield number, wire, value


def glyph_ids(pbf: bytes) -> set[int]:
    """Code points that one glyph-range file (the format map label fonts are served in) really contains."""
    ids: set[int] = set()
    for number, wire, stack in _fields(pbf):
        if number != 1 or wire != 2:
            continue
        for stack_field, stack_wire, glyph in _fields(stack):
            if stack_field != 3 or stack_wire != 2:
                continue
            for glyph_field, glyph_wire, value in _fields(glyph):
                if glyph_field == 1 and glyph_wire == 0:
                    ids.add(value)
    return ids


def hosted_glyphs(fonts_dir: Path = FONTS_DIR) -> set[int]:
    """Code points the app can draw on the map in *every* font it uses."""
    per_font = []
    for font in sorted(d for d in fonts_dir.iterdir() if d.is_dir()):
        ids: set[int] = set()
        for path in font.glob("*.pbf"):
            ids |= glyph_ids(path.read_bytes())
        per_font.append(ids)
    return set.intersection(*per_font) if per_font else set()


def labels_without_glyphs(places: list[dict[str, Any]], glyphs: set[int]) -> list[str]:
    """Map labels with a character the app hosts no glyph for.

    The map draws such a label with the character silently missing, which
    changes a name ("Café" becomes "Caf"). The brief: never alter brand names.
    """
    problems = []
    for place in places:
        name = place.get("name") or {}
        for text in (place.get("gate_label"), name.get("tr"), name.get("en"), place.get("unit_number")):
            if not text:
                continue
            missing = sorted({ch for ch in text if not ch.isspace() and ord(ch) not in glyphs})
            if missing:
                shown = ", ".join(f"{ch!r} (U+{ord(ch):04X})" for ch in missing)
                problems.append(f"{text!r} ({place.get('id')}): no hosted glyph for {shown}")
    return sorted(set(problems))

FOOD = {"restaurant", "cafe", "coffee", "coffee.tea", "tea", "kebab", "pizza", "burgers", "desserts", "waffles",
        "chickenshop", "seafood", "icecream", "fastfood", "sandwiches", "buffet", "foodcourt", "juicebar", "salad"}
ENTERTAINMENT = {"cinema", "theater.movie", "arcade", "gym", "bowlingalley", "playground", "kidsactivities"}
SERVICES = {"bank", "courier", "shoerepair", "drycleaning", "locksmith", "sewingalterations", "photography",
            "currencyexchange", "travelagent", "barber", "beautysalon", "mobilephonerepair", "postoffice"}
MARKET = {"hypermarket", "supermarket", "grocery", "delicatessen", "seafoodmarket", "butcher", "gourmetmarket"}
HEALTH = {"pharmacy", "opticians", "eyewear.opticians"}

UNIT_FACILITY = {
    "restroom": "wc", "restroom.male": "wc_male", "restroom.female": "wc_female", "restroom.family": "wc_family",
    "restroom.wheelchair": "wc_accessible", "restroom.unisex.wheelchair": "wc_accessible",
    "restroom.male.wheelchair": "wc_accessible", "restroom.female.wheelchair": "wc_accessible",
    "restroom.unisex": "wc", "mothersroom": "baby_care", "firstaid": "first_aid", "elevator": "elevator",
    "escalator": "escalator", "stairs": "stairs", "movingwalkway": "travelator", "parking": "parking",
    "ramp": "ramp",
}
AMENITY_FACILITY = {
    "information": "info", "atm": "atm", "taxi": "taxi", "bus": "bus", "bus.muni": "bus", "rail.muni": "metro",
    "transit": "metro", "prayerroom": "prayer", "defibrillator": "aed", "lostandfound": "lost_found",
    "strollerrental": "stroller", "childplayarea": "play_area", "babychanging": "baby_care", "mothersroom": "baby_care",
    "firstaid": "first_aid", "eatingdrinking": "food_court", "parking": "parking", "parking.ev": "ev_charging",
    "cashier": "cashier",
}
# How a unit is drawn. Colour is never the only cue: the app adds a pattern or an icon per class.
RENDER_CLASS = {
    "walkway": "walkway", "walkway.island": "walkway", "unenclosedarea": "outdoor", "opentobelow": "void",
    "nonpublic": "nonpublic", "vegetation": "green", "parking": "parking", "elevator": "connector",
    "escalator": "connector", "stairs": "connector", "movingwalkway": "connector", "ramp": "connector",
    "steps": "connector", "foodservice": "food", "movietheater": "leisure", "recreation": "leisure",
    "firstaid": "facility", "mothersroom": "facility",
}


def occupant_group(category: str, unit_category: str) -> str:
    root = category.split(".")[0]
    if category in FOOD or root in ("turkish", "italian", "mexican") or unit_category == "foodservice":
        return "food"
    if category in ENTERTAINMENT:
        return "leisure"
    if category in SERVICES:
        return "service"
    if category in MARKET:
        return "market"
    if category in HEALTH:
        return "health"
    return "shop"


def tr_en(label: dict[str, str] | None) -> dict[str, str] | None:
    if not label:
        return None
    return {k: v for k, v in label.items() if k in ("tr", "en")} or None


def build_pack(venue_dir: Path, out_dir: Path = DEFAULT_OUT) -> dict[str, Any]:
    report = validate(venue_dir)
    if not report.ok:
        raise SystemExit(f"refusing to build a pack: {len(report.errors)} blocking validation error(s) in {venue_dir}")
    archive = load_archive(venue_dir)
    ext = archive.extension
    prov = archive.provenance.get("records", {})
    frame = archive.frame()
    net, index = build_network(archive)

    venue_f = archive.features("venue")[0]
    levels_f = {f["id"]: f for f in archive.features("level")}
    ordinal = {lid: f["properties"]["ordinal"] for lid, f in levels_f.items()}
    units = {f["id"]: f for f in archive.features("unit")}
    anchors = {f["id"]: f for f in archive.features("anchor")}
    addresses = {f["id"]: f for f in archive.features("address")}
    ext_units = ext.get("units", {})
    ext_openings = ext.get("openings", {})
    ext_amenities = ext.get("amenities", {})
    sample = bool(ext.get("venue", {}).get("sample_data"))

    def provenance(feature_id: str) -> dict[str, Any]:
        rec = prov.get(feature_id, {})
        if sample:
            status = "sample"
        elif rec.get("last_verified"):
            status = "verified"
        else:
            status = "unverified"
        return {"status": status, "source": rec.get("source"), "method": rec.get("method"),
                "last_verified": rec.get("last_verified"), "note": rec.get("status") if rec.get("status") not in (None, "sample") else None}

    def lonlat(feature: dict[str, Any]) -> list[float]:
        dp = feature["properties"].get("display_point")
        if dp:
            return [round(c, 7) for c in dp["coordinates"][:2]]
        p = shape(feature["geometry"]).representative_point()
        return [round(p.x, 7), round(p.y, 7)]

    places: list[dict[str, Any]] = []
    place_of_unit: dict[str, str] = {}

    def add_place(**kw: Any) -> dict[str, Any]:
        kw.setdefault("nodes", [])
        places.append(kw)
        return kw

    # --- occupants ---------------------------------------------------------
    kiosk_by_anchor = {k["properties"].get("anchor_id"): k for k in archive.features("kiosk")}
    occupant_of_unit: dict[str, dict[str, Any]] = {}
    for occ in archive.features("occupant"):
        anchor = anchors[occ["properties"]["anchor_id"]]
        unit_id = anchor["properties"]["unit_id"]
        unit = units[unit_id]
        kiosk = kiosk_by_anchor.get(anchor["id"])
        address = addresses.get(anchor["properties"].get("address_id") or "", {})
        category = occ["properties"]["category"]
        group = occupant_group(category, unit["properties"]["category"])
        place = add_place(
            id=occ["id"],
            kind="tenant",
            group=group,
            facility="pharmacy" if category == "pharmacy" else None,
            name=tr_en(occ["properties"]["name"]),
            category=category,
            level=ordinal[unit["properties"]["level_id"]],
            unit_id=None if kiosk else unit_id,
            kiosk_id=kiosk["id"] if kiosk else None,
            unit_number=(address.get("properties") or {}).get("unit"),
            point=[round(c, 7) for c in anchor["geometry"]["coordinates"][:2]],
            hours=occ["properties"].get("hours"),
            phone=occ["properties"].get("phone"),
            website=occ["properties"].get("website"),
            nodes=index["access"].get(kiosk["id"] if kiosk else unit_id, []),
            prov=provenance(occ["id"]),
        )
        if not kiosk:
            place_of_unit[unit_id] = place["id"]
            occupant_of_unit[unit_id] = place

    # --- amenities ---------------------------------------------------------
    amenity_units: set[str] = set()
    for am in archive.features("amenity"):
        category = am["properties"]["category"]
        facility = AMENITY_FACILITY.get(category) or AMENITY_FACILITY.get(category.split(".")[0])
        extra = ext_amenities.get(am["id"], {})
        if extra.get("facility") in ("parking_payment", "ev_charging", "taxi", "bus", "metro"):
            facility = {"parking_payment": "parking_pay"}.get(extra["facility"], extra["facility"])
        if facility is None:
            continue
        hosts = [u for u in am["properties"].get("unit_ids") or [] if u in units]
        host = hosts[0] if hosts else None
        host_cat = units[host]["properties"]["category"] if host else None
        in_room = host is not None and host_cat not in ("walkway", "unenclosedarea", "parking")
        nodes = index["access"].get(am["id"]) or (index["access"].get(host, []) if host else [])
        if in_room and host:
            amenity_units.add(host)
            place_of_unit.setdefault(host, am["id"])
        add_place(
            id=am["id"], kind="facility", group="facility", facility=facility,
            name=tr_en(am["properties"].get("name")), category=category,
            level=ordinal[units[host]["properties"]["level_id"]] if host else None,
            unit_id=host if in_room else None, kiosk_id=None,
            unit_number=None,
            point=[round(c, 7) for c in am["geometry"]["coordinates"][:2]],
            hours=am["properties"].get("hours"), phone=None, website=None,
            accessible="wheelchair" in (am["properties"].get("accessibility") or []) or None,
            parking_zone=extra.get("parking_zone"),
            nodes=nodes, prov=provenance(am["id"]),
        )

    # --- emergency exits the mall publishes --------------------------------
    # Shown and listed; never routed. They are not openings, so the network
    # has no door for them, and the place carries no nodes: no route can start
    # at, end at or pass through one.
    for ex in ext.get("emergency_exits") or []:
        add_place(
            id=ex["id"], kind="facility", group="facility", facility="emergency_exit",
            name=tr_en(ex.get("name")) or {"tr": "Acil Çıkış", "en": "Emergency exit"}, category="emergencyexit",
            level=ex["level_ordinal"], unit_id=None, kiosk_id=None, unit_number=None,
            point=[round(c, 7) for c in ex["geometry"]["coordinates"][:2]],
            hours=None, phone=None, website=None,
            routable=False, published_in=ex.get("published_in"),
            nodes=[], prov=provenance(ex["id"]),
        )

    # --- facility units (toilets, baby care, lifts, escalators, stairs, parking) ---
    connectors = ext.get("connectors", [])
    connector_of_unit: dict[str, dict[str, Any]] = {}
    for con in connectors:
        for unit_id in con.get("units", {}).values():
            connector_of_unit[unit_id] = con
    for unit_id, unit in units.items():
        category = unit["properties"]["category"]
        facility = UNIT_FACILITY.get(category)
        if facility is None or unit_id in amenity_units or unit_id in occupant_of_unit:
            continue
        if category == "parking":
            continue  # parking zones are listed through their amenity
        con = connector_of_unit.get(unit_id)
        extra: dict[str, Any] = {}
        if con:
            served = con.get("levels_served") or sorted(int(k) for k in con.get("units", {}))
            extra = {
                "connector": con["key"],
                "levels_served": served,
                "direction": con.get("direction"),
                "direction_status": con.get("direction_status"),
                "from_level": con.get("from_level"),
                "to_level": con.get("to_level"),
                "car_park_access": con.get("car_park_access"),
            }
        add_place(
            id=unit_id, kind="facility", group="facility", facility=facility,
            name=tr_en(unit["properties"].get("name")), category=category,
            level=ordinal[unit["properties"]["level_id"]], unit_id=unit_id, kiosk_id=None, unit_number=None,
            point=lonlat(unit), hours=None, phone=None, website=None,
            accessible="wheelchair" in (unit["properties"].get("accessibility") or []) or None,
            nodes=index["access"].get(unit_id, []), prov=provenance(unit_id), **extra,
        )
        place_of_unit.setdefault(unit_id, unit_id)

    # --- entrances ---------------------------------------------------------
    for op in archive.features("opening"):
        extra = ext_openings.get(op["id"], {})
        category = op["properties"]["category"]
        if not (category in ("pedestrian.principal", "pedestrian.transit") or extra.get("gate_label")):
            continue
        if category == "automobile":
            kind_facility = "car_entrance"
        elif extra.get("transit"):
            kind_facility = "transit_link"
        else:
            kind_facility = "entrance"
        node = index["opening_node"].get(op["id"])
        add_place(
            id=op["id"], kind="entrance", group="facility", facility=kind_facility,
            name=tr_en(op["properties"].get("name")), category=category,
            level=ordinal[op["properties"]["level_id"]], unit_id=None, kiosk_id=None, unit_number=None,
            point=[round(c, 7) for c in op["properties"]["display_point"]["coordinates"][:2]],
            hours=extra.get("hours"), phone=None, website=None,
            gate_label=extra.get("gate_label"), opens_to=extra.get("opens_to"), opens_to_en=extra.get("opens_to_en"),
            side=extra.get("side"), main=extra.get("main"),
            accessible="wheelchair" in (op["properties"].get("accessibility") or []) or None,
            nodes=[node] if node is not None and category != "automobile" else [],
            prov=provenance(op["id"]),
        )

    # --- render features -----------------------------------------------------
    def fc(features: list[dict[str, Any]]) -> dict[str, Any]:
        return {"type": "FeatureCollection", "features": features}

    unit_features = []
    for unit_id, unit in units.items():
        props = unit["properties"]
        category = props["category"]
        occupant = occupant_of_unit.get(unit_id)
        render = RENDER_CLASS.get(category)
        if occupant:
            render = {"food": "food", "leisure": "leisure", "service": "service", "market": "market",
                      "health": "health"}.get(occupant["group"], "shop")
        elif render is None:
            render = "facility" if category.startswith("restroom") or unit_id in amenity_units else "room"
        label = (occupant["name"] if occupant else None) or tr_en(props.get("name"))
        con = connector_of_unit.get(unit_id)
        unit_features.append({
            "type": "Feature", "id": unit_id, "geometry": unit["geometry"],
            "properties": {
                "id": unit_id, "level": ordinal[props["level_id"]], "cat": category, "render": render,
                "label_tr": (label or {}).get("tr"), "label_en": (label or {}).get("en") or (label or {}).get("tr"),
                "unit_number": ext_units.get(unit_id, {}).get("unit_number"),
                "place": place_of_unit.get(unit_id),
                "facility": UNIT_FACILITY.get(category),
                "unknown_direction": bool(con and con.get("direction") == "unknown"),
                "area": round(frame.project(shape(unit["geometry"])).area, 1),
            },
        })
    opening_features = [
        {"type": "Feature", "id": op["id"], "geometry": op["geometry"],
         "properties": {"id": op["id"], "level": ordinal[op["properties"]["level_id"]], "cat": op["properties"]["category"],
                        "entrance": bool(ext_openings.get(op["id"], {}).get("gate_label")),
                        "label": ext_openings.get(op["id"], {}).get("gate_label")}}
        for op in archive.features("opening")
    ]
    overlay_features = []
    for collection in ("kiosk", "fixture", "section"):
        for f in archive.features(collection):
            name = tr_en(f["properties"].get("name")) or {}
            overlay_features.append({
                "type": "Feature", "id": f["id"], "geometry": f["geometry"],
                "properties": {"id": f["id"], "level": ordinal[f["properties"]["level_id"]], "kind": collection,
                               "cat": f["properties"].get("category"), "label_tr": name.get("tr"),
                               "label_en": name.get("en") or name.get("tr")},
            })
    level_features = [
        {"type": "Feature", "id": lid, "geometry": f["geometry"], "properties": {"level": ordinal[lid]}}
        for lid, f in levels_f.items()
    ]

    # --- landmarks: the named place whose door is nearest to each walking node ---
    door_places: dict[int, list[tuple[float, float, int]]] = defaultdict(list)
    for i, place in enumerate(places):
        if place["kind"] != "tenant" and place.get("facility") not in ("info", "entrance", "food_court"):
            continue
        for n in place["nodes"]:
            node = net.nodes[n]
            door_places[node["level"]].append((node["x"], node["y"], i))
    for node in net.nodes:
        if node["kind"] not in ("walk", "door"):
            continue
        best = None
        for x, y, i in door_places.get(node["level"], ()):
            d = math.hypot(node["x"] - x, node["y"] - y)
            if d <= 12 and (best is None or d < best[0]):
                best = (d, i)
        if best:
            node["lm"] = best[1]

    xs = [c for f in level_features for c in _coords(f["geometry"])]
    lons, lats = [c[0] for c in xs], [c[1] for c in xs]
    ext_levels = sorted(ext.get("levels", []), key=lambda lv: lv["ordinal"])
    pack = {
        "format": "istanbul-avm mall pack 0.1",
        "venue": {
            "id": ext.get("venue", {}).get("slug") or venue_f["id"],
            "imdf_id": venue_f["id"],
            "name": tr_en(venue_f["properties"]["name"]),
            "hours": venue_f["properties"].get("hours"),
            "address": addresses.get(venue_f["properties"]["address_id"], {}).get("properties", {}).get("address"),
            "center": [round(c, 7) for c in venue_f["properties"]["display_point"]["coordinates"][:2]],
            "bounds": [round(min(lons), 7), round(min(lats), 7), round(max(lons), 7), round(max(lats), 7)],
            "bearing": -float(ext.get("venue", {}).get("rotation_deg", 0.0)),
            "sample_data": sample,
            "notice": {"tr": ext.get("venue", {}).get("notice_tr"), "en": ext.get("venue", {}).get("notice_en")},
        },
        "dataset": {
            "version": ext.get("venue", {}).get("dataset_version"),
            "generated": (archive.manifest or {}).get("created"),
            "last_verified": ext.get("venue", {}).get("last_verified"),
            "validation": {"errors": len(report.errors), "warnings": len(report.warnings), "stats": report.stats},
            "attribution": "Demo AVM: synthetic sample data (no third-party source)." if sample else None,
        },
        "levels": [
            {"ordinal": lv["ordinal"], "label": {"tr": lv["label"], "en": lv.get("label_en") or lv["label"]},
             "short": lv["short"], "plan_status": lv["plan_status"], "id": lv.get("level_id")}
            for lv in ext_levels
        ],
        "default_level": 0 if any(lv["ordinal"] == 0 for lv in ext_levels) else ext_levels[0]["ordinal"],
        "features": {
            "levels": fc(level_features), "units": fc(unit_features), "openings": fc(opening_features),
            "overlays": fc(overlay_features),
        },
        "places": places,
        "connectors": [
            {"key": c["key"], "kind": c["kind"], "name": {"tr": c.get("name"), "en": c.get("name_en") or c.get("name")},
             "levels": sorted(int(k) for k in c.get("units", {})), "direction": c.get("direction"),
             "routable": c.get("relationship_id") is not None or c["kind"] == "steps",
             "wheelchair": c.get("wheelchair"), "car_park_access": c.get("car_park_access"),
             "note": c.get("needs_field_check")}
            for c in connectors
        ],
        "directory_unmatched": ext.get("directory_unmatched", []),
        "network": net.to_json(),
    }
    undrawable = labels_without_glyphs(places, hosted_glyphs())
    if undrawable:
        raise SystemExit(
            "refusing to build a pack: the map would draw these labels with characters missing — host the glyph "
            "range for them first:\n  " + "\n  ".join(undrawable[:20])
        )
    out_dir.mkdir(parents=True, exist_ok=True)
    out_path = out_dir / f"{pack['venue']['id']}.json"
    out_path.write_text(json.dumps(pack, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    return {"path": str(out_path), "bytes": out_path.stat().st_size, "places": len(places),
            "nodes": len(net.nodes), "edges": len(net.edges), "levels": len(pack["levels"])}


def _coords(geometry: dict[str, Any]) -> list[list[float]]:
    out: list[list[float]] = []

    def walk(obj: Any) -> None:
        if isinstance(obj, (list, tuple)) and obj and isinstance(obj[0], (int, float)):
            out.append(list(obj[:2]))
        elif isinstance(obj, (list, tuple)):
            for o in obj:
                walk(o)

    walk(geometry["coordinates"])
    return out


if __name__ == "__main__":
    venue = Path(sys.argv[1]) if len(sys.argv) > 1 else REPO_ROOT / "data" / "demo-avm"
    print(json.dumps(build_pack(venue), indent=1))
