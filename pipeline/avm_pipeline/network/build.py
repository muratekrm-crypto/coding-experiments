"""Build a venue's walking network from its IMDF archive.

The network is computed here, once, and shipped inside the mall pack; the
phone only runs A* on it. Because the validator audits this same network, a
route the app can draw is a route the pipeline has checked.

How it is built, per level:

1. The walkable area is the union of walkway-type units minus kiosks and
   fixtures, shrunk by a clearance so paths keep away from walls.
2. Nodes are the corners of that shrunk area, one node per door (the middle of
   each opening) with an "approach" node just inside the walkable area, and
   one node per amenity standing in a walkway.
3. Two nodes are joined when the straight line between them stays inside the
   walkable area (a visibility graph), so routes are the true shortest paths
   around atriums, kiosks and angled corridors rather than a grid
   approximation.

Vertical and same-level connectors come from IMDF relationships:

* lift       — a car node per served level; boarding carries the waiting time;
* stairs     — both directions, never step-free;
* escalator / travelator — one directed edge, in the verified direction only.
  A connector whose direction is unknown gets **no edge** and is listed under
  ``excluded_connectors`` so the app can show it without routing over it;
* ramp, steps — edges between the two ends of the unit on the same level.

Edge costs are seconds. The profiles ("fastest", "step_free", "no_escalator") are
applied on the device by leaving out edge kinds; nothing is baked in here.
"""

from __future__ import annotations

import math
from collections import defaultdict
from typing import Any

from shapely.geometry import LineString, Point, shape
from shapely.geometry.base import BaseGeometry
from shapely.ops import nearest_points, unary_union
from shapely.prepared import prep

from ..imdf.archive import Archive, LocalFrame

WALKABLE_UNIT_CATEGORIES = {"walkway", "walkway.island", "unenclosedarea", "lobby", "footbridge", "platform", "terrace"}
CONNECTOR_UNIT_CATEGORIES = {"elevator", "escalator", "stairs", "movingwalkway", "ramp", "steps"}

CLEARANCE_M = 0.5
WALK_SPEED_MPS = 1.25
DOOR_COST_S = 2.0
LIFT_WAIT_S = 35.0
LIFT_PER_LEVEL_S = 6.0
LIFT_ALIGHT_S = 4.0
STAIRS_UP_S = 20.0
STAIRS_DOWN_S = 16.0
ESCALATOR_S = 22.0
TRAVELATOR_S = 40.0
RAMP_SPEED_MPS = 0.9
STEPS_SPEED_MPS = 0.6
STEPS_PENALTY_S = 4.0

# Edge kinds a profile must leave out. Mirrored in packages/core/src/routing/astar.ts.
#   step_free     lifts and ramps only (the brief's wording);
#   no_escalator  the brief's "avoid escalators (for strollers)": a route that can
#                 be walked with a stroller, so no stairs or steps either; lifts,
#                 ramps and travelators remain (DECISIONS.md D-029).
PROFILE_EXCLUDES = {
    "fastest": set(),
    "step_free": {"stairs", "steps", "escalator", "movingwalkway"},
    "no_escalator": {"escalator", "stairs", "steps"},
}

# Openings that must never become part of the walking network, whatever else
# has let them through: the validator and the database already refuse them
# (IMDF guidance: emergency exits and service doors are not captured), and the
# brief forbids routing through an emergency exit.
NEVER_ROUTED_OPENING_CATEGORIES = {"emergencyexit", "service"}


