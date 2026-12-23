"""Ironmongery: screws, feet, handles, hinges, brackets, hooks, springs, plates."""
from __future__ import annotations

import math

from .letters import letters
from .mesh import Part, join
from .shapes import ball, bend, block, decal, helix, lathe, near, plate, prism, rect, tube


def facing(part, way="front"):
    """Turns a part made looking up (+z) so that it looks to the front, back, left, right, or down."""
    if way in ("up", "top"):
        return part
    if way in ("down", "bottom"):
        return part.turn("x", 180)
    part = part.turn("x", 90)
    return part.turn("z", {"front": 0, "right": 90, "back": 180, "left": -90}[way])


def screw(at, way="front", r=0.0055, mat="brass", slot_angle=None, name="screw"):
    """A domed slotted screw. Near version only: returns nothing far away."""
    if not near():
        return None
    k = slot_angle if slot_angle is not None else (at[0] * 977 + at[1] * 331 + at[2] * 613) % 180
    head = lathe([(r, 0), (r * 0.86, r * 0.36), (0, r * 0.5)], 8, mat, ranks=[0, 1], name=name)
    head.sheet = True
    w, l, z = r * 0.13, r * 0.74, r * 0.5 + 0.0002
    s = decal([(-l, -w, z), (l, -w, z), (l, w, z), (-l, w, z)], "top", "enamel_ink", name="slot")
    return facing(join([head, s.turn("z", k)], name), way).at(*at)


def screws(points, way="front", r=0.0055, mat="brass"):
    return [q for q in (screw(p, way, r, mat) for p in points) if q]


def foot(at, r=0.022, h=0.05, mat="steel", pad="rubber", segs=10, name="foot"):
    """A levelling foot: pad, spindle, nut. Stands on the floor at (x, y)."""
    if not near():
        return lathe([(r, 0), (r * 0.7, h)], 6, mat, at=(at[0], at[1], 0), far_segs=6, name=name).paint(tag="b0")
    p = lathe([(0, 0), (r * 0.94, 0), (r, h * 0.10), (r, h * 0.26, "s"), (r * 0.80, h * 0.42), (r * 0.42, h * 0.50, "s"),
               (r * 0.42, h)], segs, mat, mats=[pad, pad, pad, None, None, None], ranks=[1, 0, 1, 1, 1, 1], name=name)
    p.sheet = True
    return p.at(at[0], at[1], 0)


def bar_handle(a, b, stand=0.045, r=0.009, mat="brass", way="front", sides=10, rosette=True, name="handle"):
    """A bent bar between two points on a surface, held away from it by `stand`. A hand fits behind it."""
    d = {"front": (0, -1, 0), "back": (0, 1, 0), "left": (-1, 0, 0), "right": (1, 0, 0), "up": (0, 0, 1)}[way]
    out = lambda p, k: tuple(x + y * k for x, y in zip(p, d))
    path = bend([a, out(a, stand), out(b, stand), b], stand * 0.55, 3)
    parts = [tube(path, r, sides, mat, caps=False, name=name)]
    if rosette and near():
        for q in (a, b):
            parts.append(facing(lathe([(r * 1.9, 0), (r * 1.7, r * 0.45), (r * 0.9, r * 0.75)], 12, mat, ranks=[0, 1], name="rosette"), way).at(*q))
            parts[-1].sheet = True
    return parts


def knob(at, r=0.018, mat="brass", way="front", name="knob"):
    p = lathe([(r * 0.62, 0), (r * 0.42, r * 0.35), (r * 0.45, r * 0.7), (r * 0.95, r * 1.05), (r, r * 1.45), (r * 0.7, r * 1.85),
               (0, r * 2.0)] if near() else [(r * 0.6, 0), (r, r * 1.4), (0, r * 2)], 12, mat, ranks=[0, 1, 0, 1, 1, 1] if near() else [1, 1],
              name=name)
    p.sheet = True
    return facing(p, way).at(*at)


def hinge(at, h=0.09, leaf=0.028, mat="brass", way="front", name="hinge"):
    """A butt hinge: barrel with knuckles and two leaves. at: middle of the barrel on the surface."""
    if not near():
        return None
    r = 0.0065
    prof = [(0, -h / 2 - r * 0.8), (r * 0.7, -h / 2 - r * 0.5), (r * 0.7, -h / 2), (r, -h / 2, "s"), (r, h / 2), (r * 0.7, h / 2, "s"),
            (r * 0.7, h / 2 + r * 0.5), (0, h / 2 + r * 0.8)]
    barrel = lathe(prof, 8, mat, at=(0, -r * 0.6, 0), name=name)
    out = [barrel, block((-leaf, leaf), (-0.0022, 0), (-h / 2, h / 2), mat, bevel=0.001, edges="front", hide="back", name="leaf")]
    for sx in (-1, 1):
        for sz in (-1, 0, 1):
            s = screw((sx * leaf * 0.62, -0.0022, sz * h * 0.33), "front", 0.0036, mat)
            out.append(s)
    turn = {"front": 0, "right": 90, "back": 180, "left": -90}[way]
    return [q.turn("z", turn).at(*at) for q in out if q]


def bracket(at, reach, drop, width=0.028, thick=0.004, mat="steel", slot=0, brace=True, name="bracket"):
    """A shelf bracket from flat bar on a wall at y = at[1], carrying towards the viewer. at: top corner at the wall."""
    x, y, z = at
    t = thick
    out = [prism([(y, z), (y - reach, z), (y - reach, z - t), (y - t - 0.004, z - t), (y - t, z - t - 0.004), (y - t, z - drop),
                  (y, z - drop)], (x - width / 2, x + width / 2), "x", mat, slot, name=name)]
    if brace and near():
        path = [(x, y - t * 0.5, z - drop * 0.86), (x, y - reach * 0.36, z - drop * 0.50), (x, y - reach * 0.84, z - t * 1.2)]
        out.append(tube(path, thick * 1.2, 6, mat, slot, caps=False, name="brace"))
    return out


