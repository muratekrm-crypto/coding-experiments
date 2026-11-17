"""OpenStreetMap source for the mall registry (read through QLever).

Fetches, for the İstanbul province boundary (OSM relation 223474):

* the 39 district boundaries (``admin_level=6``), used to assign each mall to a
  district by point-in-polygon;
* every object tagged ``shop=mall``, including lifecycle-prefixed variants
  (``disused:shop=mall`` …) that signal a closed or planned mall;
* named objects that look like malls but are not tagged ``shop=mall`` — leads
  only, never registry entries on their own;
* how much indoor mapping already exists inside each mall footprint.

All of it is ODbL data and must carry "© OpenStreetMap contributors".
"""

from __future__ import annotations

from collections import defaultdict
from typing import Any

from shapely import wkt as shapely_wkt
from shapely.geometry import mapping

from ..fetch import PoliteClient
from .qlever import OSM_ENDPOINT, OSM_LICENSE, sparql

ISTANBUL_RELATION_ID = 223474

PREFIXES = """
PREFIX osmkey: <https://www.openstreetmap.org/wiki/Key:>
PREFIX osmrel: <https://www.openstreetmap.org/relation/>
PREFIX osm: <https://www.openstreetmap.org/>
PREFIX osmmeta: <https://www.openstreetmap.org/meta/>
PREFIX ogc: <http://www.opengis.net/rdf#>
PREFIX geo: <http://www.opengis.net/ont/geosparql#>
PREFIX rdf: <http://www.w3.org/1999/02/22-rdf-syntax-ns#>
PREFIX xsd: <http://www.w3.org/2001/XMLSchema#>
"""

KEY_PREFIX = "https://www.openstreetmap.org/wiki/Key:"
OSM_PREFIX = "https://www.openstreetmap.org/"

# Lifecycle prefixes (https://wiki.openstreetmap.org/wiki/Lifecycle_prefix)
LIFECYCLE_KEYS = [
    "disused:shop",
    "abandoned:shop",
    "was:shop",
    "demolished:shop",
    "razed:shop",
    "removed:shop",
    "construction:shop",
    "proposed:shop",
    "planned:shop",
]

# Names that suggest a shopping centre. Used only to find leads among objects
# that are not tagged shop=mall.
LEAD_NAME_REGEX = (
    "AVM|Alışveriş Merkezi|Alisveris Merkezi|ALIŞVERİŞ MERKEZİ|Shopping Mall|"
    "Shopping Cent|Outlet|Alışveriş ve Yaşam Merkezi"
)


def osm_ref(iri: str) -> str:
    """'https://www.openstreetmap.org/way/123' -> 'way/123'."""
    return iri[len(OSM_PREFIX):] if iri.startswith(OSM_PREFIX) else iri


def fetch_districts(client: PoliteClient) -> list[dict[str, Any]]:
    query = PREFIXES + f"""
    SELECT ?d ?name ?wkt WHERE {{
      osmrel:{ISTANBUL_RELATION_ID} ogc:sfContains ?d .
      ?d rdf:type osm:relation .
      ?d osmkey:admin_level "6"^^xsd:int .
      ?d osmkey:boundary "administrative" .
      ?d osmkey:name ?name .
      ?d geo:hasGeometry/geo:asWKT ?wkt .
    }} ORDER BY ?name
    """
    rows = sparql(client, OSM_ENDPOINT, query, source_id="osm/istanbul-districts", license=OSM_LICENSE)
    tags = _fetch_tags_for(
        client,
        f"""osmrel:{ISTANBUL_RELATION_ID} ogc:sfContains ?m .
            ?m rdf:type osm:relation .
            ?m osmkey:admin_level "6"^^xsd:int .
            ?m osmkey:boundary "administrative" .""",
        source_id="osm/istanbul-districts-tags",
    )
    out = []
    for row in rows:
        ref = osm_ref(row["d"])
        out.append({"osm": ref, "name": row["name"], "tags": tags.get(ref, {}), "wkt": row["wkt"]})
    return out


def _fetch_tags_for(client: PoliteClient, pattern: str, *, source_id: str) -> dict[str, dict[str, str]]:
    query = PREFIXES + f"""
    SELECT ?m ?key ?value WHERE {{
      {pattern}
      ?m ?key ?value .
      FILTER(STRSTARTS(STR(?key), "{KEY_PREFIX}"))
    }}
    """
    rows = sparql(client, OSM_ENDPOINT, query, source_id=source_id, license=OSM_LICENSE)
    tags: dict[str, dict[str, str]] = defaultdict(dict)
    for row in rows:
        tags[osm_ref(row["m"])][row["key"][len(KEY_PREFIX):]] = row["value"]
    return dict(tags)


def _fetch_objects(client: PoliteClient, pattern: str, *, source_id: str) -> list[dict[str, Any]]:
    """Objects matching ``pattern`` (which binds ?m) with tags, geometry and edit metadata."""
    geo_query = PREFIXES + f"""
    SELECT ?m ?wkt ?ts ?version WHERE {{
      {pattern}
      ?m geo:hasGeometry/geo:asWKT ?wkt .
      OPTIONAL {{ ?m osmmeta:timestamp ?ts }}
      OPTIONAL {{ ?m osmmeta:version ?version }}
    }}
    """
    geo_rows = sparql(client, OSM_ENDPOINT, geo_query, source_id=source_id + "-geometry", license=OSM_LICENSE)
    tags = _fetch_tags_for(client, pattern, source_id=source_id + "-tags")
    objects = []
    seen = set()
    for row in geo_rows:
        ref = osm_ref(row["m"])
        if ref in seen:
            continue
        seen.add(ref)
        objects.append(
            {
                "osm": ref,
                "tags": tags.get(ref, {}),
                "wkt": row["wkt"],
                "osm_timestamp": row.get("ts"),
                "osm_version": int(row["version"]) if row.get("version") else None,
            }
        )
    return objects


