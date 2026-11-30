"""Registry step 1 — acquire every source and write normalised snapshots.

Raw responses go to the vault (git-ignored) and the manifest (committed).
Snapshots written to ``data/registry/sources/`` are what the merge step reads,
so the registry can be rebuilt from the repository without network access.
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

from shapely import wkt as shapely_wkt
from shapely.geometry import mapping

from ..fetch import PoliteClient
from ..sources import ayd, osm, wikidata, wikipedia
from ..sources.qlever import OSM_ENDPOINT, OSM_LICENSE, WIKIDATA_ENDPOINT, WIKIDATA_LICENSE, index_description
from ..vault import REPO_ROOT, Vault, utc_now

SOURCES_DIR = REPO_ROOT / "data" / "registry" / "sources"
REFERENCE_DIR = REPO_ROOT / "data" / "reference"
PRIVATE_DIR = REPO_ROOT / "data" / "vault" / "derived"


def _write(path: Path, payload: Any) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(payload, ensure_ascii=False, indent=1, sort_keys=False) + "\n", encoding="utf-8")


def _is_mall_like_lead(tags: dict[str, str]) -> bool:
    """Keep name-based leads that could be a shopping centre building or site.

    Most objects whose name contains "AVM" are single shops (in Turkey small
    household-goods and furniture stores often call themselves "AVM"), bus
    stops or car parks; those are dropped here and counted in the snapshot.
    """
    if any(k in tags for k in ("highway", "public_transport", "railway", "office", "leisure", "tourism")):
        return False
    if tags.get("amenity") not in (None, "marketplace"):
        return False
    if "shop" in tags and tags["shop"] not in ("yes", "department_store"):
        return False
    return (
        "building" in tags
        or tags.get("landuse") in ("retail", "commercial")
        or tags.get("amenity") == "marketplace"
        or tags.get("shop") == "department_store"
    )


def run() -> dict[str, Any]:
    vault = Vault()
    client = PoliteClient(vault=vault)
    started = utc_now()
    meta: dict[str, Any] = {"acquired_at": started, "sources": {}}

    # --- OpenStreetMap -------------------------------------------------
    osm_index = index_description(client, OSM_ENDPOINT, "osm/qlever-index")
    districts = osm.fetch_districts(client)
    district_features = []
    for d in districts:
        geom = shapely_wkt.loads(d["wkt"])
        tags = d["tags"]
        district_features.append(
            {
                "type": "Feature",
                "id": d["osm"],
                "properties": {
                    "osm": d["osm"],
                    "name": d["name"],
                    "name_en": tags.get("name:en"),
                    "wikidata": tags.get("wikidata"),
                },
                "geometry": mapping(geom),
            }
        )
    _write(
        REFERENCE_DIR / "istanbul_districts.geojson",
        {
            "type": "FeatureCollection",
            "name": "İstanbul districts (admin_level=6)",
            "attribution": "© OpenStreetMap contributors (ODbL 1.0)",
            "osm_data_date": osm_index.get("planet_dump_date"),
            "features": sorted(district_features, key=lambda f: f["properties"]["name"]),
        },
    )

    malls = osm.fetch_malls(client)
    signals = osm.fetch_indoor_signals(client)
    mall_features = [osm.to_feature(m, {"indoor_signals": signals.get(m["osm"], {})}) for m in malls]
    _write(
        SOURCES_DIR / "osm_malls.geojson",
        {
            "type": "FeatureCollection",
            "name": "OSM objects tagged shop=mall inside İstanbul (relation 223474)",
            "attribution": "© OpenStreetMap contributors (ODbL 1.0)",
            "osm_data_date": osm_index.get("planet_dump_date"),
            "features": sorted(mall_features, key=lambda f: f["id"]),
        },
    )

    leads = osm.fetch_name_leads(client)
    kept = [osm.to_feature(l) for l in leads if _is_mall_like_lead(l["tags"])]
    _write(
        SOURCES_DIR / "osm_name_leads.geojson",
        {
            "type": "FeatureCollection",
            "name": "OSM objects with a mall-like name that are not tagged shop=mall (leads only)",
            "attribution": "© OpenStreetMap contributors (ODbL 1.0)",
            "osm_data_date": osm_index.get("planet_dump_date"),
            "candidates_before_filter": len(leads),
            "features": sorted(kept, key=lambda f: f["id"]),
        },
    )
    meta["sources"]["osm"] = {
        "via": OSM_ENDPOINT,
        "index": osm_index,
        "license": OSM_LICENSE,
        "districts": len(districts),
        "shop_mall_objects": len(malls),
        "name_leads_kept": len(kept),
        "name_leads_candidates": len(leads),
        "malls_with_any_indoor_signal": len(signals),
    }

    # --- Wikidata ------------------------------------------------------
    wd_index = index_description(client, WIKIDATA_ENDPOINT, "wikidata/qlever-index")
    items = wikidata.fetch_items(client)
    _write(SOURCES_DIR / "wikidata_items.json", {"license": WIKIDATA_LICENSE, "retrieved_at": utc_now(), "items": items})
    meta["sources"]["wikidata"] = {"via": WIKIDATA_ENDPOINT, "index": wd_index, "license": WIKIDATA_LICENSE, "items": len(items)}

    # --- AYD -----------------------------------------------------------
    raw, ayd_info = ayd.fetch_raw(client)
    records = ayd.istanbul_records(raw)
    _write(
        SOURCES_DIR / "ayd_istanbul.json",
        {
            "source": ayd.URL,
            "retrieved_at": ayd_info["retrieved_at"],
            "sha256": ayd_info["sha256"],
            "rights": "© AYD",
            "note": ayd.TERMS_NOTE,
            "records": records,
        },
    )
    _write(PRIVATE_DIR / "ayd_match_points.json", {str(k): v for k, v in ayd.istanbul_match_points(raw).items()})
    meta["sources"]["ayd"] = {"url": ayd.URL, "sha256": ayd_info["sha256"], "all_turkey": len(raw), "istanbul": len(records)}

    # --- Wikipedia (lead only) ------------------------------------------
    wiki = wikipedia.fetch(client)
    _write(
        SOURCES_DIR / "wikipedia_leads.json",
        {
            "source": wiki["url"],
            "revision_id": wiki["revision_id"],
            "retrieved_at": wiki["retrieved_at"],
            "sha256": wiki["sha256"],
            "license": wikipedia.LICENSE,
            "role": "lead only — never sufficient evidence on its own",
            "entries": wiki["entries"],
        },
    )
    meta["sources"]["wikipedia"] = {"url": wiki["url"], "revision_id": wiki["revision_id"], "entries": len(wiki["entries"])}

    meta["sources"]["ibb_acik_veri"] = ibb_portal_status(client)
    meta["sources"]["osm_alternatives_tried"] = OSM_ALTERNATIVES_TRIED
    _write(SOURCES_DIR / "snapshot_meta.json", meta)
    return meta


IBB_PORTAL = "https://data.ibb.gov.tr/"

# Fresher OpenStreetMap routes, tried again on 2026-11-30 from the build
# environment. None could be used; QLever stays the source (DECISIONS.md D-003).
OSM_ALTERNATIVES_TRIED = {
    "tried_on": "2026-11-30",
    "overpass-api.de": "connection dropped during the TLS handshake, every attempt",
    "download.geofabrik.de": "connection dropped during the TLS handshake, every attempt",
    "overpass.kumi.systems": "answered after 88 s; its data is dated 2026-07-28, older than the QLever index",
    "overpass.private.coffee": "front page answers; the API did not answer within 100 s",
    "download.bbbike.org": "has a weekly İstanbul extract, but robots.txt disallows *.pbf for automated clients",
    "download.openstreetmap.fr": "robots.txt disallows everything",
}


def ibb_portal_status(client: PoliteClient) -> dict[str, Any]:
    """Try the municipal open-data portal on every run and record what happened.

    The brief names municipal data (İBB Açık Veri) as a registry source and as
    an authoritative footprint source. Nothing is read from it here: if it
    answers, that is recorded so that a person knows to go and look.
    """
    _, info = client.robots(IBB_PORTAL)
    status: dict[str, Any] = {"url": IBB_PORTAL, "tried_at": info.get("checked_at"), "used": False}
    if info.get("error") or info.get("state") == "unreachable":
        status["status"] = "unreachable from the build environment"
        status["detail"] = f"robots.txt request failed: {info.get('error') or 'no answer'}"
    else:
        status["status"] = "answered"
        status["detail"] = (
            f"robots.txt answered HTTP {info.get('http_status')}. No dataset has been read: "
            "look for shopping-centre and building-footprint datasets and check their licence first."
        )
    return status


if __name__ == "__main__":
    print(json.dumps(run(), ensure_ascii=False, indent=1))
