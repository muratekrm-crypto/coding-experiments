import math

from kit import *

from goods.sheets import loft, mix, uneven


@piece("paper_bag", group="goods", kind="goods", spec="packages:paper_bag", scale=0.1)
def paper_bag(p):
    """A kilo of something in strong paper: a block that has settled, its corners soft, the top folded over twice and glued."""
    W, H, D = p.w, p.h, p.deep
    f = p.near
    card = "label_matt"
    shoulder, ridge = 0.160, 0.186
    if f:
        zs = [0, 0.004, 0.045, 0.100, shoulder]
        us = [-1, -0.36, 0.36, 1]
        vs = [-1, 0, 1]
    else:
        zs, us, vs = [0, shoulder], [-1, 1], [-1, 1]
    settle = 0.0026 if f else 0.0

    def ring(z):
        t = z / shoulder
        belly = math.sin(math.pi * min(1, t * 1.05)) if f else 0
        foot = 0.0022 if f and z == 0 else 0
        w, d = W / 2 - settle * (1 - belly) - foot, D / 2 - settle * (1 - belly) - foot
        pts = []

        def edge(along, reverse):
            for u in along[:-1]:
                yield u if not reverse else -u
        dent = (lambda a, seed: 0.0007 * uneven(a, z, seed, 0.034)) if f else (lambda a, seed: 0.0)
        for u in edge(us, False):
            pts.append((w * u, -d - dent(u * w, 1) * (abs(u) < 1), z))
        for v in edge(vs, False):
            pts.append((w + dent(v * d, 2) * (abs(v) < 1), d * v, z))
        for u in edge(us, True):
            pts.append((w * u, d + dent(u * w, 3) * (abs(u) < 1), z))
        for v in edge(vs, True):
            pts.append((-w - dent(v * d, 4) * (abs(v) < 1), d * v, z))
        return pts
    rings = [ring(z) for z in zs]
    # Towards the ridge front and back come together, the sides fold in between them.
    top = []
    for x, y, z in rings[-1]:
        side = abs(abs(x) - max(abs(q[0]) for q in rings[-1])) < 0.002 and abs(y) < D * 0.3
        top.append((x * (0.80 if side else 0.985), 0.0022 * (0 if side else math.copysign(1, y)), mix(z, ridge, 0.66 if side else 1.0)))
    rings.append(top)
    n = len(rings) - 1
    body = loft(rings, card, ranks=[0] + [1] * (n - 1) if f else [1] * n, tags=["foot"] * (1 if f else 0) + ["wall"] * (n - 2 if f else 1) + ["slope"], sheet=True, name="bag")
    p.add(label_area(body, p.spec, where=lambda c, m: True, mat=card))
    p.add(label_area(decal([(x, y, 0) for x, y, _ in rings[0]], "bottom", card, name="base"), p.spec, edge="bottom", mat=card))
    # the fold: rolled over twice, it leans to the front
    w = W / 2 * 0.985
    if f:
        out = [(0.0030, 0.176), (0.0046, 0.186), (0.0036, H - 0.0020), (0.0006, H), (-0.0032, H - 0.0014), (-0.0058, 0.190), (-0.0076, 0.1765), (-0.0048, 0.1750)]
    else:
        out = [(0.0035, 0.176), (0.0035, H), (-0.0050, H), (-0.0064, 0.176)]
    outline = [(y, z) for y, z in out]
    a = sum(outline[k - 1][0] * outline[k][1] - outline[k][0] * outline[k - 1][1] for k in range(len(outline)))
    roll = prism(outline if a > 0 else outline[::-1], (-w, w), "x", card, end_tags=("left", "right"), flat=False, name="fold")
    p.add(label_area(roll, p.spec, edge="top", mat=card))
    if f:
        # two folds of paper seen from the end, and a paper seal over the middle
        p.add(label_area(surface([[(-0.017, -0.0082, 0.1700), (0.017, -0.0082, 0.1700)], [(-0.017, -0.0066, 0.1900), (0.017, -0.0066, 0.1900)],
                                  [(-0.017, -0.0036, H - 0.0006), (0.017, -0.0036, H - 0.0006)]], card, name="seal"), p.spec, edge="bottom", mat=card))
    p.colours({}, "crackers")
    p.closeup(at=(W * 0.12, -D / 2, H * 0.86), distance=0.28, yaw=30, pitch=26)
