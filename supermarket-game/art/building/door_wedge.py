"""The wedge that keeps the shop door open while the delivery comes in: sawn from the end of a shelf, the paint of the door on its lip."""
from kit import *

LONG, HIGH, DEEP = 0.135, 0.036, 0.046


@piece("door_wedge", group="building", size=(LONG, HIGH, DEEP), tris=(160, 40), stands="floor", loops=0.05)
def door_wedge(p):
    """Its thin end points to -x, under the leaf."""
    x, y = LONG / 2, DEEP / 2
    p.add(prism([(-x, 0), (x, 0), (x, HIGH), (x - 0.022, HIGH), (-x, 0.004)], (-y, y), "y", "wood_oak", bevel=0.0018 if p.near else 0, grain="x", hide=("s0",), name="wedge"))
    if p.near:
        # Rubbed off the leaf, year after year.
        at = lambda u: 0.004 + (HIGH - 0.004) * (u + x) / (2 * x - 0.022) + 0.0007
        p.add(decal([(u, v, at(u)) for u, v in ((-0.046, -0.014), (-0.012, -0.017), (-0.004, 0.006), (-0.020, 0.016), (-0.043, 0.012))], "top", "wood_paint_teal", name="rubbed"))
    p.closeup(at=(0, 0, 0.015), distance=0.4, yaw=28, pitch=30)
