"""What Sabri Usta wears and sits on. Centimetres, standing on y = 0, looking towards -Z, his right at +X."""
import numpy as np

from hands.sculpt import CM, bead, egg, healed, limb, line, melted, pick, roomy, stroke, swell, tint, without_crumbs, yarn
from lib import Shape, Solid, join, lathe, lump, slab, slice_of
from lib.chance import noise
from lib.ops import tree
from lib.shape import unit
from lib.solids import tidy

# Where he is folded. A coat hook: the back round, the neck far out in front, the head up again. He leans
# on his right elbow, which rests on the thigh, and props himself up with his left arm on the knee.
HIPS = np.array([0, 36.0, 9.0])
WAIST = np.array([0.5, 48, 16.0])
BACK = np.array([1.2, 65, 18.5])
CHEST = np.array([1.6, 81, 13.0])
NAPE = np.array([1.5, 92.0, 2.0])
SKULL = np.array([1.0, 99.5, -8.0])
SHOULDER = {'r': np.array([18.0, 83.5, 3.5]), 'l': np.array([-15.5, 82.5, 5.0])}
ELBOW = {'r': np.array([25.0, 56.5, -7.0]), 'l': np.array([-36.5, 64.0, 2.0])}
WRIST = {'r': np.array([15.0, 77.0, -23.5]), 'l': np.array([-22.0, 58.5, -21.5])}
HIP = {'r': np.array([8.0, 37.5, 4.0]), 'l': np.array([-8.0, 37.5, 4.0])}
KNEE = {'r': np.array([17.5, 50.0, -36.0]), 'l': np.array([-20.5, 48.0, -32.5])}
ANKLE = {'r': np.array([18.5, 9.0, -41.0]), 'l': np.array([-23.0, 9.0, -29.0])}
SEAT = 28.0


def _span(a, b, t):
    return np.asarray(a) * (1 - t) + np.asarray(b) * t


def folds(shape, a, b, at, r, deep, width, start, end, up=(0, 1, 0), slant=0.0):
    """Creases across a sleeve or a leg that runs from `a` to `b`: each goes part of the way round it.
    `at` is where, 0 to 1, and `start` and `end` are degrees, 0 at `up`."""
    way = unit(np.asarray(b) - a)
    side = unit(np.cross(way, up))
    top = np.cross(side, way)
    turn = np.radians(np.linspace(start, end, 7))
    middle = _span(a, b, at)
    points = [middle + (top * np.cos(k) + side * np.sin(k)) * r + way * slant * np.sin((k - turn[0]) / (turn[-1] - turn[0]) * np.pi) for k in turn]
    return stroke(shape, points, deep, width, (0.3, 0.3), bank=0.35, soft=True)


# --- blue overalls -----------------------------------------------------------------------------------------

