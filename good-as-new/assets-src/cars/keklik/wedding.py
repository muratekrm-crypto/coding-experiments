"""What the cousins have done to a white Keklik while its owner sat under a hairdryer: a ribbon from the beak to both
corners of the screen with a rosette on it, a bow wherever something sticks out, a card over each number plate, and at
the back, on strings, five tins.

Everything is modelled where it belongs on the shut car, as one piece on bones. `on` says what each of them goes along
with: the ribbon with the bonnet, a bow with its door. `src/world/car/wedding.ts` lets the tins hang, drag and jump.
"""
import numpy as np

from cars.keklik import bright
from cars.keklik.form import SCUTTLE, _deck, deck, nose
from hands.sculpt import CM, yarn
from lib import Pack, Shape, join, lathe, text, wrap
from lib.curves import spline
from lib.shape import unit
from lib.skeleton import Skeleton
from people.kit.frame import hold

PACK = 'keklik_wedding'
LIMIT = 9_000


def both(face: Shape, thick=0.0008) -> Shape:
    """What is thin has a back as well."""
    back = face.copy()
    back.v -= np.asarray(face.point_normals()) * thick
    back._turn_inside_out()
    return join(face, back)


# --- satin -------------------------------------------------------------------------------------------------------------------

def band(points, normals, wide, thick=0.0012, colour='tomato', edge='white') -> Shape:
    """A ribbon through these places, lying on what the normals stand up from. A double line at each edge, as satin has."""
    p, n = np.asarray(points, float), unit(np.asarray(normals, float))
    wide = np.broadcast_to(np.asarray(wide, float), (len(p),))
    way = unit(np.gradient(p, axis=0))
    side = unit(np.cross(way, n))
    across = (-1.0, -0.80, 0.0, 0.80, 1.0)
    rows = np.array([p + side * (wide * k)[:, None] + n * (thick * (1.0 if abs(k) == 1 else 1.9 if k == 0 else 1.5)) for k in across])
    top = Shape.grid(rows).smooth(50).material('weave', colour)
    if (top.face_normals() * np.repeat(((n[1:] + n[:-1]) / 2)[None], len(across) - 1, 0).reshape(-1, 3)).sum() < 0:
        top._turn_inside_out()
    if edge is not None:
        out = np.isin(np.repeat(np.arange(len(across) - 1), len(p) - 1), (0, len(across) - 2))
        top.material('weave', edge, where=lambda *_: out)
    return both(top, thick)


def on_bonnet(x, z):
    """A place on the shut bonnet, and what is up there. Over the beak it bends down before the grille."""
    p = np.array([x, float(deck(np.array([x]), np.array([z]))[0]), z])
    e = 1e-3
    slope = [(float(deck(np.array([x + dx]), np.array([z + dz]))[0]) - p[1]) / e for dx, dz in ((e, 0), (0, e))]
    return p, unit(np.array([-slope[0], 1.0, -slope[1]]))


def ribbon() -> Shape:
    """Two lengths of satin, pulled tight, and where they meet a rosette as big as a hat."""
    parts = []
    for w in (1, -1):
        line, up = [], []
        for k in np.linspace(0, 1, 14):
            p, n = on_bonnet(w * (0.030 + 0.560 * k), -1.735 + (SCUTTLE - 0.045 + 1.735) * k)
            line.append(p + n * (0.0035 + 0.0050 * np.sin(np.pi * k) ** 2))       # tight, so it doesn't lie in the hollows
            up.append(n)
        parts.append(band(line, up, 0.030 + 0.004 * np.sin(np.linspace(0, 9, 14))))
    p, n = on_bonnet(0.0, -1.665)
    parts.append(rosette(0.150).aim(unit(n + [0, 0, -0.55])).move(*(p + n * 0.020 + [0, 0.008, 0])))
    # Its two ends hang over the beak and have seen the road already.
    for w, long in ((1, 0.235), (-1, 0.185)):
        x = w * 0.070
        q, m = on_bonnet(x * 0.5, -1.755)
        front = lambda y, dx: np.array([x + dx, y, float(nose(np.array([x]), np.array([y]))[0]) - 0.014])
        line = [q + m * 0.012, q + [w * 0.012, -0.004, -0.062], front(q[1] - 0.075, w * 0.008), front(q[1] - long * 0.70, w * 0.052), front(q[1] - long, w * 0.050)]
        curve = spline(np.array(line)).at(np.linspace(0, 1, 9))
        way = unit(np.gradient(curve, axis=0))
        parts.append(band(curve, unit(np.cross(np.array([1.0, 0, 0]), way) * -1), np.linspace(0.016, 0.027, 9)))
    return join(parts).wear(0, 0.5)


