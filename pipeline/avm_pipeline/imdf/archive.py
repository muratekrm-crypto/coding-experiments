"""Read an IMDF archive directory and work with it in metres."""

from __future__ import annotations

import json
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any

import numpy as np
import shapely
from pyproj import Transformer
from shapely.geometry import shape
from shapely.geometry.base import BaseGeometry

SPEC_PATH = Path(__file__).with_name("spec_1_0_0.json")


def load_spec() -> dict[str, Any]:
    return json.loads(SPEC_PATH.read_text(encoding="utf-8"))


class LocalFrame:
    """Metric frame centred on a venue (azimuthal equidistant projection).

    Indoor distances are a few hundred metres at most, where this projection's
    distortion is far below a millimetre, so areas, overlaps and path lengths
    can be computed with plain planar geometry.
    """

    def __init__(self, lon: float, lat: float):
        self.lon, self.lat = lon, lat
        crs = f"+proj=aeqd +lat_0={lat} +lon_0={lon} +datum=WGS84 +units=m +no_defs"
        self._fwd = Transformer.from_crs("EPSG:4326", crs, always_xy=True)
        self._inv = Transformer.from_crs(crs, "EPSG:4326", always_xy=True)

    def to_xy(self, lon: float, lat: float) -> tuple[float, float]:
        return self._fwd.transform(lon, lat)

    def to_lonlat(self, x: float, y: float) -> tuple[float, float]:
        lon, lat = self._inv.transform(x, y)
        return (round(lon, 8), round(lat, 8))

    def project(self, geom: BaseGeometry) -> BaseGeometry:
        return shapely.transform(geom, lambda c: np.column_stack(self._fwd.transform(c[:, 0], c[:, 1])))

    def unproject(self, geom: BaseGeometry) -> BaseGeometry:
        return shapely.transform(geom, lambda c: np.column_stack(self._inv.transform(c[:, 0], c[:, 1])))


@dataclass
class Archive:
    path: Path
    manifest: dict[str, Any] | None
    collections: dict[str, list[dict[str, Any]]]
    extension: dict[str, Any] = field(default_factory=dict)
    provenance: dict[str, Any] = field(default_factory=dict)
    load_errors: list[str] = field(default_factory=list)

    def features(self, feature_type: str) -> list[dict[str, Any]]:
        return self.collections.get(feature_type, [])

    def by_id(self) -> dict[str, dict[str, Any]]:
        return {f["id"]: f for feats in self.collections.values() for f in feats if isinstance(f, dict) and "id" in f}

    def frame(self) -> LocalFrame:
        venues = self.features("venue")
        if venues and venues[0].get("properties", {}).get("display_point"):
            lon, lat = venues[0]["properties"]["display_point"]["coordinates"][:2]
            return LocalFrame(lon, lat)
        for feats in self.collections.values():
            for f in feats:
                if f.get("geometry"):
                    c = shape(f["geometry"]).centroid
                    return LocalFrame(c.x, c.y)
        raise ValueError("archive has no located feature")


def load_archive(venue_dir: Path) -> Archive:
    """Load ``<venue_dir>/imdf`` and the sidecars next to it."""
    venue_dir = Path(venue_dir)
    imdf_dir = venue_dir / "imdf" if (venue_dir / "imdf").is_dir() else venue_dir
    spec = load_spec()
    errors: list[str] = []
    collections: dict[str, list[dict[str, Any]]] = {}
    manifest = None
    manifest_path = imdf_dir / "manifest.json"
    if manifest_path.exists():
        try:
            manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
        except json.JSONDecodeError as exc:
            errors.append(f"manifest.json is not valid JSON: {exc}")
    else:
        errors.append("manifest.json is missing")
    for name in spec["feature_types"]:
        path = imdf_dir / f"{name}.geojson"
        if not path.exists():
            collections[name] = []
            continue
        try:
            payload = json.loads(path.read_text(encoding="utf-8"))
        except json.JSONDecodeError as exc:
            errors.append(f"{name}.geojson is not valid JSON: {exc}")
            collections[name] = []
            continue
        if payload.get("type") != "FeatureCollection" or not isinstance(payload.get("features"), list):
            errors.append(f"{name}.geojson is not a FeatureCollection")
            collections[name] = []
            continue
        collections[name] = payload["features"]

    def sidecar(filename: str) -> dict[str, Any]:
        path = venue_dir / filename
        if path.exists():
            try:
                return json.loads(path.read_text(encoding="utf-8"))
            except json.JSONDecodeError as exc:
                errors.append(f"{filename} is not valid JSON: {exc}")
        return {}

    return Archive(
        path=venue_dir,
        manifest=manifest,
        collections=collections,
        extension=sidecar("extension.json"),
        provenance=sidecar("provenance.json"),
        load_errors=errors,
    )
