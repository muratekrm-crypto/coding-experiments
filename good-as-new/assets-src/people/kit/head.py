"""Heads: clay on wire. Centimetres of its own (a frame says how big it gets); the eyes at y = 0, the
face towards -Z, his right at +X.

The mouth is a piece that is swapped, as in a puppet film. Both it and the hole for it end in the same
ring of points on the same skin, so there is no seam to hide: `Head.skin` leaves the hole, `Head.mouth`
fills it, and near the ring every mouth is still the face it belongs to.
"""
from dataclasses import dataclass

import numpy as np

from hands.sculpt import CM, dabs, egg, healed, limb, melted, onto, pick, swell, tint, without_crumbs, yarn
from lib import Shape, Solid, join, lathe, style
from lib.cast import _skin, _slope
from lib.curves import rounded
from lib.ops import simplify
from lib.shape import unit
from lib.solids import tidy
from people.kit.clay import Clay, bead, clay, stroke
from people.kit.frame import ATLAS, SIDES, ease, hold
from people.kit.stock import kept

MOUTHS = ('closed', 'small', 'open', 'wide', 'round', 'smile', 'half', 'pressed', 'teeth', 'ciyk', 'tucked')
# What clay skin says about itself in the channel for oil, which it never has: the game makes colours of it
# (`puppet-skin.ts`), and between two points they go softly over into each other.
BEARD, FLUSH, BETWEEN, LIP = 0.2, 0.5, 0.75, 1.0


@dataclass(frozen=True)
class Face:
    """The numbers of a face. Pairs are (his right, his left): nobody has two equal halves."""
    skull: tuple = (7.4, 8.4, 9.4)         # half width, height and depth of the cranium
    long: float = 0.0                      # cm that the lower half is longer than usual
    jaw: float = 5.3                       # half its width at the corners
    chin: tuple = (2.4, 1.9, 2.0)
    chin_at: tuple = (0.25, 0.0, 0.0)      # moved from the usual place: right, up, back
    cheekbone: float = 1.0
    cheeks: tuple = (0.0, 0.1)             # full above zero, hollow below
    ridge: tuple = (1.0, 0.9)              # the bone above the eyes
    brow_high: tuple = (0.35, -0.1)        # how high it sits
    tilt: tuple = (0.0, 0.0)               # its inner end higher (worried) or lower (cross), cm
    # nose
    nose: float = 1.0                      # its size
    nose_long: float = 0.0                 # cm
    nose_wide: float = 1.0                 # a blade at 0.6, somebody who has boxed at 1.6
    hump: float = 0.6                      # below zero the bridge is hollow
    tip: float = 1.0
    droop: float = 0.3                     # the tip hangs, or looks up below zero
    wings: tuple = (1.0, 1.1)
    bent: float = 0.25                     # cm to his left
    # eyes
    eye: float = 1.8                       # radius of the ball
    eyes: tuple = ((3.5, 0.0, -6.7), (-3.45, -0.14, -6.72))
    open: tuple = (21.0, 17.0)             # degrees from where he looks up to the lid
    below: tuple = (-23.0, -22.0)          # and down to the lower one
    slant: float = 6.0                     # outer corners lower, degrees
    bags: tuple = (0.5, 0.6)
    hoods: tuple = (0.7, 0.8)
    iris: tuple = ('walnut', 'oak')
    ring: str = 'black'                    # round the iris; pale in old eyes
    lash: str | None = None                # lashes one can see from a table away, and what colour; others have a thin line
    # ears
    ear: tuple = (0.85, 0.88)
    ear_out: tuple = (26.0, 32.0)
    lobe: float = 1.0
    # what years do
    age: float = 45                        # how smooth the clay is: soft thumbs at 18, every crease at 70
    folds: float = 0.6                     # from nose to mouth
    crow: float = 0.3
    forehead: float = 0.4
    frown: float = 0.3
    jowl: float = 0.2
    thumbs: float = 0.12
    # mouth
    lips: float = 0.8                      # how full
    lip: str | None = None                 # as red as the skin makes them (`puppet-skin.ts`), or a colour: painted
    red: float = 0.32                      # how much redder than the skin; 0.5 is a girl of eighteen, not lipstick
    flush: float = 1.0                     # nose, ears, cheeks: wind, tea and years
    wide: float = 1.0
    teeth: tuple = ('cream', None)         # colour, and which one is missing, 0 to 5 of the six in the middle
    corner: tuple = (0.0, 0.1)             # they hang below zero
    lip_high: float = 0.0                  # the mouth nearer to the nose, or to the chin below zero, cm
    bite: float = 0.0                      # the lower lip before the upper one, or behind it, cm
    # colour
    shade: str | None = None               # a shaven beard
    neck: tuple = (4.3, 4.9)
    cords: float = 0.6                     # what a neck is made of: two tendons from the ears to the collar, and the throat between
    seed: int = 1


# What a mouth does: half width, corners up (right, left), open above and below the line, how `square` the hole is (2
# an almond, 5 a letter box), how far the lips push out, how full they are, which teeth show, and how far it is moved
# to his left. `keeps`: how much is left of the corners he always has; round a hole as small as an egg they would make
# a beak of it. Where teeth are clenched the corners go back to the cheeks: a hole with teeth in it is a scream.
SHAPES = {
    'closed': dict(w=2.9),
    'small': dict(w=2.3, up=0.30, down=0.55, lips=0.95),
    'open': dict(w=2.55, up=0.70, down=1.45, lips=0.9, top=0.75),
    'wide': dict(w=3.9, corner=(0.55, 0.65), up=0.55, down=0.90, square=2.8, lips=0.7, top=0.8),
    'round': dict(w=1.35, up=0.85, down=0.95, push=0.75, lips=1.15, keeps=0.15),
    'smile': dict(w=4.05, corner=(1.35, 1.5), lips=0.62),
    'half': dict(w=3.4, corner=(-0.1, 1.6), lips=0.7, aside=0.35),
    'pressed': dict(w=2.8, corner=(-0.35, -0.25), lips=0.35, push=-0.12),
    'teeth': dict(w=4.0, corner=(-0.05, -0.25), up=0.70, down=0.72, square=5, lips=0.55, top=1.0, low=1.0),
    'ciyk': dict(w=4.4, corner=(0.45, 0.80), up=0.46, down=0.46, square=4, lips=0.42, push=-0.12, top=0.75, low=0.75),
    'tucked': dict(w=2.7, corner=(-0.05, 0.55), lips=0.85, aside=-0.2, tuck=1),    # listening: one corner drawn in
}
LINE = -9.35                                                      # the height of the mouth
PLUG = np.array([(-3.0, -12.0), (0.0, -12.35), (3.0, -12.0), (4.7, -10.9), (5.15, -9.2), (4.75, -7.7), (3.3, -7.0), (1.5, -7.05), (0, -7.15), (-1.5, -7.05),
                 (-3.3, -7.0), (-4.75, -7.7), (-5.15, -9.2), (-4.7, -10.9)])
SOFT_EDGE = 0.13                                                  # cm over which a lip goes over into the skin
SOFT = 0.75                                                       # cm from the ring to where a mouth is all itself
RING = 34                                                         # points


