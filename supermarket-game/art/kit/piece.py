"""A piece: one thing in the game, made by one function.

    @piece("stool", group="furniture", size=(0.4, 0.45, 0.4), tris=(800, 160))
    def stool(p):
        p.add(block(x=.4, y=.4, z=(.4, .45), mat="wood_oak", bevel=.012, touch=True))
        ...

The function runs once per distance version. Blocks leave their bevels out in the far run by
themselves; put `if p.near:` round everything that need not be seen from ten metres.
"""
from __future__ import annotations

import numpy as np

from . import shade, specs
from .mesh import GLASS, LABEL, Part, corner_edges, newell, rotation, triangulate, unit
from .shapes import Detail

REGISTRY: dict = {}


def piece(name, group, size=None, tris=None, kind="solids", stands="floor", spec=None, reach=None, scale=1.0,
          loops=0.35, label=None, shaded=None, overhang=0.0):
    """Registers a piece.

    size     width, height, depth in metres; left out when `spec` names an entry of the tables
    tris     most triangles (near, far)
    stands   'floor', 'wall' (floor and a wall behind it), 'opening' (door and window: between wall, wall and lintel),
             'ceiling' (its top hangs there), 'hung' (on a wall, z = 0 is its lower edge) or 'free'
    shaded   whether floor and walls darken it; packages are shaded by the shelf they stand on instead
    reach    how far shade works: 0.7 m for furniture, a few centimetres for goods
    scale    1 for furniture, about 0.1 for packages: size of the steps in which shade is measured
    loops    share of the triangle budget that extra loops may use
    label    True if the piece carries a printed label; packages do by themselves
    overhang how far handles and rails may stick out of the size at the front
    """
    def wrap(fn):
        REGISTRY[name] = Definition(name, group, kind, fn, size, tris, stands, spec, reach, scale, loops, label,
                                    shaded, overhang)
        return fn
    return wrap


class Definition:
    def __init__(self, name, group, kind, fn, size, tris, stands, spec, reach, scale, loops, label,
                 shaded, overhang):
        self.name, self.group, self.kind, self.fn = name, group, kind, fn
        self.spec = specs.entry(spec) if spec else None
        if not size and not spec:
            raise ValueError(f"{name}: give size=(width, height, depth) or spec='table:entry'")
        self.size = tuple(size) if size else specs.size_of(self.spec)
        self.tris = tuple(tris) if tris else {"goods": (260, 60)}.get(kind, (2500, 600))
        self.stands, self.scale, self.loops = stands, scale, loops
        self.reach = reach if reach is not None else 0.7 * scale
        self.shaded = shaded if shaded is not None else kind != "goods"
        self.labels = label if label is not None else bool(self.spec and "label" in self.spec)
        self.overhang = overhang
        # y of the wall behind it. What is hung may be flatter than its footprint: it touches the wall, not the middle
        self.wall = {"wall": self.size[2] / 2, "hung": (self.spec or {}).get("d", self.size[2]) / 2}.get(stands)


class Moving:
    """A part with its own pivot. axis is the direction it turns about (right-handed) or slides along."""

    def __init__(self, name, pivot, axis, limits, kind, parent, shade_at, shades=True):
        self.name, self.pivot, self.axis, self.limits, self.kind = name, tuple(pivot), tuple(axis), tuple(limits), kind
        self.parent, self.shade_at, self.shades = parent, shade_at, shades
        self.parts: list[Part] = []

    def add(self, *parts, slot=None):
        _add(self.parts, parts, slot)
        return self


def _add(to, parts, slot):
    for q in parts:
        if q is None:
            continue
        if isinstance(q, (list, tuple)):
            _add(to, q, slot)
            continue
        if slot is not None:
            q = q.paint(slot=slot)
        to.append(q)


