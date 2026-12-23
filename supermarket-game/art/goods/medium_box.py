from kit import *

SIDES = ("front", "right", "back", "left")


@piece("medium_box", group="goods", kind="goods", spec="packages:medium_box", scale=0.1)
def medium_box(p):
    """A biscuit box: a front that bulges a little, a lid flap that is tucked in, a thumb notch. The print runs on
    over the lid and under the base."""
    W, H, D = p.w, p.h, p.deep
    if not p.near:
        b = label_area(block(W, D, H, "label_paper", name="box"), p.spec, SIDES)
        p.add(label_area(label_area(b, p.spec, "top", edge="top"), p.spec, "bottom", edge="bottom"))
        return
    bulge = 0.0030
    d = D - 2 * bulge
    b = prism([(-W / 2, -d / 2, 0.0022), (W / 2, -d / 2, 0.0022), (W / 2, d / 2, 0.0022), (-W / 2, d / 2, 0.0022)], (0, H - 0.0012), "z",
              "label_paper", bevel=(0.0015, 0.0010), segs=1, round_segs=1, tags=["front", "right", "back", "left"],
              end_tags=("base", "top"), name="box")
    for tag in ("front", "back"):
        for axis, at in (((1, 0, 0), W / 6), ((1, 0, 0), -W / 6), ((0, 0, 1), H * 0.30), ((0, 0, 1), H * 0.70)):
            b.cut_faces([k for k, f in enumerate(b.f) if f.tag == tag and f.rank == 1], axis, at)

    def swell(x, y, z):
        k = (1 - (2 * x / W) ** 2) * (1 - abs(2 * z / H - 1) ** 2.4)
        return x, y + (bulge * k if y > d / 2 - 1e-6 else -bulge * k if y < -d / 2 + 1e-6 else 0), z
    b = b.warp(swell)
    b = label_area(b, p.spec, (*SIDES, "round"))
    b = label_area(b.paint("card", 0, "top"), p.spec, "base", edge="bottom")
    # the flap comes over from the back and ends just short of the front, with a notch for the thumb
    t, e = H - 0.0012, d / 2 - 0.0016
    n = 0.011
    flap = prism([(-W / 2 + 0.003, -e), (-n, -e), (-n * 0.72, -e + 0.0052), (0, -e + 0.0074), (n * 0.72, -e + 0.0052), (n, -e), (W / 2 - 0.003, -e),
                  (W / 2 - 0.0018, d / 2 - 0.001), (-W / 2 + 0.0018, d / 2 - 0.001)], (t, H), "z", "label_paper", end_tags=("under", "lid"),
                 hide=("under",), name="flap")
    p.add(b, label_area(flap, p.spec, edge="top"))
    p.colours({}, "biscuits")
    p.closeup(at=(W * 0.12, -D / 2, H * 0.92), distance=0.27, yaw=30, pitch=34)
