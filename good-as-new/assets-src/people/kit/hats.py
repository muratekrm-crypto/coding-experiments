"""What people wear on their heads, and round them. Centimetres of the head's own, so that every hat fits
every head: the skull below a hat has always the same size (head.py, `Face.skull`).
"""
import numpy as np

from hands.sculpt import CM, egg, healed, pick, roomy
from lib import Shape, Solid, join, lathe
from people.kit.clay import bead, clay, stroke
from people.kit.frame import ease, hold
from people.kit.hair import Skin, _around
from people.kit.head import Head
from people.kit.stock import kept


@kept
def cap(head: Head, colour='felt_brown', craft='felt', slip=0.6, puff=1.0, tris=700) -> Shape:
    """The flat cap. `slip` leans it to his left, `puff` is how much cloth there is."""
    c = clay(0.012, (craft, colour))
    c.add(roomy(egg((0, 8.4, 1.6), (9.2, 4.9, 10.6), (-6, 0, 0))), r=0.02)
    c.add(egg((0.3, 6.9, 5.2), (8.9, 4.9, 7.0)), egg((0, 7.1, -5.4), (7.9, 3.4, 5.0), (-16, 0, 0)), r=0.02)
    c.add(egg((-3.4 * slip, 8.4, 1.0), (6.6 + puff, 3.0 + 0.8 * puff, 8.0 + 0.6 * puff), (0, 0, 14 * slip)), r=0.02)
    band = bead([(8.0, 4.7, -2.5), (6.2, 5.3, -7.4), (0, 5.6, -9.2), (-6.2, 5.3, -7.4), (-8.0, 4.7, -2.5), (-8.0, 3.9, 4.0), (-5.2, 2.9, 9.4),
                 (0, 2.6, 10.6), (5.2, 2.9, 9.4), (8.0, 3.9, 4.0)], 0.8, True)
    c.add(egg((0, 5.4, 0.8), (8.3, 2.8, 10.0), (8.6, 0, 0)), r=0.02)
    c.cut(egg((0, 0, 0), (60, 10, 60), (8.6, 0, 0)).move(0, -0.060, 0), r=0.007)
    c.add(band, r=0.005)
    for w, k in ((1, 0.0), (-1, 0.5 * slip)):
        stroke(c, [(w * 3.0, 7.0, -9.9), (w * 3.0, 9.6, -9.0), (w * 4.5, 11.8, -4.0), (w * 4.8, 12.7, 1.0), (w * 4.5, 13.0, 5.0), (w * 3.2, 11.6, 10.5), (w * 2.6, 7.0, 12.6)],
               0.20, 1.3, (0.05, 0.05), bank=0.5, soft=True)
        for pts, d in (([(w * 5.6, 5.8, -8.0), (w * 7.0, 7.6 + k, -5.0), (w * 7.2, 10.0 + k, -1.0)], 0.9), ([(w * 7.8, 5.4, -4.6), (w * 8.8, 7.4, -1.8), (w * 8.2, 9.8 + k, 2.2)], 1.0),
                       ([(w * 8.6, 4.9, 0.6), (w * 9.4, 6.8 + k, 3.0), (w * 8.2, 9.2, 6.2)], 0.9), ([(w * 7.4, 4.4, 6.4), (w * 7.8, 6.6, 8.2), (w * 5.6, 9.2, 9.6)], 0.8)):
            stroke(c, pts, d * puff, 3.0, (0.05, 0.6), bank=0.4, soft=True)
    crown = healed(c.shape(tris, detail=0.0028, uneven=0.0005, seed=4))
    knob = lathe([(0.013, 0), (0.0125, 0.006), (0.007, 0.0095), (0, 0.0098)], 0, 7).smooth(80).move(0, 0.1315, 0.008)
    whole = join(crown, _peak(8.3, 8.9, 5.5, 4.3, craft), knob.material(craft, colour))
    whole.material(craft, colour)
    return _on(head, whole.wear(0.2, 0.6))


