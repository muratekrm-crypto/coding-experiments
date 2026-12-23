"""The things Sabri Usta has about him: tea, glasses, shoes, his wife's socks, the stool."""
import numpy as np

from hands.sculpt import CM, bead, egg, limb, stroke, tint
from lib import Curve, Shape, join, lathe, lump, rounded, slice_of, spline, sweep, tube
from lib.curves import disc, rect
from lib.shape import rotation

GLASS_RIM = 3.05
GLASS_TALL = 10.6


def tea_glass() -> tuple[Shape, Shape, Shape]:
    """Glass, gilt line and tea; standing on y = 0. A little of it is drunk."""
    outside = [(0, 0.0), (1.95, 0.05), (2.25, 0.4), (2.2, 0.9), (2.6, 2.6), (2.35, 4.4), (1.95, 6.1), (2.0, 7.2), (2.45, 9.0), (GLASS_RIM, GLASS_TALL)]
    inside = [(GLASS_RIM - 0.17, GLASS_TALL), (2.27, 9.0), (1.8, 7.2), (1.75, 6.1), (2.15, 4.4), (2.35, 2.6), (1.5, 1.2), (0, 1.1)]
    glass = _turn(outside + inside, 13, 'lens', 'white')
    gilt = _turn([(2.93, GLASS_TALL - 0.7), (3.05, GLASS_TALL - 0.3), (2.9, GLASS_TALL - 0.32)], 16, 'brass', 'brass', closed=True)
    level = 8.2
    tea = _turn([(0, 1.2), (1.45, 1.25), (2.3, 2.6), (2.1, 4.4), (1.7, 6.1), (1.75, 7.2), (2.0, level), (0, level - 0.05)], 14, 'lens', 'tea')
    return glass, gilt, tea


def _turn(profile, sides, material, colour, closed=False) -> Shape:
    return lathe(np.array(profile) * CM, 0, sides, closed=closed, steps=1, wobble=0).smooth(70).material(material, colour)


def spectacles() -> tuple[Shape, Shape]:
    """Frame and glasses, in centimetres of the head: lenses in the plane z = 0, arms towards +Z. One
    arm has been mended with copper wire for longer than most cars last."""
    ring = rounded(rect(4.9 * CM, 4.0 * CM, 0), [1.7 * CM, 1.9 * CM, 1.3 * CM, 1.3 * CM], 3)
    parts, lenses = [], []
    for w in (1, -1):
        outline = ring * [w, 1] + [w * 3.15 * CM, 0]
        loop = Curve(np.column_stack([outline[:, 0], outline[:, 1], np.zeros(len(outline))]), True)
        parts.append(tube(loop, 0.0028, sides=4, step=0.03, angle=30))
        lenses.append(_pane(outline * 0.99))
        arm = [(5.5 * w, 0.9, 0.1), (5.75 * w, 0.9, -0.4), (5.7 * w, 0.8, 4.5), (5.5 * w, 0.5, 9.0), (5.3 * w, -1.4, 11.3)]
        parts.append(sweep(rect(0.0034, 0.0058, 0), spline(np.array(arm) * CM), up='y', step=0.06, angle=40))
    parts.append(tube(spline(np.array([(-1.0, 0.7, 0), (0, 1.15, -0.25), (1.0, 0.7, 0)]) * CM), 0.0028, sides=4, angle=40))
    frame = join(parts).material('bakelite', 'bakelite_brown', 0.3)
    wire = [tube(Curve(np.stack([-5.72 * CM + np.cos(a) * 0.0036, 0.84 * CM + np.sin(a) * 0.0045, 0.6 * CM + a / (2 * np.pi) * 0.0028], 1)), 0.0013,
                 sides=3, angle=70)
            for a in [np.linspace(0, 2 * np.pi * 4, 25)]]
    return join(frame, join(wire).material('brass', 'copper')), join(lenses).material('lens', 'white')


def _pane(outline: np.ndarray) -> Shape:
    n = len(outline)
    front = np.column_stack([outline, np.full(n, -0.0008)])
    back = np.column_stack([outline, np.full(n, 0.0008)])
    middle = outline.mean(0)
    v = np.concatenate([front, back, [[*middle, -0.0022]], [[*middle, -0.0006]]])
    faces = [[i, (i + 1) % n, 2 * n] for i in range(n)] + [[n + (i + 1) % n, n + i, 2 * n + 1] for i in range(n)]
    shape = Shape.from_faces(v, faces)
    if shape.face_normals()[0][2] > 0:
        shape._turn_inside_out()
    return shape.smooth(80)