def overalls():
    b = lump(0.02, ('weave', 'cloth_a'))
    b.add(roomy(egg((0, 37.5, 9), (15.5, 10.5, 13.5))), egg((0.4, 51, 9), (13.0, 14, 10.5)), r=0.03)
    b.add(egg((1.2, 69, 9.0), (12.5, 15, 10.0), (-10, 0, 0)), r=0.03)
    for s in 'rl':
        b.add(limb(HIP[s], KNEE[s], 9.0, 7.3), r=0.028)
        shin = ANKLE[s] + [0, 1.5, 1.0]
        b.add(limb(KNEE[s] + [0, -0.5, 0.6], shin, 7.2, 6.3), r=0.02)
        b.add(egg(_span(KNEE[s], shin, 0.55) + [0, 0, 2.2], (5.6, 14.0, 5.4)), r=0.02)     # the cloth hangs from the knee
        b.add(egg(KNEE[s] + [0, 1.2, -1.0], (6.6, 5.6, 6.4)), r=0.02)
    # sat flat on the stool
    b.cut(slab(0.7, 0.2, 0.5).move(0, SEAT * CM - 0.2, 0.09), r=0.012)
    for s, w in (('r', 1), ('l', -1)):
        h, k, a = HIP[s], KNEE[s], ANKLE[s]
        shin = a + [0, 1.5, 1.0]
        # stars of creases in the groin and behind the knee, long pulls down the shin
        for t, d, wd, one, two in ((0.20, 1.5, 3.4, -100, 70), (0.36, 1.3, 3.4, -120, 45), (0.50, 0.9, 3.2, -60, 75), (0.63, 0.9, 3.0, -110, 10),
                                   (0.76, 0.8, 2.8, -40, 80)):
            folds(b, h, k, t, 8.5, d, wd, one * w, two * w, slant=-2.5)
        for t, d, one, two in ((0.80, 0.4, 150, 230), (0.90, 0.45, 130, 235)):
            folds(b, h, k, t, 7.4, d, 2.4, one, two)
        for t, d, one, two in ((0.07, 0.6, 120, 245), (0.17, 0.8, 105, 260), (0.29, 0.9, 80, 270), (0.44, 0.7, -80, 40), (0.60, 0.8, 30, 200),
                               (0.72, 1.1, -90, 110), (0.82, 1.2, -170, 40), (0.91, 1.2, -20, 220)):
            folds(b, k, shin, t, 6.8, d, 2.6, one * w, two * w, up=(0, 0, -1), slant=2.0 * w)
        stroke(b, [k + [w * 3.5, -3, -6.5], _span(k, shin, 0.4) + [w * 2.5, 0, -7.0], _span(k, shin, 0.8) + [-w * 1.0, 0, -6.5]], 1.0, 3.0,
               (0.2, 0.5), bank=0.4, soft=True)
        stroke(b, [k + [-w * 4.5, -4, -5.0], _span(k, shin, 0.35) + [-w * 5.0, 0, -4.0], _span(k, shin, 0.7) + [-w * 3.0, 0, -5.5]], 0.9, 2.8,
               (0.2, 0.5), bank=0.4, soft=True)
        # and along the thigh, from the hip to the knee
        for one, two, d in (((w * 1.0, 8.5, -4), (w * 2.5, 6.5, 4), 1.1), ((-w * 3.5, 8.0, -6), (-w * 2.0, 6.0, 9), 0.9),
                            ((w * 5.5, 6.5, -5), (w * 5.0, 5.0, 8), 0.9)):
            stroke(b, [h + one, _span(h + one, k + two, 0.45) + [w * 0.8, 0, 0], k + two], d, 2.8, (0.15, 0.5), bank=0.45, soft=True)
        # side seam
        stroke(b, [h + [w * 8.5, 2, 0], _span(h, k, 0.5) + [w * 8.0, 0, 0], k + [w * 7, -1, 1], _span(k, shin, 0.5) + [w * 7, 0, 1],
                   shin + [w * 6.5, 0, 0]], 0.25, 0.8, (0.05, 0.05), bank=0.5)
    return b


def turn_up(s: str):
    """The rolled hem, with the paler inside of the cloth out."""
    a, k = ANKLE[s] + [0, 0.3, 1.0], KNEE[s]
    ring = lathe([(0.056, -0.018), (0.068, -0.023), (0.0735, -0.012), (0.0725, 0.012), (0.069, 0.021), (0.062, 0.018)], 0.0, 18, steps=1, wobble=0.0018)
    ring.material('weave', 'overall_worn').aim(k - a)
    return ring.move(*(a * CM))


# --- the cardigan ---------------------------------------------------------------------------------------------

def trunk_solid() -> Solid:
    """The body without arms, to tell which wool belongs to a sleeve."""
    return melted(egg((0, 39.5, 9.5), (17.0, 8.0, 14.5)), egg((0.4, 52, 9.2), (15.2, 13, 12.6)), egg((1.0, 67, 9.8), (15.0, 14, 12.0), (-10, 0, 0)),
                  egg((1.5, 80, 8.0), (13.5, 9.5, 9.6), (-20, 0, 0)), r=1.5)


