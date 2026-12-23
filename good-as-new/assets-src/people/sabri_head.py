"""Sabri Usta's head: clay on wire. Centimetres; the eyes at y = 0, the face towards -Z, his right at +X."""
import numpy as np

from hands.sculpt import CM, bead, dabs, egg, healed, limb, melted, onto, pick, roomy, stroke, swell, tint, yarn
from lib import Shape, Solid, join, lathe, lump, slice_of
from lib.cast import _slope
from lib.curves import rounded
from lib.ops import tree

EYES = {'r': np.array([3.5, 0.0, -6.7]), 'l': np.array([-3.45, -0.12, -6.75])}
EYE = 1.72
WAY = {'r': 1, 'l': -1}


def ear(side: str):
    """One ear as a single solid. It grew for 78 years."""
    # x is away from the head, y up, z towards the back of it, as for the right one.
    e = [egg((0.35, 0.9, 2.2), (0.55, 4.9, 2.9), (-8, 0, 0)), egg((0.75, 3.3, 3.3), (0.5, 2.5, 1.9), (-8, 0, 0)),
         egg((0.35, -3.9, 1.5), (0.8, 2.3, 1.6), (12, 0, 0))]
    helix = bead([(0.35, 0.3, 1.2), (0.75, 0.9, 0.0), (0.95, 2.8, -0.75), (1.1, 4.9, 0.1), (1.25, 5.95, 2.0), (1.35, 5.2, 4.2),
                  (1.35, 3.0, 5.2), (1.1, 0.4, 4.9), (0.85, -1.9, 3.7), (0.7, -3.4, 2.6)], [0.3, 0.5, 0.62, 0.66, 0.7, 0.72, 0.66, 0.55, 0.45, 0.3])
    inner = bead([(0.9, 3.9, 1.2), (1.25, 2.9, 2.3), (1.4, 1.2, 3.0), (1.3, -0.6, 2.8), (0.95, -2.0, 2.0)], [0.35, 0.5, 0.55, 0.55, 0.45])
    fork = bead([(1.1, 4.4, 2.6), (1.3, 3.2, 2.9), (1.35, 1.9, 3.0)], [0.3, 0.42, 0.45])
    tragus = egg((0.75, -0.55, 0.1), (0.6, 0.95, 0.6))
    anti = egg((0.85, -2.0, 1.55), (0.55, 0.6, 0.65))
    solid = melted(*e, helix, inner, fork, tragus, anti, r=0.3)
    if side == 'r':
        return solid.turn(x=-12, y=36, z=-5).move(0.064, -0.006, 0.012)
    return solid.flip('x').turn(x=-6, y=-45, z=9).move(-0.0645, -0.001, 0.010)