class Network:
    def __init__(self, frame: LocalFrame):
        self.frame = frame
        self.nodes: list[dict[str, Any]] = []
        self.edges: list[dict[str, Any]] = []
        self.excluded: list[dict[str, Any]] = []
        self.warnings: list[str] = []
        self._index: dict[str, int] = {}

    def node(self, key: str, level: int, x: float, y: float, kind: str, **extra: Any) -> int:
        if key in self._index:
            return self._index[key]
        lon, lat = self.frame.to_lonlat(x, y)
        idx = len(self.nodes)
        self.nodes.append({"id": idx, "key": key, "level": level, "x": round(x, 2), "y": round(y, 2),
                           "lon": lon, "lat": lat, "kind": kind, **extra})
        self._index[key] = idx
        return idx

    def edge(self, a: int, b: int, kind: str, cost: float, length: float = 0.0, *, both: bool = True, **extra: Any) -> None:
        if a == b:
            return
        self.edges.append({"a": a, "b": b, "kind": kind, "cost": round(cost, 2), "len": round(length, 2),
                           "both": both, **extra})

    def adjacency(self, profile: str = "fastest") -> dict[int, list[tuple[int, float]]]:
        excluded = PROFILE_EXCLUDES[profile]
        adj: dict[int, list[tuple[int, float]]] = defaultdict(list)
        for e in self.edges:
            if e["kind"] in excluded:
                continue
            adj[e["a"]].append((e["b"], e["cost"]))
            if e["both"]:
                adj[e["b"]].append((e["a"], e.get("cost_back", e["cost"])))
        return adj

    def reachable(self, start: int, profile: str = "fastest") -> set[int]:
        adj = self.adjacency(profile)
        seen = {start}
        stack = [start]
        while stack:
            n = stack.pop()
            for m, _ in adj.get(n, ()):
                if m not in seen:
                    seen.add(m)
                    stack.append(m)
        return seen

    def shortest(self, start: int, goals: set[int], profile: str = "fastest") -> tuple[float, list[str]] | None:
        """Dijkstra from ``start`` to the nearest goal: (cost in seconds, edge kinds used). For tests and audits."""
        import heapq

        excluded = PROFILE_EXCLUDES[profile]
        adj: dict[int, list[tuple[int, float, str]]] = defaultdict(list)
        for e in self.edges:
            if e["kind"] in excluded:
                continue
            adj[e["a"]].append((e["b"], e["cost"], e["kind"]))
            if e["both"]:
                adj[e["b"]].append((e["a"], e.get("cost_back", e["cost"]), e["kind"]))
        best = {start: 0.0}
        came: dict[int, tuple[int, str]] = {}
        heap = [(0.0, start)]
        while heap:
            cost, n = heapq.heappop(heap)
            if cost > best.get(n, float("inf")):
                continue
            if n in goals:
                kinds = []
                while n in came:
                    n, kind = came[n]
                    kinds.append(kind)
                return cost, kinds[::-1]
            for m, c, kind in adj.get(n, ()):
                nc = cost + c
                if nc < best.get(m, float("inf")):
                    best[m] = nc
                    came[m] = (n, kind)
                    heapq.heappush(heap, (nc, m))
        return None

    def to_json(self) -> dict[str, Any]:
        return {
            "units": "cost: seconds; len: metres; x/y: metres in the venue's local frame",
            "walk_speed_mps": WALK_SPEED_MPS,
            "profiles": {k: sorted(v) for k, v in PROFILE_EXCLUDES.items()},
            "nodes": self.nodes,
            "edges": self.edges,
            "excluded_connectors": self.excluded,
        }


def _polys(geom: BaseGeometry) -> list[BaseGeometry]:
    if geom.is_empty:
        return []
    if geom.geom_type == "Polygon":
        return [geom]
    return [g for g in getattr(geom, "geoms", []) if g.geom_type == "Polygon"]


