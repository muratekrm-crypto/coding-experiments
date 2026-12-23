"""What Dot's lamps have in common: a turned rose under the ceiling, a brass nut, cloth-covered cable, and where their light sits.

A lamp hangs from the ceiling. Its height in the table is everything from the ceiling down to its lowest edge, so the origin of the model
lies `h` below the ceiling, and the socket `light` at the `lamp.y` of the table.
"""
from furniture.common import *
from kit import *
from kit import specs

CEILING = specs.table("rooms")["ceiling"]


def rose(top, at=(0, 0), r=0.050, mat="enamel_milk"):
    """What holds a lamp under the ceiling (at z = top): a turned cup with a brass nut."""
    f = near()
    return [shell([(0, top - 0.034), (0.010, top - 0.034), (0.022, top - 0.031), (r - 0.004, top - 0.012), (r, top - 0.004), (r, top)] if f else [(0.008, top - 0.034), (r - 0.002, top - 0.008), (r, top)],
                  16, mat, at=(*at, 0), ranks=[1, 0, 1, 0, 1] if f else None, name="rose"),
            shell([(0.0045, top - 0.046), (0.0075, top - 0.044), (0.0075, top - 0.033)], 8, "brass", at=(*at, 0), name="nut") if f else None]


def light_socket(p, at=(0, 0)):
    p.socket("light", (*at, p.spec["lamp"]["y"] - (CEILING - p.h)))


def chain(a, b, link=0.034, r=0.0013, mat="steel", name="chain"):
    """Links from a up to b, every other one turned by a quarter. From afar they run together into a thin rod."""
    n = max(1, round(math.dist(a, b) / (link * 0.80)))
    if not near():
        return [wire([a, b], r * 3.0, 3, mat, name=name)]
    out = []
    for k in range(n):
        t = (k + 0.5) / n
        x, y, z = (p + (q - p) * t for p, q in zip(a, b))
        u, v, l = (1, 0, link / 2) if k % 2 else (0, 1, link / 2)
        w = link * 0.17
        out.append(tube([(x - u * w, y - v * w, z - l * 0.62), (x, y, z - l), (x + u * w, y + v * w, z - l * 0.62), (x + u * w, y + v * w, z + l * 0.62), (x, y, z + l), (x - u * w, y - v * w, z + l * 0.62)],
                        r, 3, mat, closed=True, name=name))
    return out
