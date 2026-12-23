from furniture.common import copy_of
from furniture.storage.family import *
from kit import *


@piece("wide_storage_rack", group="furniture", spec="furniture/storage:wide_storage_rack", stands="wall", tris=(2500, 450))
@piece("wide_storage_rack_b", group="furniture", spec="furniture/storage:wide_storage_rack", stands="wall", tris=(2500, 450))
def wide_storage_rack(p):
    """Sixteen cartons. On its side hangs the list of what should be here, with a pencil on a string that is too short to write with."""
    tops = [l["y"] for l in p.spec["levels"]]
    rack(p, 0.060, 2, (1, 2) if copy_of(p) == 0 else (2, 0))
    if p.near:
        p.add(nameplate("GANNET", (0.0, -p.deep / 2 + 0.0035, tops[2] - 0.030), 0.125, 0.034, "enamel_ink", "enamel_milk", screws_mat="steel", thick=0.0015, text_height=0.014, fine=0.04))
    if copy_of(p) == 0:
        p.add(_list(p.w / 2, 1.34))
    p.colours({"frame": "steel"})
    p.closeup(at=(p.w / 2, 0, 1.30), distance=1.0, yaw=62, pitch=10)
    p.view("corner", at=(p.w / 2, -p.deep / 2, 0.63), distance=0.65, yaw=30, pitch=20)


def _list(x, z):
    """A clipboard, lying against the diagonal: made facing the front, then turned to the side."""
    out = [plate(rect((-0.082, 0.082), (z - 0.125, z + 0.115), 0.010, 2), 0.004, "y", -0.004, "wood_oak", name="clipboard"),
           decal([(-0.072, -0.0046, z - 0.115), (0.070, -0.0046, z - 0.117), (0.072, -0.0046, z + 0.088), (-0.070, -0.0046, z + 0.090)], "front", "paper", name="sheet"),
           block((-0.042, 0.042), (-0.0095, -0.004), (z + 0.080, z + 0.104), "steel", 0, 0.003, ["front-top", "front-bottom"], hide="back", name="clip"),
           letters("SHOULD BE HERE", -0.058, z + 0.062, -0.0047, 0.0085, "enamel_ink", face="hand", fine=0.05, align="left")]
    if not near():
        out = out[:2]
    for k, (n, ticked) in enumerate(((0.082, True), (0.060, True), (0.094, False), (0.071, True), (0.050, False)) if near() else ()):
        v = z + 0.036 - 0.026 * k
        out.append(strip([(-0.040, -0.0049, v), (-0.040 + n * 0.4, -0.0049, v + 0.0014), (-0.040 + n, -0.0049, v - 0.0006)], 0.0032, (0, -1, 0), "enamel_navy", name="word"))
        if ticked:
            out.append(strip([(-0.060, -0.0049, v + 0.002), (-0.055, -0.0049, v - 0.004), (-0.044, -0.0049, v + 0.009)], 0.0018, (0, -1, 0), "enamel_tomato", name="tick"))
    if near():
        out.append(tube([(0.036, -0.0065, z + 0.094), (0.066, -0.0070, z + 0.02), (0.060, -0.0065, z - 0.050)], 0.0011, 4, "wool", caps=False, name="string"))
        out.append(tube([(0.060, -0.0068, z - 0.050), (0.0585, -0.0068, z - 0.135)], 0.0034, 6, "enamel_mustard", name="pencil"))
        out.append(tube([(0.0585, -0.0068, z - 0.135), (0.0582, -0.0068, z - 0.150)], [0.0034, 0.0006], 6, "wood_pine", name="pencil"))
    return [q.turn("z", 90).at(x - 0.0105, 0.0, 0) for q in out]
