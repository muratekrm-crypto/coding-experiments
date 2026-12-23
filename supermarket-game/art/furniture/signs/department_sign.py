"""A board on two chains that says what stands below it. The words come from the sign atlas: `panel` is a label area on both sides, four times
as wide as high (0.80 x 0.20 m), u and v from 0 to 1."""
from furniture.common import *
from furniture.light.family import chain, rose
from kit import *

BOARD = 1                                      # colour slot


@piece("department_sign", group="furniture", spec="furniture/signs:department_sign", size=(0.94, 1.0, 0.072), tris=(2500, 450), stands="ceiling", loops=0.3)
def department_sign(p):
    """Painted by hand on both sides. Its lower edge hangs higher than anybody in town is tall, and still it says so."""
    f = p.near
    half, t = 0.470, 0.013
    low, high, crest = 0.0, 0.292, 0.346
    # a board with a crest: a shallow wave that rises to the middle
    m = 7 if f else 2
    right = []
    for k in range(m + 1):
        a = k / m
        right.append((0.250 - 0.250 * a, high + (crest - high) * (0.5 - 0.5 * math.cos(math.pi * a))))
    outline = [(-half, low, 0.020), (half, low, 0.020), (half, high, 0.020)] + right + [(-x, z) for x, z in right[-2::-1]] + [(-half, high, 0.020)]
    p.add(prism(outline, (-t, t), "y", "wood_paint_milk", BOARD, bevel=0.005 if f else 0, grain="x", name="board"))
    z = 0.146
    for s in (1, -1):
        out = [label_flat(plate(rect((-0.400, 0.400), (z - 0.100, z + 0.100), 0.010, 2), 0.003, "y", -t - 0.003, "enamel_paper", hide=("back",), name="panel"), "front", (-0.400, 0.400), (z - 0.100, z + 0.100),
                          where=lambda c, n: n[1] < -0.9, mat="enamel_paper")]
        y = -t - 0.0004
        if f:
            out.append(line_frame((-0.448, 0.448), (z - 0.128, z + 0.128), y, 0.0036, "paint_gold", 0.016))
            # a lantern in the crest, with a sprig to either side
            c = high + 0.012
            out += [decal([(-0.011, y, c - 0.014), (0.011, y, c - 0.014), (0.014, y, c + 0.010), (-0.014, y, c + 0.010)], "front", "paint_gold", name="lantern"),
                    decal([(-0.017, y, c + 0.0125), (0.017, y, c + 0.0125), (0.006, y, c + 0.022), (-0.006, y, c + 0.022)], "front", "paint_gold", name="lantern"),
                    decal([(-0.013, y, c - 0.0195), (0.013, y, c - 0.0195), (0.013, y, c - 0.0165), (-0.013, y, c - 0.0165)], "front", "paint_gold", name="lantern")]
            for w in (-1, 1):
                stem = [(w * (0.028 + 0.021 * k), y, c - 0.004 - 0.0007 * k * k + 0.006 * math.sin(k * 0.8)) for k in range(6)]
                out.append(strip(stem[::w], 0.0022, (0, -1, 0), "paint_gold", name="sprig"))
                for k in range(1, 6):
                    x, _, v = stem[k]
                    up = 1 if k % 2 else -1
                    q = [(x, v), (x + w * 0.009, v + up * 0.0035), (x + w * 0.017, v + up * 0.011), (x + w * 0.005, v + up * 0.009)]
                    turn = sum(q[i - 1][0] * q[i][1] - q[i][0] * q[i - 1][1] for i in range(4))
                    out.append(decal([(a, y, b) for a, b in (q if turn > 0 else q[::-1])], "front", "paint_gold", name="leaf"))
            if s > 0:
                out.append(letters("MIND YOUR HEAD", 0, 0.0300, -t, 0.0115, "paint_gold", face="grotesk", fine=0.07))
            out += screws([(x, -t - 0.003, v) for x in (-0.386, 0.386) for v in (z - 0.086, z + 0.086)], "front", 0.0040, "brass")
        p.add([q if s > 0 else q.turn("z", 180) for q in out])
    # it hangs from two hooks; the right chain is a link short, so a brass ring was put in
    hang = 0.360
    for s in (-1, 1):
        p.add(rose(p.h, (s * hang, 0), 0.036))
        top = p.h - 0.050
        if f:
            p.add(wire([(s * hang, -0.0075, high - 0.004), (s * hang, -0.0095, high + 0.014), (s * hang, 0, high + 0.024), (s * hang, 0.0095, high + 0.014), (s * hang, 0.0075, high - 0.004)], 0.0026, 5, "brass", name="eye"))
        z0 = high + 0.018 + (0.034 if s > 0 else 0) if f else high - 0.002
        p.add(chain((s * hang, 0, z0), (s * hang, 0, top), 0.058, 0.0019))
        if s > 0 and f:
            p.add(tube([(hang + 0.0185 * math.cos(math.pi * k / 5), 0, high + 0.038 + 0.0185 * math.sin(math.pi * k / 5)) for k in range(10)], 0.0024, 4, "brass", closed=True, name="ring"))
    p.colours({"board": "bottle"})
    p.closeup(at=(0, 0, 0.25), distance=0.75, yaw=-18, pitch=-6)
    p.view("chain", at=(0.33, 0, 0.34), distance=0.6, yaw=26, pitch=8)