class Piece:
    def __init__(self, definition, level):
        self.d = definition
        self.name = definition.name
        self.level = level
        self.near = level == 0
        self.w, self.h, self.deep = definition.size
        self.spec = definition.spec
        self.parts: list[Part] = []
        self.moving_parts: dict[str, Moving] = {}
        self.sockets: dict[str, dict] = {}
        self.slots: list[dict] = []
        self.extra: dict = {}

    def add(self, *parts, slot=None):
        """Adds parts (or lists of parts). slot 1 to 3 makes their colour one the player can choose."""
        _add(self.parts, parts, slot)

    def moving(self, name, pivot=(0, 0, 0), axis=(0, 0, 1), limits=(0, 90), kind="turn", parent=None, shade_at=0, shades=True):
        """A part that turns about `axis` through `pivot` (degrees) or slides along it (kind='slide', metres).

        It is built in its place at rest, value 0. parent: another moving part that carries it.
        shade_at: the value at which its shade is measured, for instance flaps that lie open.
        shades: False for what never rests, like the hands of a clock: it leaves no shade on what lies behind it.
        Call it again with the name alone to add more to it.
        """
        m = self.moving_parts.get(name)
        if m is None:
            m = self.moving_parts[name] = Moving(name, pivot, axis, limits, kind, parent, shade_at, shades)
        return m

    def socket(self, name, at, heading=0.0, pitch=0.0):
        """A named point. heading in degrees: 0 looks to the front, 90 to the right of the piece seen from above
        turning counter-clockwise."""
        self.sockets[name] = {"at": tuple(float(c) for c in at), "heading": float(heading), "pitch": float(pitch)}

    def closeup(self, at, distance, yaw=28, pitch=18):
        """Where the preview sheet looks for the detail that shows care."""
        self.extra["closeup"] = dict(at=tuple(at), distance=distance, yaw=yaw, pitch=pitch)

    def view(self, name, at, distance, yaw=28, pitch=18, pose=None):
        """One more picture on the preview sheet, with moving parts in a pose if wanted."""
        self.extra.setdefault("views", []).append(dict(name=name, at=tuple(at), distance=distance, yaw=yaw, pitch=pitch, pose=pose))

    def colours(self, parts, print=None):
        """Names the colour slots, 1 to 3 in this order, each with the ink it usually has: {'frame': 'mint', 'boards': 'pine'}.

        print: one of the test prints of kit/preview.py that the preview shows on the label (peas, jam, biscuits, crisps, oil).
        """
        self.slots = [{"part": k, "ink": v} for k, v in parts.items()]
        self.extra["sample"] = print


class Mesh:
    """Finished points and triangles of one distance version, in Blender coordinates."""

    def __init__(self, p, n, o, uv, mat, slot, edge, flags, index, glass_from):
        self.p, self.n, self.o, self.uv = p, n, o, uv
        self.mat, self.slot, self.edge, self.flags = mat, slot, edge, flags
        self.index, self.glass_from = index, glass_from

    @property
    def triangles(self):
        return len(self.index) // 3


class Built:
    def __init__(self, definition):
        self.d = definition
        self.lods: list[Mesh] = []
        self.moving: dict[str, dict] = {}
        self.sockets: dict = {}
        self.colours: list[dict] = []    # {part, ink} of slots 1 to 3
        self.parts: list = []            # near version, for the checker
        self.extra: dict = {}