def rosette(r: float) -> Shape:
    """Loops of ribbon in three rings, and in the middle a button of felt roses. Opens upwards (+Y)."""
    parts = []
    for ring, (count, far, high, wide, colour) in enumerate(((11, 1.0, 0.10, 0.20, 'white'), (9, 0.72, 0.30, 0.18, 'tomato'), (6, 0.46, 0.46, 0.16, 'white'))):
        for i in range(count):
            k = 2 * np.pi * (i + 0.5 * (ring % 2)) / count + 0.06 * np.sin(i * 7.0)
            way = np.array([np.cos(k), 0, np.sin(k)])
            line = [way * r * 0.10, way * r * far * 0.60 + [0, r * (high + 0.16), 0], way * r * far + [0, r * high, 0], way * r * far * 0.62 + [0, r * (high - 0.10), 0], way * r * 0.10]
            curve = spline(np.array(line)).at(np.linspace(0, 1, 7))
            side = np.array([-way[2], 0, way[0]])
            half = r * wide * np.array([0.45, 0.85, 1.0, 1.05, 1.0, 0.85, 0.45])
            rows = np.array([curve - side * half[:, None], curve + side * half[:, None]])
            parts.append(both(Shape.grid(rows).smooth(70).material('weave', colour)))
    middle = lathe([(r * 0.24, r * 0.38), (r * 0.27, r * 0.54), (r * 0.15, r * 0.66), (0, r * 0.68)], 0, 9, steps=1, wobble=0.0016).smooth(80).material('felt', 'white')
    if middle.face_normals()[:, 1].mean() < 0:
        middle._turn_inside_out()
    return join(parts + [middle])


def bow(size: float, colour='tomato', tails=1.0, turn=0.0) -> Shape:
    """Tied by a child: one loop bigger than the other. Faces +Z, its knot is the origin, metres."""
    parts = []
    for w, much in ((1, 1.0), (-1, 0.86)):
        s = size * much
        loop = [(0, 0, 0.1), (w * 0.55, 0.42, 0.26), (w * 1.05, 0.40, 0.16), (w * 1.10, -0.14, 0.10), (w * 0.60, -0.22, 0.24), (0, 0, 0.14)]
        parts.append(_bent(np.array(loop) * s, np.array([0.20, 0.36, 0.42, 0.42, 0.34, 0.18]) * s, colour))
        tail = [(0, 0, 0.12), (w * 0.22, -0.50 * tails, 0.24), (w * 0.34, -1.05 * tails, 0.14), (w * 0.52, -1.55 * tails - 0.12 * w, 0.20)]
        parts.append(_bent(np.array(tail) * s, np.array([0.18, 0.28, 0.32, 0.36]) * s, colour))
    knot = lathe([(0, -0.19), (0.15, -0.15), (0.19, 0), (0.15, 0.15), (0, 0.19)], 0, 7, steps=1, wobble=0.06).scale(size).smooth(180).aim('x').move(0, 0, size * 0.13)
    return join(parts + [knot.material('weave', colour)]).turn(z=turn).wear(0, 0.4)


def _bent(points, half, colour) -> Shape:
    curve = spline(points)
    t = np.linspace(0, 1, 9)
    q, wide = curve.at(t), np.interp(t, np.linspace(0, 1, len(half)), half)
    way = unit(np.gradient(q, axis=0))
    across = unit(np.cross(way, np.array([0, 0, 1.0])))
    rows = np.array([q - across * wide[:, None], q + [0, 0, wide.max() * 0.22], q + across * wide[:, None]])
    return both(Shape.grid(rows).smooth(70).material('weave', colour))


