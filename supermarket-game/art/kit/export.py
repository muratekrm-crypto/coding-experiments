"""Finished pieces as rows of numbers, in the layout of docs/architecture.md, 7.2.

Blender has z up and the front at -y; the game has y up and the front at +z: (x, y, z) becomes (x, z, -y).
That is a turn, not a mirror, so triangles, angles and directions of rotation stay as they are.

meta.meshes[name] = {
  size: [w, h, d], bounds: [[x, y, z], [x, y, z]],            near version, moving parts at rest
  lods: [{ v: [first, count], i: [first, count], glass }],    near, far. Indices count from the first point of the mesh.
                                                              The last `glass` indices are glass: draw them with blending
  colours: [{ part, ink }],                                   slots 1 to 3 in this order, with the ink they usually have
  sockets: { name: { at, heading, pitch } },                  radians; heading 0 looks to +z, counter-clockwise from above
  moving: { name: { kind: turn | slide, pivot, axis, limits, parent, bounds, lods } }
}
Points of a moving part count from its pivot. At value v it stands at pivot, turned by v radians about axis (or shifted
by v metres along it), in the space of the piece, or of its parent at rest. 0 is rest; limits are the lowest and highest v.
"""
from __future__ import annotations

import math

import numpy as np

TYPES = {"position": np.float32, "normal": np.int16, "uv": np.float32, "mat": np.uint8, "index": np.uint16}
WIDTH = {"position": 3, "normal": 4, "uv": 2, "mat": 4, "index": 1}
STEP = 1 / 65536                         # points lie on a grid of 1/65 mm: finer digits only make files larger


def _turn(a):
    a = np.asarray(a, float).reshape(-1, 3)
    return np.stack([a[:, 0], a[:, 2], -a[:, 1]], 1)


def _point(p):
    return [round(float(c), 5) + 0.0 for c in _turn(p)[0]]


def _blocks(m):
    n = np.concatenate([_turn(m.n), np.clip(m.o, 0, 1)[:, None]], 1)
    mat = np.stack([m.mat, m.slot, np.round(np.clip(m.edge, 0, 1) * 255), m.flags], 1)
    return {
        "position": (np.round(_turn(m.p) / STEP) * STEP).astype(np.float32),
        "normal": np.round(np.clip(n, -1, 1) * 32767).astype(np.int16),
        "uv": (np.round(m.uv * 16384) / 16384).astype(np.float32),
        "mat": mat.astype(np.uint8),
        "index": m.index.astype(np.uint16),
    }


def _bounds(points):
    lo, hi = points.min(0), points.max(0)
    return [[round(float(c), 4) + 0.0 for c in lo], [round(float(c), 4) + 0.0 for c in hi]]


def finish(built):
    """One piece as blocks and meta, its ranges counted from 0."""
    d = built.d
    out = {k: [] for k in TYPES}
    at = [0, 0]

    def put(meshes):
        lods = []
        for m in meshes:
            if len(m.p) > 65535:
                raise ValueError(f"{d.name}: {len(m.p)} points in one mesh, 65535 at most")
            for k, a in _blocks(m).items():
                out[k].append(a.reshape(-1))
            lods.append({"v": [at[0], len(m.p)], "i": [at[1], len(m.index)], "glass": int(len(m.index) - m.glass_from)})
            at[0] += len(m.p)
            at[1] += len(m.index)
        return lods

    rest = [_turn(built.lods[0].p)] + [_turn(m["lods"][0].p) + np.array(_turn(m["pivot"])) for m in built.moving.values()]
    meta = {"size": [round(float(c), 4) for c in d.size], "bounds": _bounds(np.concatenate(rest)), "lods": put(built.lods)}
    if built.colours:
        meta["colours"] = built.colours
    if built.sockets:
        meta["sockets"] = {k: {"at": _point(s["at"]), "heading": round(math.radians(s["heading"]), 4), "pitch": round(math.radians(s["pitch"]), 4)}
                           for k, s in built.sockets.items()}
    if built.moving:
        meta["moving"] = {}
        for k, m in built.moving.items():
            turn = m["kind"] == "turn"
            e = {"kind": m["kind"], "pivot": _point(m["pivot"]), "axis": _point(m["axis"]),
                 "limits": [round(math.radians(v) if turn else v, 4) for v in m["limits"]]}
            if m["parent"]:
                e["parent"] = m["parent"]
            meta["moving"][k] = dict(e, bounds=_bounds(_turn(m["lods"][0].p)), lods=put(m["lods"]))
    return {k: np.concatenate(v) if v else np.zeros(0, TYPES[k]) for k, v in out.items()}, meta


def gather(pieces):
    """Many finished pieces, name -> (blocks, meta), as the blocks and meta of one pack."""
    out = {k: [] for k in TYPES}
    meshes = {}
    v = i = 0
    for name in sorted(pieces):
        blocks, meta = pieces[name]
        meshes[name] = _shift(meta, v, i)
        for k in TYPES:
            out[k].append(blocks[k])
        v += len(blocks["position"]) // 3
        i += len(blocks["index"])
    return {k: np.concatenate(a) for k, a in out.items()}, {"meshes": meshes}


def _shift(meta, v, i):
    def lods(rows):
        return [dict(q, v=[q["v"][0] + v, q["v"][1]], i=[q["i"][0] + i, q["i"][1]]) for q in rows]
    out = dict(meta, lods=lods(meta["lods"]))
    if "moving" in meta:
        out["moving"] = {k: dict(m, lods=lods(m["lods"])) for k, m in meta["moving"].items()}
    return out
