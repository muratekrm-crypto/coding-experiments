"""Iron beside the doorstep, let into the stone. Its bar is hollow in the middle from forty winters."""
from furniture.common import *
from kit import *


@piece("boot_scraper", group="building", size=(0.266, 0.165, 0.06), tris=(420, 330), stands="floor", loops=0.2)
def boot_scraper(p):
    f = p.near
    for s in (-1, 1):
        line = [(s * 0.105, 0, 0.0), (s * 0.105, 0, 0.100), (s * 0.108, 0, 0.140), (s * 0.119, 0, 0.158), (s * 0.127, 0, 0.146), (s * 0.120, 0, 0.134)]
        p.add(tube(spline(line, [1] * 6, 2)[0] if f else line, 0.0062, 6, "iron_old", far_sides=6, name="post"))
        p.add(shell([(0.018, 0.0), (0.018, 0.004), (0.008, 0.010)], 10, "iron_old", at=(s * 0.105, 0, 0), far_segs=8, name="foot"))
    top = [(-0.105, 0.092), (-0.050, 0.086), (0.0, 0.083), (0.050, 0.086), (0.105, 0.092)]
    p.add(prism([(-0.105, 0.056), (0.105, 0.056)] + top[::-1], (-0.0035, 0.0035), "y", "iron_old", name="blade"))
    p.add(block((-0.118, 0.118), (-0.030, 0.030), (0.0, 0.003), "iron_old", 0, hide="bottom", name="plate"))
    p.closeup(at=(0, 0, 0.09), distance=0.5, yaw=28, pitch=22)