def build_network(archive: Archive) -> tuple[Network, dict[str, Any]]:
    """Return the network and an index: feature id -> node ids that give access to it."""
    frame = archive.frame()
    net = Network(frame)
    levels = {f["id"]: f["properties"]["ordinal"] for f in archive.features("level")}
    units: dict[str, dict[str, Any]] = {}
    for f in archive.features("unit"):
        units[f["id"]] = {
            "id": f["id"],
            "level": levels[f["properties"]["level_id"]],
            "category": f["properties"]["category"],
            "geom": frame.project(shape(f["geometry"])),
        }
    by_level: dict[int, list[dict[str, Any]]] = defaultdict(list)
    for u in units.values():
        by_level[u["level"]].append(u)

    obstacles: dict[int, list[BaseGeometry]] = defaultdict(list)
    for collection in ("kiosk", "fixture"):
        for f in archive.features(collection):
            obstacles[levels[f["properties"]["level_id"]]].append(frame.project(shape(f["geometry"])))

    access: dict[str, list[int]] = defaultdict(list)  # feature id -> nodes
    opening_node: dict[str, int] = {}
    opening_units: dict[str, list[str]] = {}
    inner_by_level: dict[int, BaseGeometry] = {}

    openings_by_level: dict[int, list[dict[str, Any]]] = defaultdict(list)
    for f in archive.features("opening"):
        openings_by_level[levels[f["properties"]["level_id"]]].append(f)

    for level, level_units in sorted(by_level.items()):
        walk_units = [u for u in level_units if u["category"] in WALKABLE_UNIT_CATEGORIES]
        if not walk_units:
            net.warnings.append(f"level {level} has no walkable unit")
            continue
        walkable = unary_union([u["geom"] for u in walk_units])
        if obstacles[level]:
            walkable = walkable.difference(unary_union([o.buffer(0.15) for o in obstacles[level]]))
        inner = walkable.buffer(-CLEARANCE_M).simplify(0.15)
        inner_by_level[level] = inner
        cover = prep(inner.buffer(0.06))
        parts = _polys(inner)
        part_nodes: dict[int, list[int]] = defaultdict(list)

        def part_of(p: Point) -> int | None:
            for i, part in enumerate(parts):
                if part.buffer(0.08).covers(p):
                    return i
            return None

        # corners of the free space
        for i, part in enumerate(parts):
            for ring_no, ring in enumerate([part.exterior, *part.interiors]):
                for k, (x, y) in enumerate(list(ring.coords)[:-1]):
                    part_nodes[i].append(net.node(f"L{level}/c{i}.{ring_no}.{k}", level, x, y, "walk"))

        # doors
        for f in openings_by_level[level]:
            line = frame.project(shape(f["geometry"]))
            mid = line.interpolate(0.5, normalized=True)
            touching = [u["id"] for u in level_units if u["geom"].boundary.distance(mid) < 0.2]
            opening_units[f["id"]] = touching
            if f["properties"].get("category") in NEVER_ROUTED_OPENING_CATEGORIES:
                net.warnings.append(f"opening {f['id']} ({f['properties'].get('category')}) left out of the network")
                continue
            if walkable.distance(mid) > 0.35:
                # A door between two rooms with no walkway on either side.
                continue
            door = net.node(f"L{level}/door/{f['id']}", level, mid.x, mid.y, "door", ref=f["id"])
            opening_node[f["id"]] = door
            near, _ = nearest_points(inner, mid)
            dist = near.distance(mid)
            if dist > 3.0:
                net.warnings.append(f"door {f['id']} on level {level} is {dist:.1f} m from free walking space")
                continue
            i = part_of(near)
            if i is None:
                continue
            approach = net.node(f"L{level}/approach/{f['id']}", level, near.x, near.y, "walk")
            net.edge(door, approach, "door", DOOR_COST_S + dist / WALK_SPEED_MPS, dist)
            part_nodes[i].append(approach)
            for unit_id in touching:
                access[unit_id].append(door)

        # amenities and kiosks standing in the walkway
        for collection in ("amenity", "kiosk"):
            for f in archive.features(collection):
                props = f["properties"]
                if collection == "amenity":
                    unit_levels = {units[u]["level"] for u in props.get("unit_ids") or [] if u in units}
                    if level not in unit_levels:
                        continue
                    host = [u for u in props.get("unit_ids") or [] if u in units]
                    if not any(units[u]["category"] in WALKABLE_UNIT_CATEGORIES for u in host):
                        # In a room: reached through that room's door.
                        continue
                    p = frame.project(shape(f["geometry"]))
                else:
                    if levels[props["level_id"]] != level:
                        continue
                    p = frame.project(shape(f["geometry"])).representative_point()
                near, _ = nearest_points(inner, p)
                if near.distance(p) > 4.0:
                    net.warnings.append(f"{collection} {f['id']} is not next to free walking space")
                    continue
                i = part_of(near)
                if i is None:
                    continue
                n = net.node(f"L{level}/poi/{f['id']}", level, near.x, near.y, "poi", ref=f["id"])
                part_nodes[i].append(n)
                access[f["id"]].append(n)

        # visibility edges
        for nodes in part_nodes.values():
            nodes = sorted(set(nodes))
            pts = [(net.nodes[n]["x"], net.nodes[n]["y"]) for n in nodes]
            for ai in range(len(nodes)):
                ax, ay = pts[ai]
                for bi in range(ai + 1, len(nodes)):
                    bx, by = pts[bi]
                    length = math.hypot(ax - bx, ay - by)
                    if length < 0.05 or length > 150:
                        continue
                    if cover.covers(LineString([(ax, ay), (bx, by)])):
                        net.edge(nodes[ai], nodes[bi], "walk", length / WALK_SPEED_MPS, length, level=level)

    # --- connectors ---------------------------------------------------------
    def unit_door(unit_id: str) -> list[int]:
        return [n for n in access.get(unit_id, []) if net.nodes[n]["kind"] == "door"]

    used_units: set[str] = set()
    for rel in archive.features("relationship"):
        props = rel["properties"]
        cat = props["category"]
        inter = [r["id"] for r in props.get("intermediary") or []]
        if cat == "elevator":
            stops = sorted((units[u]["level"], u) for u in inter if u in units)
            cars: list[tuple[int, int]] = []
            for level, unit_id in stops:
                used_units.add(unit_id)
                c = units[unit_id]["geom"].representative_point()
                car = net.node(f"lift/{rel['id']}/L{level}", level, c.x, c.y, "lift", ref=unit_id, connector=rel["id"])
                cars.append((level, car))
                for door in unit_door(unit_id):
                    net.edge(door, car, "elevator", LIFT_WAIT_S, 0.0, cost_back=LIFT_ALIGHT_S, connector=rel["id"])
            for (la, a), (lb, b) in zip(cars, cars[1:]):
                net.edge(a, b, "elevator", LIFT_PER_LEVEL_S * abs(lb - la), 0.0, connector=rel["id"])
        elif cat == "stairs":
            stops = sorted((units[u]["level"], u) for u in inter if u in units)
            landing: list[tuple[int, int]] = []
            for level, unit_id in stops:
                used_units.add(unit_id)
                doors = unit_door(unit_id)
                if doors:
                    landing.append((level, doors[0]))
            for (la, a), (lb, b) in zip(landing, landing[1:]):
                span = abs(lb - la)
                net.edge(a, b, "stairs", STAIRS_UP_S * span, 0.0, cost_back=STAIRS_DOWN_S * span, connector=rel["id"])
        elif cat in ("escalator", "movingwalkway"):
            used_units.update(u for u in inter if u in units)
            origin = (props.get("origin") or {}).get("id")
            destination = (props.get("destination") or {}).get("id")
            if props.get("direction") != "directed" or origin not in opening_node or destination not in opening_node:
                net.excluded.append({"relationship_id": rel["id"], "kind": cat,
                                     "reason": "no verified direction or landing openings missing"})
                continue
            net.edge(opening_node[origin], opening_node[destination], cat,
                     ESCALATOR_S if cat == "escalator" else TRAVELATOR_S, 0.0, both=False, connector=rel["id"])
        elif cat == "ramp":
            used_units.update(u for u in inter if u in units)
            a = (props.get("origin") or {}).get("id")
            b = (props.get("destination") or {}).get("id")
            if a in opening_node and b in opening_node:
                na, nb = net.nodes[opening_node[a]], net.nodes[opening_node[b]]
                length = math.hypot(na["x"] - nb["x"], na["y"] - nb["y"])
                net.edge(opening_node[a], opening_node[b], "ramp", length / RAMP_SPEED_MPS, length,
                         both=props.get("direction") != "directed", connector=rel["id"])

    # steps: a few stairs inside one level, walked across from one end to the other
    for u in units.values():
        if u["category"] == "steps":
            used_units.add(u["id"])
            doors = unit_door(u["id"])
            for a, b in zip(doors, doors[1:]):
                na, nb = net.nodes[a], net.nodes[b]
                length = math.hypot(na["x"] - nb["x"], na["y"] - nb["y"])
                net.edge(a, b, "steps", STEPS_PENALTY_S + length / STEPS_SPEED_MPS, length, unit=u["id"])

    # connectors the dataset knows about but that have no routable relationship
    for con in archive.extension.get("connectors", []):
        if con.get("relationship_id") is None and con.get("kind") in ("escalator", "movingwalkway", "elevator", "stairs"):
            used_units.update(con.get("units", {}).values())
            net.excluded.append({
                "connector": con["key"], "kind": con["kind"], "name": con.get("name"), "name_en": con.get("name_en"),
                "unit_ids": list(con.get("units", {}).values()),
                "reason": "direction unknown — needs field verification" if con.get("direction") == "unknown"
                else "no relationship",
            })

    index = {
        "access": {k: sorted(set(v)) for k, v in access.items()},
        "opening_node": opening_node,
        "opening_units": opening_units,
        "connector_units_without_relationship": sorted(
            u["id"] for u in units.values()
            if u["category"] in CONNECTOR_UNIT_CATEGORIES and u["id"] not in used_units
        ),
        "inner_by_level": inner_by_level,
    }
    return net, index
