"""Dot's opera glasses: brass, horn and staves of mother-of-pearl, some seventy years old. The brass is bright only where
fingers turn it. One stave has been lost and replaced by horn, by somebody who was in a hurry. On the bridge stand two
initials that are not Dot's; she says that they came with the glasses.

They lie on their barrels, the large lenses to the front.
"""
from kit import *

HORN = "plastic_ink"     # black horn, dull with age
LONG = 0.054
APART = 0.0305           # from the middle to the axis of a barrel
WIDE = 0.0232            # radius of the rim in front
UP = WIDE + 0.0002


P, R, S = "pearl", "pearl_rose", "pearl_sea"
STAVES = {-1: [P, R, P, S, P, R, P, P, S, P], 1: [S, P, HORN, P, P, S, P, R, P, R]}


def rolled(r, h0, h1, out=0.0011):
    """Points of a brass band whose edges are rolled."""
    return [(r, h0), (r + out, h0 + 0.0008), (r + out, h1 - 0.0008), (r, h1)]


def turned(at, profile, segs, mat, **more):
    """A profile that begins in front and goes on towards the eye. What it leaves open is covered by its neighbours."""
    part = lathe(profile, segs, mat, axis="y", **more).turn("z", 180).at(*at)
    part.sheet = True
    return part


def barrel(p, side):
    at = (side * APART, -LONG / 2, UP)
    n = 28 if p.near else 18
    # the rim in front: a rolled ring, and the tube behind the lens
    p.add(turned(at, [(0.0192, 0.0042), (0.0196, 0.0004, "s"), (0.0224, 0.0), (WIDE, 0.0012), (WIDE, 0.0052), (0.0222, 0.0064), (0.0205, 0.0072)], n, "brass_worn",
                ranks=[1, 0, 0, 1, 0, 0], name="rim"))
    p.add(turned(at, [(0, 0.0030), (0.0110, 0.0033), (0.0193, 0.0042)], n, "pane", name="lens").flip())
    # staves, each in a tone of its own, with a hair of shade between them
    body = [(0.0211, 0.0068), (0.0208, 0.0085), (0.0186, 0.0190), (0.0161, 0.0300), (0.0150, 0.0368)]
    if p.near:
        for k, mat in enumerate(STAVES[side]):
            p.add(turned(at, body, 3, mat, start=36 * k + 1.1, arc=36 - 2.2, name="stave"))
        p.add(turned(at, [(0.0200, 0.0070), (0.0141, 0.0370)], n, HORN, name="tube"))
    else:
        p.add(turned(at, [body[0], body[2], body[4]], n, "pearl", name="staves"))
    # collar, and the cup for the eye
    p.add(turned(at, [*rolled(0.0148, 0.0366, 0.0412)], n, "brass_worn", ranks=[0, 1, 0], name="collar"))
    p.add(turned(at, [(0.0140, 0.0410), (0.0144, 0.0436), (0.0166, 0.0490), (0.0184, 0.0524), (0.0183, 0.0538), (0.0172, 0.0540), (0.0120, 0.0500), (0.0100, 0.0480)], n, HORN,
                ranks=[0, 1, 1, 0, 0, 1, 0], name="eye_cup"))
    p.add(turned(at, [(0.0101, 0.0482), (0, 0.0478)], 16, "pane", name="eye_lens"))


@piece("opera_glasses", group="glasses", size=(2 * (APART + WIDE), 2 * WIDE + 0.0002, LONG), tris=(3600, 900))
def opera_glasses(p):
    for side in (-1, 1):
        barrel(p, side)
    y0 = -LONG / 2
    # two bridges: a waisted plate in front and one behind, on a screw between them
    waist = [(-0.0128, -0.0052), (-0.0040, -0.0068), (0.0040, -0.0068), (0.0128, -0.0052), (0.0128, 0.0062), (0.0050, 0.0086), (-0.0050, 0.0086), (-0.0128, 0.0062)]
    for y, k in ((y0 + 0.0098, 1.0), (y0 + 0.0388, 1.32)):
        p.add(prism([(x * k, UP + z) for x, z in waist], (y - 0.0014, y + 0.0014), "y", "brass_worn", bevel=0.0006, name="bridge"))
    p.add(tube([(0, y0 + 0.0060, UP), (0, y0 + 0.0440, UP)], 0.0029, 12, "brass_worn", name="screw"))
    p.add(turned((0, y0 + 0.0196, UP), [(0.0030, 0.0), (0.0078, 0.0005), (0.0088, 0.0014), (0.0088, 0.0076), (0.0078, 0.0085), (0.0030, 0.0090)], 32 if p.near else 12, "brass_bright",
                ranks=[1, 0, 1, 0, 1], ribs=(2,) if p.near else (), rib=0.5, name="wheel"))
    # a plate across the top for the initials
    top = UP + 0.0088
    p.add(block((-0.0088, 0.0088), (y0 + 0.0086, y0 + 0.0186), (top - 0.0030, top), "brass_worn", bevel=0.0010, edges="top", hide="bottom", name="plate"))
    if p.near:
        p.add(letters("E.V.", 0, 0, 0, 0.0052, HORN, face="caprasimo", fine=0.05).turn("x", -90).at(0, y0 + 0.0118, top + 0.0003))
        p.add(screws([(0, y0 + 0.0060, UP)], "front", 0.0030, "brass_bright"))
    p.socket("bridge", (0, 0, UP))
    p.closeup(at=(0, -0.01, UP), distance=0.2)
