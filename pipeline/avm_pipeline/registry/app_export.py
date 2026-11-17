"""Write the slim registry and district outlines the app's discovery screen loads.

``apps/web/public/data/registry.json``  one compact record per mall, each
                                        carrying its sources so the app can
                                        show where every value came from;
``apps/web/public/data/districts.json`` simplified district outlines for the
                                        overview map (display only — district
                                        assignment uses the full boundaries).

The app shows these rows as an unverified draft: no row has been checked by a
person, and the UI says so.
"""

from __future__ import annotations

import json
from typing import Any

from shapely.geometry import mapping, shape

from ..vault import REPO_ROOT

REGISTRY_PATH = REPO_ROOT / "data" / "registry" / "istanbul_malls.json"
DISTRICTS_PATH = REPO_ROOT / "data" / "reference" / "istanbul_districts.geojson"
OUT_DIR = REPO_ROOT / "apps" / "web" / "public" / "data"


def _round(geometry: dict[str, Any], digits: int = 4) -> dict[str, Any]:
    def walk(obj: Any) -> Any:
        if isinstance(obj, (list, tuple)) and obj and isinstance(obj[0], (int, float)):
            return [round(obj[0], digits), round(obj[1], digits)]
        return [walk(o) for o in obj]

    return {"type": geometry["type"], "coordinates": walk(geometry["coordinates"])}


def export() -> dict[str, Any]:
    registry = json.loads(REGISTRY_PATH.read_text(encoding="utf-8"))
    malls = []
    for m in registry["malls"]:
        malls.append({
            "id": m["mall_id"],
            "name": m["name"],
            "name_source": m["name_source"],
            "aliases": [a["name"] for a in m["aliases"]][:6],
            "district": m["district"],
            "district_source": m["district_source"],
            "side": m["side"],
            "address": m["address"],
            "address_source": m["address_source"],
            "lat": m["lat"],
            "lon": m["lon"],
            "coordinates_source": m["coordinates_source"],
            "website": m["website"],
            "website_reached": m["website_reached"],
            "website_status": m["website_status"],
            "status": m["status"],
            "status_confidence": m["status_confidence"],
            "status_evidence": m["status_evidence"],
            "status_notes": m["status_notes"],
            "opening_year": m["opening_year"],
            "grade": m["data_grade"],
            "grade_basis": m["grade_basis"],
            "grade_needs": m["grade_needs"],
            "floor_plan_form": m["floor_plan_form"],
            "map_platform": m["interactive_map_platform"],
            "evidence": m["evidence"],
            "evidence_sources": m["evidence_sources"],
            "edge_cases": [c["type"] for c in m["edge_cases"]],
            "sources": [
                {"source": s["source"], "ref": s["ref"], "url": s["url"]} for s in m["sources"]
            ],
            "last_verified": m["last_verified"],
        })
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    payload = {
        "generated": registry["generated"],
        "verification": registry["verification"],
        "osm_data_date": registry["osm_data_date"],
        "attribution": [
            "© OpenStreetMap contributors (ODbL 1.0)",
            "Wikidata (CC0 1.0)",
            "AYD — Alışveriş Merkezleri ve Yatırımcıları Derneği (directory used as a cross-reference)",
            "tr.wikipedia.org (CC BY-SA 4.0) — lead only",
        ],
        "grades": registry["grades"],
        "count": len(malls),
        "malls": malls,
    }
    (OUT_DIR / "registry.json").write_text(json.dumps(payload, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")

    districts = json.loads(DISTRICTS_PATH.read_text(encoding="utf-8"))
    features = []
    for f in districts["features"]:
        geom = shape(f["geometry"]).simplify(0.0012, preserve_topology=True)
        features.append({
            "type": "Feature",
            "properties": {"name": f["properties"]["name"]},
            "geometry": _round(mapping(geom)),
        })
    (OUT_DIR / "districts.json").write_text(
        json.dumps({"type": "FeatureCollection", "attribution": "© OpenStreetMap contributors (ODbL 1.0)",
                    "note": "Simplified for display only.", "features": features}, ensure_ascii=False, separators=(",", ":")) + "\n",
        encoding="utf-8",
    )
    return {
        "malls": len(malls),
        "registry_bytes": (OUT_DIR / "registry.json").stat().st_size,
        "districts_bytes": (OUT_DIR / "districts.json").stat().st_size,
    }


if __name__ == "__main__":
    print(json.dumps(export(), indent=1))
