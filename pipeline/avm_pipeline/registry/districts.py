"""İstanbul's 39 districts: point-in-polygon assignment and Avrupa/Anadolu side."""

from __future__ import annotations

import json
import math
from functools import lru_cache
from typing import Any

from shapely.geometry import Point, shape
from shapely.prepared import prep

from ..textnorm import fold
from ..vault import REPO_ROOT

DISTRICTS_PATH = REPO_ROOT / "data" / "reference" / "istanbul_districts.geojson"

# The 14 districts on the Anatolian side of the Bosphorus; the other 25 are on
# the European side. This is administrative geography, not a fact about any
# mall. tests/test_districts.py checks the table against the OSM boundaries:
# 39 names, every name present in OSM, and the two groups separated by the
# Bosphorus.
ANATOLIAN_DISTRICTS = frozenset(
    {
        "Adalar",
        "Ataşehir",
        "Beykoz",
        "Çekmeköy",
        "Kadıköy",
        "Kartal",
        "Maltepe",
        "Pendik",
        "Sancaktepe",
        "Sultanbeyli",
        "Şile",
        "Tuzla",
        "Ümraniye",
        "Üsküdar",
    }
)


class Districts:
    def __init__(self, path=DISTRICTS_PATH):
        fc = json.loads(path.read_text(encoding="utf-8"))
        self.osm_data_date = fc.get("osm_data_date")
        self.features: list[dict[str, Any]] = fc["features"]
        self._shapes = [(f["properties"]["name"], shape(f["geometry"])) for f in self.features]
        self._prepared = [(name, prep(geom), geom) for name, geom in self._shapes]
        self._by_fold = {fold(name): name for name, _ in self._shapes}

    @property
    def names(self) -> list[str]:
        return sorted(name for name, _ in self._shapes)

    def locate(self, lon: float, lat: float) -> str | None:
        point = Point(lon, lat)
        for name, prepared, _ in self._prepared:
            if prepared.covers(point):
                return name
        return None

    def canonical(self, claim: str | None) -> str | None:
        """Map a district name as written by a source to the OSM spelling."""
        if not claim:
            return None
        key = fold(claim)
        if key in self._by_fold:
            return self._by_fold[key]
        # Sources still use "Eyüp" for Eyüpsultan (renamed in 2017).
        if key == "eyup":
            return self._by_fold.get("eyupsultan")
        return None

    def side(self, district: str | None) -> str | None:
        if not district:
            return None
        return "Anadolu" if district in ANATOLIAN_DISTRICTS else "Avrupa"

    def geometry(self, name: str):
        for n, geom in self._shapes:
            if n == name:
                return geom
        raise KeyError(name)


@lru_cache(maxsize=1)
def districts() -> Districts:
    return Districts()


def haversine_m(a: tuple[float, float], b: tuple[float, float]) -> float:
    """Great-circle distance in metres between two (lon, lat) points."""
    lon1, lat1, lon2, lat2 = map(math.radians, (a[0], a[1], b[0], b[1]))
    h = math.sin((lat2 - lat1) / 2) ** 2 + math.cos(lat1) * math.cos(lat2) * math.sin((lon2 - lon1) / 2) ** 2
    return 2 * 6_371_008.8 * math.asin(math.sqrt(h))