def skull(mouth='closed', neck=None):
    h = lump(0.010, ('clay', 'skin'))
    # --- big forms, the softest seams first
    h.add(egg((0, 4.3, 1.4), (7.4, 8.4, 9.6)), r=0.02)
    h.add(egg((0.1, -3.5, -2.2), (6.3, 10.0, 6.6)), r=0.02)
    h.add(neck or limb((0, -5, 1.5), (0, -19, 6.0), 4.4, 5.0), r=0.02)
    h.add(limb((5.5, -5.5, 0.0), (1.5, -12.6, -7.4), 2.0, 1.9), limb((-5.5, -5.8, 0.2), (-0.9, -12.9, -7.3), 2.1, 1.9), r=0.02)
    h.add(egg((0.0, -8.0, -7.0), (4.0, 3.2, 2.9)), r=0.014)                      # what the teeth hold up
    h.add(egg((5.2, -2.9, -5.6), (2.2, 1.45, 2.4), (0, 38, 14)), egg((-5.25, -3.15, -5.5), (2.2, 1.5, 2.4), (0, -38, -14)), r=0.014)
    h.add(egg((0.35, -13.1, -8.0), (2.5, 1.9, 2.1)), r=0.012)                    # the chin, a little to his right
    h.add(egg((0.0, -2.6, -8.3), (2.0, 4.0, 1.9)), r=0.012)                      # the nose grows out of the face
    # brows, one higher
    h.add(bead([(0.8, 1.7, -8.6), (3.1, 3.0, -8.5), (5.6, 2.5, -6.5), (6.4, 1.0, -4.0)], [0.9, 1.1, 1.0, 0.8]),
          bead([(-0.8, 1.5, -8.6), (-3.1, 2.35, -8.6), (-5.6, 1.85, -6.6), (-6.4, 0.5, -4.0)], [0.9, 1.1, 1.0, 0.8]), r=0.010)
    h.add(bead([(0, 1.3, -8.2), (0.15, -0.6, -9.9), (-0.05, -2.4, -11.1), (-0.45, -4.6, -12.1)], [0.95, 1.1, 1.15, 1.35]), r=0.009)
    # --- hollows
    for w, lower in ((1, 0), (-1, -0.2)):
        swell(h, (w * 6.4, -7.6 + lower, -5.4), (2.8, 4.2, 3.6), -1.2)
        swell(h, (w * 7.6, 3.4 + lower, -4.2), (2.6, 3.0, 3.2), -0.6)
        swell(h, (w * 3.2, -1.2 + lower, -9.6), (2.6, 2.2, 2.6), -0.7)
    # --- the nose: a hump, and a tip that hangs to his left since the business with the bonnet
    h.add(egg((0.15, -1.1, -10.7), (0.95, 1.25, 0.85)), r=0.008)
    h.add(egg((-0.5, -5.2, -12.2), (1.6, 1.5, 1.6)), r=0.008)
    h.add(egg((1.25, -5.35, -10.4), (1.05, 1.1, 1.5), (0, 14, 0)), egg((-1.85, -5.2, -10.45), (1.05, 1.15, 1.55), (0, -18, 0)), r=0.004)
    # --- what the lids sit in: hoods above, bags below
    for s, c in EYES.items():
        w = WAY[s]
        tired = 0.0 if s == 'r' else 0.12
        put = lambda pts: [c + np.array([w * x, y, z]) for x, y, z in pts]
        h.add(bead(put([(-1.9, 0.5, -1.0), (-0.9, 1.75 - tired, -1.5), (0.7, 2.0 - tired * 2, -1.45), (2.1, 1.05 - tired, -0.8), (2.7, -0.35, 0.2)]),
                   [0.3, 0.5, 0.62, 0.62, 0.45]), r=0.004)
        h.add(bead(put([(-1.9, -0.9, -1.3), (-0.8, -1.95, -1.55), (0.6, -2.2 - tired, -1.45), (1.8, -1.65 - tired, -0.95), (2.5, -0.7, -0.1)]),
                   [0.35, 0.55, 0.72, 0.65, 0.4]), r=0.004)
        h.add(egg(c + np.array([w * 2.2, 0.1, 1.0]), (0.95, 2.1, 1.7), (0, -w * 20, 0)), r=0.007)          # bone, or the ball shows at the temple
        h.cut(egg(c, 2.03), egg(c + np.array([0, -0.1, -1.7]), (1.9, 1.35, 1.6), (0, 0, -w * 8)), r=0.0025)
    h.add(ear('r'), ear('l'), r=0.006)
    h.cut(egg((0.35, -6.3, -11.2), (0.5, 0.75, 0.85), (0, 25, 0)), egg((-1.15, -6.2, -11.2), (0.5, 0.75, 0.85), (0, -25, 0)), r=0.002)
    lines(h)
    lips(h, mouth)
    return h


# --- three mouths ----------------------------------------------------------------------------------------

