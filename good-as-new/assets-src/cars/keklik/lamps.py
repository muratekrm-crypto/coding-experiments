"""Everything on the Keklik that shines: two round lamps under one brow, and feathers of ribbed glass.

A lamp is always three things: what holds it, the glass, and a `lit` shell that lies on the glass or in
the bowl. The game only shows the shell while the lamp burns.
"""
import numpy as np

from cars.keklik import form
from cars.keklik.form import BACK, BELT, FRONT
from cars.keklik.skin import feather, pillow, spun, swept, woven
from lib import *
from lib.shape import unit

LAMP = (0.552, 0.650)       # middle of a headlamp
LAMP_R = 0.100
PANE = 0.0805               # radius of its glass
PAN = 0.030                 # how deep the face is pressed in
CIRCLE = 44                 # what fills a picture must not show its corners
SEAT = 0.0045               # height of the ring the three screws sit in
# x, y of the quill, length, lean, colour: what stands nearest the middle comes first.
TAIL = (('tail', 0.632, 0.588, 0.158, -3, 'red'), ('brake', 0.664, 0.584, 0.182, 7, 'red'), ('turn', 0.698, 0.588, 0.200, 16, 'orange'))
GLOW = {'red': 'glow_red', 'orange': 'glow_orange', 'white': 'glow_warm'}


# --- in front ---------------------------------------------------------------------------------------------

def _stand(side: int):
    """Puts what was modelled lying on its back into its place in the face."""
    x = LAMP[0] * side
    at = (x, LAMP[1], form.nose(np.array(x), np.array(LAMP[1])).item() + 0.001)
    return lambda shape: shape.aim('-z', up='y').turn(x=1.0).move(*at)


def headlamp() -> Shape:
    """Bezel, ring, a deep bowl and a bulb with its cap. The bezel has a small peak on top: an eyelid."""
    r = LAMP_R
    bezel = spun([(r + 0.0035, -PAN - 0.004), (r + 0.0100, -0.010), (r + 0.0085, 0.0085, 0.007), (r + 0.0005, 0.0135, 0.004), (r - 0.0050, SEAT),
                  (PANE + 0.0005, SEAT), (PANE + 0.0005, SEAT - 0.005)], CIRCLE)

    def lid(p):  # +Z is up here, before it is aimed
        up = np.clip(-p[:, 2] / r, 0, 1) ** 1.6
        front = np.clip((p[:, 1] - 0.005) / 0.007, 0, 1) * np.clip((np.hypot(p[:, 0], p[:, 2]) - r + 0.005) / 0.004, 0, 1)
        return p + np.outer(up * front * 0.019, [0, 1, 0])
    bezel.warp(lid).material('chrome', 'trim')
    bowl = spun([(PANE + 0.001, 0.002), (PANE * 0.93, -0.020, 0.03), (PANE * 0.66, -0.044, 0.05), (0.014, -0.060)], 22)
    bowl.material('chrome', 'white', 0.4, clean=True).wear(dirt=0, bare=0)
    bulb = spun([(0.0125, -0.066), (0.0125, -0.034, 0.008), (0.0, -0.0285)], 8).material('lens', 'chalk', clean=True)
    cap = spun([(0.0140, -0.040), (0.0148, -0.029), (0.0095, -0.0235), (0.0, -0.0225)], 12).material('steel', 'steel', 0.4, clean=True)
    return join(bezel, bowl, bulb, cap).wear(bare=0.3)


def _dome(q) -> np.ndarray:
    """Height of the glass over flat points (x, z)."""
    k = np.clip((q * q).sum(1) / PANE ** 2, 0, 1)
    return 0.0055 + 0.0200 * (1 - k) + 0.006 * np.sqrt(np.clip(1 - k ** 6, 0, 1))