def knitted(shape: Shape) -> Shape:
    """Lets the stitches run round the body and round each sleeve, as they were knitted."""
    c = shape.face_centres() / CM
    torso = trunk_solid().f(shape.face_centres()) / CM
    p, face = shape.v[shape.corners] / CM, shape.face_of_corner
    best = np.full(len(c), np.inf)
    uv = np.empty((len(p), 2))
    runs = [(HIPS + [0, -6, 0], NAPE, 14.0)] + [(SHOULDER[k], ELBOW[k], 6.0) for k in 'rl'] + [(ELBOW[k], WRIST[k], 5.4) for k in 'rl']
    for i, (a, b, r) in enumerate(runs):
        way = unit(b - a)
        side = unit(np.cross(way, (0.02, 0.1, 1.0) if i == 0 else (0.0, 1.0, 0.1)))
        top = np.cross(side, way)

        def flat(q):
            t = (q - a) @ way
            off = q - a - np.outer(t, way)
            return t, np.arctan2(off @ side, off @ top), np.linalg.norm(off, axis=1)
        t, turn, away = flat(c)
        t = np.clip(t, 0, np.linalg.norm(b - a))
        d = torso if i == 0 else np.linalg.norm(c - a - np.outer(t, way), axis=1) - r - 1.0
        mine = d < best
        best = np.where(mine, d, best)
        along_, angle, _ = flat(p)
        angle = turn[face] + (angle - turn[face] + np.pi) % (2 * np.pi) - np.pi     # no jump at the back
        pick = mine[face]
        uv[pick] = np.stack([angle * r, along_], 1)[pick] * CM
    shape.uv = uv
    return shape


def dressed(shape: Shape) -> Shape:
    """Overalls below, a shirt above the bib."""
    shape = tint(shape, lambda p: p[:, 1] - 75.5 - 0.3 * np.sin(p[:, 0]), 'weave', 'blue_pale')
    # both thighs are where hands get wiped, one more than the other
    p = shape.v / CM
    wiped = np.zeros(len(p))
    for k, t, r, much in (('r', 0.60, 8.5, 0.9), ('l', 0.66, 6.5, 0.7), ('r', 0.80, 5.0, 0.7)):
        at = _span(HIP[k], KNEE[k], t) + [0, 7.0, 0]
        wiped = np.maximum(wiped, much * np.clip(1.15 - np.linalg.norm(p - at, axis=1) / r + 0.35 * noise(p, 3.0, 5, 2), 0, 1))
    shape.point['dirt'] = np.maximum(shape.point['dirt'], wiped)
    return shape


def opening() -> Solid:
    """What the open front leaves free: a V down to the belly, and below the last button again."""
    outline = np.array([(8.8, 97), (6.4, 83), (3.4, 69), (1.0, 60.5), (0.6, 52), (0.9, 46), (4.0, 38), (6, 28), (-6.0, 28), (-4.6, 38), (-1.4, 46),
                        (-0.4, 52),
                        (-0.2, 60.5), (-1.6, 69), (-4.4, 83), (-6.4, 97)])
    blade = slice_of(outline * CM, 0.36, 0.004).turn(x=90)                       # from above to seen from the front
    return blade.move(0, 0, -0.34)


def cardigan():
    c = lump(0.03, ('knit', 'cloth_b'))
    c.add(roomy(egg((0, 39.5, 9.5), (17.0, 8.0, 14.5))), r=0.04)
    c.add(egg((0.4, 52, 9.2), (15.2, 13, 12.6)), egg((1.0, 67, 9.8), (15.0, 14, 12.0), (-10, 0, 0)),
          egg((1.5, 80, 8.0), (13.5, 9.5, 9.6), (-20, 0, 0)), r=0.04)
    yoke = [SHOULDER['r'] + [-1.5, 0.8, 0.3], (9, 87.5, 5.5), (1.5, 88.8, 5.5), (-6.5, 87.0, 6.2), SHOULDER['l'] + [1.5, 0.8, 0.3]]
    c.add(bead(yoke, [5.4, 6.0, 6.4, 6.0, 5.4]), r=0.03)
    for s in 'rl':
        c.add(limb(SHOULDER[s], ELBOW[s], 6.4, 5.7), r=0.03)
    for s in 'rl':                                                                # the skirt lies on the lap
        w = 1 if s == 'r' else -1
        c.add(limb(HIP[s] + [w * 1.5, 1.5, 2.0], _span(HIP[s], KNEE[s], 0.30) + [w * 0.5, 1.2, 0], 10.0, 9.2), r=0.022)
        c.add(limb(ELBOW[s], _span(ELBOW[s], WRIST[s], 0.78), 5.7, 5.0), r=0.016)
    c.cut(slab(0.7, 0.2, 0.5).move(0, SEAT * CM - 0.2 + 0.004, 0.09), r=0.012)
    for s in 'rl':                                                                # hem over the thighs
        w = 1 if s == 'r' else -1
        way = unit(KNEE[s] - HIP[s])
        c.cut(slab(0.26, 0.2, 0.26, 0.01).aim(way, (0, 1, 0)).move(*((_span(HIP[s], KNEE[s], 0.34) + [w * 1.0, 2, 0]) * CM)), r=0.006)
    _folds(c)
    c.cut(opening(), r=0.008)
    return c