def lips(h, mouth: str) -> None:
    """The upper lip has been behind the moustache since 1953."""
    if mouth == 'closed':
        h.add(bead([(-2.6, -9.35, -8.7), (-1.2, -9.6, -9.7), (0.3, -9.65, -9.9), (1.7, -9.5, -9.6), (2.8, -9.2, -8.6)], [0.3, 0.6, 0.7, 0.6, 0.3]),
              r=0.005)
        stroke(h, [(-3.5, -9.35, -8.2), (-1.6, -8.85, -9.6), (0.1, -8.9, -10.0), (1.8, -8.75, -9.5), (3.5, -9.1, -8.1)], 0.6, 0.95, (0.1, 0.1))
    elif mouth == 'half':
        # on his left, where the moustache is yellow: it is the side that likes you first
        h.add(bead([(2.6, -9.4, -8.7), (1.3, -9.75, -9.7), (-0.2, -9.75, -9.9), (-1.8, -9.35, -9.6), (-3.1, -8.7, -8.6)], [0.3, 0.6, 0.7, 0.6, 0.3]),
              r=0.005)
        stroke(h, [(3.3, -9.35, -8.3), (1.6, -9.05, -9.6), (-0.1, -9.0, -10.0), (-1.9, -8.6, -9.5), (-3.1, -8.1, -8.8), (-3.75, -7.8, -8.4)], 0.65,
               1.0, (0.1, 0.1))
        swell(h, (-3.75, -8.9, -8.3), (1.1, 1.3, 1.6), 0.4)
        stroke(h, [(-3.6, -9.7, -8.4), (-4.05, -8.9, -8.3), (-3.8, -7.9, -8.5)], 0.4, 0.8, (0.3, 0.3))
    else:
        h.add(bead([(-2.4, -9.6, -8.7), (-1.2, -10.2, -9.6), (0.2, -10.4, -9.8), (1.6, -10.15, -9.5), (2.6, -9.5, -8.6)],
                   [0.35, 0.55, 0.62, 0.55, 0.35]), r=0.005)
        h.cut(egg((0.1, -8.75, -10.2), (2.35, 1.15, 2.6), (0, 0, 2)), r=0.0025, material=('clay', 'felt_brown'))
        h.add(egg((0.1, -10.1, -8.0), (1.6, 0.55, 1.4), (-18, 0, 0)), r=0.001, material=('clay', 'lip'))
        for x, y in ((-1.15, -9.75), (-0.42, -9.85), (0.35, -9.88), (1.75, -9.6)):      # and the gap where one is missing
            h.add(egg((x, y + 0.05, -8.95 + 0.12 * abs(x)), (0.36, 0.52, 0.24)), r=0.0004, material=('porcelain', 'wool_cream'))
    stroke(h, [(-1.9, -10.95, -9.0), (0.2, -11.05, -9.6), (2.2, -10.85, -9.0)], 0.4, 1.6, soft=True)


# Its upper edge runs under the moustache and its lower one in the fold above the chin.
PLUG = rounded(np.array([(-2.8, -11.1), (2.8, -11.1), (3.65, -10.4), (3.4, -9.2), (1.9, -7.3), (-1.9, -7.3), (-3.4, -9.2), (-3.65, -10.4)]) * CM,
               0.6 * CM, 3)


def _plug(grow=0.0):
    """The part of the face that is swapped, front to back."""
    middle = np.array([0, -9.3 * CM])
    outline = PLUG + (PLUG - middle) / np.linalg.norm(PLUG - middle, axis=1, keepdims=True) * grow * CM
    return slice_of(outline, 0.08, 0.0).turn(x=90).move(0, 0, -0.125)


def _around(solid: Solid) -> Solid:
    """Everything but the solid."""
    return Solid(lambda p: -solid.f(p), (-1, -1, -1), (1, 1, 1))


def _true_normals(shape: Shape, whole, detail: float) -> Shape:
    """Shades the rim of a cut-out as if it had never been cut, so the seam closes."""
    d = whole._value(shape.v)
    shape.hint = np.where(np.abs(d)[:, None] < 0.0002, _slope(whole._value, shape.v, detail * 0.8), 0)
    return healed(shape.smooth(60))


