from furniture.common import copy_of
from furniture.storage.family import *
from kit import *


@piece("storage_rack", group="furniture", spec="furniture/storage:storage_rack", stands="wall", tris=(2500, 450))
@piece("storage_rack_b", group="furniture", spec="furniture/storage:storage_rack", stands="wall", tris=(2500, 450))
@piece("storage_rack_c", group="furniture", spec="furniture/storage:storage_rack", stands="wall", tris=(2500, 450))
def storage_rack(p):
    """Eight cartons, two a board. Somebody has written on the beams what belongs where, after the thing with the eggs."""
    y, x = -p.deep / 2 + 0.0035, p.w / 2
    tops = [l["y"] for l in p.spec["levels"]]
    k = copy_of(p)
    rack(p, 0.046, 1, ((2, 0), (3, 1), (0, 2))[k])
    if k == 0:
        p.add(tape("heavy things down here, please", (-0.12, y, tops[0] - 0.023), 0.50, 0.031, 0.7, 0.0165))
        p.add(tape("no eggs up here", (0.10, y, tops[3] - 0.023), 0.27, 0.031, -1.2, 0.0165))
    elif k == 1:
        p.add(tape("oldest to the left", (-0.17, y, tops[1] - 0.023), 0.31, 0.031, -0.8, 0.0165))
    if p.near:
        p.add(nameplate("GANNET", (0.0, y, tops[2] - 0.023), 0.105, 0.028, "enamel_ink", "enamel_milk", screws_mat="steel", thick=0.0015, text_height=0.0115, fine=0.04))
    p.colours({"frame": "steel"})
    p.closeup(at=(-0.15, -p.deep / 2, 0.16), distance=1.0, yaw=24, pitch=22)
    p.view("corner", at=(x, -p.deep / 2, 1.12), distance=0.55, yaw=38, pitch=16)
