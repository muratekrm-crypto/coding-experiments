"""The printed card that bars are delivered in and stand in on the shelf: a floor, two sides, a low lip with a dip for the thumb.
One for each column of bars. src/render/goods/bartrays.ts puts it there and stretches it to the depth of the board."""
import math

from kit import *

#: As in bartrays.ts. The bars stand with their middle in the middle of the width.
W, H, D = 0.1552, 0.026, 0.398
CARD = 0.0011
#: Height of the lip at its ends and in its middle.
END, DIP = 0.0105, 0.0065


@piece("bar_tray", group="goods", kind="goods", size=(W, H, D), tris=(90, 24), scale=0.1, shaded=True)
def bar_tray(p):
    w, d = W / 2, D / 2
    xs = [-w, -0.052, -0.034, 0.034, 0.052, w]
    p.colours({"card": "mustard", "line": "cocoa"})

    def top(x):
        t = min(1.0, max(0.0, (0.052 - abs(x)) / 0.018))
        return END + (DIP - END) * t
    # The lip: printed outside, plain board inside, and its cut edge.
    p.add(surface([[(x, -d, 0.0) for x in xs], [(x, -d, top(x)) for x in xs]], "label_paper", 1, name="lip", tag="front"))
    if p.near:
        p.add(surface([[(x, -d, top(x)) for x in xs], [(x, -d + CARD, top(x)) for x in xs]], "card", name="edge", tag="top"))
        p.add(surface([[(x, -d + CARD, 0.0) for x in xs[::-1]], [(x, -d + CARD, top(x)) for x in xs[::-1]]], "card", name="inside", tag="back"))
        # A line of the second colour along its foot, as printers do where a sheet is cut.
        p.add(decal([(-w, -d - 0.0003, 0.0016), (w, -d - 0.0003, 0.0016), (w, -d - 0.0003, 0.0030), (-w, -d - 0.0003, 0.0030)], "front", "label_paper", 2, name="line"))
    # The sides rise towards the back.
    for s in (-1, 1):
        foot, head = [(s * w, -d, 0.0), (s * w, d, 0.0)], [(s * w, -d, top(w)), (s * w, d, H)]
        order = 1 if s > 0 else -1
        p.add(surface([foot[::order], head[::order]], "label_paper", 1, name="side", tag="right" if s > 0 else "left"))
        i = s * (w - CARD)
        foot, head = [(i, -d, 0.0), (i, d, 0.0)], [(i, -d, top(w)), (i, d, H)]
        if p.near:
            p.add(surface([foot[::-order], head[::-order]], "card", name="side", tag="left" if s > 0 else "right"))
            p.add(surface([[(x, y, z) for x in sorted((i, s * w))] for y, z in ((-d, top(w)), (d, H))], "card", name="edge", tag="top"))
    p.add(surface([[(-w, -d, 0.0008), (w, -d, 0.0008)], [(-w, d, 0.0008), (w, d, 0.0008)]], "card", name="floor", tag="top"))