def mouth(kind: str, tris: int, detail: float) -> Shape:
    whole = skull(kind)
    h = skull(kind)
    h.cut(_around(_plug(0.3)), r=0)
    shape = h.shape(None, detail=detail, uneven=0)
    keep = shape.face_centres()[:, 2] < -0.049                       # open at the back: nobody looks in there
    shape = pick(shape, keep)
    shape = _true_normals(shape.simplify(tris / shape.tris), whole, detail)
    # Where the hole ends it lies a hair's breadth on top, and its own rim dives under the skin around it.
    d = whole._value(shape.v)[:, None]
    skin = np.where(np.abs(d) < 0.0015, _slope(whole._value, shape.v, detail * 0.8), 0)
    rim = np.clip(_plug().f(shape.v) / (0.3 * CM), 0, 1)[:, None]
    shape.v += skin * ((0.03 - 0.11 * rim) * CM - d)
    return colours(shape).wear(0, 0.2)


def head(tris: int, detail: float, neck) -> Shape:
    """Everything but the mouth, which has a hole waiting for it."""
    whole = skull('closed', neck)
    h = skull('closed', neck)
    h.cut(_plug(), r=0)
    h.cut(egg((0, 0, 0), (30, 4, 30), (-9, 0, 0)).move(0, 0.118, 0), r=0)        # what the cap hides
    shape = h.shape(tris, detail=detail, uneven=0)
    return colours(_true_normals(shape, whole, detail)).wear(0, 0.2)


def colours(shape: Shape) -> Shape:
    """Ears are redder, they are out in the wind. The rest is shadow rubbed into the clay with a dry brush."""
    if shape.high[0] > 0.07:
        ears = [ear(s) for s in 'rl']
        shape = tint(shape, _hairline, 'hair', 'hair')
        shape = tint(shape, lambda p: 0.10 - np.minimum(*[e.f(p * CM) for e in ears]) / CM - 0.6 * (np.abs(p[:, 0]) < 6.2), 'clay', 'skin_2')
    p = shape.v / CM
    shade = np.zeros(len(p))
    for w in (1, -1):
        for at, r, d in (((w * 6.2, -7.4, -5.6), (3.4, 4.8, 3.8), 0.06), ((w * 3.4, -0.4, -7.0), (3.1, 2.9, 3.2), 0.13),
                         ((w * 2.0, -2.4, -9.0), (1.5, 3.0, 2.4), 0.06),
                         ((w * 3.9, -8.8, -8.2), (1.2, 3.2, 1.8), 0.10)):
            shade = np.maximum(shade, d * np.clip(1 - (((p - at) / np.array(r)) ** 2).sum(1), 0, 1))
    shape.point['dirt'] = np.maximum(shape.point['dirt'], shade)
    return shape


def _hairline(p: np.ndarray) -> np.ndarray:
    """Short wool under the locks: round the back of the head and down in front of the ears."""
    x, y, z = np.abs(p[:, 0]), p[:, 1], p[:, 2]
    ragged = 0.35 * np.sin(x * 4.1 + 1) + 0.3 * np.sin(z * 3.3)
    nape = np.minimum(z - 2.6, y - (0.4 - 0.12 * (z - 9)) - ragged)
    side = np.minimum(np.minimum(1.0 - np.abs(z + 2.4), y - 1.9 - ragged), x - 5.0)
    return np.maximum(nape, side)


def without_ears(shape: Shape) -> Shape:
    """What hair grows on."""
    ears = [ear(s) for s in 'rl']
    p = shape.face_centres()
    return pick(shape, np.minimum(*[e.f(p) for e in ears]) > 0.002)