def _folds(c) -> None:
    # sleeves: they were knitted for the arms he used to have
    for s, w in (('r', 1), ('l', -1)):
        a, e, h = SHOULDER[s], ELBOW[s], WRIST[s]
        inner = unit(unit(a - e) + unit(h - e))
        much = 0.5 if s == 'r' else 1.0                                           # the right arm is bent so far that the wool lies double
        for t, d, wd in ((0.94, 1.3, 2.8), (0.80, 1.1, 3.0), (0.64, 0.8, 3.2), (0.46, 0.6, 3.4)):
            folds(c, a, e, t, 6.0, d * much, wd, -95, 95 if t > 0.7 else 60, up=inner, slant=-1.8)
        for t, d, wd in ((0.10, 1.2, 2.6), (0.24, 1.0, 2.8), (0.40, 0.9, 2.8), (0.56, 0.8, 2.6), (0.69, 0.7, 2.2)):
            folds(c, e, h, t, 5.6, d * much, wd, -120 + 50 * (t > 0.3), 100 + 40 * (t > 0.5), up=inner, slant=1.6)
        # out of the armpit, across the chest and the back
        for one, two, d in (((w * 10.5, 76, 0), (w * 6.5, 68, -2), 1.0), ((w * 12, 74, 2), (w * 9.5, 60, -2), 0.9),
                            ((w * 11.0, 80, -3), (w * 7.5, 79.5, -4), 0.7)):
            stroke(c, [one, _span(one, two, 0.5) + [0, -1.0, 0], two], d, 3.2, (0.1, 0.6), bank=0.35, soft=True)
        for one, two, d in (((w * 13.5, 76, 11), (w * 6.0, 72, 21), 1.0), ((w * 14, 72, 11), (w * 7.5, 60, 21), 0.8)):
            stroke(c, [one, _span(one, two, 0.5) + [0, 1.0, 1.5], two], d, 3.4, (0.1, 0.6), bank=0.35, soft=True)
        # where it bags over the belt and is sat on
        for y, d in ((57.0, 0.8), (50.5, 0.9), (44.5, 0.8)):
            stroke(c, [(w * 1.5, y - 3.0, -6), (w * 8.5, y - 0.5, -3), (w * 14.5, y + 0.6, 6), (w * 14, y - 0.5, 14)], d, 3.4, (0.35, 0.35), bank=0.5,
                   soft=True)
    for y, d in ((55, 0.8), (48.5, 1.1), (42, 1.0)):                              # and across the small of the back
        stroke(c, [(-11, y + 1.0, 19), (-3, y - 1.4, 23), (6, y - 0.6, 23), (12, y + 1.4, 18)], d, 3.6, (0.3, 0.3), bank=0.5, soft=True)
    # pocket on his left, dragged down by whatever is in it
    swell(c, (-11.0, 51.5, -3.0), (5.0, 5.5, 4.0), 1.3)


def neck(head_from) -> Solid:
    """Neck in the coordinates of the head, so that both are one piece of clay. `head_from` turns a place
    in the body into one in the head."""
    low, high = NAPE + [0, -6, 1.5], SKULL + [0, 1.0, 0.5]
    parts = [limb(head_from(low), head_from(high), 5.2, 4.3)]
    front = [np.array([1.4, 85.5, -3.0]), np.array([1.1, 92.5, -9.5]), np.array([0.8, 95.5, -13.5])]          # windpipe
    parts.append(bead([head_from(p) for p in front], [2.4, 2.1, 2.2]))
    parts.append(egg(head_from([1.1, 91.8, -10.6]), (1.25, 1.35, 1.35)))                                       # Adam's apple
    for w in (1, -1):                                                                                          # two cords
        parts.append(bead([head_from(p) for p in ((1.2 + w * 1.8, 84.5, -3.0), (1.1 + w * 3.6, 91.5, -6.0), (1 + w * 5.4, 98.8, -6.8))], [1.1, 1.0, 1.0]))
    return melted(*parts, r=1.0)