# --- the cards ---------------------------------------------------------------------------------------------------------------

def card(z_out: int) -> Shape:
    """Cut out of a box, painted with a brush by the one cousin with nice handwriting. Two strips of tape. Faces +Z."""
    w, h, t = 0.250, 0.074, 0.0032
    rng = np.random.default_rng(9)
    u = np.linspace(-1, 1, 9)
    edge = lambda y: np.array([[x * w, y * h + rng.uniform(-1, 1) * 0.0016, 0.006 * x * x] for x in u])
    # No points behind the letters: they would be shaded by them, and a card has no dark clouds on it.
    rows = np.array([edge(-1), edge(1)])
    face = Shape.grid(rows)
    if face.face_normals()[:, 2].mean() < 0:
        face._turn_inside_out()
    back = face.copy().move(0, 0, -t)
    back._turn_inside_out()
    parts = [face.smooth(60).material('paper', 'white'), back.material('cardboard', 'card')]
    ring = np.concatenate([rows[0], rows[1][::-1]])
    parts.append(Shape.grid(np.array([ring, ring - [0, 0, t]]), False, True).material('cardboard', 'card'))
    words = text("WE'RE HAPPY", 0.056, style='flat', font='brush', fine=0.6).aim('z', up='y')
    low, high = words.v.min(0), words.v.max(0)
    words.move(*(-(low + high) / 2 * [1, 1, 0]))
    words.scale(min(1.0, 0.445 / (high[0] - low[0])))
    words.v[:, 2] = 0.0036 + 0.006 * (words.v[:, 0] / w) ** 2
    parts.append(words.material('paper', 'tomato'))
    for x, lean in ((-0.222, 32), (0.224, -28)):
        tape = Shape.from_faces(np.array([(-0.034, -0.011, 0), (0.034, -0.011, 0), (0.034, 0.011, 0), (-0.034, 0.011, 0)]), [[0, 1, 2, 3]])
        parts.append(tape.turn(z=lean).move(x, 0.050, 0.0072).material('paper', 'mustard'))
    return join(parts).turn(y=0 if z_out > 0 else 180).wear(0, 0.7)


# --- the tins ----------------------------------------------------------------------------------------------------------------

def _shell(outline, rows, craft=('sheet', 'steel'), inside=('sheet', 'grey_dark')) -> Shape:
    """A tin without a top: the outline (x, z) at each height, `(y, bigger)`, and the same again from within."""
    ring = np.asarray(outline, float)
    q = np.array([np.column_stack([ring[:, 0] * k, np.full(len(ring), y), ring[:, 1] * k]) for y, k in rows])
    out = Shape.grid(q, False, True)
    middle = out.face_centres() * [1, 0, 1]
    if (out.face_normals() * middle).sum() < 0:
        out._turn_inside_out()
    within = out.copy()
    within.v *= [0.965, 1, 0.965]
    within._turn_inside_out()
    end = Shape.from_faces(q[0], [list(range(len(ring)))])
    if end.face_normals()[0][1] < 0:
        end._turn_inside_out()
    back = end.copy().move(0, -0.0012, 0)
    back._turn_inside_out()
    return join(out.smooth(48).material(*craft), end.material(*craft), within.smooth(48).material(*inside), back.material(*inside))


def _round(r: float, n=14):
    k = np.arange(n) / n * 2 * np.pi
    return np.column_stack([np.cos(k), np.sin(k)]) * r


def _square(a: float, b: float, corner: float, n=3):
    points = []
    for i, (sx, sz) in enumerate(((1, 1), (-1, 1), (-1, -1), (1, -1))):
        for k in np.linspace(0, np.pi / 2, n):
            points.append((sx * (a - corner) + corner * np.cos(k + i * np.pi / 2), sz * (b - corner) + corner * np.sin(k + i * np.pi / 2)))
    return np.array(points)


def _lid(outline, y: float, lean: float, hinge=(0, 1.0)) -> Shape:
    """Cut open nearly all the way round, and bent back."""
    ring = np.asarray(outline) * 0.95
    far = np.array([hinge[0], hinge[1]]) * np.abs(ring).max(0)
    flat = Shape.from_faces(np.column_stack([ring[:, 0], np.zeros(len(ring)), ring[:, 1]]), [list(range(len(ring)))])
    flat.move(-far[0], 0, -far[1]).turn(x=lean).move(far[0], y, far[1])
    return both(flat.material('sheet', 'steel'))