def lines(h):
    """What the years wrote: few and deep, the way a thumbnail would do it."""
    for w, k in ((1, 0.0), (-1, -0.25)):
        # from the wing of the nose round the mouth, and the cheek that hangs over it
        swell(h, (w * 4.6, -5.6 + k, -8.0), (1.9, 2.6, 2.4), 0.55, (0, 0, w * 25))
        stroke(h, [(w * 1.9, -4.2 + k, -10.2), (w * 3.0, -5.6 + k, -9.7), (w * 3.9, -7.6 + k, -8.9), (w * 4.2, -9.6 + k, -7.8),
                   (w * 3.9, -11.4 + k, -7.4)], 0.95, 2.1, (0.12, 0.4), bank=0.2)
        # a second one further out, where the cheek folds when he laughs
        stroke(h, [(w * 5.3, -5.2 + k, -7.6), (w * 5.7, -7.4 + k, -6.6), (w * 5.4, -9.8 + k, -5.6), (w * 4.6, -11.6 + k, -5.8)], 0.65, 1.7,
               (0.35, 0.4), bank=0.25)
        # under the bag, then a softer one
        stroke(h, [(w * 1.6, -1.3 + k, -9.0), (w * 2.9, -3.1 + k, -9.1), (w * 4.7, -3.0 + k, -8.2), (w * 6.2, -1.6 + k, -6.4)], 0.42, 1.0,
               (0.2, 0.35), bank=0.25)
        # crow's feet
        for out, up, d in ((7.9, 1.0, 0.3), (8.2, -0.5, 0.36), (7.8, -1.9, 0.3)):
            stroke(h, [(w * 5.9, -0.45 + up * 0.2 + k, -6.3), (w * 6.9, up * 0.55 - 0.25 + k, -5.0), (w * out, up + k, -2.8)], d, 0.85, (0.2, 0.55),
                   bank=0.25)
        # jowl
        swell(h, (w * 4.4, -11.5 + k, -4.6), (2.0, 2.0, 2.4), 0.35)
    # thumbs
    rng = np.random.default_rng(12)
    marks = np.stack([rng.uniform(-6.5, 6.5, 46), rng.uniform(-13.5, 4, 46), rng.uniform(-8.5, -5.0, 46)], 1)
    dabs(h, onto(h, marks, 4), 1.35, 0.17, 12)
    # frown: he listens with his eyebrows
    stroke(h, [(0.7, 0.7, -9.8), (0.75, 2.2, -10.0), (1.15, 3.7, -9.6)], 0.5, 1.0, (0.25, 0.4), bank=0.2)
    stroke(h, [(-0.65, 0.9, -9.8), (-0.75, 2.2, -10.0), (-0.6, 3.2, -9.7)], 0.38, 0.9, (0.25, 0.4), bank=0.2)
    stroke(h, [(-1.0, 0.35, -9.6), (0.05, 0.05, -10.0), (1.1, 0.45, -9.6)], 0.3, 0.7, (0.3, 0.3))
    # forehead, pushed up above the brow that doubts
    for y, d in ((4.7, 0.3), (6.0, 0.34), (7.2, 0.26)):
        stroke(h, [(-5.4, y - 1.4, -7.4), (-2.6, y - 0.6, -9.2), (0.0, y - 0.5, -9.4), (2.9, y + 0.55, -8.9), (5.4, y - 0.2, -7.0)], d, 1.15,
               (0.25, 0.2), bank=0.35)


# --- eyes ----------------------------------------------------------------------------------------------

def eyeball():
    """Looks towards -Z, around its own middle. A thin pale ring round the iris: he is 78."""
    edges = [0, 0.36, 0.62, 0.87, 0.98]
    a = np.concatenate([np.arcsin(np.array(edges) / EYE), np.radians([54, 78, 108, 180])])
    bulge = 0.13 * np.clip(1 - (a / np.arcsin(1.02 / EYE)) ** 2, 0, 1)
    r = (EYE + bulge) * CM
    profile = np.stack([np.sin(a) * r, np.cos(a) * r], 1)[::-1]
    shape = lathe(profile, 0, 16, wobble=0).smooth(180)
    away = lambda p: np.degrees(np.arctan2(np.hypot(p[:, 0], p[:, 2]), p[:, 1]))
    at = np.degrees(np.arcsin(np.array(edges[1:]) / EYE))
    shape.material('porcelain', 'white')
    shape.material('porcelain', 'grey_cool', where=lambda p, n: away(p) < at[3])
    shape.material('porcelain', 'walnut', where=lambda p, n: away(p) < at[2])
    shape.material('porcelain', 'oak', where=lambda p, n: away(p) < at[1])
    shape.material('porcelain', 'black', where=lambda p, n: away(p) < at[0])
    shape.aim('-z').wear(0, 0)
    shape.paint('open', lambda p, n: 1 - 0.45 * np.clip((p[:, 1] / CM - 0.2) / 1.2, 0, 1), 'min')                      # in the shade of the lid
    return shape


