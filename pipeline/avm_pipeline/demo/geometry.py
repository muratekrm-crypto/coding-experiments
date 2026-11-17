"""Geometry helpers for the fictional Demo AVM (local metres, x east, y north)."""

from __future__ import annotations

import math

import shapely
from shapely import affinity
from shapely.geometry import LineString, MultiLineString, MultiPolygon, Point, Polygon, box
from shapely.geometry.base import BaseGeometry
from shapely.ops import linemerge, substring, unary_union

# The east wing is drawn in its own frame (u along the wing, v across it) and
# then turned 30° and moved onto the main block, so nothing in it is parallel
# to the main block's walls.
WING_ANGLE_DEG = 30.0
WING_ORIGIN = (118.0, 37.0)


def south_arc(x0: float = 0.0, x1: float = 120.0, sagitta: float = 12.0, n: int = 40) -> list[tuple[float, float]]:
    """Points of the curved south façade from (x0, 0) to (x1, 0), bulging south."""
    chord = x1 - x0
    radius = (chord**2 / 4 + sagitta**2) / (2 * sagitta)
    cx, cy = (x0 + x1) / 2, radius - sagitta
    pts = []
    for i in range(n + 1):
        x = x0 + chord * i / n
        y = cy - math.sqrt(radius**2 - (x - cx) ** 2)
        pts.append((round(x, 3), round(y, 3)))
    return pts


def arc_y(x: float) -> float:
    """y of the south façade at x (for x in 0..120)."""
    radius = (120.0**2 / 4 + 12.0**2) / (2 * 12.0)
    return (radius - 12.0) - math.sqrt(radius**2 - (x - 60.0) ** 2)


def wing(geom: BaseGeometry) -> BaseGeometry:
    """Place a geometry drawn in the wing frame into the building frame."""
    turned = affinity.rotate(geom, WING_ANGLE_DEG, origin=(0, 0))
    return affinity.translate(turned, WING_ORIGIN[0], WING_ORIGIN[1])


def wing_point(u: float, v: float) -> tuple[float, float]:
    p = wing(Point(u, v))
    return (p.x, p.y)


def rect(x0: float, y0: float, x1: float, y1: float) -> Polygon:
    return box(min(x0, x1), min(y0, y1), max(x0, x1), max(y0, y1))


def wrect(u0: float, v0: float, u1: float, v1: float) -> Polygon:
    return wing(rect(u0, v0, u1, v1))


def ellipse(cx: float, cy: float, rx: float, ry: float, n: int = 48) -> Polygon:
    return Polygon([(cx + rx * math.cos(2 * math.pi * i / n), cy + ry * math.sin(2 * math.pi * i / n)) for i in range(n)])


def clean(geom: BaseGeometry, min_area: float = 0.5) -> Polygon | MultiPolygon | None:
    """Drop slivers and return a valid polygonal geometry (or None)."""
    # Snap to a 1 mm grid: removes zero-width spikes and duplicate points left
    # by cutting shapes whose edges coincide, which would otherwise turn into
    # self-intersections once coordinates are rounded for export.
    geom = shapely.set_precision(geom.buffer(0), 0.001).buffer(0)
    parts = [g for g in getattr(geom, "geoms", [geom]) if g.geom_type == "Polygon" and g.area >= min_area]
    if not parts:
        return None
    return parts[0] if len(parts) == 1 else MultiPolygon(parts)


def largest(geom: BaseGeometry) -> Polygon:
    parts = [g for g in getattr(geom, "geoms", [geom]) if g.geom_type == "Polygon"]
    return max(parts, key=lambda g: g.area)


def shared_edges(a: BaseGeometry, b: BaseGeometry, tol: float = 0.02) -> list[LineString]:
    """Stretches of a's boundary that run along b (within tol), longest first."""
    hit = a.boundary.intersection(b.buffer(tol))
    lines: list[LineString] = []
    if hit.is_empty:
        return lines
    if hit.geom_type == "LineString":
        lines = [hit]
    elif hit.geom_type in ("MultiLineString", "GeometryCollection"):
        parts = [g for g in hit.geoms if g.geom_type == "LineString" and g.length > 0.05]
        merged = linemerge(MultiLineString(parts)) if parts else None
        if merged is None:
            lines = []
        elif merged.geom_type == "LineString":
            lines = [merged]
        else:
            lines = list(merged.geoms)
    return sorted(lines, key=lambda l: -l.length)


def straight_runs(line: LineString) -> list[LineString]:
    """Split a polyline into its straight stretches (collinear segments merged)."""
    coords = list(line.coords)
    runs: list[list[tuple[float, float]]] = []
    for a, b in zip(coords, coords[1:]):
        if math.hypot(b[0] - a[0], b[1] - a[1]) < 1e-6:
            continue
        heading = math.atan2(b[1] - a[1], b[0] - a[0])
        if runs:
            pa, pb = runs[-1][-2], runs[-1][-1]
            previous = math.atan2(pb[1] - pa[1], pb[0] - pa[0])
            turn = abs((heading - previous + math.pi) % (2 * math.pi) - math.pi)
            if turn < 1e-3:
                runs[-1][-1] = b
                continue
        runs.append([a, b])
    return [LineString(r) for r in runs]


def door_on(line: LineString, width: float, at: float = 0.5) -> LineString:
    """A door of the given width on the longest straight stretch of a shared edge.

    A door is a straight opening in one wall, so it is never laid across a
    corner of the edge the two units share.
    """
    run = max(straight_runs(line), key=lambda r: r.length)
    width = min(width, run.length * 0.9)
    centre = run.length * at
    start = max(0.0, min(run.length - width, centre - width / 2))
    seg = substring(run, start, start + width)
    return LineString([seg.coords[0], seg.coords[-1]])


def union(*geoms: BaseGeometry) -> BaseGeometry:
    return unary_union([g for g in geoms if g is not None and not g.is_empty])