def hook(at, size=0.03, r=0.003, mat="brass", way="front", name="hook"):
    """A cup hook, open at the top. at: where it is screwed in."""
    s = size
    line = [(0, 0, 0), (0, -s * 0.55, 0), (0, -s * 0.95, -s * 0.45), (0, -s * 1.35, -s * 0.12), (0, -s * 1.40, s * 0.16)]
    p = tube(bend(line, s * 0.35, 3), r, 6 if near() else 4, mat, name=name)
    turn = {"front": 0, "right": 90, "back": 180, "left": -90}[way]
    return p.turn("z", turn).at(*at)


def spring(at, r, height, turns=5, wire=0.0016, mat="steel", segs=8, name="spring"):
    """A coil standing at a point."""
    if not near():
        return lathe([(r, 0), (r, height)], 6, mat, at=at, name=name)
    return tube(helix(r, height, turns, segs, at), wire, 4, mat, name=name)


def bell(at, r=0.032, mat="brass", name="bell"):
    """A small shop bell hanging from a point, with a clapper."""
    k = r
    if near():
        prof = [(k * 0.80, -k * 1.30), (k, -k * 1.36), (k * 0.94, -k * 1.18), (k * 0.70, -k * 0.80), (k * 0.60, -k * 0.35), (k * 0.36, -k * 0.08), (0, 0)]
        body = lathe(prof, 12, mat, ranks=[0, 0, 1, 1, 1, 1], name=name)
        inner = lathe([(0, -k * 0.12), (k * 0.5, -k * 0.35), (k * 0.80, -k * 1.30)], 12, mat, ranks=[1, 1], name="bell_inside")
        body.sheet = inner.sheet = True
        parts = [body, inner, tube([(0, 0, -k * 0.2), (0, 0, -k * 1.30)], k * 0.05, 4, mat, caps=False, name="clapper"),
                 ball(k * 0.20, (0, 0, -k * 1.38), 6, 3, mat), tube(ring_path((0, 0, k * 0.10), k * 0.14, 6), k * 0.05, 4, mat, closed=True, name="eye")]
    else:
        parts = [lathe([(0, -k * 1.3), (k, -k * 1.3), (k * 0.6, -k * 0.4), (0, 0)], 7, mat, far_segs=7, name=name)]
    return [q.at(*at) for q in parts]


def ring_path(at, r, segs=10, plane="xz"):
    """A closed circle as a line, for rings and eyes."""
    if not near():
        segs = min(segs, 8)
    out = []
    for k in range(segs):
        a = 2 * math.pi * k / segs
        c, s = r * math.cos(a), r * math.sin(a)
        out.append({"xz": (at[0] + c, at[1], at[2] + s), "xy": (at[0] + c, at[1] + s, at[2]), "yz": (at[0], at[1] + c, at[2] + s)}[plane])
    return out


def nameplate(text, at, width, height, mat="enamel_milk", ink="enamel_ink", slot=0, raised=0.0, screws_mat="brass", thick=0.0025,
              text_height=None, border=True, line=None, corner=None, face="caprasimo", text_width=None, fine=0.012, name="plate"):
    """An enamel plate on a surface facing the viewer: domed edge, line round it, lettering, two screws.

    at    middle of the plate on the surface. line is an optional second, smaller line of text. fine: see `letters`; 0.03 for small plates.
    """
    x, y, z = at
    corner = height * 0.18 if corner is None else corner
    out = [plate(rect((x - width / 2, x + width / 2), (z - height / 2, z + height / 2), corner, 3), thick, "y", y - thick, mat, slot,
                 bevel=min(thick * 0.8, 0.003), hide=("back",), name=name)]
    f = y - thick
    if border and near():
        m = height * 0.075
        t = max(0.0009, height * 0.022)
        out.append(line_frame((x - width / 2 + m, x + width / 2 - m), (z - height / 2 + m, z + height / 2 - m), f, t, ink, corner * 0.7))
    th = text_height or height * (0.42 if not line else 0.34)
    out.append(letters(text, x, z + (height * 0.12 if line else 0), f, th, ink, face=face, raised=raised, width=text_width, fine=fine))
    if line and near():
        out.append(letters(line, x, z - height * 0.25, f, height * 0.12, ink, face="grotesk", fine=0.03))
    if screws_mat and near():
        s = min(0.0042, height * 0.06)
        for sx in (-1, 1):
            out.append(screw((x + sx * (width / 2 - height * 0.17), f, z), "front", s, screws_mat))
    return out


def line_frame(x, z, y, t, mat, r=0.0, name="line"):
    """A printed line round a rectangle, a hair above the surface."""
    from .shapes import _corners, _ring
    P, R, S = _corners(rect(x, z, r, 2), 2)
    a, b = _ring(P, R, S, [0.0] * 4), _ring(P, R, S, [t] * 4)
    p = Part(name)
    p.sheet = True
    n = len(a)
    f = y - 0.0006
    for k in range(n):
        k2 = (k + 1) % n
        q = [(a[k][0], f, a[k][1]), (a[k2][0], f, a[k2][1]), (b[k2][0], f, b[k2][1]), (b[k][0], f, b[k][1])]
        p.face(q, [(v[0], v[2]) for v in q], mat, rank=1, sg=0, patch=0, tag="line")
    return p


__all__ = ["facing", "screw", "screws", "foot", "bar_handle", "knob", "hinge", "bracket", "hook", "spring", "bell", "ring_path",
           "nameplate", "line_frame"]
