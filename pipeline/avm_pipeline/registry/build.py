"""Registry step 2 — merge source records into one entity per mall.

Every value in an entity names the source it came from. Nothing is inferred
from general knowledge: when no source states something, the field is null and
a review flag says what is missing.

Outputs (``data/registry/work/``):

* ``entities.json``   — one entity per candidate mall, before website probing;
* ``excluded.json``   — OSM objects and Wikidata items that are not treated as
  malls, with the rule that excluded each one;
* ``match_review.json`` — record pairs the matcher left for a human.
"""

from __future__ import annotations

import json
import re
from collections import Counter
from typing import Any

from ..textnorm import compact_key, fold
from ..vault import REPO_ROOT, utc_now
from . import match
from .districts import haversine_m
from .prepare import Prepared, prepare_records
from .records import SourceRecord, site_key

WORK_DIR = REPO_ROOT / "data" / "registry" / "work"

AYD_URL = "https://ayd.org.tr/alisveris-merkezleri"

# --- edge-case rules ---------------------------------------------------
# Each rule is a name hint, not a finding: it says why a human should look.
EDGE_RULES: list[tuple[str, str, re.Pattern[str]]] = [
    ("outlet", "name contains 'outlet'", re.compile(r"\boutlet\b")),
    (
        "open_air_or_street",
        "name suggests a street, avenue or square",
        re.compile(r"\b(cadde|caddesi|sokak|sokagi|street|avenue|bulvar|bulvari)\b"),
    ),
    (
        "mixed_use",
        "name suggests a residence, tower, office or plaza complex",
        re.compile(r"\b(residence|residance|rezidans|tower|towers|plaza|ofis|office|twins)\b"),
    ),
    ("carsi_bazaar", "name contains 'çarşı', 'bazaar' or 'pazar'", re.compile(r"\b(carsi|carsisi|carsim|bazaar|pazar|pazari|bedesten)\b")),
    ("pasaj_arcade", "name contains 'pasaj'", re.compile(r"\b(pasaj|pasaji)\b")),
    (
        "han_or_business_centre",
        "name suggests a han or business centre",
        re.compile(r"\b(is merkezi|is merkez|is hani|hani|han|sitesi|ticaret merkezi)\b"),
    ),
    (
        "specialty_centre",
        "name suggests a single-trade centre (furniture, home, jewellery, wedding, wholesale, textile)",
        re.compile(
            r"\b(mobilya|mobilyacilar|dekorasyon|design|home|ev|kuyumcukent|kuyumcu|wedding|toptan|"
            r"toptancilar|tekstilkent|textil|matbaacilar|autopia|oto)\b"
        ),
    ),
    (
        "retailer_anchored",
        "name is built around a retailer brand",
        re.compile(r"\b(carrefour|carrefoursa|migros|kipa|tesco|real|metro grossmarket|ikea|koctas|bauhaus|mediamarkt|m1)\b"),
    ),
    (
        "marina_port_or_transport",
        "name suggests a marina, port, terminal or airport",
        re.compile(r"\b(marina|port|liman|terminal|airport)\b"),
    ),
]

WIKIDATA_CLASS_EDGE = {
    "shopping arcade": "pasaj_arcade",
    "commercial gallery": "pasaj_arcade",
    "caravanserai": "han_or_business_centre",
    "mixed-use development": "mixed_use",
    "outlet mall": "outlet",
    "amusement park": "entertainment_complex",
    "event venue": "entertainment_complex",
    "office building": "mixed_use",
    "apartment": "mixed_use",
}

MALL_LIKE_NAME = re.compile(
    r"\b(avm|avym|alisveris|mall|outlet|park|center|centre|city|plaza|carsi|carsisi|forum|port|marina)\b"
)


