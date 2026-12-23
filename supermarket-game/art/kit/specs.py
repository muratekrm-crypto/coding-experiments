"""Reads the tables the game itself uses: materials, inks, package and furniture sizes.

Nothing here is a second source: sizes and colours are changed in src/data/specs, never in a script.
"""
from __future__ import annotations

import difflib
import json
import os
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
SPECS = Path(os.environ.get("SC_SPECS") or ROOT / "src" / "data" / "specs")
_cache: dict = {}


def table(name):
    """A table by its path without ending: 'packages', 'furniture/shelving'."""
    if name not in _cache:
        f = SPECS / f"{name}.json"
        if not f.exists():
            raise FileNotFoundError(f"no table {f}")
        _cache[name] = json.loads(f.read_text())
    return _cache[name]


def files():
    """Every table, for the cache key of a build."""
    return sorted(SPECS.rglob("*.json"))


def materials():
    """name -> {number, ink, roughness, metal, coat, grain, grainSize, grainStrength}"""
    return table("materials")["materials"]


def material_number(name):
    m = materials().get(name)
    if m is None:
        close = difflib.get_close_matches(name, materials(), 3, 0.4)
        raise KeyError(f"unknown material '{name}'" + (f"; did you mean {', '.join(close)}?" if close else ""))
    return int(m["number"])


def material_by_number(k):
    if "by number" not in _cache:
        _cache["by number"] = {int(m["number"]): dict(m, name=n) for n, m in materials().items()}
    return _cache["by number"][int(k)]


def ink(name):
    return table("palette")[name]


def entry(where):
    """'packages:tin' or 'furniture/shelving:wall_shelf'."""
    t, _, name = where.partition(":")
    e = table(t).get(name)
    if e is None:
        raise KeyError(f"no '{name}' in {t}.json; it has {', '.join(table(t))}")
    return dict(e, id=name)


def size_of(e):
    """Width, height, depth."""
    return (float(e["w"]), float(e["h"]), float(e["d"]))