def _soup(parts, occ, d):
    """Triangles of all parts with normals, shade and edges; equal corners become one point."""
    pts, nrm, opn, uvs, mats, slots, edges, flags = [], [], [], [], [], [], [], []
    seen = {}
    solid, glass = [], []
    rays = 128 if Detail.level == 0 else 64
    for part in parts:
        norms, opens = shade.openness(part, occ, rays, inset=0.006 * d.scale if d.scale < 1 else 0.006)
        edge = corner_edges(part)
        tone = part.tone
        du, dv = (tone * 0.377) % 1.0, (tone * 0.617) % 1.0
        for fi, f in enumerate(part.f):
            m = specs.material_number(f.mat)
            face_pts = [part.v[i] for i in f.i]
            ids = []
            for k, q in enumerate(face_pts):
                n, o, e = norms[fi][k], opens[fi][k], edge[fi][k]
                u, v = f.uv[k]
                if not f.flags & LABEL:
                    u, v = u + du, v + dv
                key = (round(q[0] * 1e6), round(q[1] * 1e6), round(q[2] * 1e6), round(n[0] * 500), round(n[1] * 500),
                       round(n[2] * 500), round(u * 1e4), round(v * 1e4), m, f.slot, f.flags, round(o * 200), round(e * 32))
                i = seen.get(key)
                if i is None:
                    i = seen[key] = len(pts)
                    pts.append(q)
                    nrm.append(n); opn.append(o); uvs.append((u, v)); mats.append(m); slots.append(f.slot)
                    edges.append(e); flags.append(f.flags)
                ids.append(i)
            for a, b, c in triangulate(face_pts, unit(newell(face_pts)), opens[fi]):
                (glass if f.flags & GLASS else solid).extend((ids[a], ids[b], ids[c]))
    return Mesh(np.array(pts, np.float64).reshape(-1, 3), np.array(nrm, np.float64).reshape(-1, 3), np.array(opn),
                np.array(uvs, np.float64).reshape(-1, 2), np.array(mats, np.int32), np.array(slots, np.int32),
                np.array(edges), np.array(flags, np.int32), np.array(solid + glass, np.int32), len(solid))


def matrix(m, value):
    """4 x 4 of a moving part at a value: takes points at rest to where they are then, in the space of the piece."""
    out = np.eye(4)
    p = np.array(m.pivot, float)
    if m.kind == "slide":
        out[:3, 3] = np.array(m.axis, float) * value
    else:
        r = rotation(m.axis, value)
        out[:3, :3] = r
        out[:3, 3] = p - r @ p
    return out


def build(definition, levels=2):
    """Runs the function once per distance version and finishes points, shade and triangles."""
    d = definition
    out = Built(d)
    for level in range(levels):
        Detail.level, Detail.count = level, 0
        p = Piece(d, level)
        d.fn(p)
        # where the moving parts are while shade is measured
        shown = [(None, q) for q in p.parts]
        for m in p.moving_parts.values():
            if m.shade_at:
                w = matrix(m, m.shade_at)
                m.parts = [q.transform(w[:3, :3], w[:3, 3]) for q in m.parts]
            shown += [(m, q) for q in m.parts]
        everything = [q for _, q in shown]
        for q in everything:
            if not q.f:
                raise ValueError(f"{d.name}: part '{q.name}' has no faces")
        occ = shade.Occluder([q for m, q in shown if m is None or m.shades], d.reach, shade.surroundings(d) if d.shaded else (), 0.0015 * d.scale)
        used = sum(q.triangles() for q in everything)
        room = max(0, d.tris[level] - used)
        budget = min(room, int(d.tris[level] * d.loops)) if d.scale >= 0.3 else 0
        if budget:
            shade.add_loops(everything, occ, budget, 0.06 if level == 0 else 0.16)
        out.lods.append(_soup(p.parts, occ, d))
        if level == 0:
            out.parts, out.moving_near, out.sockets, out.colours = p.parts, p.moving_parts, p.sockets, p.slots
            out.extra.update(p.extra)
        for name, m in p.moving_parts.items():
            e = out.moving.setdefault(name, {"pivot": m.pivot, "axis": m.axis, "limits": m.limits, "kind": m.kind,
                                             "parent": m.parent, "lods": []})
            mesh = _soup(m.parts, occ, d)
            if m.shade_at:                          # back to rest
                w = np.linalg.inv(matrix(m, m.shade_at))
                mesh.p, mesh.n = mesh.p @ w[:3, :3].T + w[:3, 3], mesh.n @ w[:3, :3].T
            mesh.p = mesh.p - np.array(m.pivot)
            e["lods"].append(mesh)
    Detail.level = 0
    return out


__all__ = ["piece", "Piece", "build", "REGISTRY"]