def shoe(w: int) -> Shape:
    """Black, forty years old, polished at the toe every morning, and trodden down at the heel since they
    stopped being for walking. Points to -Z, stands on y = 0, the heel round the origin."""
    sole = np.array([(-2.9, 4.6), (0, 5.3), (2.9, 4.6), (3.5, 1.5), (3.2, -4), (4.3, -10), (4.5, -14.5), (3.0, -18.4), (0.2 * w, -19.6),
                     (-3.0, -18.0), (-4.4, -14), (-4.2, -9.5), (-3.3, -4), (-3.5, 1.5)])
    sole[:, 0] += w * 0.5 * np.clip(-sole[:, 1] / 18, 0, 1)
    outline = spline(np.column_stack([sole[:, 0], 0 * sole[:, 0], sole[:, 1]]) * CM, True).at(np.linspace(0, 1, 40, endpoint=False))
    flat = np.column_stack([outline[:, 0], -outline[:, 2]])
    s = lump(0.006, ('vinyl', 'oil_black'))
    s.add(slice_of(flat * [0.93, 0.95] + [0, 0.002], 0.024, 0.006).move(0, 0.013, 0), r=0.01)
    s.add(egg((w * 0.4, 3.6, -12.6), (4.1, 3.4, 5.9)), r=0.012)
    s.add(egg((0, 4.6, -6.0), (3.7, 4.4, 6.2), (24, 0, 0)), r=0.015)
    s.add(limb((-2.9, 2.8, -2), (-2.5, 2.6, 3.6), 1.0, 0.9), limb((2.9, 2.8, -2), (2.5, 2.6, 3.6), 1.0, 0.9), r=0.01)
    s.add(bead([(-2.6, 2.6, 3.4), (-1.6, 3.0, 4.9), (0, 3.3, 5.2), (1.6, 3.0, 4.9), (2.6, 2.6, 3.4)], [0.8, 0.95, 1.05, 0.95, 0.8]),
          r=0.008)      # the squashed back
    s.cut(egg((0, 7.4, 2.2), (3.0, 4.4, 5.6)), r=0.004)
    # toe cap, and the creases of ten thousand mornings on one knee
    stroke(s, [(-4.2, 2.6, -11.6), (-2.6, 5.6, -11.3), (0.3 * w, 6.6, -11.0), (2.8, 5.6, -11.3), (4.4, 2.6, -11.6)], 0.22, 0.55, (0.05, 0.05), bank=0.5)
    for z, d in ((-9.6, 0.32), (-8.4, 0.38), (-7.2, 0.28)):
        stroke(s, [(-4.0, 3.4, z - 0.4), (-1.5, 6.4, z + 0.3), (1.2, 6.8, z - 0.2), (4.0, 3.8, z + 0.2)], d, 1.0, (0.2, 0.2), bank=0.4)
    upper = s.shape(440, detail=0.0024, uneven=0.0008)
    upper.material('vinyl', 'oil_black', 0.55, where=lambda p, n: p[:, 2] < -0.112)
    sole_ = lump(0.004, ('rubber', 'bakelite_brown'))
    sole_.add(slice_of(flat, 0.014, 0.004), slice_of(_heel(flat), 0.016, 0.003).move(0, -0.012, 0))
    welt = sole_.shape(120, detail=0.0024, uneven=0.0006).move(0, 0.012, 0)
    laces = [tube(spline(np.array(p) * CM), 0.0024, sides=3, step=0.02, angle=60) for p in (
        [(-1.5, 7.9, -5.6), (0, 8.75, -5.9), (1.6, 8.1, -6.4)],
        [(1.5, 8.3, -4.6), (0, 9.2, -4.9), (-1.6, 8.4, -5.1)],
        [(-1.4, 8.9, -3.7), (0, 9.7, -3.7), (1.4, 8.9, -3.7)])]
    return join(upper, welt, join(laces).material('rope', 'black'))


def _heel(flat: np.ndarray) -> np.ndarray:
    keep = flat[flat[:, 1] < 0.02]
    return keep * [0.97, 0.97]