def _peak(rx, rz, y0, reach, craft, thick=0.26, dip=0.75, rows=2, across=12) -> Shape:
    """The part in front that has been bent by the same hand every morning."""
    top, low = [], []
    for j in range(rows + 1):
        t = j / rows
        for sheet, off in ((top, thick), (low, -thick)):
            row = []
            for d in np.radians(np.linspace(-70, 70, across + 1)):
                e = np.cos(d * 90 / 76) ** 0.75
                far = reach * e * t - 1.8 * (1 - t)
                x, z = (rx + far) * np.sin(d) * 0.96, -(rz + far) * np.cos(d)
                y = y0 - dip * t * e - 1.9 * (abs(x) / rx) ** 2.4 + 0.12 * np.sin(x * 0.9 + 1)
                row.append((x, y + off * (0.35 if j == rows else 1.0), z))
            sheet.append(row)
    loop = np.concatenate([np.array(top), np.array(low)[::-1]])
    return Shape.grid(loop[::-1] * CM, True, False).smooth(75)


@kept
def visor_cap(head: Head, colour='cloth_a', peak='cloth_a', back_to_front=False, tris=460) -> Shape:
    """The one a firm gives away with twenty litres of oil."""
    c = clay(0.012, ('weave', colour))
    c.add(roomy(egg((0, 5.6, 1.0), (8.6, 7.8, 9.9))), r=0.02)
    c.add(egg((0, 8.6, -4.2), (6.4, 5.4, 4.6)), r=0.03)
    c.cut(egg((0, 0, 0), (60, 10, 60), (6.0, 0, 0)).move(0, -0.054, 0), r=0.005)
    for d in (0, 60, 120, 180, 240, 300):
        stroke(c, [_around(d, 5, 9.6), _around(d, 9, 8.4), _around(d, 12, 5), (0, 13.6, 1)], 0.20, 0.7, (0.05, 0.05), bank=0.5)
    c.cut(egg((0, 5.8, 10.4), (3.0, 2.0, 3.0)), r=0.004)                               # above the strap
    crown = healed(c.shape(tris, detail=0.003, uneven=0.0005, seed=6)).material('weave', colour)
    shade = _peak(7.6, 8.8, 5.0, 5.6, 'weave', 0.2, 1.3).material('weave', peak)
    knob = lathe([(0.009, 0), (0.0085, 0.004), (0, 0.0062)], 0, 6).smooth(80).move(0, 0.1335, 0.010).material('weave', peak)
    whole = join(crown, shade, knob).wear(0.2, 0.7)
    if back_to_front:
        whole.turn(y=180).move(0, -0.004, 0.012)
    return _on(head, whole)


@kept
def hat(colour='felt_brown', band='black', tris=520) -> Shape:
    """A gentleman's felt hat, standing on its brim round the origin: to be worn (`on_head`) or held in both hands."""
    c = clay(0.014, ('felt', colour))
    c.add(roomy(egg((0, 4.0, 0), (8.6, 7.6, 10.2))), r=0.02)
    c.add(egg((0, 8.2, 0.8), (6.9, 4.4, 8.8)), r=0.02)
    c.cut(egg((0, 0, 0), (60, 10, 60)).move(0, -0.100, 0), r=0.003)
    stroke(c, [(0, 11.8, -7.0), (0.2, 12.2, 0.0), (0, 11.6, 7.5)], 1.9, 5.2, (0.3, 0.3), bank=0.25, soft=True)          # the dent
    for w in (1, -1):
        stroke(c, [(w * 4.4, 9.8, -6.8), (w * 5.4, 7.6, -6.2)], 1.3, 4.2, (0.4, 0.4), bank=0.2, soft=True)              # and where he takes it
    crown = healed(c.shape(tris, detail=0.0032, uneven=0.0005, seed=5))
    ribbon = clay(0.004, ('vinyl', band)).add(bead([(8.75 * np.sin(t), 1.5, -10.3 * np.cos(t)) for t in np.linspace(0, 2 * np.pi, 13)[:-1]], 1.0, True)).shape(110, detail=0.003, uneven=0.0004)
    a = np.linspace(0, 2 * np.pi, 25)[:-1]
    rows = []
    for far, up in ((-0.6, 0.25), (2.6, 0.35), (4.9, 0.55), (5.3, 0.3), (4.9, 0.05), (2.6, -0.15), (-0.8, -0.2)):
        curl = np.clip(far, 0, 9) / 5.0
        y = up + curl ** 2 * (1.5 * np.sin(a) ** 2 - 1.1 * np.cos(a) * (np.cos(a) > 0)) + 0.15 * curl * np.sin(3 * a + 1)
        rows.append(np.stack([(8.5 + far) * np.sin(a), y, -(10.0 + far) * np.cos(a)], 1))
    brim = Shape.grid(np.array(rows) * CM, False, True).smooth(70).material('felt', colour)
    if brim.face_normals()[: len(a)][:, 1].mean() < 0:
        brim._turn_inside_out()
    return join(crown, ribbon, brim).wear(0.3, 0.6)


