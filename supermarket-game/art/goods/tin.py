from kit import *


@piece("tin", group="goods", kind="goods", spec="packages:tin", scale=0.1)
def tin(p):
    """A tin with rolled rims, a stepped lid and the lap of its paper label at the back."""
    R, H, lab = p.w / 2, p.h, p.spec["label"]
    r = R - 0.0016                                     # the wall stands back behind the rims
    a, b = lab["from"], lab["to"]
    if p.near:
        t = lathe([
            (0, 0), (R - 0.0004, 0, ((0, -1), (0.75, -0.66))),
            (r, a, ((0.6, 0.8), (1, 0))),
            (r, b, ((1, 0), (0.55, -0.83))),
            (R, b + 0.0028, (1, 0)),
            (R - 0.0011, H, ((0.45, 0.89), (-0.2, 0.98))),
            (R - 0.0034, H - 0.0030, ((-1, 0.15), (0.45, 0.89))),
            (R * 0.66, H - 0.0024, ((-0.42, 0.91), (0.10, 0.99))),
            (0, H - 0.0024),
        ], 18, "tinplate", ranks=[1, 0, 1, 0, 0, 0, 1, 1], tags=["base", "rim", "wall", "rim", "rim", "rim", "lid", "lid"], name="tin")
        t = label_area(t, p.spec, "wall", mat="label_satin")
        lap = surface([[(0.0012, r + 0.0004, a), (-0.0040, r + 0.0007, a)], [(0.0012, r + 0.0004, b), (-0.0040, r + 0.0007, b)]],
                      normals=[[(0.5, 0.86, 0)] * 2] * 2, uv=[[(0.99, 0), (1, 0)], [(0.99, 1), (1, 1)]], mat="label_satin",
                      flags=LABEL, name="lap")
        p.add(t, lap)
    else:
        t = lathe([(r, 0), (r, a, "s"), (r, b, "s"), (r, H, "s"), (0, H)], 18, "tinplate", ranks=[0, 1, 0, 1],
                  tags=["foot", "wall", "rim", "lid"], far_segs=8, name="tin")
        t.sheet = True                                 # no underside: it stands on a board or on another tin
        p.add(label_area(t, p.spec, "wall", mat="label_satin"))
    p.colours({}, "peas")
    p.closeup(at=(0, -R * 0.3, H * 0.86), distance=0.30, yaw=24, pitch=38)