def _slug(text: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", fold(text)).strip("-")


_SLUG_DROP = {"avm", "avym", "alisveris", "merkezi", "yasam", "eglence", "ve"}


def _name_slug(name: str) -> str:
    """Readable id part: the name without "AVM" / "Alışveriş Merkezi" filler."""
    toks = [t for t in fold(name).split() if t not in _SLUG_DROP]
    return "-".join(toks) if toks else _slug(name)


def _osm_url(ref: str) -> str:
    return f"https://www.openstreetmap.org/{ref}"


def _year(value: str | None) -> int | None:
    if not value:
        return None
    m = re.match(r"^-?(\d{4})", value.strip())
    return int(m.group(1)) if m else None


def _osm_rank(record: SourceRecord, other_names: list[str]) -> tuple:
    """Which OSM object best represents the mall (highest first when sorted descending)."""
    d = record.data
    tags = d.get("tags", {})
    name_fit = 0.0
    for name in record.names:
        for other in other_names:
            if compact_key(name) == compact_key(other):
                name_fit = 1.0
    return (
        1 if d.get("has_footprint") else 0,  # a footprint beats a node
        0 if d.get("second_pass") else 1,  # tagged shop=mall
        1 if (tags.get("landuse") == "retail" or tags.get("building") == "retail") else 0,
        name_fit,
        1 if record.websites else 0,
        d.get("footprint_area_m2") or 0,
    )


def _osm_address(tags: dict[str, str]) -> str | None:
    street = tags.get("addr:street")
    if not street:
        return None
    first = " ".join(p for p in (street, ("No:" + tags["addr:housenumber"]) if tags.get("addr:housenumber") else None) if p)
    parts = [first, tags.get("addr:neighbourhood"), tags.get("addr:postcode"), tags.get("addr:district"), tags.get("addr:city")]
    return ", ".join(p for p in parts if p)


def assemble(cluster: list[SourceRecord], prepared: Prepared) -> dict[str, Any]:
    d = prepared.districts
    by_source: dict[str, list[SourceRecord]] = {}
    for r in cluster:
        by_source.setdefault(r.source, []).append(r)
    osm = by_source.get("osm", [])
    wd = by_source.get("wikidata", [])
    ayd = by_source.get("ayd", [])
    wp = by_source.get("wikipedia", [])
    flags: list[str] = []

    non_osm_names = [n for r in wd + ayd + wp for n in r.names]
    osm_sorted = sorted(osm, key=lambda r: _osm_rank(r, non_osm_names), reverse=True)
    wd_sorted = sorted(wd, key=lambda r: (1 if r.point else 0, 1 if r.data.get("is_mall_class") else 0), reverse=True)

    # --- name ----------------------------------------------------------
    name = None
    name_source = None
    # Order of preference for the display name. It stays "unverified" until the
    # mall's own website or signage confirms the spelling.
    for r, label in (
        [(r, f"OSM {r.ref}") for r in osm_sorted if r.primary_name and not r.data.get("second_pass")]
        + [(r, f"Wikidata {r.ref}") for r in wd_sorted if r.primary_name]
        + [(r, f"OSM {r.ref} (object not tagged shop=mall)") for r in osm_sorted if r.primary_name and r.data.get("second_pass")]
        + [(r, "Wikipedia (lead)") for r in wp]
        + [(r, f"AYD #{r.ref.split(':')[1]} (ASCII upper-case as published)") for r in ayd]
    ):
        name, name_source = r.primary_name, label
        break
    aliases: list[dict[str, str]] = []
    seen = {name}
    for r in osm_sorted + wd_sorted + wp + ayd:
        label = {"osm": f"OSM {r.ref}", "wikidata": f"Wikidata {r.ref}", "wikipedia": "Wikipedia (lead)", "ayd": "AYD"}[r.source]
        for n in r.names:
            if n not in seen:
                seen.add(n)
                aliases.append({"name": n, "source": label})
    former = [
        {"name": r.data["tags"]["old_name"], "source": f"OSM {r.ref} old_name"}
        for r in osm
        if r.data.get("tags", {}).get("old_name")
    ]

    # --- position ------------------------------------------------------
    lon = lat = None
    coordinates_source = None
    coordinates_note = None
    footprint_ref = None
    footprint_area = None
    if osm_sorted:
        best = osm_sorted[0]
        lon, lat = best.point
        how = "inside footprint" if best.data.get("has_footprint") else "node"
        tagging = "shop=mall" if not best.data.get("second_pass") else "named object, not tagged shop=mall"
        coordinates_source = f"OSM {best.ref} ({how}; {tagging})"
        if best.data.get("has_footprint"):
            footprint_ref = best.ref
            footprint_area = best.data.get("footprint_area_m2")
    elif any(r.point for r in wd_sorted):
        best_wd = next(r for r in wd_sorted if r.point)
        lon, lat = best_wd.point
        coordinates_source = f"Wikidata {best_wd.ref} (P625)"
    else:
        coordinates_note = "No open-licensed position found (not mapped in OSM under this name, no Wikidata coordinates)."
        flags.append("no_coordinates")
    points = [r.point for r in osm + wd if r.point]
    spread = max((haversine_m(p, q) for p in points for q in points), default=0.0)
    if spread > 400:
        flags.append(f"position_sources_disagree_{round(spread)}m")

    # --- district ------------------------------------------------------
    district = district_source = None
    if lon is not None:
        district = d.locate(lon, lat)
        district_source = "point-in-polygon on OSM district boundaries"
    claims = []
    for r in ayd:
        if r.data.get("district_claim_canonical"):
            claims.append((r.data["district_claim_canonical"], "AYD"))
    for r in wp:
        if r.data.get("district_claim_canonical"):
            claims.append((r.data["district_claim_canonical"], "Wikipedia (lead)"))
    if district is None and claims:
        district, district_source = claims[0][0], f"{claims[0][1]} listing (no position to check it against)"
    if district is None:
        # Last resort: the listed name itself contains a district name
        # ("KIPA AVM SILIVRI"). An inference, labelled as such.
        folded_names = [fold(n) for n in ([name] if name else []) + [a["name"] for a in aliases]]
        hits = {dn for dn in d.names if any(re.search(rf"\b{re.escape(fold(dn))}\b", fn) for fn in folded_names)}
        if len(hits) == 1:
            district = hits.pop()
            district_source = "inferred from the listed name (unconfirmed)"
            flags.append("district_inferred_from_name")
    district_conflicts = sorted({f"{src} lists {c}" for c, src in claims if district and c != district})
    if district_conflicts:
        flags.append("district_conflict")

    # --- address -------------------------------------------------------
    address = address_source = None
    for r in osm_sorted:
        candidate = _osm_address(r.data.get("tags", {}))
        if candidate:
            address, address_source = candidate, f"OSM {r.ref} addr:* tags"
            break
    if address is None:
        for r in ayd:
            row = r.data["row"]
            if row.get("address"):
                parts = [row["address"], row.get("postcode"), row.get("district"), "İstanbul"]
                address = ", ".join(p for p in parts if p)
                address_source = f"AYD #{row['ayd_id']}"
                break

    # --- websites ------------------------------------------------------
    website_candidates: list[dict[str, str]] = []
    seen_sites: set[str] = set()
    for r, label in (
        [(r, f"OSM {r.ref}") for r in osm_sorted] + [(r, f"AYD #{r.ref.split(':')[1]}") for r in ayd]
        + [(r, f"Wikidata {r.ref}") for r in wd_sorted]
    ):
        for url in r.websites:
            key = site_key(url)
            if not key:
                continue
            norm = url.strip()
            if not re.match(r"^https?://", norm, flags=re.I):
                norm = "http://" + norm
            if norm in seen_sites:
                continue
            seen_sites.add(norm)
            website_candidates.append({"url": norm, "host": key, "source": label})

    # --- opening year --------------------------------------------------
    years: list[dict[str, Any]] = []
    for r in ayd:
        if r.data["row"].get("start_year"):
            years.append({"year": r.data["row"]["start_year"], "source": f"AYD #{r.data['row']['ayd_id']}"})
    for r in wd:
        item = r.data["item"]
        for key in ("date_of_official_opening", "inception"):
            for value in item.get(key, []):
                y = _year(value)
                if y:
                    years.append({"year": y, "source": f"Wikidata {r.ref} ({key})"})
    for r in osm:
        y = _year(r.data.get("tags", {}).get("start_date"))
        if y:
            years.append({"year": y, "source": f"OSM {r.ref} start_date"})
    distinct_years = sorted({y["year"] for y in years})
    if len(distinct_years) > 1:
        flags.append("opening_year_sources_disagree")

    # --- floors --------------------------------------------------------
    floors: dict[str, Any] | None = None
    for r in wd:
        item = r.data["item"]
        if item.get("floors_above_ground") or item.get("floors_below_ground"):
            floors = {
                "above_ground": int(float(item["floors_above_ground"][0])) if item.get("floors_above_ground") else None,
                "below_ground": int(float(item["floors_below_ground"][0])) if item.get("floors_below_ground") else None,
                "source": f"Wikidata {r.ref} (P1101/P1139)",
            }
    osm_levels = None
    for r in osm_sorted:
        tags = r.data.get("tags", {})
        if tags.get("building:levels"):
            osm_levels = {
                "building_levels": tags["building:levels"],
                "underground_levels": tags.get("building:levels:underground"),
                "source": f"OSM {r.ref}",
                "note": "Levels of the whole building as tagged in OSM; not necessarily the retail floors.",
            }
            break

    # --- status hints --------------------------------------------------
    status_hints: list[dict[str, str]] = []
    for r in wp:
        hint = r.data["entry"].get("status_hint")
        if hint:
            status_hints.append({"hint": hint, "source": f"Wikipedia list note '{r.data['entry']['note']}' (lead)"})
    for r in ayd:
        status_hints.append({"hint": "listed_as_operating", "source": "AYD directory of malls in operation (list date not stated)"})
    for r in osm:
        if not r.data.get("second_pass"):
            status_hints.append({"hint": "mapped_as_existing", "source": f"OSM {r.ref}, last edited {r.data.get('osm_timestamp')}"})

    # --- sources -------------------------------------------------------
    sources: list[dict[str, Any]] = []
    for r in osm_sorted:
        sources.append(
            {
                "source": "osm",
                "ref": r.ref,
                "url": _osm_url(r.ref),
                "data_date": prepared.osm_data_date,
                "tagged_shop_mall": not r.data.get("second_pass"),
                "has_footprint": bool(r.data.get("has_footprint")),
                "license": "ODbL 1.0",
            }
        )
    for r in wd_sorted:
        sources.append(
            {
                "source": "wikidata",
                "ref": r.ref,
                "url": f"https://www.wikidata.org/wiki/{r.ref}",
                "classes": r.data.get("classes", []),
                "license": "CC0 1.0",
            }
        )
    for r in ayd:
        sources.append({"source": "ayd", "ref": r.ref, "url": AYD_URL, "name_as_listed": r.data["display_name"], "license": "© AYD"})
    for r in wp:
        sources.append(
            {
                "source": "wikipedia",
                "ref": r.ref,
                "url": r.data["source_url"],
                "revision_id": r.data["revision_id"],
                "name_as_listed": r.data["entry"]["raw"],
                "role": "lead only",
                "license": "CC BY-SA 4.0",
            }
        )

    indoor: Counter[str] = Counter()
    for r in osm:
        for key, value in (r.data.get("indoor_signals") or {}).items():
            indoor[key] = max(indoor[key], value)

    entity: dict[str, Any] = {
        "name": name,
        "name_source": name_source,
        "aliases": aliases,
        "former_names": former,
        "district": district,
        "district_source": district_source,
        "district_conflicts": district_conflicts,
        "side": d.side(district),
        "address": address,
        "address_source": address_source,
        "lat": None if lat is None else round(lat, 6),
        "lon": None if lon is None else round(lon, 6),
        "coordinates_source": coordinates_source,
        "coordinates_note": coordinates_note,
        "osm_footprint": footprint_ref,
        "osm_footprint_area_m2_approx": footprint_area,
        "website_candidates": website_candidates,
        "opening_years": years,
        "floors": floors,
        "osm_building_levels": osm_levels,
        "status_hints": status_hints,
        "osm_indoor_signals": dict(indoor),
        "sources": sources,
        "review_flags": flags,
        "_records": [r.ref for r in cluster],
    }
    classify(entity, cluster)
    return entity


def classify(entity: dict[str, Any], cluster: list[SourceRecord]) -> None:
    """Evidence level and edge-case hints. Decides nothing about the real place."""
    osm_first = [r for r in cluster if r.source == "osm" and not r.data.get("second_pass")]
    osm_second = [r for r in cluster if r.source == "osm" and r.data.get("second_pass")]
    wd_mall = [r for r in cluster if r.source == "wikidata" and r.data.get("is_mall_class")]
    wd_other = [r for r in cluster if r.source == "wikidata" and not r.data.get("is_mall_class")]
    ayd = [r for r in cluster if r.source == "ayd"]
    wp = [r for r in cluster if r.source == "wikipedia"]

    independent = [label for label, present in (("AYD", ayd), ("OSM", osm_first), ("Wikidata", wd_mall)) if present]
    if len(independent) >= 2:
        evidence = "corroborated"
    elif len(independent) == 1:
        evidence = "single_source"
    elif wp:
        evidence = "lead_only"
    else:
        evidence = "none"
    entity["evidence"] = evidence
    entity["evidence_sources"] = independent + (["Wikipedia (lead)"] if wp else [])

    names = [entity["name"] or ""] + [a["name"] for a in entity["aliases"]]
    folded = " | ".join(fold(n) for n in names)
    edge: dict[str, str] = {}
    for kind, why, pattern in EDGE_RULES:
        hit = pattern.search(folded)
        if hit:
            edge[kind] = f"{why} ('{hit.group(0)}')"
    for r in wd_mall + wd_other:
        for cls in r.data.get("classes", []):
            if cls in WIKIDATA_CLASS_EDGE:
                edge.setdefault(WIKIDATA_CLASS_EDGE[cls], f"Wikidata {r.ref} is classed as '{cls}'")
    entity["edge_cases"] = [{"type": k, "why": v} for k, v in edge.items()]

    # --- inclusion -----------------------------------------------------
    include = True
    reason = None
    if not (ayd or wd_mall or wp):
        if wd_other and not osm_first:
            include, reason = False, "Wikidata item of a non-mall class (arcade, han …) with no mall source"
        elif osm_first:
            best = max(osm_first, key=lambda r: (r.data.get("has_footprint", False), r.data.get("footprint_area_m2") or 0))
            name = best.primary_name
            if any(r.data.get("fuzzy_excluded") for r in osm_first):
                include, reason = False, (
                    f"OSM name repeated on {best.data.get('repeated_name_count')} objects — a chain store tagged shop=mall"
                )
            elif not name:
                include, reason = False, "unnamed OSM object tagged shop=mall; no other source"
            elif not best.data.get("has_footprint"):
                include, reason = False, "OSM node only (no footprint), no website, no other source"
            elif not (
                MALL_LIKE_NAME.search(fold(name))
                or best.websites
                or (best.data.get("footprint_area_m2") or 0) >= 5000
            ):
                include, reason = False, "OSM footprint under 5,000 m² with a name that does not suggest a mall; no other source"
        elif osm_second:
            include, reason = False, "second-pass OSM candidate that matched no listed mall"
        else:
            include, reason = False, "no usable source"
    entity["include"] = include
    entity["exclusion_reason"] = reason


def _attach_search_results(entities: list[dict[str, Any]]) -> None:
    """Add websites and status leads found by web search (see websearch.py)."""
    path = WORK_DIR / "website_search.json"
    for entity in entities:
        entity.setdefault("status_leads", [])
        entity.setdefault("possibly_same_as", [])
        entity["website_search"] = None
    if not path.exists():
        return
    payload = json.loads(path.read_text(encoding="utf-8"))
    by_ref: dict[str, dict[str, Any]] = {}
    for entity in entities:
        for ref in entity["_records"]:
            by_ref[ref] = entity
    id_at_search: dict[str, dict[str, Any]] = {}
    for row in payload["results"]:
        entity = next((by_ref[r] for r in row["source_refs"] if r in by_ref), None)
        if entity is None:
            continue
        id_at_search[row["mall_id_at_search"]] = entity
        searched_on = row.get("searched_on") or payload.get("searched_on")
        entity["website_search"] = {
            "searched_on": searched_on,
            "url": row["url"],
            "kind": row["kind"],
            "confidence": row["confidence"],
            "evidence": row["evidence"],
            "fully_searched": row["fully_searched"],
        }
        if row["url"]:
            host = site_key(row["url"])
            known = {c["host"] for c in entity["website_candidates"]}
            entity["website_search"]["new_domain"] = host not in known
            if host and host not in known:
                entity["website_candidates"].append({
                    "url": row["url"], "host": host,
                    "source": f"web search {searched_on} ({row['confidence']} confidence)",
                })
        if row.get("lead"):
            entity["status_leads"].append({
                "kind": row["lead"]["kind"], "summary": row["lead"]["summary"], "source_url": row["status_note_url"],
                "found": searched_on, "verified": False,
            })
            entity["review_flags"].append(f"status_lead_{row['lead']['kind']}")
    by_id = {entity["mall_id"]: entity for entity in entities}
    for pair in payload.get("possibly_same", []):
        # A mall that needed no search (its site was known) is found by its own id.
        a = id_at_search.get(pair["a"]) or by_id.get(pair["a"])
        b = id_at_search.get(pair["b"]) or by_id.get(pair["b"])
        if a and b and a is not b:
            a["possibly_same_as"].append({"mall_id": b["mall_id"], "why": pair["why"]})
            b["possibly_same_as"].append({"mall_id": a["mall_id"], "why": pair["why"]})
            a["review_flags"].append("possibly_same_as_another_entry")
            b["review_flags"].append("possibly_same_as_another_entry")


def stale_overrides(prepared: Prepared) -> list[dict[str, Any]]:
    """Reviewed decisions that name a source record which no longer exists.

    A decision in ``overrides.json`` is tied to source records by reference.
    When a source drops or renames a record the decision silently stops
    applying, so it is reported here and a person has to look at it again.
    """
    known = {r.ref for r in prepared.records} | {r.ref for r in prepared.dropped_outside_province}
    stale = []
    for kind in ("merge", "keep_separate"):
        for entry in prepared.overrides.get(kind, []):
            missing = [ref for ref in entry["refs"] if ref not in known]
            if missing:
                stale.append({"kind": kind, "refs": entry["refs"], "missing": missing, "reason": entry.get("reason")})
    return stale


def build() -> dict[str, Any]:
    prepared = prepare_records()
    stale = stale_overrides(prepared)
    clusters, merges, reviews = match.cluster(prepared.records, prepared.overrides)
    by_ref = {r.ref: r for r in prepared.records}

    entities = []
    excluded = []
    for cluster in clusters:
        entity = assemble(cluster, prepared)
        if entity["include"]:
            entities.append(entity)
        else:
            excluded.append(
                {
                    "name": entity["name"],
                    "reason": entity["exclusion_reason"],
                    "district": entity["district"],
                    "lat": entity["lat"],
                    "lon": entity["lon"],
                    "sources": entity["sources"],
                    "edge_cases": entity["edge_cases"],
                }
            )

    # Stable, readable ids: name slug + district slug, de-duplicated.
    taken: Counter[str] = Counter()
    for entity in sorted(entities, key=lambda e: (fold(e["name"] or ""), e["district"] or "", e["_records"][0])):
        base = "-".join(p for p in (_name_slug(entity["name"] or "mall"), _slug(entity["district"] or "")) if p)
        taken[base] += 1
        entity["mall_id"] = base if taken[base] == 1 else f"{base}-{taken[base]}"

    _attach_search_results(entities)

    # Unnamed OSM footprints that sit where AYD lists a mall: a note, not a merge.
    for ev in reviews:
        if ev.rule == "unnamed object within 60 m":
            a, b = by_ref[ev.a], by_ref[ev.b]
            unnamed, listed = (a, b) if not a.names else (b, a)
            for entity in entities:
                if listed.ref in entity["_records"]:
                    entity["review_flags"].append(f"possible_unnamed_osm_footprint_{unnamed.ref}")
                    entity["coordinates_note"] = (
                        (entity["coordinates_note"] + " " if entity["coordinates_note"] else "")
                        + f"An unnamed OSM object tagged shop=mall ({unnamed.ref}) lies {round(ev.distance_m)} m "
                        "from the location AYD lists; confirm on site and name it in OSM."
                    )

    def describe(ref: str) -> dict[str, Any]:
        r = by_ref[ref]
        return {"ref": ref, "source": r.source, "name": r.primary_name, "district": r.district or r.data.get("district_claim_canonical")}

    WORK_DIR.mkdir(parents=True, exist_ok=True)
    payload = {
        "built_at": utc_now(),
        "osm_data_date": prepared.osm_data_date,
        "entities": sorted(entities, key=lambda e: e["mall_id"]),
    }
    (WORK_DIR / "entities.json").write_text(json.dumps(payload, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    (WORK_DIR / "excluded.json").write_text(
        json.dumps(
            {
                "built_at": payload["built_at"],
                "dropped_outside_province": [
                    {"ref": r.ref, "name": r.primary_name, "reason": "Wikidata coordinates fall outside the İstanbul boundary"}
                    for r in prepared.dropped_outside_province
                ],
                "excluded": sorted(excluded, key=lambda e: (e["reason"], fold(e["name"] or ""))),
            },
            ensure_ascii=False,
            indent=1,
        )
        + "\n",
        encoding="utf-8",
    )
    (WORK_DIR / "match_review.json").write_text(
        json.dumps(
            {
                "built_at": payload["built_at"],
                "note": "Pairs the matcher did not decide. Resolve by adding an entry to data/registry/overrides.json.",
                "stale_overrides": stale,
                "pairs": [
                    {**ev.as_dict(), "a_record": describe(ev.a), "b_record": describe(ev.b)}
                    for ev in sorted(reviews, key=lambda e: -e.similarity)
                ],
                "merges_applied": Counter(ev.rule for ev in merges).most_common(),
            },
            ensure_ascii=False,
            indent=1,
        )
        + "\n",
        encoding="utf-8",
    )
    return {
        "records": len(prepared.records),
        "clusters": len(clusters),
        "entities": len(entities),
        "excluded": Counter(e["reason"] for e in excluded).most_common(),
        "review_pairs": len(reviews),
        "stale_overrides": stale,
        "evidence": Counter(e["evidence"] for e in entities).most_common(),
    }


if __name__ == "__main__":
    print(json.dumps(build(), ensure_ascii=False, indent=1))