def on_head(head: Head, shape: Shape, tilt=-7.0, slip=3.0) -> Shape:
    """A hat as `hat` makes it, put on."""
    return _on(head, shape.turn(x=tilt, z=slip).move(0, 0.052, 0.012))


@kept
def skullcap(head: Head, colour='white', craft='knit', tris=330) -> Shape:
    """Crocheted, for prayers and for those who are always about to go to them."""
    c = clay(0.006, (craft, colour))
    c.add(egg((0, 6.0, 1.5), (7.75, 7.1, 9.0)), r=0.01)
    c.cut(egg((0, 0, 0), (60, 10, 60), (9.0, 0, 0)).move(0, -0.032, 0), r=0.004)
    c.add(bead([_ring(d, 7.35, 8.7, 7.0, 9.0) for d in np.arange(12) * 30], 0.5, True), r=0.003)
    for i, y in enumerate((8.8, 10.6, 12.0)):
        stroke(c, [_ring(d, 9.0, 9.0, y, 0) for d in np.linspace(-178, 178, 13)], 0.22, 0.7, (0.02, 0.02), bank=0.4)
    return _on(head, healed(c.shape(tris, detail=0.0028, uneven=0.0004, seed=3)).wear(0, 0.6))


@kept
def beanie(head: Head, colour='cloth_b', tris=300, high=0.0, side=0.17, bag=1.0) -> Shape:
    """Knitted, and turned up at the brim. `side` pulls it down over one ear and off the other one, `bag` is how
    much of it is left over and hangs down on that side, `high` wears it on top like somebody on a boat."""
    c = clay(0.014, ('knit', colour))
    c.add(roomy(egg((0, 6.6, 1.5), (8.0, 7.2 if bag > 0 else 6.8, 9.4))), r=0.02)
    if bag > 0:
        c.add(egg((-3.6 * bag, 11.2, 5.4), (6.0, 3.9, 6.2), (24, 0, 24)), egg((-7.0 * bag, 9.6, 7.4), (3.0, 3.3, 3.6), (0, 0, 30)), r=0.025)
        # Where it falls over there are folds, or it would be blown up.
        for a, b, d in (((3.4, 13.6, 1.0), (-4.6, 12.6, 9.6), 0.9), ((-0.6, 14.2, -3.4), (-8.4, 10.8, 2.6), 0.8), ((5.4, 11.0, 5.4), (-1.0, 10.4, 11.2), 0.7)):
            stroke(c, [a, np.add(a, b) / 2 + [0, 1.2, 0], b], d, 2.6, (0.35, 0.3), bank=0.5, soft=True)
    else:
        for a, b, d in (((4.4, 12.0, -1.6), (-3.6, 13.0, 5.6), 0.8), ((-5.4, 10.6, -2.6), (-1.0, 13.2, 0.4), 0.6)):
            stroke(c, [a, np.add(a, b) / 2 + [0, 1.0, 0], b], d, 2.8, (0.35, 0.35), bank=0.5, soft=True)
    at = lambda d, r, y: np.array(_ring(d, 7.9 + r, 9.3 + r, y + high, 8.0)) + [0, side * 9.0 * np.sin(np.radians(d)), 0]
    c.cut(egg((0, 0, 0), (60, 10, 60), (8.0, 0, np.degrees(np.arctan(side)))).move(0, (4.6 + high - 10) * CM, 0), r=0.004)
    crown = healed(c.shape(tris, detail=0.0036, uneven=0.0007, seed=8))
    # The brim is the same knitting once more, so it stands off; ribs, and nowhere quite the same width.
    turns = np.arange(30) * 12.0
    rows = []
    for i, (r, y) in enumerate(((0.0, 3.4), (1.0, 3.0), (1.65, 3.7), (1.75, 5.4), (1.35, 6.7), (0.5, 6.9), (-0.1, 6.0))):
        rib = 0.24 if 1 < i < 5 else 0.05
        rows.append([at(d, r + rib * (-1) ** k, y + 0.35 * np.sin(k * 0.62 + 0.8) * (i > 2)) for k, d in enumerate(turns)])
    brim = Shape.grid(np.array(rows) * CM, True, True)
    if (brim.face_centres() * [1, 0, 1] * brim.face_normals()).sum(1)[3 * 30:4 * 30].mean() < 0:
        brim._turn_inside_out()
    return _on(head, join(crown, brim.smooth(50).material('knit', colour)).wear(0, 0.7))


