import math

from kit import *


@piece("pillow_bag", group="goods", kind="goods", spec="packages:pillow_bag", scale=0.1)
def pillow_bag(p):
    """A bag of crisps, full of air: drawn in at the sides, creased towards the seals, a zigzag cut along both ends.
    The seals go on in the colours of the picture's edges."""
    W, H, D, lab = p.w, p.h, p.deep, p.spec["label"]
    s0, s1 = lab["from"], lab["to"]     # where the seals begin
    folds = 5

    def skin(u, v, side):
        """u -1 to 1 across, v 0 to 1 up; side -1 front, 1 back."""
        m = 2 * v - 1
        low = m + 0.16 * (1 - m * m)                            # the weight sits low
        up = max(0.0, 1 - abs(low) ** 2.6) ** 0.62
        half = W / 2 * (1 - 0.075 * up)
        across = max(0.0, 1 - abs(u) ** 2.3) ** 0.70
        t = D / 2 * up * across * (1 if p.near else 1.14)  # few flat faces cut into the curve
        near_seal = math.exp(-min(v, 1 - v) * 7.5)
        deep = (1.0, 0.7, 1.25, 0.8, 1.1, 0.9)[min(5, int((u + 1) * folds / 2))]
        crease = math.cos(math.pi * folds * (u + 1)) * 0.0088 * deep * near_seal * min(1, across * 1.4) * (1 - math.exp(-min(v, 1 - v) * 40))
        return (half * u, side * (0.0012 + max(0.0, t + crease)), s0 + (s1 - s0) * v)

    def normal(u, v, side):
        e = 0.004
        a, b = skin(min(1, u + e), v, side), skin(max(-1, u - e), v, side)
        c, d = skin(u, min(1, v + e), side), skin(u, max(0, v - e), side)
        x = [q - r for q, r in zip(a, b)]
        y = [q - r for q, r in zip(c, d)]
        n = (x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0])
        k = -side / max(1e-12, math.sqrt(sum(q * q for q in n)))
        n = [q * k for q in n]
        if abs(u) > 0.999:                                      # both sides meet in a soft edge
            n = [0.93 if u > 0 else -0.93, side * 0.36, 0.0]
        return tuple(n)

    if p.near:
        us = [-1, -0.8, -0.6, -0.4, -0.2, 0, 0.2, 0.4, 0.6, 0.8, 1]
        vs = [0, 0.07, 0.19, 0.42, 0.66, 0.84, 0.94, 1]
        ub = [-1, -0.55, 0, 0.55, 1]
    else:
        us, vs, ub = [-1, -0.5, 0.5, 1], [0, 0.10, 0.42, 0.86, 1], [-1, -0.5, 0.5, 1]

    def side(columns, s):
        pts = [[skin(u, v, s) for u in columns] for v in vs]
        nrm = [[normal(u, v, s) for u in columns] for v in vs]
        return surface(pts, "plastic_milk", 0, nrm, name="front" if s < 0 else "back")

    def printed(q, edge=None):
        return label_area(q, p.spec, mat="plastic_milk", edge=edge)
    p.add(printed(side(us, -1)), printed(side([-u for u in ub], 1)))
    teeth = 14 if p.near else 1
    for z, end in ((s0, 0.0), (s1, H)):
        up = 1 if end > z else -1
        cut = [(W / 2 - W * k / (2 * teeth), end - up * (0.0045 if k % 2 == 0 and p.near else 0)) for k in range(2 * teeth + 1)]
        line = [(-W / 2, z - up * 0.004), (W / 2, z - up * 0.004)] + (cut if p.near else [cut[0], cut[-1]])
        if up < 0:
            line.reverse()
        seal = plate(line, 0.0024, "y", -0.0012, "plastic_milk", name="seal", grain="x")
        seal.f = [f for f in seal.f if f.tag == "front"]
        lo, hi = sorted((z, end - up * (0.0045 if p.near else 0)))
        rear = plate([(-W / 2, lo), (W / 2, lo), (W / 2, hi), (-W / 2, hi)], 0.0024, "y", -0.0012,
                     "plastic_milk", name="seal_back")
        rear.f = [f for f in rear.f if f.tag == "back"]
        seal.sheet = rear.sheet = True
        p.add([printed(q.compact(), "top" if up > 0 else "bottom") for q in (seal, rear)])
    p.colours({}, "crisps")
    p.closeup(at=(W * 0.16, -D / 2, H * 0.86), distance=0.36, yaw=30, pitch=20)