def fetch_malls(client: PoliteClient) -> list[dict[str, Any]]:
    pattern = f"""osmrel:{ISTANBUL_RELATION_ID} ogc:sfContains ?m .
                 ?m osmkey:shop "mall" ."""
    objects = _fetch_objects(client, pattern, source_id="osm/istanbul-shop-mall")
    for obj in objects:
        obj["lifecycle"] = None
    for key in LIFECYCLE_KEYS:
        pattern = f"""osmrel:{ISTANBUL_RELATION_ID} ogc:sfContains ?m .
                     ?m <{KEY_PREFIX}{key}> "mall" ."""
        prefixed = _fetch_objects(client, pattern, source_id=f"osm/istanbul-{key.replace(':', '-')}-mall")
        for obj in prefixed:
            obj["lifecycle"] = key.split(":")[0]
        objects.extend(prefixed)
    return objects


def fetch_name_leads(client: PoliteClient) -> list[dict[str, Any]]:
    pattern = f"""osmrel:{ISTANBUL_RELATION_ID} ogc:sfContains ?m .
                 ?m osmkey:name ?leadname .
                 FILTER(REGEX(?leadname, "{LEAD_NAME_REGEX}", "i"))
                 FILTER NOT EXISTS {{ ?m osmkey:shop "mall" }}"""
    return _fetch_objects(client, pattern, source_id="osm/istanbul-mall-name-leads")


_TR_CLASSES = {
    "i": "[iıİI]",
    "s": "[sşSŞ]",
    "g": "[gğGĞ]",
    "u": "[uüUÜ]",
    "o": "[oöOÖ]",
    "c": "[cçCÇ]",
    "a": "[aâAÂ]",
}


def turkish_regex(folded_token: str) -> str:
    """Regex that finds a folded token in text written with Turkish letters."""
    return "".join(_TR_CLASSES.get(ch, ch) for ch in folded_token)


def fetch_named_objects(client: PoliteClient, folded_tokens: list[str], *, source_id: str) -> list[dict[str, Any]]:
    """Second pass: any OSM object in İstanbul whose name contains one of the tokens.

    Used to find malls that sources list but OSM does not tag ``shop=mall``
    (they may be mapped as ``building=retail``, ``landuse=retail`` …), so that
    their position can come from OSM instead of staying unknown.
    """
    objects: list[dict[str, Any]] = []
    for i in range(0, len(folded_tokens), 25):
        chunk = folded_tokens[i : i + 25]
        regex = "|".join(turkish_regex(t) for t in chunk)
        pattern = f"""osmrel:{ISTANBUL_RELATION_ID} ogc:sfContains ?m .
                     ?m osmkey:name ?leadname .
                     FILTER(REGEX(?leadname, "{regex}", "i"))
                     FILTER NOT EXISTS {{ ?m osmkey:shop "mall" }}"""
        objects.extend(_fetch_objects(client, pattern, source_id=f"{source_id}-{i // 25}"))
    return objects


INDOOR_SIGNALS = {
    # signal name -> triple pattern on ?x
    "indoor_tagged": "?x osmkey:indoor ?v .",
    "level_tagged": "?x osmkey:level ?v .",
    "shops_inside": "?x osmkey:shop ?v .",
    "toilets": '?x osmkey:amenity "toilets" .',
    "elevators": '?x osmkey:highway "elevator" .',
    "conveying": "?x osmkey:conveying ?v .",
    "entrances": "?x osmkey:entrance ?v .",
}


def fetch_indoor_signals(client: PoliteClient) -> dict[str, dict[str, int]]:
    """Per mall footprint: how many OSM objects carrying each indoor signal lie inside it."""
    out: dict[str, dict[str, int]] = defaultdict(dict)
    for signal, triple in INDOOR_SIGNALS.items():
        query = PREFIXES + f"""
        SELECT ?m (COUNT(DISTINCT ?x) AS ?n) WHERE {{
          osmrel:{ISTANBUL_RELATION_ID} ogc:sfContains ?m .
          ?m osmkey:shop "mall" .
          ?m ogc:sfContains ?x .
          {triple}
        }} GROUP BY ?m
        """
        rows = sparql(client, OSM_ENDPOINT, query, source_id=f"osm/indoor-signal-{signal}", license=OSM_LICENSE)
        for row in rows:
            out[osm_ref(row["m"])][signal] = int(row["n"])
    return dict(out)


def to_feature(obj: dict[str, Any], extra_props: dict[str, Any] | None = None) -> dict[str, Any]:
    """GeoJSON feature with the object's full geometry and a point guaranteed to lie inside it."""
    geom = shapely_wkt.loads(obj["wkt"])
    point = geom if geom.geom_type == "Point" else geom.representative_point()
    props = {
        "osm": obj["osm"],
        "osm_url": OSM_PREFIX + obj["osm"],
        "tags": obj["tags"],
        "osm_timestamp": obj.get("osm_timestamp"),
        "osm_version": obj.get("osm_version"),
        "lifecycle": obj.get("lifecycle"),
        "geometry_type": geom.geom_type,
        "point": [round(point.x, 7), round(point.y, 7)],
    }
    if extra_props:
        props.update(extra_props)
    return {"type": "Feature", "id": obj["osm"], "properties": props, "geometry": mapping(geom)}
