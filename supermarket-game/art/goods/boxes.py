"""Folding boxes of printed card, all made the same way: a front that bulges with what is in it, a lid flap that is tucked
in, a notch for the thumb. The print runs on over the lid and under the base."""
from kit import *

SIDES = ("front", "right", "back", "left")


def folding_box(p, bulge, card, notch=0.011, rows=(0.30, 0.70), columns=(1 / 6, -1 / 6)):
    """bulge: metres in the middle of the front. rows and columns: where its face is cut to follow the curve."""
    W, H, D = p.w, p.h, p.deep
    if not p.near:
        b = label_area(block(W, D, H, card, name="box"), p.spec, SIDES, mat=card)
        p.add(label_area(label_area(b, p.spec, "top", edge="top", mat=card), p.spec, "bottom", edge="bottom", mat=card))
        return
    d = D - 2 * bulge
    b = prism([(-W / 2, -d / 2, 0.0022), (W / 2, -d / 2, 0.0022), (W / 2, d / 2, 0.0022), (-W / 2, d / 2, 0.0022)], (0, H - 0.0012), "z",
              card, bevel=(0.0015, 0.0010), segs=1, round_segs=1, tags=["front", "right", "back", "left"], end_tags=("base", "top"), name="box")
    for tag in ("front", "back"):
        for axis, at in [((1, 0, 0), W * x) for x in columns] + [((0, 0, 1), H * z) for z in rows]:
            b.cut_faces([k for k, f in enumerate(b.f) if f.tag == tag and f.rank == 1], axis, at)

    def swell(x, y, z):
        k = (1 - (2 * x / W) ** 2) * (1 - abs(2 * z / H - 1) ** 2.4)
        return x, y + (bulge * k if y > d / 2 - 1e-6 else -bulge * k if y < -d / 2 + 1e-6 else 0), z
    b = b.warp(swell)
    b = label_area(b, p.spec, (*SIDES, "round"), mat=card)
    b = label_area(b.paint("card", 0, "top"), p.spec, "base", edge="bottom", mat=card)
    # the flap comes over from the back and ends just short of the front, with a notch for the thumb
    t, e, n = H - 0.0012, d / 2 - 0.0016, notch
    flap = prism([(-W / 2 + 0.003, -e), (-n, -e), (-n * 0.72, -e + 0.0052), (0, -e + 0.0074), (n * 0.72, -e + 0.0052), (n, -e), (W / 2 - 0.003, -e),
                  (W / 2 - 0.0018, d / 2 - 0.001), (-W / 2 + 0.0018, d / 2 - 0.001)], (t, H), "z", card, end_tags=("under", "lid"),
                 hide=("under",), name="flap")
    p.add(b, label_area(flap, p.spec, edge="top", mat=card))


@piece("medium_box", group="goods", kind="goods", spec="packages:medium_box", scale=0.1)
def medium_box(p):
    folding_box(p, 0.0036, "label_varnish")
    p.colours({}, "biscuits")
    p.closeup(at=(p.w * 0.12, -p.deep / 2, p.h * 0.92), distance=0.27, yaw=30, pitch=34)


@piece("small_box", group="goods", kind="goods", spec="packages:small_box", scale=0.1)
def small_box(p):
    """For tea: eighty bags push against the front."""
    folding_box(p, 0.0042, "label_varnish", rows=(0.28, 0.72))
    p.colours({}, "biscuits")
    p.closeup(at=(p.w * 0.12, -p.deep / 2, p.h * 0.92), distance=0.24, yaw=30, pitch=34)


@piece("tall_box", group="goods", kind="goods", spec="packages:tall_box", scale=0.1)
def tall_box(p):
    folding_box(p, 0.0044, "label_varnish", notch=0.016)
    p.colours({}, "biscuits")
    p.closeup(at=(p.w * 0.12, -p.deep / 2, p.h * 0.92), distance=0.36, yaw=30, pitch=34)