def _ring(degrees, rx, rz, y, tilt):
    """A place on a level round the head; `tilt` lets the back hang lower."""
    a = np.radians(degrees)
    x, z = rx * np.sin(a), 1.0 - rz * np.cos(a)
    return (x, y - np.tan(np.radians(tilt)) * z, z)


@kept
def headscarf(head: Head, skin: Skin, colour='cloth_b', spots=('tomato', 'cream', 'green'), knot=True, loose=1.0, tris=1100, flowers=22, seed=3) -> Shape:
    """Cotton over the hair, tied under the chin, with flowers sewn on, because a printed one would be a picture."""
    f, low = head.face, head.low
    a, tall, c = f.skull
    s = clay(0.012, ('weave', colour))
    s.add(egg((0, 4.6, 2.0), (a + 1.0, tall + 1.0, c + 1.0)), r=0.02)
    s.add(egg((0, -1.0, 4.4), (a + 0.9 + loose * 0.3, 9.6, 7.0)), r=0.03)
    for w in (1, -1):                                                           # down along the cheeks to the knot
        s.add(bead([(w * 6.4, 6.0, -5.2), (w * 7.6, 0.0, -3.6), (w * 6.9, low(-7.0), -3.0), (w * 3.9, low(-13.6), -4.4), (w * 0.8, low(-16.4), -5.6)], [1.7, 2.0, 2.1, 1.8, 1.4]), r=0.02)
    s.add(egg((0, low(-13.5), 3.5), (6.9, 5.2, 6.6)), r=0.03)
    back = np.array([0, -13.0, 9.4])                                             # the triangle on the back
    s.add(bead([(0, -4, 10.2), back, back + [0.4, -6.5, 1.6]], [5.6, 4.6, 1.3]), r=0.03)
    face = [(0, 9.4), (3.6, 8.6), (6.0, 5.4), (6.7, 0.5), (6.2, low(-6.0)), (4.6, low(-11.5)), (2.2, low(-15.0)), (0, low(-15.8))]
    outline = np.array(face + [(-x * 0.99, y + 0.15) for x, y in face[-2:0:-1]])
    from people.kit.head import _through_z
    s.cut(_through_z(outline * CM, -0.25, 0.02), r=0.006)
    for w in (1, -1):
        for pts, d in (([(w * 5.6, 8.8, -5.6), (w * 7.6, 6.4, -0.5), (w * 8.0, 0.0, 5.0)], 0.6), ([(w * 6.8, 4.4, -4.6), (w * 8.4, 1.0, 0.0), (w * 7.4, -5.0, 5.2)], 0.8),
                       ([(w * 7.2, -1.0, -3.6), (w * 7.9, -4.6, 0.6), (w * 6.0, -10, 6.0)], 0.9), ([(w * 6.4, low(-6.5), -3.8), (w * 7.2, low(-9), 0.5), (w * 4.5, -14, 7)], 0.9),
                       ([(w * 4.6, low(-11.5), -4.6), (w * 5.8, low(-12.8), 0.0), (w * 3.0, -17, 7)], 0.8), ([(w * 2.0, 13.4, -5.0), (w * 2.6, 14.6, 2.0), (w * 1.6, 10.0, 11.0)], 0.5)):
            stroke(s, pts, d * loose, 2.2, (0.05, 0.45), bank=0.5, soft=True)
    if knot:
        k = np.array([0.2, low(-16.6), -6.4])
        s.add(egg(k, (1.5, 1.2, 1.2)), r=0.004)
        s.add(bead([k, k + [2.2, -1.6, -0.6], k + [3.6, -5.2, 0.4]], [0.8, 1.3, 1.5]), bead([k, k + [-1.8, -1.9, -0.8], k + [-2.4, -6.0, 0.0]], [0.8, 1.2, 1.4]), r=0.005)
        stroke(s, [k + [1.0, 0.8, -1.2], k + [0, 0, -1.4], k + [-1.0, -0.9, -1.0]], 0.4, 0.8)
    # Modelled as one lump: folds would go right through cloth this thin. What is inside the head then goes.
    whole = healed(s.shape(int(tris * 1.5), detail=0.0036, uneven=0.0007, seed=seed))
    whole = pick(whole, head.whole(whole.face_centres()) > -0.0025)
    parts, rng, find = [whole], np.random.default_rng(seed), Skin(whole)
    for i in range(flowers):                                                    # little felt flowers
        d = (i * 137.5) % 360 - 180
        y = rng.uniform(-15, 13.5) if abs(d) > 95 else rng.uniform(9.8, 14)
        p = _around(d, y, 11.0)
        q = find.on(p, 0.0)
        out = np.array(find.find.find_nearest(p * CM)[1])
        parts.append(_flower(0.95 * rng.uniform(0.8, 1.2), str(spots[i % len(spots)]), 'cream' if spots[i % len(spots)] != 'cream' else 'mustard', rng.uniform(0, 72)).aim(out).move(*((q + out * 0.05) * CM)))
    shape = join(parts).wear(0, 0.6)
    p = shape.v / CM
    way = head.nape - np.array([0, -4.0, 3.5])
    t = (p - [0, -4.0, 3.5]) @ way / (way @ way)
    neck = ease((t - 0.45) / 0.6)
    chest = ease((t - 0.95) / 0.7)
    return hold(shape, head=1 - neck, neck=neck - np.minimum(neck, chest), chest=np.minimum(neck, chest))


def _flower(r: float, colour: str, middle: str, turn: float) -> Shape:
    a = np.radians(np.arange(10) * 36 + turn)
    k = np.where(np.arange(10) % 2, 0.62, 1.0) * r
    rim = np.stack([np.cos(a) * k, np.full(10, 0.10), np.sin(a) * k], 1)
    v = np.concatenate([rim, [[0, 0.24, 0]]]) * CM
    petals = Shape.from_faces(v, [[(i + 1) % 10, i, 10] for i in range(10)]).smooth(80).material('felt', colour)
    b = np.radians(np.arange(5) * 72)
    dot = Shape.from_faces(np.concatenate([np.stack([np.cos(b) * 0.3, np.full(5, 0.24), np.sin(b) * 0.3], 1), [[0, 0.42, 0]]]) * CM * [r, 1, r], [[(i + 1) % 5, i, 5] for i in range(5)])
    return join(petals, dot.smooth(80).material('felt', middle))


def _on(head: Head, shape: Shape) -> Shape:
    return hold(shape, head=1.0)
