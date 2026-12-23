import math

from kit import *

from goods.sheets import cap, loft, rounded


@piece("flat_tin", group="goods", kind="goods", spec="packages:flat_tin", scale=0.1)
def flat_tin(p):
    """A tin of fish, standing on its long side: printed lid with a stepped rim, seams in bare metal, and the key that opens
    it, soldered to the lid beside the fish."""
    W, H, D, lab = p.w, p.h, p.deep, p.spec["label"]
    f = p.near
    segs = 3 if f else 1
    R = 0.021
    front = -D / 2
    key = 0.0016 if f else 0.0

    def ring(inset, y):
        """Runs to the right as one sees it from the front; y grows to the back."""
        k = max(0.002, R - inset)
        return [(x, y, z) for x, z in rounded(W - 2 * inset, H - 2 * inset, k, segs, 0, H / 2)]
    if f:
        lid = front + key + 0.0022
        rings = [ring(0.0013, D / 2), ring(0.0013, front + key + 0.0054), ring(0, front + key + 0.0040), ring(0, front + key + 0.0012),
                 ring(0.0014, front + key), ring(0.0048, lid)]
        body = loft(rings, "tinplate", ranks=[1, 0, 1, 0, 1], tags=["wall", "seam", "seam", "rim", "step"], sheet=True, name="body")
        p.add(body, cap(rings[0], "tinplate", tag="back", up=False, name="back"))
        p.add(label_area(cap(rings[-1], "label_tin", tag="lid", name="lid"), p.spec, mat="label_tin"))
        _key(p, W / 2 - 0.0148, H / 2, lid)
    else:
        rings = [ring(0, D / 2), ring(0, front), ring(0.0044, front)]
        p.add(loft(rings, "tinplate", tags=["wall", "rim"], groups=[0, 1], sheet=True, name="body"), cap(rings[0], "tinplate", tag="back", up=False, name="back"))
        p.add(label_area(cap(rings[-1], "label_tin", tag="lid", name="lid"), p.spec, mat="label_tin"))
    p.colours({}, "peas")
    p.closeup(at=(W * 0.2, -D / 2, H * 0.62), distance=0.26, yaw=30, pitch=24)


def _key(p, x, z, lid):
    """Bent from one wire: a loop for two fingers, a shank with a slit, and the drop of solder that holds it."""
    r = 0.0013
    y = lid - r * 0.8
    loop = [(x + 0.0072 * math.sin(a), y, z + 0.0195 - 0.0082 * math.cos(a)) for a in [math.radians(20 + 320 * k / 7) for k in range(8)]]
    p.add(tube(loop, r, 3, "steel", caps=False, name="loop"))
    p.add(tube([(x, y, z + 0.0125), (x, y, z - 0.0250)], r * 1.15, 4, "steel", name="shank"))
    p.add(decal([(x - 0.0050, lid - 0.0004, z - 0.0290), (x + 0.0050, lid - 0.0004, z - 0.0290), (x + 0.0050, lid - 0.0004, z - 0.0205), (x - 0.0050, lid - 0.0004, z - 0.0205)],
                "front", "tinplate", name="tongue"))