def lid(edge, back, droop=0.0, thick=0.26, fold=0.0, across=8):
    """Part of a bowl round the eye that turns about its corners. `edge` and `back` are degrees above
    where the eye looks; `droop` lets the edge hang at one end."""
    up = np.sign(back - edge)
    u = np.radians(np.linspace(-84, 84, across + 1))
    inner, outer = EYE + 0.03, EYE + thick
    # From the inside round the lashes to the outside and up.
    rows = [(inner, 8), (inner + 0.03, 0.4), ((inner + outer) / 2, -1.6), (outer - 0.03, 0.6), (outer, 7)]
    rows += [(outer - fold, 14), (outer, 22)] if fold else []
    rows += [(outer, 50), (outer, abs(back - edge))]
    p = np.empty((len(rows), len(u), 3))
    for i, (r, e) in enumerate(rows):
        hang = droop * np.sin(u) * np.clip(1 - e / 40, 0, 1)
        a = np.radians(edge + up * e + hang)
        r = np.where(np.abs(u) > 1.2, r - (r - inner) * 0.4, r)
        p[i] = np.stack([r * np.sin(u), r * np.cos(u) * np.sin(a), -r * np.cos(u) * np.cos(a)], 1)
    shape = Shape.grid(p * CM if up > 0 else p[::-1] * CM).smooth(120)
    return shape.material('clay', 'skin').wear(0, 0.4)


# --- wool ----------------------------------------------------------------------------------------------

class Face:
    """Finds the skin, to plant hair on it."""

    def __init__(self, shape):
        self.find = tree(shape)

    def front(self, x, y, off=0.0):
        hit, n, _, _ = self.find.ray_cast((x * CM, y * CM, -0.4), (0, 0, 1))
        if hit is None:                                        # beside the jaw: the nearest skin will do
            return self.on((x, y, -7.0), off)
        return np.array(hit) / CM + np.array(n) * off

    def on(self, p, off=0.0):
        hit, n, _, _ = self.find.find_nearest(np.asarray(p, float) * CM)
        return np.array(hit) / CM + np.array(n) * off


def moustache(side: str, face: Face, rng):
    """Half of it, thread by thread. His left half went yellow from forty years of the same corner."""
    w = WAY[side]
    body = lump(0.006, ('hair', 'hair'))
    body.add(bead([(w * 0.05, -7.2, -10.3), (w * 1.6, -7.6, -10.3), (w * 3.2, -8.7, -9.4), (w * 4.5, -10.4, -8.0)], [0.55, 0.8, 0.65, 0.2]))
    parts = [body.shape(100, detail=0.0018, uneven=0.0002)]
    down = 0.35 if side == 'l' else 0.0
    # Two coats: thick threads underneath, finer ones on top. k = 0 hangs over the lip, 1 sweeps out.
    for coat, count, r, out in ((0, 9, 0.46, 1.0), (1, 11, 0.40, 1.5)):
        for i in range(count):
            k = np.clip((i + rng.uniform(-0.3, 0.3)) / (count - 1), 0, 1)
            pts = np.array([(0.2 + 1.7 * k, -6.95 + 0.1 * k, 0.15), (0.35 + 2.5 * k, -7.25 - 0.1 * k, 1.0), (0.55 + 3.5 * k ** 0.9, -8.5 - 0.35 * k, 0.95),
                            (0.65 + 4.3 * k ** 0.85, -9.55 - 1.9 * k ** 1.6 - down * k, 0.35)])
            pts[1:, :2] += rng.uniform(-0.16, 0.16, (3, 2))
            line_ = []
            for x, y, off in pts:
                q = face.front(w * x, y)
                q[2] = min(q[2], -10.1 + 0.115 * x * x) - off * out * 0.8
                line_.append(q)
            colour = 'hair'
            if side == 'l':
                colour = str(rng.choice(['paper_yellow', 'wool_cream', 'hair'], p=[0.42, 0.40, 0.18] if k < 0.62 else [0.05, 0.3, 0.65]))
            elif k < 0.2:
                colour = 'wool_cream'
            parts.append(yarn(line_, r * rng.uniform(0.85, 1.1), (0.7, 0.16), 4, 5).material('hair', colour))
    return join(parts).wear(0, 0.45)


