"""Wikidata source for the mall registry (CC0, read through QLever).

Items are selected two ways and the union is kept, because neither is complete
on its own:

* instance of (a subclass of) *shopping center* (Q11315) with coordinates
  inside a generous bounding box around İstanbul — confirmed later against the
  real province boundary;
* the same class with a "located in" chain (P131) that reaches İstanbul (Q406)
  or İstanbul Province (Q534799) — catches items that have no coordinates.

The class tree under *shopping center* also contains arcades, bazaars and
markets; the item's own classes are kept so that the registry can route those
to the edge-case list instead of silently treating them as malls.
"""

from __future__ import annotations

from collections import defaultdict
from typing import Any

from ..fetch import PoliteClient
from .qlever import WIKIDATA_ENDPOINT, WIKIDATA_LICENSE, sparql

PREFIXES = """
PREFIX wd: <http://www.wikidata.org/entity/>
PREFIX wdt: <http://www.wikidata.org/prop/direct/>
PREFIX rdfs: <http://www.w3.org/2000/01/rdf-schema#>
PREFIX skos: <http://www.w3.org/2004/02/skos/core#>
PREFIX schema: <http://schema.org/>
PREFIX geof: <http://www.opengis.net/def/function/geosparql/>
"""

Q_SHOPPING_CENTER = "Q11315"
Q_ISTANBUL = "Q406"
Q_ISTANBUL_PROVINCE = "Q534799"

# Generous box around the province; the pipeline re-checks against the boundary.
BBOX = {"south": 40.70, "north": 41.70, "west": 27.90, "east": 30.00}

ENTITY = "http://www.wikidata.org/entity/"
DIRECT = "http://www.wikidata.org/prop/direct/"

# Properties copied into the registry record (everything else stays in the vault).
PROPS = {
    "P31": "instance_of",
    "P625": "coordinates",
    "P856": "official_website",
    "P1448": "official_name",
    "P571": "inception",
    "P1619": "date_of_official_opening",
    "P576": "dissolved",
    "P3999": "date_of_official_closure",
    "P5817": "state_of_use",
    "P1101": "floors_above_ground",
    "P1139": "floors_below_ground",
    "P131": "located_in",
    "P6375": "street_address",
    "P127": "owned_by",
    "P137": "operator",
    "P402": "osm_relation_id",
    "P10689": "osm_way_id",
    "P11693": "osm_node_id",
    "P1366": "replaced_by",
    "P1365": "replaces",
}


def _qid(iri: str) -> str:
    return iri[len(ENTITY):] if iri.startswith(ENTITY) else iri


def _chunks(items: list[str], size: int):
    for i in range(0, len(items), size):
        yield items[i : i + size]


def select_items(client: PoliteClient) -> dict[str, set[str]]:
    """QID -> set of selection methods that found it ("bbox", "p131")."""
    found: dict[str, set[str]] = defaultdict(set)
    bbox_query = PREFIXES + f"""
    SELECT DISTINCT ?item WHERE {{
      ?item wdt:P31/wdt:P279* wd:{Q_SHOPPING_CENTER} .
      ?item wdt:P625 ?c .
      BIND(geof:latitude(?c) AS ?lat) BIND(geof:longitude(?c) AS ?lon)
      FILTER(?lat > {BBOX['south']} && ?lat < {BBOX['north']} && ?lon > {BBOX['west']} && ?lon < {BBOX['east']})
    }}
    """
    for row in sparql(client, WIKIDATA_ENDPOINT, bbox_query, source_id="wikidata/malls-bbox", license=WIKIDATA_LICENSE):
        found[_qid(row["item"])].add("bbox")
    p131_query = PREFIXES + f"""
    SELECT DISTINCT ?item WHERE {{
      ?item wdt:P31/wdt:P279* wd:{Q_SHOPPING_CENTER} .
      ?item wdt:P131+ ?a .
      VALUES ?a {{ wd:{Q_ISTANBUL} wd:{Q_ISTANBUL_PROVINCE} }}
    }}
    """
    for row in sparql(client, WIKIDATA_ENDPOINT, p131_query, source_id="wikidata/malls-p131", license=WIKIDATA_LICENSE):
        found[_qid(row["item"])].add("p131")
    return dict(found)