def pane(ribs=13) -> Shape:
    """Ribbed glass: upright ribs that bend the light sideways, a plain oval in the middle, all in its true
    normals, so that it needs few points."""
    x = np.linspace(-1, 1, ribs * 2 + 1)
    x = np.sign(x) * np.sin(np.abs(x) * np.pi / 2) ** 0.92 * PANE
    y = np.linspace(-1, 1, 7)
    grid = np.array([[(a, b * np.sqrt(max(PANE ** 2 - a * a, 0))) for b in y] for a in x])
    q = grid.reshape(-1, 2)
    e = 1e-4
    slope = np.stack([(_dome(q + d) - _dome(q - d)) / (2 * e) for d in e * np.eye(2)], 1)
    normal = unit(np.column_stack([-slope[:, 0], np.ones(len(q)), -slope[:, 1]]).clip(-4, 4))
    wave = np.tile(np.resize([1.0, -1.0], len(x))[:, None], (1, len(y))).reshape(-1)
    plain = np.clip((np.hypot(q[:, 0] / 0.036, q[:, 1] / 0.022) - 0.9) * 4, 0, 1)
    normal = unit(normal + np.outer(0.30 * wave * plain, [1, 0, 0]))
    points = np.column_stack([q[:, 0], _dome(q), q[:, 1]]).reshape(len(x), len(y), 3)
    return woven(points, normal.reshape(points.shape), False, False).project(seed=2).material('lens', 'white', clean=True)


def shards() -> Shape:
    """What a stone leaves: glass round the rim, long cracks towards a hole that isn't in the middle."""
    rng = chance('broken lamp', PANE)
    a = np.sort(rng.random(15) + np.arange(15)) / 15 * 2 * np.pi
    hole = np.array([0.018, -0.012])
    pieces = []
    for i in range(15):
        if i in (3, 9, 10):
            continue
        b0, b1 = a[i] + 0.012, (a[i + 1] if i < 14 else a[0] + 2 * np.pi) - 0.012
        rim = [np.array([np.cos(t), np.sin(t)]) * PANE for t in np.linspace(b0, b1, 3)]
        tip = hole + (rim[1] - hole) * (0.30 + 0.45 * rng.random()) + rng.normal(0, 0.004, 2)
        q = np.array([*rim, (rim[2] + tip) / 2 + rng.normal(0, 0.002, 2), tip])
        p = np.column_stack([q[:, 0], _dome(q), q[:, 1]])
        piece = Shape.from_faces(p, [np.arange(5)])
        if piece.face_normals()[0, 1] < 0:
            piece._turn_inside_out()
        pieces.append(piece)
    return join(pieces).project(seed=3).material('lens', 'white', clean=True)


def beam() -> Shape:
    """What burns: the bowl full of light, nearly white round the bulb, deeper towards the rim."""
    zones = [((PANE * 0.945, -0.016), (PANE * 0.74, -0.0190), -0.35), ((PANE * 0.74, -0.0190), (PANE * 0.42, -0.0215), 0.0),
             ((PANE * 0.42, -0.0215), (0.0, -0.0205), 0.75)]
    return join([spun([a, b], 22).material('glow', 'glow_warm', shade, glow=True, clean=True) for a, b, shade in zones])


def front(side: int) -> dict:
    put = _stand(side)
    screws = []
    for degrees in (90, 215, 325):
        a = np.radians(degrees)
        at = put(Shape.from_faces([(np.cos(a) * 0.0885 + dx, SEAT + dy, -np.sin(a) * 0.0885) for dx, dy in ((0, 0), (0, 1e-2), (1e-2, 0))], [(0, 1, 2)])).v
        screws.append((at[0], unit((at[1] - at[0])[None])[0]))
    return {'lamp': put(headlamp()), 'glass': put(pane()), 'broken': put(shards()), 'lit': put(beam()), 'screws': screws}


# --- feathers ------------------------------------------------------------------------------------------------