# --- what is sewn on ---------------------------------------------------------------------------------------

class Cloth:
    """Finds places on a finished piece of clothing."""

    def __init__(self, shape: Shape):
        self.shape, self.tree = shape, tree(shape)
        self.normals = shape.point_normals()

    def at(self, p, off=0.0):
        """The nearest place on it and which way is out."""
        hit, n, face, _ = self.tree.find_nearest(np.asarray(p, float) * CM)
        ids = self.shape.corners[face * 3:face * 3 + 3]                               # smooth normal, not the triangle's
        w = 1 / (np.linalg.norm(self.shape.v[ids] - np.array(hit), axis=1) + 1e-6)
        n = unit(w @ self.normals[ids])
        return np.array(hit) / CM + n * off, n

    def front(self, x, y, off=0.0) -> np.ndarray:
        """The first place on it that somebody in front of him sees."""
        hit, _, _, _ = self.tree.ray_cast((x * CM, y * CM, -0.6), (0, 0, 1))
        return np.array(hit) / CM + [0, 0, -off]


def band(cloth: Cloth) -> Shape:
    """The ribbed edge that runs up one side of the front, round the neck and down the other."""
    points = [(2.2, 43.5, -6), (1.9, 52, -4), (1.6, 60.5, -3), (4.0, 69, -2), (6.9, 79.5, -3), (8.9, 87, -2), (8.6, 92, 4.5), (5.4, 94.4, 9.5),
              (1.4, 95, 11.0),
              (-2.8, 94, 9.8), (-6.2, 91.2, 5.0), (-7.2, 86.5, -1.5), (-5.0, 79.5, -3), (-2.2, 69, -2), (-0.9, 60.5, -3), (-1.6, 52, -4), (-2.2, 43.5, -6)]
    path_ = line(points)
    n = int(path_.length / (1.45 * CM)) | 1
    t = np.linspace(0, 1, n)
    rows = []
    places = [cloth.at(p / CM) for p in path_.at(t)]
    middle, out = np.array([p for p, _ in places]), np.array([q for _, q in places])
    for _ in range(3):
        middle[1:-1] = middle[1:-1] / 2 + (middle[:-2] + middle[2:]) / 4
        out[1:-1] = out[1:-1] / 2 + (out[:-2] + out[2:]) / 4
    way = unit(np.gradient(middle, axis=0))
    out = unit(out - way * (out * way).sum(1, keepdims=True))
    side = np.cross(way, out)
    half = 1.3
    for i in range(n):
        rib = 0.16 if i % 2 else -0.06
        thick = 0.62 + rib
        rows.append([middle[i] + side[i] * x + out[i] * y for x, y in ((-half - 0.05, -0.5), (-half * 0.75, thick), (half * 0.75, thick),
                                                                       (half + 0.05, -0.5))])
    shape = Shape.grid(np.array(rows)[:, ::-1] * CM).smooth(70)
    ends = Shape.from_faces(np.concatenate([rows[0], rows[-1]]) * CM, [[3, 2, 1, 0], [4, 5, 6, 7]])
    return join(shape, ends.smooth(30)).material('knit', 'cloth_b').wear(0, 0.7)


def cuff(s: str) -> Shape:
    """Ribbed, stretched, pushed back from the wrist."""
    a, b = _span(ELBOW[s], WRIST[s], 0.70), _span(ELBOW[s], WRIST[s], 0.885)
    way = unit(b - a)
    side = unit(np.cross(way, (0.1, 1, 0.2)))
    top = np.cross(side, way)
    ribs = 18
    k = np.arange(ribs * 2) / (ribs * 2) * 2 * np.pi
    rib = np.where(np.arange(ribs * 2) % 2, 0.13, -0.09)
    rows = []
    for x, r, deep in ((0.0, 4.75, 0.2), (0.12, 5.15, 0.8), (0.88, 4.6, 1.0), (1.0, 4.4, 0.6), (0.9, 3.9, 0.0)):
        wave = 0.18 * np.sin(k * 2 + x * 3)
        ring = (r + rib * deep + wave)[:, None] * (np.cos(k)[:, None] * top * 0.94 + np.sin(k)[:, None] * side)
        rows.append(a + (b - a) * (x + 0.05 * np.sin(k + 1)[:, None]) + ring)
    shape = Shape.grid(np.array(rows)[:, ::-1] * CM, False, True).smooth(75)
    return shape.material('knit', 'cloth_b').wear(0, 0.8)