def fetch_items(client: PoliteClient) -> list[dict[str, Any]]:
    selection = select_items(client)
    qids = sorted(selection, key=lambda q: int(q[1:]))
    claims: dict[str, dict[str, list[str]]] = defaultdict(lambda: defaultdict(list))
    labels: dict[str, dict[str, str]] = defaultdict(dict)
    aliases: dict[str, dict[str, list[str]]] = defaultdict(lambda: defaultdict(list))
    descriptions: dict[str, dict[str, str]] = defaultdict(dict)
    sitelinks: dict[str, dict[str, str]] = defaultdict(dict)

    for n, chunk in enumerate(_chunks(qids, 150)):
        values = " ".join(f"wd:{q}" for q in chunk)
        claim_query = PREFIXES + f"""
        SELECT ?item ?p ?v WHERE {{
          VALUES ?item {{ {values} }}
          ?item ?p ?v .
          FILTER(STRSTARTS(STR(?p), "{DIRECT}"))
        }}
        """
        for row in sparql(client, WIKIDATA_ENDPOINT, claim_query, source_id=f"wikidata/mall-claims-{n}", license=WIKIDATA_LICENSE):
            claims[_qid(row["item"])][row["p"][len(DIRECT):]].append(row["v"])
        text_query = PREFIXES + f"""
        SELECT ?item ?kind ?text (LANG(?text) AS ?lang) WHERE {{
          VALUES ?item {{ {values} }}
          {{ ?item rdfs:label ?text . BIND("label" AS ?kind) }}
          UNION {{ ?item skos:altLabel ?text . BIND("alias" AS ?kind) }}
          UNION {{ ?item schema:description ?text . BIND("description" AS ?kind) }}
          FILTER(LANG(?text) = "tr" || LANG(?text) = "en")
        }}
        """
        for row in sparql(client, WIKIDATA_ENDPOINT, text_query, source_id=f"wikidata/mall-labels-{n}", license=WIKIDATA_LICENSE):
            qid, lang, text = _qid(row["item"]), row["lang"], row["text"]
            if row["kind"] == "label":
                labels[qid][lang] = text
            elif row["kind"] == "alias":
                aliases[qid][lang].append(text)
            else:
                descriptions[qid][lang] = text
        link_query = PREFIXES + f"""
        SELECT ?item ?article ?site WHERE {{
          VALUES ?item {{ {values} }}
          ?article schema:about ?item .
          ?article schema:isPartOf ?site .
          VALUES ?site {{ <https://tr.wikipedia.org/> <https://en.wikipedia.org/> }}
        }}
        """
        for row in sparql(client, WIKIDATA_ENDPOINT, link_query, source_id=f"wikidata/mall-sitelinks-{n}", license=WIKIDATA_LICENSE):
            site = "trwiki" if "tr.wikipedia" in row["site"] else "enwiki"
            sitelinks[_qid(row["item"])][site] = row["article"]

    # Resolve labels of entity-valued claims we keep (class, admin unit, owner, state of use).
    referenced: set[str] = set()
    for qid in qids:
        for pid in ("P31", "P131", "P127", "P137", "P5817", "P1366", "P1365"):
            for value in claims[qid].get(pid, []):
                if value.startswith(ENTITY):
                    referenced.add(_qid(value))
    ref_labels: dict[str, dict[str, str]] = defaultdict(dict)
    for n, chunk in enumerate(_chunks(sorted(referenced), 200)):
        values = " ".join(f"wd:{q}" for q in chunk)
        query = PREFIXES + f"""
        SELECT ?q ?l (LANG(?l) AS ?lang) WHERE {{
          VALUES ?q {{ {values} }}
          ?q rdfs:label ?l .
          FILTER(LANG(?l) = "tr" || LANG(?l) = "en")
        }}
        """
        for row in sparql(client, WIKIDATA_ENDPOINT, query, source_id=f"wikidata/referenced-labels-{n}", license=WIKIDATA_LICENSE):
            ref_labels[_qid(row["q"])][row["lang"]] = row["l"]

    def ref(value: str) -> dict[str, Any]:
        qid = _qid(value)
        return {"qid": qid, "label_tr": ref_labels[qid].get("tr"), "label_en": ref_labels[qid].get("en")}

    items = []
    for qid in qids:
        item_claims = claims[qid]
        record: dict[str, Any] = {
            "qid": qid,
            "url": ENTITY + qid,
            "selected_by": sorted(selection[qid]),
            "label_tr": labels[qid].get("tr"),
            "label_en": labels[qid].get("en"),
            "aliases_tr": aliases[qid].get("tr", []),
            "aliases_en": aliases[qid].get("en", []),
            "description_tr": descriptions[qid].get("tr"),
            "description_en": descriptions[qid].get("en"),
            "sitelinks": sitelinks.get(qid, {}),
        }
        for pid, name in PROPS.items():
            values = item_claims.get(pid, [])
            if pid in ("P31", "P131", "P127", "P137", "P5817", "P1366", "P1365"):
                record[name] = [ref(v) for v in values]
            else:
                record[name] = values
        items.append(record)
    return items


def parse_point(wkt_point: str) -> tuple[float, float] | None:
    """'POINT(29.0 41.0)' -> (lon, lat)."""
    text = wkt_point.strip()
    if not text.upper().startswith("POINT"):
        return None
    inner = text[text.index("(") + 1 : text.rindex(")")].split()
    try:
        return float(inner[0]), float(inner[1])
    except (ValueError, IndexError):
        return None