def quill(length: float, width: float, bow: float, height: float, rows=11, lift=0.0) -> Shape:
    """The glass of a feather, lying on y = 0 with its quill at the origin: a rib down the middle and barbs
    that slant away from it on both sides."""
    t = 1 - (1 - np.linspace(0, 1, rows)) ** 1.35
    half = np.maximum(t, 1e-9) ** 0.72 * np.sqrt(np.maximum(1 - t ** 3.2, 0))
    half = half / half.max() * width / 2 + 1e-5
    barb = np.resize([0.0, 1.0], rows) * np.sin(np.pi * t) ** 0.5
    across = np.array([-1.0, -0.86, -0.45, -0.07, 0.07, 0.45, 0.86, 1.0])
    high = np.array([0.0, 0.60, 0.92, 1.12, 1.12, 0.92, 0.60, 0.0])
    slant = np.array([0.10, 0.085, 0.045, 0.0, 0.0, 0.045, 0.085, 0.10]) * length
    rib = np.array([0, 0.8, 1, 0, 0, 1, 0.8, 0]) * 0.17
    y = t[:, None] * length + slant * np.sin(np.pi * np.clip(t, 0, 1))[:, None] * 0.9
    x = bow * length * (t[:, None] ** 2) + half[:, None] * across
    end = np.clip(np.minimum(t * 9, (1 - t) * 14), 0, 1)[:, None]
    z = height * (high * (0.35 + 0.65 * end) - rib * barb[:, None]) + lift
    points = np.stack([x, z, -np.minimum(y, length)], 2)
    s = Shape.grid(points, False, False)
    if s.face_normals()[:, 1].sum() < 0:
        s._turn_inside_out()
    return s.project(seed=6).smooth(24)


def feather_lamp(skin, a: float, b: float, length: float, width: float, turn: float, colour: str, bow=0.05, height=0.017, wide=0.0070, tall=0.0100) -> tuple[Shape, Shape]:
    """Glass in a plated rim, and the light in it."""
    lens = quill(length * 0.985, width * 0.97, bow, height, rows=11 if length > 0.10 else 7, lift=0.002).material('lens', colour, clean=True)
    lit = quill(length * 0.985, width * 0.97, bow, height, rows=7, lift=0.0032).material('glow', GLOW[colour], glow=True, clean=True)
    q = feather(length, width, bow, 8 if length > 0.10 else 6)
    ring_ = np.column_stack([q[:, 0], 0 * q[:, 0], -q[:, 1]])
    ahead = unit(np.roll(ring_, -1, 0) - np.roll(ring_, 1, 0))
    side = np.cross(ahead, [0, 1.0, 0])
    side *= np.sign((side * (ring_ - ring_.mean(0))).sum())
    section = [(wide, -0.004), (wide, tall * 0.5), (wide * 0.45, tall, 0.0035), (-0.0015, tall * 0.8), (-0.0015, 0.0)]
    rim = swept(section, ring_, np.repeat([[0, 1.0, 0]], len(q), 0), side, closed=True, open_=True).material('chrome', 'trim')
    return join(skin.drape(lens, a, b, turn), skin.drape(rim, a, b, turn)), skin.drape(lit, a, b, turn)


def rear() -> dict:
    """Three feathers on the right, fanned like a partridge's tail, held together by one plated foot."""
    parts, lit = [], {}
    for what, x, y, long, lean, colour in TAIL:
        lamp, lit[what] = feather_lamp(BACK, x, y, long, 0.0385, -lean, colour)
        parts.append(lamp)
    foot = pillow(rounded([(-0.052, -0.011), (0.052, -0.011), (0.046, 0.011), (-0.046, 0.011)], 0.0095, 2), 0.013, ((1.0, -0.3), (0.96, 0.55), (0.80, 0.95), (0.5, 1.0)))
    parts.append(BACK.drape(foot.smooth(70).material('chrome', 'trim'), 0.664, 0.580, -2))
    screws = [(p + n * 0.0125, n) for p, n in (BACK.at(0.664 + d, 0.580 + d * 0.03) for d in (-0.024, 0.024))]
    return {'lamp': join(parts).wear(dirt=0.5, bare=0.3), 'lit': lit, 'screws': screws}


def blinkers() -> tuple[Shape, Shape]:
    """The right one below the bumper, its tip outwards, and the little one on the wing."""
    low, lit_low = feather_lamp(FRONT, 0.452, 0.326, 0.140, 0.044, 94, 'orange', bow=0.03, height=0.018)
    wing, lit_wing = feather_lamp(BELT, -0.705, 0.790, 0.074, 0.022, -84, 'orange', bow=0.08, height=0.010, wide=0.0040, tall=0.0060)
    return join(low, wing).wear(dirt=0.6), join(lit_low, lit_wing)