def _ribs(low, high, count, much=0.028):
    ys = np.linspace(low, high, count * 2 + 1)
    return [(y, 1 + (much if i % 2 else 0)) for i, y in enumerate(ys)]


def paste() -> Shape:
    """Tomatoes, a kilo. What is left of its label begins to come off."""
    r, h = 0.050, 0.118
    parts = [_shell(_round(r, 16), [(0, 1.0), (-0.004, 1.05), (-0.009, 1.0), (-0.052, 1.0), (-h + 0.009, 1.0), (-h + 0.004, 1.05), (-h, 1.03)]), _lid(_round(r, 12), -h, -118)]
    k = np.linspace(0.15, 4.4, 14)
    low = -0.098 + 0.020 * np.abs(np.sin(k * 3.1)) + 0.030 * (k > 3.4) * (k - 3.4)
    off = 1.02 + 0.30 * np.clip((k - 3.7) / 0.7, 0, 1) ** 2                 # here it stands off
    at = lambda y: np.column_stack([np.cos(k) * r * off, y, np.sin(k) * r * off])
    for y0, y1, colour in ((np.full(14, -0.017), np.full(14, -0.026), 'mustard'), (np.full(14, -0.026), low, 'tomato')):
        face = Shape.grid(np.array([at(y0), at(y1)]))
        if (face.face_normals() * face.face_centres() * [1, 0, 1]).sum() < 0:
            face._turn_inside_out()
        parts.append(both(face.smooth(40).material('paper', colour)))
    # Behind the car, and that way up: whoever bends down for it can read it, whether it hangs there or lies on its back.
    parts.append(wrap(text('TOMATOES', 0.0185, style='flat', font='plate', fine=0.5), r * 1.03).move(0, -0.0455, 0).material('paper', 'cream'))
    fruit = lathe([(0.0155, 0), (0.011, 0.0016), (0, 0.0022)], 0, 9, steps=1, wobble=0.0008).material('paper', 'red')
    if fruit.face_normals()[:, 1].mean() < 0:
        fruit._turn_inside_out()
    parts.append(fruit.aim('z').move(0, -0.0735, r * 1.025))
    return join(parts)


def tuna() -> Shape:
    r = 0.050
    return join(_shell(_round(r, 14), [(0, 0.97), (-0.004, 1.05), (-0.009, 1.0), (-0.030, 1.0), (-0.036, 1.05)], craft=('sheet', 'brass')), _lid(_round(r, 12), -0.036, -96, (0.7, 0.7)))


def sardines() -> Shape:
    """Rolled open with its key, and the key is still in it."""
    ring = _square(0.068, 0.044, 0.018)
    roll = yarn([(-3.6, -3.7, 3.0), (0, -4.1, 3.0), (3.6, -3.7, 3.0)], 1.05, (1, 1), 7, 4).material('sheet', 'steel')
    key = yarn([(4.0, -3.8, 3.0), (6.6, -3.8, 3.0), (7.6, -2.9, 3.4), (8.4, -3.8, 3.0), (7.6, -4.7, 2.6), (6.6, -3.8, 3.0)], 0.22, (1, 1), 3, 7).material('sheet', 'brass')
    return join(_shell(ring, [(0, 0.96), (-0.004, 1.04), (-0.008, 1.0), (-0.030, 1.0)], craft=('paint', 'blue')), roll, key)