def elbow(cloth: Cloth, s: str) -> Shape:
    """Leather, rubbed pale where he leans on it."""
    e = ELBOW[s]
    out = -unit(unit(SHOULDER[s] - e) + unit(WRIST[s] - e))
    skin, stitches = _patch(cloth, e, out, WRIST[s] - SHOULDER[s], (5.9, 4.5), 13)
    skin.material('vinyl', 'oak').wear(0, 0.4)
    skin.paint('bare', lambda p, n: 0.55 * np.clip(1 - np.linalg.norm(p - skin.v.mean(0), axis=1) / 0.026, 0, 1))
    return join(skin, stitches)


def knee(cloth: Cloth, s: str) -> Shape:
    """A piece of an older pair on this one. The left was sewn on in a hurry."""
    skin, stitches = _patch(cloth, KNEE[s], unit(np.array([0, 0.62, -0.78])), ANKLE[s] - KNEE[s], (6.0, 5.2) if s == 'r' else (5.4, 5.6),
                            13 if s == 'r' else 9, corner=0.16)
    return join(skin.material('weave', 'overall_worn').wear(0, 0.8), stitches)


def _patch(cloth: Cloth, middle, out, way, half, stitches: int, corner=0.0) -> tuple[Shape, Shape]:
    """An oval on the outside of a bent joint, or a rounded square with `corner`, and the thread round it."""
    way = unit(way - out * (np.asarray(way) @ out))
    side = np.cross(way, out)

    def put(a, x, off):
        r = x * (1 + corner * (1 - np.cos(4 * a)) / 2)
        return _drop(cloth, middle + out * 5.0 + (way * np.cos(a) * half[0] + side * np.sin(a) * half[1]) * r, middle, off)
    around = np.arange(18) / 18 * 2 * np.pi
    rows = [[put(a, x, off) for a in around] for x, off in ((0.4, 0.42), (0.75, 0.42), (0.96, 0.32), (1.03, -0.2))]
    # The cloth below gives way a little, or it would show through between the points of the patch.
    p = cloth.shape.v / CM - middle
    ahead = p @ out
    across = np.hypot(p @ way / half[0], p @ side / half[1]) * 5.0 / np.maximum(ahead, 1e-6)
    under = (ahead > 0) & (across < 0.92) & (np.linalg.norm(p, axis=1) < 11)
    cloth.shape.v[under] -= unit(p[under]) * 0.45 * CM
    skin = Shape.grid(np.array(rows)[::-1] * CM, False, True)
    n = len(around)
    lid = Shape.from_faces(np.concatenate([rows[0], [_drop(cloth, middle + out * 5.0, middle, 0.42)]]) * CM, [[(i + 1) % n, i, n] for i in range(n)])
    skin = tidy(join(skin, lid))
    skin.uv = skin.v[skin.corners] @ np.stack([side, way], 1)                       # cut flat, from one piece
    if (skin.face_normals() @ out).mean() < 0:
        skin._turn_inside_out()
    thread = [yarn([put(a, 0.9, 0.32), put(a + 0.025, 1.01, 0.45), put(a + 0.05, 1.12, 0.1)], 0.14, (0.9, 0.9), 3, 3)
              for a in np.arange(stitches) / stitches * 2 * np.pi]
    return skin.smooth(70), join(thread).material('rope', 'wool_cream')


def _drop(cloth: Cloth, p, middle, off):
    """From inside the sleeve outwards, so that it can't land on the lap the elbow leans on."""
    way = unit(p - np.asarray(middle))
    hit, _, _, _ = cloth.tree.ray_cast(middle * CM, way, 0.12)
    return np.array(hit) / CM + way * off