class Head:
    own: dict = {}                                                # what a mouth of his does differently: SHAPES, by name
    tapers = 0.0                                                  # 0 to 1: a jaw that is wide but turns away early, see below

    def __init__(self, face: Face, nape=(0, -13.5, 5.8), tris=2700, mouth_tris=340, detail=0.0018):
        """`nape` is where the neck ends, in the head's own cm."""
        self.face, self.nape, self.tris, self.detail = face, np.asarray(nape, float), tris, detail
        self.mouth_tris = mouth_tris
        self.numbers = (face, self.nape, tris, mouth_tris, detail)
        self.eyes = {s: np.array(face.eyes[i], float) for i, s in enumerate(SIDES)}
        # Narrow faces have less room for it: beside a chin the skin turns away, and no two pieces meet well there.
        narrow = np.clip((5.8 - face.jaw) / 1.3 + self.tapers, 0, 1 + self.tapers) * np.clip((-8.6 - PLUG[:, 1]) / 2.4, 0, 1)
        wide = np.clip((face.jaw + 0.6) / 6.0, 0.82, 1.12) * (1 - 0.20 * narrow)
        # Under a long nose the mouth makes room.
        self.line = min(self.low(LINE) + face.lip_high, self.under_nose - 1.7)
        plug = PLUG * np.stack([wide, np.ones(len(PLUG))], 1) + [0, self.line - LINE]
        # The upper edge stays under the nose: across it, there would be two edges one behind the other.
        plug[:, 1] = np.where(plug[:, 1] > -8.0, np.minimum(plug[:, 1], self.under_nose - 0.35), plug[:, 1])
        self.outline = _round(plug, 0.9)
        self.base = self._skull()
        self.whole = self.base._value
        self.ring = self._ring()

    # --- the solid ---------------------------------------------------------------------------------------

    def low(self, y: float) -> float:
        """A height in the lower half of a face, which may be longer or shorter than usual."""
        return y - self.face.long * np.clip((-1.5 - y) / 11.0, 0, 1.2)

    def _skull(self) -> Clay:
        f, low = self.face, self.low
        a, tall, c = f.skull
        h = clay(0.010, ('clay', 'skin'))
        h.add(egg((0, 4.3, 1.4), (a, tall, c)), r=0.02)
        h.add(egg((0.05, low(-3.5), -2.2), (f.jaw + 0.9, 9.6 + f.long * 0.5, 6.5)), r=0.02)
        n0, n1 = f.neck
        start = np.array([0, low(-5.5), 2.0])
        h.add(limb(start, self.nape + (self.nape - start) * 0.9, n0, n1), r=0.02)
        self._cords(h, start, n0, n1)
        chin = np.array([0, low(-13.0), -7.7]) + f.chin_at
        for w, i in ((1, 0), (-1, 1)):
            h.add(limb((w * f.jaw, low(-5.6) - 0.15 * i, 0.1), chin + [w * 1.3, 0.5, 0.6], 2.0, 1.9), r=0.02)
        h.add(egg((0.0, low(-8.4), -6.9), (3.9, 3.3, 2.9)), r=0.014)
        for w, i in ((1, 0), (-1, 1)):
            k = f.cheekbone
            h.add(egg((w * 5.1, -2.9 - 0.2 * i, -5.5), (2.2, 1.45 * k + 0.1, 2.3 + 0.2 * k), (0, w * 38, w * 14)), r=0.014)
        h.add(egg(chin, f.chin), r=0.012)
        h.add(egg((0, -2.6, -8.2), (2.0, 4.0, 1.8)), r=0.012)
        for w, i in ((1, 0), (-1, 1)):
            y, r = f.brow_high[i], f.ridge[i]
            h.add(bead([(w * 0.8, 1.6 + y * 0.3 + f.tilt[i] * 0.8, -8.5), (w * 3.1, 2.6 + y + f.tilt[i] * 0.2, -8.4), (w * 5.6, 2.1 + y, -6.5), (w * 6.4, 0.7 + y, -4.0)],
                       [0.8 * r, 1.05 * r, 0.95 * r, 0.8 * r]), r=0.010)
        self._hollows(h)
        self._nose(h)
        self._sockets(h)
        for i, (s, w) in enumerate(SIDES.items()):
            h.add(self.ear(s), r=0.006)
        self._lines(h)
        return h

    def _cords(self, h, start, n0: float, n1: float) -> None:
        """A neck that is only a tube is made of rubber as soon as he looks up."""
        f = self.face
        if f.cords <= 0:
            return
        way = self.nape - start
        side = np.array([1.0, 0, 0])
        front = unit(np.cross(way, side)) * (1 if np.cross(way, side)[2] < 0 else -1)
        def at(t, deg, off):
            a = np.radians(deg)
            return start + way * t + (front * np.cos(a) + side * np.sin(a)) * (n0 + (n1 - n0) * t / 1.9 + off)
        for w in (1, -1):
            r = (0.50 + 0.22 * f.cords) * np.array([0.9, 1.0, 1.0, 0.9, 0.8])
            h.add(bead([at(t, w * deg, -r[0] + 0.10 + 0.42 * f.cords) for t, deg in ((-0.05, 88), (0.30, 68), (0.62, 48), (0.95, 30), (1.35, 17))], r), r=0.006)
            swell(h, at(0.70, w * 24, 0.1), (1.5, 3.4, 1.8), -0.45 * f.cords)
        # The throat: two rings and a notch, where a voice comes from.
        h.add(egg(at(0.50, 0, -0.75 + 0.35 * f.cords), (0.95, 1.05, 0.9)), r=0.008)
        swell(h, at(1.22, 0, 0.0), (1.2, 1.5, 1.6), -0.55 * f.cords)

    def _hollows(self, h) -> None:
        f, low = self.face, self.low
        for w, i in ((1, 0), (-1, 1)):
            full = f.cheeks[i]
            if full >= 0:
                swell(h, (w * 4.8, low(-6.4), -6.8), (3.4, 3.8, 3.6), 0.25 + full * 1.5)
                swell(h, (w * 6.4, low(-8.4), -4.2), (2.8, 3.8, 3.8), full * 1.2)
            else:
                swell(h, (w * 6.2, low(-7.6), -5.4), (2.8, 4.0, 3.6), full * 1.5)
            swell(h, (w * 7.6, 3.4, -4.2), (2.6, 3.0, 3.2), -0.55)
            swell(h, (w * 3.2, -1.2, -9.4), (2.6, 2.2, 2.6), -0.6)

    @property
    def under_nose(self) -> float:
        """How low the nose comes."""
        f = self.face
        return min(-5.1 - f.nose_long - 0.55 * f.droop - 1.35 * f.nose * f.tip, -5.15 - f.nose_long - f.nose * max(f.wings))

    def _nose(self, h) -> None:
        f = self.face
        k, y1 = f.nose, -4.6 - f.nose_long
        x = lambda t: -f.bent * t * t
        down, out = -0.55 * f.droop, 0.55 * k
        thin = 0.45 + 0.55 * f.nose_wide
        h.add(bead([(0, 1.2, -8.1), (x(0.35), -0.7, -9.3 - 0.3 * f.hump), (x(0.7), y1 * 0.5, -10.0 - out - 0.35 * f.hump), (x(1), y1 + 0.2, -10.9 - out)],
                   np.array([0.85, 0.95 * k, 1.05 * k, 1.2 * k]) * thin), r=0.009)
        if f.hump > 0.2:
            h.add(egg((x(0.4), -1.3, -9.7 - 0.45 * f.hump), (0.85 * k * thin, 1.2, 0.8)), r=0.008)
        tip = np.array([x(1.1), y1 - 0.5 + down, -11.1 - out])
        h.add(egg(tip, np.array([1.5 * f.nose_wide, 1.35, 1.45]) * k * f.tip), r=0.008)
        for w, i in ((1, 0), (-1, 1)):
            r = f.wings[i] * k
            h.add(egg((x(0.9) + w * 1.5 * k * (0.3 + 0.7 * f.nose_wide), y1 - 0.55, -9.7 - out * 0.7), np.array([0.95, 1.0, 1.45]) * r, (0, w * 16, 0)), r=0.004)
        self.holes = [egg((x(1) + w * 0.72 * k * (0.35 + 0.65 * f.nose_wide), y1 - 1.55 + down * 0.5, -10.35 - out * 0.8), np.array([0.45 * (0.5 + 0.5 * f.nose_wide), 0.7, 0.75]) * k, (0, w * 24, 0)) for w in (1, -1)]
        h.cut(*self.holes, r=0.002)

    def _sockets(self, h) -> None:
        f, e = self.face, self.face.eye / 1.72
        for i, (s, w) in enumerate(SIDES.items()):
            c, hood, bag = self.eyes[s], f.hoods[i], f.bags[i]
            put = lambda pts: [c + np.array([w * x, y, z]) * [e, e, 1] for x, y, z in pts]
            up = (f.open[i] - 14) / 30.0
            h.add(bead(put([(-1.9, 0.5, -1.0), (-0.9, 1.65 + up, -1.40), (0.7, 1.85 + up, -1.35), (2.1, 1.0 + up * 0.7, -0.75), (2.7, -0.35, 0.2)]),
                       np.array([0.3, 0.5, 0.62, 0.62, 0.45]) * (0.55 + 0.6 * hood)), r=0.006)
            h.add(bead(put([(-1.9, -0.9, -1.25), (-0.8, -1.90, -1.40), (0.6, -2.10, -1.30), (1.8, -1.6, -0.85), (2.5, -0.7, -0.1)]),
                       np.array([0.35, 0.5, 0.62, 0.58, 0.4]) * (0.6 + 0.6 * bag)), r=0.006)
            h.add(egg(c + np.array([w * 2.2 * e, 0.1, 1.0]), (0.95, 2.1, 1.7), (0, -w * 20, 0)), r=0.010)
            # The lower lid is the end of the cheek, laid round the ball: it comes up to the wet edge (`lids`), and what
            # one sees below that is a fold and not the rest of a ball.
            h.add(bead(put([(-1.85, -0.35, -0.95), (-1.0, -1.18, -1.52), (0.35, -1.42, -1.55), (1.55, -1.08, -1.12), (2.25, -0.35, -0.35)]),
                       np.array([0.26, 0.40, 0.44, 0.40, 0.28]) * (0.94 + 0.10 * bag)), r=0.004)
            # Skin and lids nearly touch: a black gap round an eye is a hole in a mask.
            low, high = np.sin(np.radians(f.below[i] - 5.0)) * (f.eye + 0.25), 0.02 + 0.25 * up + (1.22 + 0.20 * up) * e
            h.cut(egg(c, f.eye + 0.25), egg(c + np.array([0, (low + high) / 2, -1.7]), (1.80 * e, (high - low) / 2, 1.6), (0, 0, -w * (f.slant + 2))), r=0.0016)

    def ear(self, side: str) -> Solid:
        """The right one, or its other half."""
        i = list(SIDES).index(side)
        k, out = self.face.ear[i], self.face.ear_out[i]
        e = [egg((0.35, 0.9, 2.2), (0.55, 4.9, 2.9), (-8, 0, 0)), egg((0.75, 3.3, 3.3), (0.5, 2.5, 1.9), (-8, 0, 0)), egg((0.35, -3.0 - 0.9 * self.face.lobe, 1.5), (0.8, 1.2 + 0.8 * self.face.lobe, 0.6 + 0.9 * self.face.lobe), (12, 0, 0))]
        helix = bead([(0.35, 0.3, 1.2), (0.75, 0.9, 0.0), (0.95, 2.8, -0.75), (1.1, 4.9, 0.1), (1.25, 5.95, 2.0), (1.35, 5.2, 4.2), (1.35, 3.0, 5.2),
                      (1.1, 0.4, 4.9), (0.85, -1.9, 3.7), (0.7, -3.4, 2.6)], [0.3, 0.5, 0.62, 0.66, 0.7, 0.72, 0.66, 0.55, 0.45, 0.3])
        inner = bead([(0.9, 3.9, 1.2), (1.25, 2.9, 2.3), (1.4, 1.2, 3.0), (1.3, -0.6, 2.8), (0.95, -2.0, 2.0)], [0.35, 0.5, 0.55, 0.55, 0.45])
        tragus, anti = egg((0.75, -0.55, 0.1), (0.6, 0.95, 0.6)), egg((0.85, -2.0, 1.55), (0.55, 0.6, 0.65))
        whole = melted(*e, helix, inner, tragus, anti, r=0.3)
        small = Solid(lambda p: whole.f(p / k) * k, whole.low * k, whole.high * k)
        at = self.face.skull[0] - 1.0
        if side == 'r':
            return small.turn(x=-12, y=out, z=-5).move(at * CM, -0.008, 0.012)
        return small.flip('x').turn(x=-7, y=-out, z=8).move(-(at + 0.05) * CM, -0.005, 0.010)

    def _lines(self, h) -> None:
        f, low = self.face, self.low
        for w, i in ((1, 0), (-1, 1)):
            k = -0.22 * i
            if f.folds > 0:
                d = f.folds
                swell(h, (w * 4.6, low(-5.6) + k, -8.0), (1.9, 2.6, 2.4), 0.5 * d, (0, 0, w * 25))
                stroke(h, [(w * 1.9, low(-4.4) + k, -10.0), (w * 3.1, low(-5.7) + k, -9.6), (w * 4.3, low(-7.4) + k, -8.7), (w * 5.4, low(-9.4) + k, -7.3),
                           (w * 5.3, low(-11.2) + k, -6.8)], 0.85 * d, 2.0, (0.12, 0.45), bank=0.2)
            if f.bags[i] > 0.3:
                stroke(h, [(w * 1.6, -1.4 + k, -8.8), (w * 2.9, -3.1 + k, -8.9), (w * 4.7, -3.0 + k, -8.0), (w * 6.2, -1.6 + k, -6.2)], 0.40 * f.bags[i], 1.0,
                       (0.2, 0.35), bank=0.25)
            if f.crow > 0:
                for out, up in ((7.9, 1.0), (8.2, -0.5), (7.8, -1.9)):
                    stroke(h, [(w * 5.9, -0.45 + up * 0.2 + k, -6.2), (w * 6.9, up * 0.55 - 0.25 + k, -4.9), (w * out, up + k, -2.8)], 0.36 * f.crow, 0.85, (0.2, 0.55), bank=0.25)
            if f.jowl > 0:
                swell(h, (w * 4.6, low(-11.5) + k, -4.6), (2.2, 2.2, 2.6), 0.9 * f.jowl)
            if f.frown > 0:
                stroke(h, [(w * 0.65, 0.8 + k, -9.6), (w * 0.8, 2.2 + k, -9.9), (w * 0.95 + 0.1, 3.5 + k, -9.5)], 0.5 * f.frown, 1.0, (0.25, 0.4), bank=0.2)
        rng = np.random.default_rng(f.seed)
        if f.thumbs > 0:                                         # somebody pressed all this together, and one still sees the thumbs
            marks = np.stack([rng.uniform(-6.5, 6.5, 40), rng.uniform(-13, 6, 40), rng.uniform(-8.5, -5.0, 40)], 1)
            dabs(h, onto(h, marks, 4), 1.35, f.thumbs, f.seed + 11)
            self._held(h, rng)
        if f.forehead > 0:
            for y, d in ((4.6, 0.3), (6.0, 0.34), (7.3, 0.26)):
                a, b = rng.uniform(-0.4, 0.5, 2)
                stroke(h, [(-5.4, y - 1.0 + a, -7.4), (-2.6, y - 0.3, -9.0), (0.0, y - 0.2, -9.2), (2.9, y + b, -8.8), (5.4, y - 0.8 + b, -7.0)], d * f.forehead * 1.3, 1.15,
                       (0.25, 0.2), bank=0.35)
        self.before = len(h.steps)
        self._lips(h, 'closed')

    def _held(self, h, rng) -> None:
        """Where a hand held the head while it was soft: broad shallow dents at the edges of forehead, cheek and jaw, with
        the clay a little higher on one side of them, and one mark of the tool that made the nose."""
        f, low = self.face, self.low
        deep = 0.13 + 1.6 * f.thumbs
        one = 1 if f.seed % 2 else -1                              # no hand presses twice the same
        for at, r, much in (((one * 5.2, 4.6, -7.0), 2.5, 1.0), ((-one * 5.9, 3.2, -6.0), 2.0, 0.8), ((-one * 6.4, low(-4.4), -5.4), 2.4, 1.0),
                            ((one * 6.3, low(-7.6), -4.6), 2.2, 0.75), ((-one * 3.4, low(-12.2), -7.2), 1.8, 0.7), ((one * 1.6, 5.6, -8.8), 1.9, 0.55)):
            at = onto(h, np.array([at]) + rng.uniform(-0.4, 0.4, (1, 3)), 4)[0]
            turn = rng.uniform(-50, 50)
            swell(h, at, (r, r * 0.78, r), -deep * much, (0, 0, turn))
            a = np.radians(turn + 90)
            swell(h, at + np.array([np.cos(a), np.sin(a), 0.1]) * r * 0.85, (r * 0.9, r * 0.45, r * 0.9), deep * much * 0.4, (0, 0, turn))
        stroke(h, [(one * 2.1, low(-1.9), -9.7), (one * 2.7, low(-3.3), -9.5), (one * 3.0, low(-4.8), -9.3)], 0.10 + 0.6 * f.thumbs, 0.55, (0.3, 0.55), bank=0.35)

    # --- mouths ------------------------------------------------------------------------------------------------

    def _front(self, h, points) -> np.ndarray:
        """Places on the skin straight in front of points (x, y), found by feeling the way in from outside."""
        p = np.array([(x, y, -16.0) for x, y in points]) * CM
        for _ in range(40):
            p[:, 2] += np.clip(h._value(p) * 0.8, -0.004, 0.012)
        return p / CM

    def _lips(self, h, kind: str) -> None:
        f, m = self.face, dict(corner=(0, 0), keeps=1.0, square=2.2, up=0.0, down=0.0, push=0.0, lips=1.0, top=0.0, low=0.0, aside=0.0, tuck=None) | SHAPES[kind] | self.own.get(kind, {})
        # They all end on the piece that is swapped, with room for the corner and the cheek it pushes away.
        wide, y0 = min(m['w'] * f.wide, np.abs(self.outline[:, 0]).max() - 0.55), self.line
        full = f.lips * m['lips']
        t = np.linspace(-1, 1, 9)
        x = t * wide - m['aside']
        c = [(m['corner'][i] + f.corner[i] * m['keeps']) for i in (1, 0)]
        lift = np.where(t < 0, c[0], c[1]) * np.abs(t) ** 1.8
        belly = np.clip(1 - np.abs(t) ** m['square'], 0, 1)
        up, down = y0 + lift + m['up'] * belly, y0 + lift - m['down'] * belly
        middle = self._front(h, np.stack([x, y0 + lift], 1))
        gap = m['up'] + m['down'] > 0
        thick = (0.30 + 0.42 * full) * (0.45 + 0.55 * np.clip(1 - np.abs(t) ** 2.5, 0, 1))
        out = -(0.10 + m['push']) * (1 - 0.5 * np.abs(t))
        if gap:                                                   # the hole first, then lips round it
            t2 = np.linspace(-0.93, 0.93, 11)
            at2 = lambda row: np.interp(t2, t, row)
            edge = np.concatenate([np.stack([at2(x), at2(up)], 1), np.stack([at2(x), at2(down)], 1)[::-1]])
            hole = _through_z(edge * CM, -0.16, -0.058)
            h.cut(hole, r=0.0015, material=('clay', 'soot'))
        bow = up + thick * 0.75 - 0.10 * np.exp(-((t * 5) ** 2)) + 0.10 * np.exp(-(((np.abs(t) - 0.28) * 6) ** 2))
        bite = f.bite * belly * 0.5
        upper = np.stack([x, bow, middle[:, 2] + out + bite + (0.10 if gap else 0.27) + 0.45 * (1 - full)], 1)
        lower = np.stack([x * 0.94, down - thick * 0.80, middle[:, 2] + out - bite + 0.22 + 0.45 * (1 - full)], 1)
        paint = f.lip is not None
        fuller = 1.12 + ((0.08 if gap else 0.30) * np.clip(1 - (t / 0.75) ** 2, 0, 1) if paint else 0)      # what is painted has a belly, and there the light is
        # Shut lips are a slope and no shelf: what lies above a shelf is in the dark, and looks like a moustache.
        h.add(bead(upper, thick), r=0.0035 if gap else 0.008)
        h.add(bead(lower, thick * fuller), r=0.0035)
        # Where they are red is drawn on the face with one line round both, whatever the clay does below it.
        fine = np.linspace(-1, 1, 41)
        soft = lambda row: _softly(row, len(fine))
        ends = np.clip(1 - np.abs(fine / 0.91) ** 3.2, 0, 1) ** 0.5 if paint else 1 - np.abs(fine) ** 3.5      # no brush gets into a corner
        line_, high, low = soft(y0 + lift), soft(bow + thick * 0.80), soft(down - thick * 1.60)
        h.mouth = dict(x=soft(x), line=line_, up=line_ + (high - line_) * ends, down=line_ + (low - line_) * ends, front=soft(middle[:, 2]), hole=hole if gap else None)
        if not gap:
            stroke(h, np.stack([x * (1.06 if paint else 1), y0 + lift, middle[:, 2] - 0.2], 1), 0.34 + (0.10 if kind == 'pressed' else 0), 0.62, (0.08, 0.08))
        else:
            back = middle[4, 2] + 1.3
            h.teeth = [(row, x, up if row == 1 else down, back - 0.25, share, wide - 0.35, -m['aside'] * 0.6) for row, share in ((1, m['top']), (-1, m['low'])) if share > 0]
            if m['down'] > 0.7:
                h.add(egg((-m['aside'], down[4] + 0.15, back + 0.9), (1.5, 0.75, 1.5), (-16, 0, 0)), r=0.001, material=('clay', 'lip'))
        for w, i in ((1, 0), (-1, 1)):                             # the corner, and the cheek it pushes away
            k = 8 if w > 0 else 0
            at = np.array([x[k] + w * 0.25, y0 + lift[k], middle[k, 2]])
            rise = m['corner'][i]
            stroke(h, [at + [w * 0.1, 0.45 + 0.3 * max(rise, 0), 0], at + [w * 0.32, 0, 0.1], at + [w * 0.12, -0.6, 0.1]], 0.30 + 0.14 * abs(rise) + (0.35 if m['tuck'] == i else 0) + 0.14 * paint, 0.7, (0.3, 0.3))
        stroke(h, [(-1.9, y0 - 1.75 - m['down'] * 0.6, middle[4, 2]), (0.1, y0 - 1.9 - m['down'] * 0.6, middle[4, 2]), (2.0, y0 - 1.7 - m['down'] * 0.6, middle[4, 2])],
               0.30, 1.4, soft=True)
        if not gap:
            stroke(h, [(0.05, y0 + 2.3, middle[4, 2] - 0.5), (0.0, y0 + 1.4, middle[4, 2] - 0.3)], 0.07, 1.0, (0.3, 0.2), soft=True)

    def _with(self, kind: str):
        """The solid of the face with another mouth, and the lump it was made from."""
        if kind == 'closed':
            return self.whole, self.base
        other = clay(self.base.blend, self.base.material)
        # The strokes of the closed mouth came last: everything before them is the face.
        other.steps = list(self.base.steps[:self.before])
        self._lips(other, kind)
        def f(p):
            k = ease(self._in_plug(p) / (SOFT * CM))
            d, new, old = np.zeros(len(p)), k > 0, k < 1
            d[new] += other._value(p[new]) * k[new]
            d[old] += self.whole(p[old]) * (1 - k[old])
            return d
        return f, other

    def _in_plug(self, p) -> np.ndarray:
        """Metres inside the outline of the mouth piece, seen from the front. Looked up, as it is asked for a million points."""
        if not hasattr(self, 'map'):
            self.corner, n = self.outline.min(0) * CM - 0.03, 260
            self.pitch = (np.ptp(self.outline, 0) * CM + 0.06) / n
            x, y = np.meshgrid(*(self.corner[i] + np.arange(n + 1) * self.pitch[i] for i in (0, 1)), indexing='ij')
            self.map = -_flat(np.stack([x.ravel(), y.ravel()], 1), self.outline * CM).reshape(n + 1, n + 1)
        n = len(self.map) - 1
        q = np.clip((p[:, :2] - self.corner) / self.pitch, 0, n - 1e-6)
        i = q.astype(int)
        s, (a, b) = q - i, i.T
        return ((self.map[a, b] * (1 - s[:, 0]) + self.map[a + 1, b] * s[:, 0]) * (1 - s[:, 1])
                + (self.map[a, b + 1] * (1 - s[:, 0]) + self.map[a + 1, b + 1] * s[:, 0]) * s[:, 1])

    def _ring(self) -> np.ndarray:
        """The points both the face and all its mouths end in, metres."""
        c = np.concatenate([self.outline, self.outline[:1]])
        s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(c, axis=0), axis=1))])
        t = np.arange(RING) / RING * s[-1]
        flat = np.stack([np.interp(t, s, c[:, i]) for i in (0, 1)], 1)
        return self._front(self.base, flat) * CM

    @kept
    def mouth(self, kind: str) -> Shape:
        value, made = self._with(kind)
        grown = 0.45 * CM
        low = np.append(self.outline.min(0) - 0.8, -14.5) * CM
        high = np.append(self.outline.max(0) + 0.8, -4.0) * CM
        def block(p):
            return np.maximum(value(p), np.maximum(-self._in_plug(p) - grown, p[:, 2] + 0.050))
        shape = _skin(block, low, high, self.detail * 0.72)
        shape = simplify(_settled(shape, block, self.detail), min(1, self.mouth_tris * 1.6 / shape.tris))
        shape = pick(shape, shape.face_centres()[:, 2] < -0.0512)                          # not the back of the block
        shape = without_crumbs(self._cut(shape, value, 1), 0.03)
        return join([self._lips_red(shape, made)] + [self._behind_skin(piece) for row in getattr(made, 'teeth', []) for piece in _teeth(*row, *self.face.teeth)])

    def _behind_skin(self, teeth: Shape) -> Shape:
        """A row is straighter than a jaw: beside a wide mouth its roots would come out through the cheek."""
        for _ in range(12):
            teeth.v[:, 2] += np.clip(self.whole(teeth.v) + 0.12 * CM, 0, 0.15 * CM)
        return teeth

    def _lips_red(self, shape: Shape, made: Clay) -> Shape:
        """Cuts the skin along the edge of the lips, a little outside of it and along the line between them."""
        m = made.mouth
        def lips(q):
            """Centimetres inside the lips, seen from the front."""
            at = lambda row: np.interp(q[:, 0], m['x'], row)
            beside = np.maximum(m['x'][0] - q[:, 0], q[:, 0] - m['x'][-1])
            return np.where(beside > 0, -np.maximum(beside, 0.3), np.minimum(at(m['up']) - q[:, 1], q[:, 1] - at(m['down'])))
        def line_(q):
            thin = 0.075 * (1 - np.abs(np.interp(q[:, 0], m['x'], np.linspace(-1, 1, len(m['x'])))) ** 4)
            return np.where(lips(q) > -0.02, thin - np.abs(q[:, 1] - np.interp(q[:, 0], m['x'], m['line'])), -1.0)
        def deep(q):
            return np.minimum(-m['hole'].f(q * CM) / CM + 0.05, q[:, 2] - np.interp(q[:, 0], m['x'], m['front']) - 0.55)
        for field in (lambda q: lips(q) - 0.04, lambda q: lips(q) + SOFT_EDGE):
            shape = _split(shape, field)
        shape.point.setdefault('dirt', np.zeros(len(shape.v)))
        if m['hole'] is not None:
            shape = _split(shape, deep)
        else:
            # It is thinner than a triangle: first along its middle, or most of it would be missed.
            shape = _split(shape, lambda q: np.where(lips(q) > -0.02, q[:, 1] - np.interp(q[:, 0], m['x'], m['line']), -1.0))
            shape = _split(shape, line_)
        owner = made._value(shape.face_centres(), True)[1]
        out = self._coloured(shape, made, owner)
        c = shape.face_centres() / CM
        if m['hole'] is not None:
            skin = np.isin(owner, self._skins(made)) | np.isin(owner, [i for i, (_, _, _, one) in enumerate(made.steps) if one == ('clay', 'soot')])
            out.material('clay', 'skin', where=lambda *_: skin)
            out.material('clay', 'soot', where=lambda *_: skin & (deep(c) > 0))
        if self.face.lip is not None:
            out.material('clay', self.face.lip, 0.55, where=lambda *_: (lips(c) > 0.04) & (out.surface == style.surface('clay', 'skin')))
        p = shape.v / CM
        out.point['wet'] = np.where(lips(p) > 0, LIP, out.point['wet'])
        # Dirt and shadow would gather in the hollow above the lips, and give a girl a moustache.
        around = ease((lips(p) + 1.9) / 1.0) * (p[:, 2] < np.interp(p[:, 0], m['x'], m['front']) + 0.5)
        out.point['auto_dirt'] *= 1 - around
        out.point['dirt'] = np.where(around > 0, np.minimum(out.point['dirt'], 0.03), out.point['dirt'])
        out.point['open'] = 1 + 0.5 * around                     # times what the build finds
        if m['hole'] is None:                                    # darkest in the middle, and gone where it was cut
            out.point['wet'] = np.where(line_(p) > 0.02, BETWEEN, out.point['wet'])
        return out

    @staticmethod
    def _skins(made: Clay) -> list[int]:
        """The steps that are skin, not teeth, tongue or the dark behind them."""
        return [-1] + [i for i, (_, _, _, m) in enumerate(made.steps) if m is None]

    @kept
    def skin(self) -> Shape:
        """Everything but the mouth."""
        low, high = self.base.bounds
        def block(p):
            return np.maximum(self.whole(p), np.minimum(self._in_plug(p) - 0.5 * CM, -0.052 - p[:, 2]))
        d = self.detail
        shape = _skin(block, low - d * 2.5, high + d * 2.5, d)
        shape = simplify(shape, self.tris / shape.tris)
        shape = _settled(shape, block, d)
        shape = self._cut(shape, self.whole, -1)
        c = shape.face_centres()
        shape = pick(shape, ~((self._in_plug(c) > 0.003) & (np.abs(c[:, 2] + 0.052) < 0.0015)))      # nor what lies behind the mouth
        # The end of the neck is in the collar: cut straight, and behind along the collar, or it would lie on his back.
        for at, way in ((self.nape - [0, 7.0, 0], np.array([0, 1.0, 0])), (self.nape - [0, 4.6, 0], unit(ATLAS - self.nape))):
            high = lambda: (shape.v / CM - at) @ way
            inside = np.maximum.reduceat(high()[shape.corners], shape.starts) > 0
            shape = without_crumbs(pick(shape, inside), 0.02)
            shape.v += np.maximum(-high(), 0)[:, None] * way * CM
        owner = self.base._value(shape.face_centres(), True)[1]
        return self._coloured(shape, self.base, owner)

    def _cut(self, shape: Shape, value, side: int) -> Shape:
        """Cuts along the outline of the mouth, keeps the inside (1) or the outside (-1), and lets it end in the ring."""
        front = lambda p: p[:, 2] < -5.3
        shape.project(seed=self.face.seed)
        shape.surface[:] = 0
        halved = tint(shape, lambda q: np.where(front(q), self._in_plug(q * CM) / CM * side, -1.0 if side > 0 else 1.0), 'clay', 'skin')
        halved.surface = halved.surface.copy()
        c = halved.face_centres()
        inside = np.where(front(c / CM), self._in_plug(c) * side, -1.0 if side > 0 else 1.0) > 0
        piece = _onto_ring(pick(halved, inside), self.ring)
        piece.hint = _slope(value, piece.v, self.detail * 0.8)
        far = np.linalg.norm(piece.hint, axis=1) < 0.5
        piece.hint[far] = 0
        return healed_inside(piece, self.ring)

    def _coloured(self, shape: Shape, made: Clay, owner) -> Shape:
        f = self.face
        shape.crease[:] = 80
        shape.material('clay', 'skin')
        for i, (_, _, _, m) in enumerate(made.steps):
            if m is not None and (owner == i).any():
                shape.material(*m, where=lambda c, n, i=i: owner == i)
        p = shape.v / CM
        shade = np.zeros(len(p))
        for w in (1, -1):
            for at, r, d in (((w * 3.4, -0.4, -7.0), (3.1, 2.9, 3.2), 0.03), ((w * 2.0, -2.4, -9.0), (1.5, 3.0, 2.4), 0.015),
                             ((w * 6.2, -7.4, -5.6), (3.4, 4.8, 3.8), 0.015)):
                shade = np.maximum(shade, d * np.clip(1 - (((p - at) / np.array(r)) ** 2).sum(1), 0, 1))
        tone = flushed(self._flushed(p))
        if f.shade:                                              # yesterday's beard
            y = np.array([self.low(v) for v in p[:, 1]]) - p[:, 1]
            beard = ease((-5.6 + y - p[:, 1]) / 2.2) * ease((-1.5 - p[:, 2]) / 2.5) * ease((p[:, 1] + 17) / 2)
            shade = np.maximum(shade, 0.03 * beard)
            tone = np.where((beard > 0.5) & (tone == 0), BEARD, tone)
        shape.point['wet'] = np.maximum(shape.point.get('wet', np.zeros(len(p))), tone)
        shape.point['dirt'] = np.maximum(shape.point['dirt'], shade)
        shape.point['auto_bare'][:] = 0
        shape.point['auto_dirt'][:] = 0.05                          # shade on skin is blood that shines through, not dust
        return shape

    def _flushed(self, p) -> np.ndarray:
        """Where blood is near the skin, 0 to 1: the tip of the nose, ears, cheeks."""
        f = self.face
        nose = np.array([-f.bent, -5.0 - f.nose_long - 0.5 * f.droop, -11.0 - 0.5 * f.nose])
        out = 1.15 * _near(p, nose, np.array([2.7, 2.3, 3.2]) * (0.5 + 0.5 * f.nose * f.tip))
        for w, i in ((1, 0), (-1, 1)):
            k = f.ear[i]
            out = np.maximum(out, 1.1 * _near(p, (w * (f.skull[0] + 1.2), 3.6 * k, 3.2), (3.2, 4.4 * k, 4.2)))
            out = np.maximum(out, 1.0 * _near(p, (w * (f.skull[0] + 0.3), -4.0 * k, 2.4), (2.6, 2.6 * k, 3.0)))
            out = np.maximum(out, 0.85 * _near(p, (w * 5.0, self.low(-4.6) - 0.3 * i, -7.4), (3.0, 2.3, 3.6)))
        out *= f.flush
        for s, w in SIDES.items():                               # and round the eyes it is thin
            c = self.eyes[s]
            d = np.linalg.norm((p - c) / np.array([1.0, 0.9, 1.6]), axis=1) / f.eye
            out = np.maximum(out, 0.55 * ease((1.85 - d) / 0.6) * ease((d - 0.9) / 0.2))
            out = np.maximum(out, 0.62 * np.clip(1 - np.linalg.norm((p - c - [-w * 2.1, -0.5, -1.1]) / [0.9, 0.9, 1.5], axis=1), 0, 1) ** 0.5)
        return np.clip(out, 0, 1)

    # --- what follows which bone ------------------------------------------------------------------------------------

    def weigh(self, shape: Shape) -> Shape:
        """`shape` still in the head's own cm. The skin round the eyes goes along with the brows, the lower lip
        with the jaw, and a smile pushes the cheek up."""
        p = shape.v / CM
        way = self.nape - ATLAS
        t = (p - ATLAS) @ way / (way @ way)
        neck = ease((t - 0.20) / 0.62) * ease((p[:, 2] + 6.5) / 4.0)
        chest = neck * ease((t - 0.85) / 0.5)
        angle = np.degrees(np.arctan2(-3.2 - p[:, 1], 0.5 - p[:, 2]))
        edge = self.line
        middle = np.degrees(np.arctan2(-3.2 - edge, 9.6))
        jaw = ease((angle - middle + 5) / 9) * ease((-1.0 - p[:, 2]) / 4) * (1 - neck)
        free = (1 - neck) * (1 - jaw)
        out = {'neck': neck - chest, 'chest': chest, 'jaw': jaw}
        taken = np.zeros(len(p))
        for i, (s, w) in enumerate(SIDES.items()):
            x, y, z = self.eyes[s]
            half = ease(w * p[:, 0] / 2.4 + 0.5)
            brow = _bump(p, (w * 3.2, 3.2, -7.8), (5.0, 3.6, 5.5)) * half
            cheek = 0.85 * _bump(p, (w * 4.5, self.low(-5.2), -6.8), (3.4, 4.0, 4.5)) * half
            out[f'brow_{s}'], out[f'cheek_{s}'] = brow * free, cheek * (1 - brow) * free
            taken = taken + out[f'brow_{s}'] + out[f'cheek_{s}']
        out['head'] = np.clip(1 - neck - jaw - taken, 0, 1)
        for i, (s, w) in enumerate(SIDES.items()):
            mine = self._goes_with_lid(p, i, s, w)
            if mine.any():
                out = {name: share * (1 - mine) for name, share in out.items()}
                out[f'under_{s}'] = mine
        return hold(shape, **out)

    def _goes_with_lid(self, p, i: int, s: str, w: int) -> np.ndarray:
        """How much of the skin below an eye is lifted with the lower lid: all of it at the edge, nothing on the cheek."""
        f, k = self.face, np.radians(self.face.slant) * w
        q = p - self.eyes[s]
        side, up = q[:, 0] * np.cos(k) - q[:, 1] * np.sin(k), q[:, 0] * np.sin(k) + q[:, 1] * np.cos(k)
        below = f.below[i] - 4 - np.degrees(np.arctan2(up, np.hypot(q[:, 2], 0.35 * side)))      # degrees round the ball, from its edge
        far = np.linalg.norm(q, axis=1) - f.eye
        return ease((below + 9) / 6) * (1 - ease((below - 4) / 30)) * ease((1.9 - far) / 1.1) * ease((1.25 - np.abs(side) / f.eye) / 0.5) * (q[:, 2] < 0)

    # --- eyes ----------------------------------------------------------------------------------------------------------

    def eyeball(self, side: str, sides=24) -> Shape:
        """Looks towards -Z round its own middle, already in its place."""
        f = self.face
        e = f.eye
        k = e / 1.72
        edges = [0, 0.40 * k, 0.66 * k, 0.92 * k, 1.04 * k]
        a = np.concatenate([np.arcsin(np.array(edges) / e), np.radians([56, 82, 115, 180])])
        bulge = 0.13 * np.clip(1 - (a / np.arcsin(1.08 * k / e)) ** 2, 0, 1)
        r = (e + bulge) * CM
        shape = lathe(np.stack([np.sin(a) * r, np.cos(a) * r], 1)[::-1], 0, sides, wobble=0).smooth(180)
        off = lambda p: np.degrees(np.arctan2(np.hypot(p[:, 0], p[:, 2]), p[:, 1]))
        at = np.degrees(np.arcsin(np.array(edges[1:]) / e))
        shape.material('porcelain', 'white')
        for limit, colour in ((at[3], f.ring), (at[2], f.iris[0]), (at[1], f.iris[1]), (at[0], 'black')):
            shape.material('porcelain', colour, where=lambda p, n, limit=limit: off(p) < limit)
        shape.aim('-z').wear(0, 0)
        shape.paint('open', lambda p, n: 1 - 0.45 * np.clip((p[:, 1] / CM - 0.2) / 1.2, 0, 1), 'min')
        return shape.move(*(self.eyes[side] * CM))

    @kept
    def lids(self, side: str) -> tuple[Shape, Shape]:
        """The upper and the lower one, as open as this face has them when nothing happens. The lower one is hardly more
        than an edge, and wet: the bag below it is skin."""
        f, w, i = self.face, SIDES[side], list(SIDES).index(side)
        at = self.eyes[side] * CM
        line = 6.0 if f.lash else 4.6
        upper, crease = lid(f.eye, f.open[i], f.open[i] + 95, -f.slant * w, thick=0.25, line=line, fold=0.08 + 0.02 * f.hoods[i])
        lower, _ = lid(f.eye, f.below[i], f.below[i] - 60, 0, thick=0.19)
        upper.point['wet'] = np.where(crease, 0.62, float(flushed(np.array([0.4]))[0]))
        lower.point['wet'] = np.full(len(lower.v), float(flushed(np.array([0.5]))[0]))
        # Shut, an eye is a line and nothing else: a dark thread along the edge, and it is there on everybody.
        row = np.repeat(np.arange(len(upper.counts) // 14), 14)
        upper.material('hair', f.lash or 'bakelite_brown', where=lambda c, n: (row >= 1) & (row <= 3))
        if f.lash:
            upper = join(upper, lashes(f.eye, f.open[i], w, f.lash))
        upper, lower = (one.turn(z=-f.slant * w).move(*at) for one in (upper, lower))
        return upper, lower


# --- small tools ---------------------------------------------------------------------------------------------------

def _teeth(row: int, x, edge, z: float, share: float, wide: float, aside: float, colour: str, missing: int | None) -> list[Shape]:
    """A row that somebody cut out of one piece: notches between them, and a lower edge that is not quite straight.
    `edge` is the lip they stand behind."""
    n, broad = 6 + 2 * int(max(0, wide - 0.3 - 2.15) / 0.86 + 0.5), 0.86
    missing = None if missing is None else missing + (n - 6) // 2
    parts, run = [], []
    def done():
        if run:
            columns = np.array(run)
            q = np.concatenate([columns[:1], columns, columns[-1:]])
            q[[0, -1], 2] += 0.35                                 # round the last one, or it would be thin as paper
            up = np.array([(1.5, 0.12), (0.5, 0.0), (0.10, 0.0), (0.0, 0.10)])
            grid = np.stack([np.stack([q[:, 0], q[:, 1] + row * a, q[:, 2] + b], 1) for a, b in up])
            shape = Shape.grid(grid[::row] * CM)
            if shape.face_normals()[:, 2].mean() > 0:
                shape._turn_inside_out()
            parts.append(shape.smooth(60).material('clay', colour).paint('open', 1.6).wear(0, 0.1))
        run.clear()
    for i in range(n):
        middle = (i - (n - 1) / 2) * broad + aside
        if (row == 1 and i == missing) or abs(middle - aside) > wide - 0.3:
            done()
            continue
        long = 0.72 * share + 0.05 * np.sin(i * 7 + row)
        for off, back, short in ((-0.43, 0.10, 0.10), (-0.33, 0.0, 0.0), (0.0, -0.04, -0.01), (0.33, 0.0, 0.0), (0.43, 0.10, 0.10)):
            q = middle + off
            run.append((q, np.interp(q, x, edge) - row * (long - short), z + back + 0.10 * (q - aside) ** 2))
    done()
    return parts


def _softly(row, n: int) -> np.ndarray:
    """`n` numbers on a curve through those of `row`, instead of on straight lines between them."""
    a = np.concatenate([[2 * row[0] - row[1]], row, [2 * row[-1] - row[-2]]])
    u = np.linspace(0, len(row) - 1, n)
    i = np.minimum(u.astype(int), len(row) - 2)
    s, (p, q, r, w) = u - i, (a[i + k] for k in range(4))
    return q + 0.5 * s * (r - p + s * (2 * p - 5 * q + 4 * r - w + s * (3 * (q - r) + w - p)))


def _split(shape: Shape, field) -> Shape:
    """New points along the line where `field` is zero, and nothing else changed."""
    out = tint(shape, field, 'clay', 'skin')
    mixed = out.surface
    out.surface = np.full(len(mixed), style.surface('clay', 'skin'))
    return out


def flushed(much) -> np.ndarray:
    """From 0 to 1 to what is written down: nothing, or something well above a beard."""
    return np.where(much > 0.25, 0.28 + (FLUSH - 0.28) * much, 0)


def _near(p, at, r) -> np.ndarray:
    return np.clip(1 - (((p - np.asarray(at, float)) / np.asarray(r, float)) ** 2).sum(1), 0, 1)


def _bump(p, at, r) -> np.ndarray:
    return np.clip(1 - (((p - np.array(at)) / np.array(r)) ** 2).sum(1), 0, 1) ** 1.5


def _round(outline, r) -> np.ndarray:
    return rounded(np.asarray(outline, float), r, 3)


def _flat(p, c) -> np.ndarray:
    from lib.cast import _to_outline
    return _to_outline(p, c)


def _through_z(outline, front: float, back: float) -> Solid:
    """An outline drawn on the face, pushed through it from the front to a depth; metres. Narrower inside."""
    c = np.asarray(outline, float)
    def f(p):
        return np.maximum(_flat(p[:, :2], c), np.maximum(front - p[:, 2], p[:, 2] - back))
    return Solid(f, np.append(c.min(0), front), np.append(c.max(0), back))


def _settled(shape: Shape, value, detail: float) -> Shape:
    """Simplifying moved the points: back onto the skin with them."""
    for _ in range(2):
        n = _slope(value, shape.v, detail)
        shape.v -= n * np.clip(value(shape.v), -detail, detail)[:, None]
    return shape


def _onto_ring(shape: Shape, ring: np.ndarray) -> Shape:
    """Moves the open edge of a skin onto a ring of points: every point of the ring is used, and nothing else."""
    n = len(ring)
    a, b = shape.corners, shape.corners[shape._next_corner()]
    size = len(shape.v)
    ways = set((a.astype(np.int64) * size + b).tolist())
    open_ = np.array([(int(y) * size + int(x)) not in ways for x, y in zip(a, b)])
    near = lambda i: np.linalg.norm(ring - shape.v[i], axis=1)
    edge = np.unique(np.concatenate([a[open_], b[open_]]))
    # Only the edge along the mouth: a neck has one, too.
    to = {int(i): int(near(i).argmin()) for i in edge if near(i).min() < 0.009}
    faces = shape.corners.reshape(-1, 3)
    uv = shape.uv.reshape(-1, 3, 2)
    out, out_uv, of = [], [], []
    new_v = np.concatenate([shape.v, ring])
    move = np.arange(size)
    for i, k in to.items():
        move[i] = size + k
    open_ = open_.reshape(-1, 3)
    for t, (face, sides) in enumerate(zip(faces, open_)):
        points, coords = [], []
        for j in range(3):
            x, y = int(face[j]), int(face[(j + 1) % 3])
            points.append(int(move[x]))
            coords.append(uv[t, j])
            if sides[j] and x in to and y in to:
                step = (to[y] - to[x] + n // 2) % n - n // 2
                for m in range(1, abs(step)):
                    points.append(size + (to[x] + m * (1 if step > 0 else -1)) % n)
                    coords.append(uv[t, j] + (uv[t, (j + 1) % 3] - uv[t, j]) * m / abs(step))
        if len(points) == 3:
            tris = [(0, 1, 2)]
        else:                                                    # a fan from the corner across
            j = next(j for j in range(3) if sides[j] and int(face[j]) in to and int(face[(j + 1) % 3]) in to)
            far = points.index(int(move[int(face[(j + 2) % 3])]))
            order = [(far + m) % len(points) for m in range(len(points))]
            tris = [(order[0], order[m], order[m + 1]) for m in range(1, len(order) - 1)]
        for tri in tris:
            out.append([points[q] for q in tri])
            out_uv.append([coords[q] for q in tri])
            of.append(t)
    new = Shape(new_v, np.full(len(out), 3), np.array(out).reshape(-1), np.array(out_uv).reshape(-1, 2))
    new.surface, new.crease = shape.surface[of], shape.crease[of]
    used = np.unique(new.corners)
    new = pick(new, np.ones(len(out), bool)) if len(used) < len(new.v) else new
    return tidy(new)


def healed_inside(shape: Shape, ring: np.ndarray) -> Shape:
    """`healed` may have pulled points off the ring: they go back."""
    return _onto_ring(healed(shape), ring)


def lid(eye, edge, back, droop=0.0, thick=0.26, line=0.6, fold=0.0, across=14) -> tuple[Shape, np.ndarray]:
    """Part of a bowl round the eye that turns about its corners. `edge` and `back` are degrees above
    where the eye looks; `droop` lets the edge hang at one end. `line` is how many degrees of its front belong to the
    lashes. `fold` cm deep is the crease it folds in when it opens: the points of that come back, too."""
    up = np.sign(back - edge)
    u = np.radians(np.linspace(-84, 84, across + 1))
    inner, outer = eye + 0.03, eye + thick
    # From the inside round the lashes to the outside and up.
    rows = [(inner, 8), (inner + 0.03, 0.4), ((inner + outer) / 2, -1.6), (outer + (0.02 if line > 1 else -0.03), 0.6), (outer, max(line, 7 if line < 1 else 0))]
    # Between two rows it cuts the corner of the ball below it: none may be far apart.
    rows += [(outer, 15), (outer + 0.02, 25), (outer - fold, 29), (outer + 0.03, 33), (outer, 41)] if fold else [(outer, 20), (outer, 35)]
    rows += [(outer, 52), (outer, abs(back - edge))]
    p = np.empty((len(rows), len(u), 3))
    for i, (r, e) in enumerate(rows):
        hang = droop * np.sin(u) * np.clip(1 - e / 40, 0, 1)
        # The crease comes down to the corners, as the edge does.
        e = e - (9 * np.sin(u) ** 2 if fold and 20 < e < 45 else 0)
        a = np.radians(edge + up * e + hang)
        r = np.where(np.abs(u) > 1.2, r - (r - inner) * 0.4, r)
        p[i] = np.stack([r * np.sin(u), r * np.cos(u) * np.sin(a), -r * np.cos(u) * np.cos(a)], 1)
    crease = np.repeat([fold > 0 and e == 29 for _, e in rows], len(u))
    if up < 0:
        p, crease = p[::-1], crease[::-1]
    return Shape.grid(p * CM).smooth(120).material('clay', 'skin').wear(0, 0.4), crease


def lashes(eye: float, edge: float, w: int, colour: str) -> Shape:
    """Threads out of the edge of a lid, longer towards the temple. They go with it: up when it is open, and down on the
    cheek when it is shut."""
    out = []
    for deg, long in ((-34, 0.42), (-12, 0.55), (8, 0.68), (26, 0.80), (42, 0.92), (57, 1.0), (70, 0.85)):
        u, a = np.radians(deg * w), np.radians(edge)
        at = lambda r, more: r * np.array([np.sin(u), np.cos(u) * np.sin(a + np.radians(more)), -np.cos(u) * np.cos(a + np.radians(more))])
        root = at(eye + 0.14, 1.5)
        side = np.array([w * (0.12 + 0.30 * max(deg, 0) / 70) * long, 0, 0])
        out.append(yarn([root, at(eye + 0.14 + 0.55 * long, -4) + side * 0.6, at(eye + 0.10 + 0.95 * long, 9) + side * 1.6], 0.15, (0.95, 0.12), 3, 3))
    return join(out).material('hair', colour).wear(0, 0)
