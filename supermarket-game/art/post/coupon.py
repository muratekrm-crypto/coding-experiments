"""The coupon that comes through the door on the morning on which the wholesaler has something new: butter yellow and
bitten at both ends like those on the clipboard. It has come through a letterbox, so its ends stand up a little. The
game writes the name of the goods in its middle, where it lies flat."""
from kit import *
from till.shapes import arc, box, lying, shape

W, D = 0.250, 0.156
BITE = 0.0060                 # radius of a bite
BITES = 6                     # at each end
FLAT = 0.084                  # so far from the middle nothing is bent
INK = "bottle"
MM = 0.001


def _bent(parts):
    """Both ends stand up, the right one with its upper corner more than the other."""
    def up(x, y, z):
        e = max(0.0, abs(x) - FLAT) / (W / 2 - FLAT)
        high = 0.0034 * (0.75 + 0.5 * y / D) if x > 0 else 0.0016 * (1 - 0.6 * y / D)
        return (x, y, z + high * e * e)

    out = []
    for q in parts:
        for at in (-0.117, -0.108, -0.097, 0.097, 0.108, 0.117) if near() else (-0.105, 0.105):
            q.cut_faces(range(len(q.f)), (1.0, 0.0, 0.0), at)
        q.cut_faces(range(len(q.f)), (0.0, 1.0, 0.0), 0.0)
        q = q.warp(up)
        for f in q.f:
            f.n = None
        out.append(q)
    return out


def _outline():
    w, d = W * 500, D * 500
    step = 2 * d / BITES
    segs = 6 if near() else 3
    right = [p for k in range(BITES) for p in reversed(arc(w, -d + step * (k + 0.5), BITE * 1000, 90, 270, segs))]
    return [(-w, -d), (w, -d), *right, (w, d), (-w, d), *((-x, -z) for x, z in right)]


@piece("coupon", group="post", size=(W, 0.0045, D), tris=(3000, 500), reach=1e-5, stands="free", shaded=False, scale=0.1, loops=0)
def coupon(p):
    """Slot 1 is the paper, slot 2 the ink."""
    lift = [0.0004]

    def lay(q, slot=2):
        lift[0] += 0.00006
        part = shape(q, slot, "banknote", size=MM) if isinstance(q, list) else q
        return lying(part, lift[0])

    parts = [lying(shape(_outline(), 1, "banknote", size=MM, name="sheet"), 0.0004)]
    x, z = W * 500 - 11, D * 500 - 8
    for a, b in (((-x, x), (z - 1.6, z)), ((-x, x), (-z, -z + 1.6)), ((-x, -x + 1.6), (-z, z)), ((x - 1.6, x), (-z, z))):
        parts.append(lay(box(a, b)))
    if p.near:
        i = 3.4
        for a, b in (((-x + i, x - i), (z - i - 0.6, z - i)), ((-x + i, x - i), (-z + i, -z + i + 0.6)), ((-x + i, -x + i + 0.6), (-z + i, z - i)), ((x - i - 0.6, x - i), (-z + i, z - i))):
            parts.append(lay(box(a, b)))
    parts.append(lay(letters("New at the wholesaler", 0, 0.0520, 0, 0.0068, "banknote", 2, face="courier", fine=0.05)))
    p.add(_bent(parts))
    back = lying(shape(_outline(), 1, "banknote", size=MM, name="back"), 0).turn("y", 180).at(0, 0, 0.0002)
    p.add(back)
    p.colours({"paper": "butter", "print": INK})
    p.closeup(at=(0, 0, 0.002), distance=0.42, yaw=0, pitch=62)
