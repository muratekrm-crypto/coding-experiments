"""Small tools on the counter: the bar between two customers, the rubber stamp with its pad, the pen everybody forgets to give back."""
import math

from furniture.common import shell
from kit import *
from till.shapes import arc, lying, shape

LOOSE = dict(group="till", stands="free", shaded=True, scale=0.3, loops=0)


@piece("divider", group="till", size=(0.310, 0.038, 0.040), tris=(1300, 260), stands="floor", loops=0, scale=0.3)
def divider(p):
    """A bar of oak with a sloping face on either side, so that both customers can read it. Its ends were red once."""
    half = [(0.020, 0), (0.020, 0.0065), (0.0190, 0.0105), (0.0100, 0.0330), (0.0078, 0.0366), (0.0040, 0.038)]
    line = [*half, *[(-y, z) for y, z in reversed(half)]]
    long = 0.155
    p.add(prism(line, (-long + 0.018, long - 0.018), "x", "wood_oak", 0, hide=(f"s{len(line) - 1}", "end0", "end1"), name="bar"))
    for s in (-1, 1):
        x = (long - 0.018, long) if s > 0 else (-long, -long + 0.018)
        round_edge = [0.003] * (len(line) - 1) + [0.0]
        p.add(prism(line, x, "x", "wood_paint_teal", 1, bevel=(0.0, round_edge) if s > 0 else (round_edge, 0.0), hide=(f"s{len(line) - 1}", "end0" if s > 0 else "end1"), name="end"))
    lean = math.degrees(math.atan2(0.0090, 0.0225))
    for turn in (0, 180):
        q = letters("next, please", 0, 0.0225, 0, 0.0128, "enamel_ink", fine=0.045, width=0.150)
        p.add(q.turn("x", -lean, (0, 0, 0.0225)).at(0, -0.0143, 0).turn("z", turn))
    p.colours({"ends": "tomato"})
    p.closeup(at=(0.06, 0, 0.02), distance=0.36, yaw=22, pitch=28)


@piece("rubber_stamp", group="till", size=(0.036, 0.078, 0.036), tris=(700, 250), stands="floor", loops=0, scale=0.3)
def rubber_stamp(p):
    """Turned pear wood, black from hands. The rubber below has half a sun on it."""
    p.add(shell([(0, 0), (0.0155, 0), (0.0160, 0.0035)], 16, "rubber", ranks=[1, 0], name="rubber"),
          shell([(0.0165, 0.0035), (0.0180, 0.0050), (0.0180, 0.0125), (0.0155, 0.0150), (0.0070, 0.0215), (0.0060, 0.0330), (0.0088, 0.0440), (0.0135, 0.0540), (0.0142, 0.0640), (0.0105, 0.0735), (0.0045, 0.0778), (0, 0.0780)],
                16, "wood_walnut", 1, ranks=[0, 1, 0, 1, 1, 1, 1, 1, 1, 0, 0], name="handle"),
          shell([(0.0184, 0.0068), (0.0188, 0.0076), (0.0188, 0.0098), (0.0184, 0.0106)], 16, "brass", ranks=[0, 1, 0], name="band"))
    if p.near:                                                          # which way is up: a dot of red paint
        p.add(lying(shape(arc(0, 0, 0.0032, 0, 315, 7), 2, "enamel_tomato"), 0).turn("x", 58).at(0, -0.0128, 0.0668))
    p.socket("grip", (0, 0, 0.060))
    p.colours({"handle": "walnut", "dot": "tomato"})
    p.closeup(at=(0, 0, 0.04), distance=0.24, yaw=24, pitch=20)


@piece("ink_pad", group="till", size=(0.086, 0.016, 0.062), tris=(520, 120), stands="floor", loops=0, scale=0.3)
def ink_pad(p):
    """A flat tin with felt that has drunk berry red ink since 1951."""
    w, d = 0.043, 0.031
    p.add(prism(rect((-w, w), (-d, d), 0.006, 3), (0, 0.0125), "z", "enamel_navy", 1, bevel=(0.0, 0.0012), hide=("end0",), end_mat=None, name="tin"))
    p.add(prism(rect((-w + 0.006, w - 0.006), (-d + 0.006, d - 0.006), 0.004, 2), (0.0120, 0.0150), "z", "felt", 2, bevel=(0.0, 0.0008), hide=("end0",), name="felt"))
    p.add(prism(rect((-w, w), (d - 0.004, d), 0.0015, 1), (0.0125, 0.0160), "z", "steel", bevel=0.0006, name="hinge"))
    p.socket("felt", (0, 0, 0.0150))
    p.colours({"tin": "navy", "ink": "berry"})
    p.closeup(at=(0, 0, 0.01), distance=0.24, yaw=24, pitch=38)


@piece("counter_pen", group="till", size=(0.0236, 0.0236, 0.174), tris=(420, 180), stands="free", loops=0, scale=0.3)
def counter_pen(p):
    """Its point looks to the front. The end sticks in a wine cork, so that nobody walks off with it."""
    line = [(0.0004, 0), (0.0022, 0.008), (0.0046, 0.020), (0.0055, 0.024), (0.0060, 0.060), (0.0056, 0.066), (0.0056, 0.124), (0.0046, 0.132), (0, 0.138)]
    mats = ["steel", "steel", "steel", "plastic_ink", "plastic_ink", "plastic_ink", "plastic_ink", "plastic_ink"]
    q = shell(line, 10, "plastic_ink", 0, mats=mats, ranks=[1, 1, 0, 1, 0, 1, 0, 1], far_segs=8, name="pen")
    cork = [(0, 0.128), (0.0102, 0.128), (0.0110, 0.1290), (0.0118, 0.1665), (0.0110, 0.1740), (0, 0.1740)]
    for part in (q, shell(cork, 10, "cork", ranks=[0, 1, 1, 1, 0], far_segs=8, name="cork")):
        p.add(part.turn("x", -90).at(0, -0.087, 0.0063))
    p.socket("point", (0, -0.087, 0.0063))
    p.closeup(at=(0, 0, 0.005), distance=0.24, yaw=50, pitch=38)