def oil() -> Shape:
    """Olive oil, five litres' little brother: square, painted, with a cap that has lost its way."""
    ring = _square(0.046, 0.032, 0.008, 2)
    parts = [_shell(ring, [(0, 0.98), (-0.005, 1.04), (-0.010, 1.0), (-0.075, 1.02), (-0.140, 1.0), (-0.146, 1.04), (-0.150, 1.0)], craft=('paint', 'green'))]
    end = _shell(ring, [(-0.150, 1.0), (-0.1505, 1.0)], craft=('paint', 'green'))
    end.turn(x=180).move(0, -0.3005, 0)
    spout = lathe([(0.012, 0), (0.012, 0.018), (0.009, 0.020)], 0, 8, steps=1, wobble=0).turn(x=180).move(0.024, -0.150, 0).material('sheet', 'brass')
    leaf = lambda x, y, lean: Shape.from_faces(np.array([(0, -0.024, 0), (0.007, 0, 0), (0, 0.024, 0), (-0.007, 0, 0)]), [[0, 1, 2, 3]]).turn(z=lean).move(x, y, 0.0335).material('paper', 'cream')
    fruit = [lathe([(0.0085, 0), (0.005, 0.001), (0, 0.0014)], 0, 7, steps=1, wobble=0).aim('z').move(x, y, 0.0333).material('paper', 'mustard') for x, y in ((-0.006, -0.096), (0.010, -0.104))]
    handle = yarn([(-3.2, -15.0, 0), (-3.4, -17.4, 0), (-0.6, -17.6, 0), (-0.4, -15.0, 0)], 0.28, (1, 1), 4, 7).material('sheet', 'steel')
    return join(parts + [end, spout, leaf(-0.014, -0.066, 38), leaf(0.014, -0.064, -34), leaf(0.0, -0.050, 4), handle] + fruit)


def beans() -> Shape:
    """Ribbed, with a dent from somebody's boot: the cousins have tried it out first."""
    r, h = 0.040, 0.112
    made = _shell(_round(r, 14), [(0, 1.0), (-0.004, 1.06), (-0.009, 1.0), *_ribs(-0.020, -0.088, 4, 0.05), (-h + 0.006, 1.0), (-h, 1.05)])
    dent = np.exp(-(((made.v - [r, -0.060, 0]) / [0.030, 0.026, 0.028]) ** 2).sum(1))
    made.v[:, 0] -= 0.018 * dent
    return join(made, _lid(_round(r, 12), -h, -64, (-0.8, 0.5)))


# How it hangs: where on the bumper (x), how long its string is, metres, and the tin with half of what it is thick when it lies, and its length.
BUMPER_FOOT = (0.396, 2.012)                                       # y and z of the lower edge of the bumper
TINS = (('paste', paste, -0.430, 0.600, 0.050, 0.118), ('tuna', tuna, -0.205, 0.235, 0.050, 0.036), ('beans', beans, 0.030, 0.760, 0.041, 0.112),
        ('oil', oil, 0.215, 0.430, 0.034, 0.150), ('sardines', sardines, 0.450, 0.520, 0.050, 0.034))
KNOTS = 4
COLOURS = ('wool_cream', 'wool_cream', 'tomato', 'blue_pale', 'wool_cream')
STRING = 0.27                                                       # cm: parcel string, and no bar of iron


def _tied(x: float, colour: str) -> tuple[Shape, float]:
    """Twice round the blade of the bumper, a knot below it and what was left of the string in a bow. And where that is, metres."""
    p, n, _, _ = bright.bumper_line(1)
    outer = (bright._on(p, n, x)[0] + bright._on(p, n, x)[1] * 0.0395)[2] / CM
    x, foot = x / CM, BUMPER_FOOT[0] / CM
    round_it = [(-1.2, -3.0), (1.0, 0.1), (4.5, 0.75), (8.0, 0.2), (9.5, -2.2), (8.2, -5.0), (3.5, -5.6), (-0.2, -5.0)]        # up from its lower edge, and out
    turns = [(x + side, foot + up, outer + out) for side, k in ((-0.62, 1), (0.55, -1)) for up, out in round_it]
    parts = [yarn([*turns, (x, foot - 1.2, outer - 2.6)], STRING, (1, 1), 3, 26)]
    knot = np.array([x, foot - 1.5, outer - 2.6])
    for w, wide, low in ((1, 2.9, -1.0), (-1, 2.3, -1.7)):
        parts.append(yarn(knot + np.array([(0, 0, 0.2), (w * wide * 0.7, 1.0, 1.0), (w * wide, low * 0.2, 1.1), (w * wide * 0.6, low, 0.7), (0, 0, 0.2)]), STRING, (1, 1), 3, 8))
        parts.append(yarn(knot + np.array([(0, 0, 0.3), (w * 0.7, -1.9, 0.9), (w * 1.3 + 0.3, -4.0 - w * 0.9, 0.5)]), STRING, (1, 0.7), 3, 5))
    ball = lathe([(0, -0.006), (0.0062, -0.002), (0.0055, 0.004), (0, 0.007)], 0, 6, steps=1, wobble=0.0008).smooth(180).move(*(knot * CM))
    return join(*parts, ball).material('rope', colour), knot[2] * CM