def brow(side: str, face: Face, rng):
    """A hedge. Stray threads stick out over the socket."""
    w, up = WAY[side], (0.2 if side == 'r' else 0.0)
    parts = []
    for i in range(12):
        k = i / 11
        x = 0.9 + 5.3 * k
        y = 2.35 + up + 0.55 * np.sin(k * 2.6) - 0.9 * k * k + rng.uniform(-0.2, 0.25)
        a = face.front(w * x, y, 0.05)
        way = np.array([w * (0.55 + 1.0 * k), 0.95 * (1 - k * 1.25) + rng.uniform(-0.25, 0.3), -0.55 + rng.uniform(-0.25, 0.1)])
        b = a + way * rng.uniform(0.75, 1.0)
        # The outermost ones lie back along the temple, or they'd stand out like horns from the side.
        c = a + way * rng.uniform(1.6, 2.1) * (1 - 0.22 * k * k) + np.array([w * 0.25 * (1 - 1.4 * k * k), -0.35 - 0.4 * k, 0.5 + 0.6 * k * k])
        thread = yarn([a, b, c], rng.uniform(0.27, 0.36), (0.85, 0.15), 4, 4)
        parts.append(thread.material('hair', 'hair' if rng.random() < 0.75 else 'hair_grey').wear(0, 0.4))
    return join(parts)


def hair(face: Face, rng):
    """White wool that the cap lets out: in front of the ears, behind them and round the nape."""
    parts = []
    for w in (1, -1):
        for coat in (0, 1):
            for i in range(4):                                                       # sideburns
                root = np.array([w * 9, 4.9 - 0.9 * coat - 0.15 * i, -4.0 + 1.1 * i])
                parts.append(_lock(face, root, np.array([0, -1.0, -0.12 + rng.uniform(-0.15, 0.15)]), rng.uniform(2.3, 3.2) + 0.5 * coat, 0.42, rng))
            for i in range(11):                                                      # behind the ear, round the back
                a = np.radians(66 + 114 * (i + 0.5 * coat + rng.uniform(-0.3, 0.3)) / 10.5)
                root = np.array([w * 9 * np.sin(a), 4.0 - 1.9 * coat - 1.8 * (1 - np.sin(a)) + rng.uniform(-0.4, 0.4), 1.6 - 9.6 * np.cos(a)])
                parts.append(_lock(face, root, np.array([-w * 0.35 * np.cos(a) + rng.uniform(-0.2, 0.2), -1.0, 0.15]), rng.uniform(2.4, 4.6), 0.66, rng))
    return join(parts).wear(0, 0.4)


def _lock(face, root, way, long, r, rng):
    a = face.on(root, 0.1)
    b = face.on(a + way * long * 0.5, 0.35 + rng.uniform(0, 0.25))
    c = face.on(a + way * long, 0.15 + rng.uniform(0, 0.5)) + rng.uniform(-0.4, 0.4, 3)
    thread = yarn([a, b, c], r * rng.uniform(0.7, 1.2), (0.8, 0.12), 3, 4)
    return thread.material('hair', 'hair' if rng.random() < 0.7 else str(rng.choice(['hair_grey', 'chalk'])))


# --- the cap --------------------------------------------------------------------------------------------