def sock(w: int, up) -> Shape:
    """Knitted by Melek Hanim, in colours that argue. `up` is the way the shin goes."""
    s = lump(0.012, ('knit', 'mustard'))
    s.add(egg((0, 4.6, 1.2), (2.9, 3.3, 3.9)), limb((0, 5.2, 0.4), np.array([0, 5.2, 0.4]) + np.array(up) * 9, 3.1, 3.5),
          egg((0, 6.2, -4.0), (2.7, 2.6, 4.0), (24, 0, 0)))
    for h in (7.4, 8.8):
        stroke(s, [(3.4 * np.cos(a), h + 0.25 * np.sin(3 * a), 0.5 + 3.4 * np.sin(a)) for a in np.linspace(0, 2 * np.pi, 9)], 0.35, 1.0, (0, 0), bank=0.6)
    shape = s.shape(150, detail=0.0026, uneven=0.001)
    for low, high, colour in ((6.6, 8.2, 'tomato'), (9.4, 10.4, 'turquoise')):
        shape = tint(shape, lambda p, a=low, b=high: np.minimum(p[:, 1] - a, b - p[:, 1]), 'knit', colour)
    return shape


def stool(seat: float) -> Shape:
    """Tea-house stool: four rough legs and a woven seat that has taken his shape."""
    parts, half = [], 16.5
    feet, tops = {}, {}
    for i, (x, z) in enumerate(((1, 1), (1, -1), (-1, -1), (-1, 1))):
        tops[i] = np.array([x * (half - 1.4), seat + 0.8, z * (half - 1.4)])
        feet[i] = np.array([x * (half + 1.2), 0, z * (half + 0.9)])
        leg = spline(np.array([feet[i], (feet[i] + tops[i]) / 2 + [0.25 * x, 0, -0.2], tops[i]]) * CM)
        parts.append(sweep(disc(0.0185, 6), leg, size=lambda t: 0.86 + 0.3 * np.sin(np.clip(t * 1.1, 0, 1) * np.pi) - 0.1 * (t > 0.95), step=0.07,
                           edge=0.004))
    for a, b, h in ((0, 1, 8.5), (1, 2, 11.0), (2, 3, 8.8), (3, 0, 12.0), (0, 1, 18.0), (2, 3, 17.6)):
        p, q = [feet[k] + (tops[k] - feet[k]) * h / tops[k][1] for k in (a, b)]
        parts.append(tube(spline(np.array([p, (p + q) / 2 + [0, -0.2, 0], q]) * CM), 0.0105, sides=5, step=0.2))
    legs = join(parts).material('wood', 'walnut')
    legs.paint('bare', lambda p, n: np.clip(1 - np.abs(p[:, 1] - 0.11) / 0.03, 0, 1) * (p[:, 2] < -0.1) * 0.9)
    return join(legs, _woven(seat, half))


def _woven(seat: float, half: float) -> Shape:
    """Ropes run round the frame from the edge to the middle, so four triangles meet there."""
    count, sides = 7, []
    for side in range(4):
        rows = []
        for low, out in ((3.4, -0.6), (3.0, 0.1), (2.2, -0.35), (1.4, 0.15), (0.6, -0.2)):                   # over the rail
            rows.append([(x * (half - 1.3), seat - low - 0.25 * (1 - x * x), half + out) for x in np.linspace(-1, 1, 5)])
        for k in range(count * 2 + 1):                                                                       # and across
            d = half * (1 - k / (count * 2)) + 0.001
            dip = -1.7 * max(0, 1 - d / half) ** 0.8 + (0.34 if k % 2 else -0.12)
            rows.append([(x * d, seat + dip - 0.25 * (1 - x * x) * d / half, d) for x in np.linspace(-1, 1, 5)])
        p = np.array(rows) @ rotation(y=90 * side).T
        sides.append(Shape.grid(p * CM).smooth(65).material('rope', 'pine'))
        band = np.repeat(np.arange(len(rows) - 1), 4)
        sides[-1].material('rope', 'wool_cream', where=lambda c, n, b=band, s=side: np.isin(b // 2, (2 + s % 2, 6)))
    whole = join(sides)
    if whole.face_normals()[:, 1].mean() < 0:
        whole._turn_inside_out()
    return whole
