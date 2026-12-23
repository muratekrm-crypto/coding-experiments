"""Where the printed label sits: faces that show it carry coordinates 0 to 1, u to the right, v up."""
from __future__ import annotations

import math

from .mesh import LABEL, newell, unit


def _across(spec):
    """Function (x, y, nx, ny) -> u for the label of a package, as LabelArea in src/data/types.ts describes it.

    (nx, ny) is where the face looks. u may leave 0..1 beyond the ends of the label.
    """
    lab = spec["label"]
    around, w, d = lab["around"], spec["w"], spec["d"]
    if lab["map"] == "face":                         # the front; the back repeats it
        return lambda x, y, nx, ny: 0.5 + (x if ny <= 0 else -x) / around
    if lab["map"] == "panels":                       # front and right side; the back repeats the front, the left side the right one

        def panels(x, y, nx, ny):
            if ny > abs(nx) + 1e-6 or nx < -abs(ny) - 1e-6 or (nx < 0 and ny > 0):
                x, y, nx, ny = -x, -y, -nx, -ny
            s = x + w / 2
            if nx > 0.02:                            # past the corner; on the corner itself both run into each other
                s = max(0.0, w + (y + d / 2) - (w / 2 - x if y < 0 else 0))
            return s / (w + d)
        return panels
    if spec["round"]:
        return lambda x, y, nx, ny: 0.5 + _near(math.atan2(x, -y), math.atan2(nx, -ny)) * w / 2 / around

    def wrap(x, y, nx, ny):                          # laid round a flat shape: along the outline of its box
        if -ny >= abs(nx) - 1e-9:
            s = x
        elif abs(nx) >= abs(ny):
            s = math.copysign(w / 2 + (y + d / 2), nx)
        else:
            s = math.copysign(w / 2 + d + (w / 2 - abs(x)), x or nx or 1)
        return 0.5 + s / around
    return wrap


def _near(a, b):
    """The angle a, whole turns added so that it lies next to b."""
    while a - b > math.pi:
        a -= 2 * math.pi
    while a - b < -math.pi:
        a += 2 * math.pi
    return a


def label_area(part, spec, tag=None, where=None, mat="label_paper", edge=None):
    """Puts the printed picture on a package, exactly as its entry in packages.json says (wrap, panels or face).

    tag, where  the faces that are printed. A face that crosses the back of a round package must be split there.
    edge        'top' or 'bottom' for lids, seals and undersides: they carry on the colours of the picture's upper or
                lower edge, so that they always match what is printed.
    """
    lab = spec["label"]
    lo, hi = lab["from"], lab["to"]
    across = _across(spec)
    v = {None: None, "top": 0.985, "bottom": 0.015}[edge]
    p = part.copy()
    for f in p._chosen(tag, where):
        pts = [p.v[i] for i in f.i]
        nx, ny, _ = unit(newell(pts))
        if v is not None and abs(nx) + abs(ny) < 0.2:
            nx, ny = 0.0, -1.0                       # lies flat: goes on from the front
        elif spec["round"]:
            nx, ny = (sum(q[k] for q in pts) for k in (0, 1))
        f.uv = [(min(1.0, max(0.0, across(q[0], q[1], nx, ny))), v if v is not None else min(1.0, max(0.0, (q[2] - lo) / (hi - lo)))) for q in pts]
        f.mat, f.flags = mat, f.flags | LABEL
    return p


WAYS = {"front": ((1, 0, 0), (0, 0, 1)), "back": ((-1, 0, 0), (0, 0, 1)), "right": ((0, 1, 0), (0, 0, 1)),
        "left": ((0, -1, 0), (0, 0, 1)), "top": ((1, 0, 0), (0, 1, 0)), "bottom": ((1, 0, 0), (0, -1, 0))}


def label_flat(part, way, a, b, tag=None, where=None, u=(0.0, 1.0), v=(0.0, 1.0), mat="label_paper"):
    """A flat label on something that is not in packages.json, or one panel of it, seen from `way` (front back left right top bottom).

    a, b    its extent to the right and up as the viewer sees it, as spans of x, y or z
            (for 'back' the x span is mirrored for you, for 'left' the y span)
    u, v    the part of the label sheet this panel shows
    """
    p = part.copy()
    r, up = WAYS[way]

    def go(q, d):
        return sum(x * y for x, y in zip(q, d))
    sr = -1 if min(r) < 0 else 1
    a = sorted(x * sr for x in a)
    su = -1 if min(up) < 0 else 1
    b = sorted(x * su for x in b)
    for f in p._chosen(tag, where):
        f.uv = [(u[0] + (u[1] - u[0]) * (go(p.v[i], r) - a[0]) / (a[1] - a[0]),
                 v[0] + (v[1] - v[0]) * (go(p.v[i], up) - b[0]) / (b[1] - b[0])) for i in f.i]
        f.mat, f.flags = mat, f.flags | LABEL
    return p


__all__ = ["label_area", "label_flat"]