def buttons(cloth: Cloth) -> Shape:
    """Five, one of them borrowed from something of hers."""
    parts = []
    for i, (x, y, z, colour) in enumerate(((0.3, 57.5, -5, 'bakelite_brown'), (0.0, 49.8, -5, 'tomato'), (2.4, 44.0, -7, 'bakelite_brown'),
                                           (3.5, 66.0, -4, 'bakelite_brown'), (6.1, 75.5, -4, 'bakelite_brown'))):
        r = 1.2 * CM
        one = lathe([(r * 0.9, 0), (r, 0.0015), (r, 0.0032), (r * 0.8, 0.0040), (r * 0.6, 0.0028), (0, 0.0026)], 0, 9, steps=1,
                    wobble=0).material('bakelite', colour, 0.3)
        thread = yarn([(-0.35, 0.24, -0.3), (0, 0.42, 0), (0.35, 0.24, 0.3)], 0.13, (0.9, 0.9), 3, 3).material('rope', 'wool_cream')
        thread2 = yarn([(-0.35, 0.24, 0.3), (0, 0.42, 0), (0.35, 0.24, -0.3)], 0.13, (0.9, 0.9), 3, 3).material('rope', 'wool_cream')
        p, n = cloth.at((x, y, z))
        parts.append(join(one, thread, thread2).turn(y=25 * i).aim(n + [0, 0.15 * (i % 2), 0]).move(*((p + n * 0.62) * CM)))
    return join(parts).wear(0.3, 0.6)


def collar() -> Shape:
    """The shirt under it all: a collar that was ironed this morning, not by him."""
    way = unit(SKULL - NAPE + [0, 3.5, 0])
    middle = np.array([1.35, 89.8, -0.8])
    side = unit(np.cross(way, (0, 0, 1)))
    back = np.cross(side, way)
    k = np.radians(np.linspace(-152, 152, 23))                                       # 0 at the nape, open in front
    rows = []
    for r, h, drop in ((5.6, -1.6, 0), (5.55, 1.2, 0), (5.9, 1.9, 0), (6.5, 1.3, 0), (7.4, -0.9, 1.0), (7.35, -1.05, 1.0), (6.4, 0.9, 0)):
        point = drop * np.exp(-((np.abs(k) - k.max()) / 0.42) ** 2) * 2.4
        round_ = np.cos(k)[:, None] * back * 1.02 + np.sin(k)[:, None] * side * 0.98
        rows.append(middle + round_ * (r + point * 0.25)[:, None] + way * (h - point + 0.7 * (1 + np.cos(k)))[:, None])
    shape = Shape.grid(np.array(rows) * CM).smooth(60)
    mid = shape.v.mean(0)
    if ((shape.face_centres()[:40] - mid) * shape.face_normals()[:40]).sum() > 0:
        shape._turn_inside_out()
    return shape.material('weave', 'blue_pale')


def pocket(cloth: Cloth) -> Shape:
    """Chalk lives in it: he writes on the floor."""
    p = np.array([cloth.front(x, 56.8 - 0.05 * (x + 9.5) ** 2, 0.1) for x in np.linspace(-12.6, -6.2, 9)])
    lip = lump(0.004, ('knit', 'cloth_b')).add(bead(p, 0.85)).shape(170, detail=0.0024, uneven=0.0008)
    parts = [lip]
    for x, lean, long in ((-10.4, 0.6, 3.2), (-9.0, -0.4, 2.2)):
        q = cloth.front(x, 56.2, 0.35)
        stick = lathe([(0, 0), (0.0052, 0), (0.0058, 0.002), (0.0056, long * CM * 1.6), (0.0042, long * CM * 1.6 + 0.002),
                       (0, long * CM * 1.6 + 0.002)], 0.001, 8).material('plaster', 'white').wear(0, 0.3)
        parts.append(stick.aim((lean * 0.4, 1, -0.15)).move(*((q + [0, -1.5, 0]) * CM)))
    return join(parts)


def blue(tris: int, detail: float) -> Shape:
    """The overalls without what the cardigan hides."""
    shape = overalls().shape(tris * 5, detail=detail, uneven=0.0008)
    shape = without_crumbs(pick(shape, cardigan()._value(shape.face_centres()) > -0.014))
    return dressed(healed(shape.simplify(tris / shape.tris).smooth(100)))


def wool(tris: int, detail: float) -> Shape:
    return knitted(healed(cardigan().shape(tris, detail=detail, uneven=0.0012)))
