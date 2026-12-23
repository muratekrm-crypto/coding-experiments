"""Every building block of the kit once, on one table: tests check it, and a look at its picture shows whether the kit is well.

Not part of the game. A picture: python tests/art/gallery.py <file.png>
"""
import math
import os
import subprocess
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "art"))

from kit import *  # noqa: E402

COUNTER = 0.40


@piece("gallery", group="test", size=(2.4, 1.5, 0.7), tris=(9500, 2600), stands="wall", overhang=0.05)
def gallery(p):
    """A counter with things on it, and a wall with things on that."""
    wall = 0.35
    p.add(tongue_groove((-1.2, 1.2), (0, 1.5), 16, (wall - 0.03, wall), "wood_paint_milk", back=False))
    p.add(board(2.4, (-0.35, wall - 0.03), 0.035, "wood_oak", at=(0, 0, COUNTER), edge="round", bevel=0.014, hide="back"))
    for s in (-1, 1):
        side = block((s * 1.06 - 0.02, s * 1.06 + 0.02), (-0.30, wall - 0.03), (0.05, COUNTER), "wood_paint_teal", 1, bevel=0.005, hide="top", name="cheek")
        p.add(side, foot((s * 1.06, -0.25), h=0.05), foot((s * 1.06, 0.25), h=0.05))
    p.add(slats((-1.04, 1.04), (0.09, 0.36), 9, 0.012, (-0.27, -0.25), "wood_pine"))
    p.add(folded([(-0.30, 0.36), (-0.345, 0.36), (-0.345, 0.395), (-0.33, 0.395)], (-1.0, 1.0), 0.0022, "x", 0.003, 2, "enamel_paper", name="rail"))

    top = COUNTER + 0.035
    # on the counter, left to right
    p.add([q.at(-1.0, -0.12, top) for q in basket((-0.13, 0.13), (-0.10, 0.10), (0, 0.14))])
    p.add(lathe([(0.0, 0), (0.030, 0), (0.030, 0.012, "s"), (0.012, 0.022), (0.011, 0.09), (0.022, 0.12), (0.024, 0.15), (0.0, 0.168)], 16, "wood_walnut",
                at=(-0.74, -0.12, top), name="turned"))
    p.add(spring((-0.62, -0.12, top), 0.02, 0.08))
    p.add(ball(0.028, (-0.62, -0.12, top + 0.108), 12, 6, "enamel_tomato"))
    c = block((-0.52, -0.40), (-0.18, -0.06), (top, top + 0.12), "tile", bevel=0.004, name="chipped")
    p.add(chip(c, (-0.40, -0.18, top + 0.12), 0.03, "card") if p.near else c)
    tin = lathe([(0, 0), (0.05, 0), (0.05, 0.03), (0.05, 0.05), (0.05, 0.07), (0.05, 0.09), (0.05, 0.12, "s"), (0, 0.12)], 20, "tin", at=(-0.27, -0.12, top),
                name="dented")
    p.add(dent(tin, (-0.27 + 0.02, -0.12 - 0.046, top + 0.070), 0.036, 0.014, (0, 1, 0)) if p.near else tin)
    p.add(cloth((-0.14, 0.12), -0.35, top, 0.20, 0.15, mat="cotton"))
    p.add([q.at(0.30, -0.02, top + 0.004) for q in grid((-0.12, 0.12), (0, 0.17), 7, 5, 0.0016, rim=0.003)])
    p.add(rope([(0.50 + 0.055 * math.cos(a), -0.12 + 0.055 * math.sin(a), top + 0.012 + 0.0032 * k) for k, a in
                ((k, k * math.pi / 5) for k in range(22 if p.near else 11))], 0.010))
    d = p.moving("drawer", (0.80, -0.20, top + 0.07), (0, -1, 0), (0, 0.18), kind="slide")
    box = [block((0.66, 0.67), (-0.20, 0.05), (top, top + 0.14), "wood_oak", bevel=0.002, name="case"),
           block((0.93, 0.94), (-0.20, 0.05), (top, top + 0.14), "wood_oak", bevel=0.002, name="case"),
           block((0.66, 0.94), (-0.20, 0.05), (top + 0.14, top + 0.15), "wood_oak", bevel=0.002, name="case")]
    p.add(box)
    d.add(block((0.672, 0.928), (-0.205, -0.19), (top + 0.002, top + 0.138), "wood_paint_mint", 2, bevel=0.003, name="drawer"), knob((0.80, -0.205, top + 0.07)))

    # on the wall
    f = wall - 0.03
    p.add(nameplate("GALLERY", (-0.78, f, 1.22), 0.46, 0.15, line="all blocks of the kit", raised=0.0012 if p.near else 0))
    p.add(flake((-0.575, f - 0.0025, 1.160), 0.007))
    p.add(frame((-0.36, -0.06), (1.02, 1.36), [(0, 0), (0.035, 0), (0.035, 0.012, 0.006, 1), (0.012, 0.022, 0.006, 1), (0, 0.012)], mat="wood_walnut").at(0, f, 0))
    p.add(decal([(-0.36, f - 0.001, 1.02), (-0.06, f - 0.001, 1.02), (-0.06, f - 0.001, 1.36), (-0.36, f - 0.001, 1.36)], "front", "paper"))
    p.add(letters("hinge", -0.21, 1.27, f - 0.001, 0.028, "enamel_bottle", face="hand"), letters("no. 12", -0.21, 1.10, f - 0.001, 0.02, face="courier", fine=0.03))
    p.add(hinge((-0.21, f - 0.001, 1.18)))
    p.add(bracket((0.10, f, 1.30), 0.16, 0.13), bracket((0.44, f, 1.30), 0.16, 0.13))
    p.add(board(0.46, (f - 0.18, f), 0.022, "wood_oak", at=(0.27, 0, 1.30), edge="routed", bevel=0.008))
    p.add(hook((0.62, f, 1.10)), hook((1.06, f, 1.10)))
    p.add(cable((0.62, f - 0.03, 1.092), (1.06, f - 0.03, 1.092), 0.12))
    p.add(bell((0.84, f - 0.05, 1.32)), bar_handle((0.70, f, 1.22), (0.98, f, 1.22), 0.03, 0.005))
    p.add(screws([(0.60, f, 1.4), (0.66, f, 1.4)]))
    p.socket("lamp", (0, f, 1.45))
    p.colours({"counter": "teal", "drawer": "mint"})
    p.closeup(at=(-0.36, -0.1, 0.50), distance=1.1, yaw=18, pitch=24)
    p.view("right", at=(0.62, -0.05, 0.52), distance=1.5, yaw=20, pitch=24, pose={"drawer": 0.12})
    p.view("wall left", at=(-0.55, 0.3, 1.2), distance=1.7, yaw=12, pitch=6)
    p.view("wall right", at=(0.55, 0.3, 1.2), distance=1.7, yaw=-12, pitch=2)


if __name__ == "__main__":
    slot = Path(__file__).resolve().parents[2] / "tools" / "slot.mjs"
    if not os.environ.get("SC_SLOT"):                    # pictures are drawn in one of the render slots of the machine
        raise SystemExit(subprocess.run(["node", str(slot), "--", sys.executable, __file__, *sys.argv[1:]]).returncode)
    from kit import preview
    from kit.piece import REGISTRY, build
    preview.sheet(build(REGISTRY["gallery"]), sys.argv[1])