def tins(bones: Skeleton) -> tuple[list[Shape], list[dict]]:
    """`tie_2_0` to `tie_2_4` are the knots along the third string, the first where it is tied to its loop, and `tin_2` is what hangs on it."""
    parts, told = [], []
    y0 = BUMPER_FOOT[0]
    for i, (name, make, x, long, r, tall) in enumerate(TINS):
        colour = COLOURS[i]
        loop, z = _tied(x, colour)
        top = np.array([x, y0, z])
        down = lambda s: top - np.array([0, s, 0])
        names = [f'tie_{i}_{k}' for k in range(KNOTS + 1)]
        for k, one in enumerate(names):
            bones.bone(one, down(long * k / KNOTS), down(long * k / KNOTS + 0.03), None, (0, 0, 1))
        bones.bone(f'tin_{i}', down(long), down(long + tall), None, (0, 0, 1))
        parts.append(hold(loop, bumper=1.0))
        rows = KNOTS * 3
        line = np.array([down(long * k / rows) for k in range(rows + 1)]) / CM
        cord = yarn(line, STRING, (1, 1), 4, rows + 1).material('rope', colour)
        s = np.clip((y0 - cord.v[:, 1]) / long, 0, 1) * KNOTS
        parts.append(hold(cord, **{one: np.clip(1 - np.abs(s - k), 0, 1) for k, one in enumerate(names)}))
        yaw = 37 * i
        knot = lathe([(0, -0.004), (0.005, -0.004), (0.0068, 0), (0.0058, 0.005), (0, 0.009)], 0, 6, steps=1, wobble=0.0006).smooth(180).material('rope', colour)
        tin = join(make(), knot).turn(y=yaw).move(*down(long)).wear(0.7, 0.9)
        parts.append(hold(tin, **{f'tin_{i}': 1.0}))
        told.append(dict(name=name, at=[round(float(a), 4) for a in top], long=long, r=r, tall=tall, yaw=yaw))
    return parts, told


# What goes along with what: a bone of ours, and the node of the car it belongs to.
ON = dict(bonnet='slot:bonnet', plate_front='slot:plate_front', plate_rear='slot:plate_rear', aerial='aerial', door_l='slot:door_fl', door_r='slot:door_fr', bumper='bumper_rear')


def build(pack: Pack) -> None:
    bones = Skeleton('wedding')
    for one, at in dict(bonnet=(0, 0.86, -1.3), plate_front=(0, 0.33, -1.918), plate_rear=(0, 0.632, 1.987), aerial=(0.587, 1.24, -0.585), door_l=(-0.832, 0.866, 0.104), door_r=(0.832, 0.866, 0.104), bumper=(0, *BUMPER_FOOT)).items():
        bones.bone(one, at, np.array(at) + [0, 0.05, 0], None, (0, 0, 1))
    hung, told = tins(bones)
    parts = [
        hold(ribbon(), bonnet=1.0),
        hold(card(-1).move(0, 0.330, -1.918), plate_front=1.0),
        hold(card(1).turn(x=-2).move(0, 0.632, 1.987), plate_rear=1.0),
        hold(bow(0.066, tails=1.5, turn=8).turn(y=200).move(0.587, 1.24, -0.585), aerial=1.0),
        *[hold(bow(0.060, tails=1.15, turn=-6 * w).turn(y=90 * w).move(w * 0.832, 0.866, 0.104), **{f'door_{side}': 1.0}) for w, side in ((-1, 'l'), (1, 'r'))],
        *hung,
    ]
    pack.add('wedding', join(parts), skin=bones, on=ON, knots=KNOTS, tins=told, lods=(0.4, 0.15), allow=('floating',))