def cap():
    """Thirty winters old. The brim is dark where his thumb takes it."""
    c = lump(0.012, ('felt', 'felt_brown'))
    c.add(roomy(egg((0, 8.4, 1.6), (9.2, 4.9, 10.6), (-6, 0, 0))), r=0.02)
    c.add(egg((0.3, 6.9, 5.2), (8.9, 4.9, 7.0)), egg((0, 7.1, -5.4), (7.9, 3.4, 5.0), (-16, 0, 0)), r=0.02)
    c.add(egg((-3.4, 8.4, 1.0), (6.6, 3.6, 8.0), (0, 0, 14)), r=0.02)                # it has slipped to his left
    band = bead([(8.0, 4.7, -2.5), (6.2, 5.3, -7.4), (0, 5.6, -9.2), (-6.2, 5.3, -7.4), (-8.0, 4.7, -2.5), (-8.0, 3.9, 4.0), (-5.2, 2.9, 9.4),
                 (0, 2.6, 10.6), (5.2, 2.9, 9.4), (8.0, 3.9, 4.0)], 0.8, True)
    c.add(egg((0, 5.4, 0.8), (8.3, 2.8, 10.0), (8.6, 0, 0)), r=0.02)
    c.cut(egg((0, 0, 0), (60, 10, 60), (8.6, 0, 0)).move(0, -0.060, 0), r=0.007)
    c.add(band, r=0.005)
    for w, k in ((1, 0.0), (-1, 0.5)):
        # the two seams, and the folds that start at the brim and die on the crown
        stroke(c, [(w * 3.0, 7.0, -9.9), (w * 3.0, 9.6, -9.0), (w * 4.5, 11.8, -4.0), (w * 4.8, 12.7, 1.0), (w * 4.5, 13.0, 5.0),
                   (w * 3.2, 11.6, 10.5), (w * 2.6, 7.0, 12.6)], 0.20, 1.3, (0.05, 0.05), bank=0.5, soft=True)
        stroke(c, [(w * 5.6, 5.8, -8.0), (w * 7.0, 7.6 + k, -5.0), (w * 7.2, 10.0 + k, -1.0)], 0.9, 2.8, (0.05, 0.6), bank=0.4, soft=True)
        stroke(c, [(w * 7.8, 5.4, -4.6), (w * 8.8, 7.4, -1.8), (w * 8.2, 9.8 + k, 2.2)], 1.0, 3.0, (0.05, 0.6), bank=0.4, soft=True)
        stroke(c, [(w * 8.6, 4.9, 0.6), (w * 9.4, 6.8 + k, 3.0), (w * 8.2, 9.2, 6.2)], 0.9, 3.0, (0.05, 0.6), bank=0.4, soft=True)
        stroke(c, [(w * 7.4, 4.4, 6.4), (w * 7.8, 6.6, 8.2), (w * 5.6, 9.2, 9.6)], 0.8, 2.8, (0.05, 0.6), bank=0.4, soft=True)
    stroke(c, [(-7.6, 10.8, 5.0), (-3.0, 13.0, 6.6), (3.5, 13.0, 7.2), (7.4, 10.5, 5.0)], 0.45, 4.6, (0.3, 0.3), bank=0.2, soft=True)
    crown = healed(c.shape(1050, detail=0.0024, uneven=0.0005, seed=4))
    knob = lathe([(0.013, 0), (0.0125, 0.006), (0.007, 0.0095), (0, 0.0098)], 0, 8).smooth(80).material('felt', 'felt_brown').move(0, 0.1315, 0.008)
    whole = join(crown, brim(), knob).wear(0.2, 0.6)
    return whole


def brim(rows=3, across=16):
    """Short and stiff, bent by the same hand every morning."""
    top, low = [], []
    for j in range(rows + 1):
        t = j / rows
        for sheet, off in ((top, 0.26), (low, -0.26)):
            row = []
            for d in np.radians(np.linspace(-70, 70, across + 1)):
                e = np.cos(d * 90 / 76) ** 0.75
                reach = 4.3 * e * t - 1.8 * (1 - t)
                x, z = (8.3 + reach) * np.sin(d) * 0.96, -(8.9 + reach) * np.cos(d)
                y = 5.5 - 0.75 * t * e - 1.9 * (abs(x) / 8.4) ** 2.4 + 0.12 * np.sin(x * 0.9 + 1)
                row.append((x, y + off * (0.35 if j == rows else 1.0), z))
            sheet.append(row)
    loop = np.concatenate([np.array(top), np.array(low)[::-1]])
    return Shape.grid(loop[::-1] * CM, True, False).smooth(75).material('felt', 'felt_brown')
