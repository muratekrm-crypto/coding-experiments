"""The player's right hand: strong, used, oil in the creases, a plaster on one finger, a 13 mm ring spanner in it.

The pack lies as a hand lies in front of its owner: the wrist at the origin, fingers towards -Z, its back
up, the thumb at -X. `grip:hand` in the palm says the same in the way parts say how they want to be held.
It is modelled half closed, so no pose is far from the clay.
"""
import numpy as np

from hands.anyhand import FINGERS, Build, Hand, pose
from hands.hold import Bar, bar_shape_to_hand, between, close
from hands.sculpt import CM, bead, egg, healed, limb, stroke, tint
from lib import Pack, Shape, Skeleton, join, lump, plate, rounded, spline, star, sweep, text
from lib.chance import noise
from lib.curves import disc, rect
from lib.ops import tree
from lib.shape import unit

PACK = 'hand_first'
LIMIT = 12_000

MINE = Build(knuckle=0.85, vein=1.6, lean=0.6)
ARM = (1.37, -1.2, 18.0)

# The handle lies across the roots of the fingers, its flat side against them.
HANDLE = Bar(middle=(-1.05, -3.36, -9.35), along=(-6.75, 0.0, -2.4), wide=(0, -0.90, -0.43), half=(1.08, 0.58), edge=0.32)

THUMB_ALONG = ((-0.42, -0.10, -0.90), (-0.50, 0.55, 0.65), 12, 16)
HALF = pose((62, 78, 42, -3), (64, 80, 44, 0), (66, 80, 44, 3), (68, 78, 42, 7), THUMB_ALONG)
OPEN = pose((5, 9, 5, -10), (4, 9, 5, -2), (7, 11, 6, 6), (9, 13, 7, 15), ((-0.84, -0.18, -0.52), (-0.40, 0.90, 0.10), 5, 6))


def hands() -> dict[str, Hand]:
    """The three poses, and the one it is modelled in."""
    grip = close(Hand(HALF, MINE, ARM), HANDLE).reach('thumb', HANDLE.at(7.0, HANDLE.half[1] + 1.17, -0.35))
    # Pressing a button: the first finger goes straight and its last joint gives way.
    press = Hand({**grip.angles, 'index': (16.0, 9.0, -13.0, -3.0)}, MINE, ARM)
    return dict(grip=grip, press=press, open=Hand(OPEN, MINE, ARM), rest=Hand(_spread(between(grip.angles, OPEN, 0.42)), MINE, ARM))


def _spread(angles: dict) -> dict:
    """Fingers apart, so that each gets its own skin all round."""
    return {**angles, **{name: (*angles[name][:3], side) for name, side in zip(FINGERS, (-10.0, -2.5, 6.5, 16.0))}}


def build(pack: Pack, fine=1.0) -> None:
    pack.slots(skin='skin_2', cloth_a='overall_blue')
    every = hands()
    rest = every.pop('rest')
    bones = Skeleton('hand')
    for name, (head, tail, back, parent) in rest.bones.items():
        bones.bone(name, head * CM, tail * CM, parent, back)
    for name, hand in every.items():
        bones.pose(name, **rest.turns(hand))

    skin = rest.skin(6400, detail=0.095 * fine, uneven=0.0002)
    oil(skin, rest)
    pack.add('hand', join(skin, rest.nails('skin_1')).wear(0, 0.3), skin=bones)
    pack.add('plaster', plaster(skin, rest), skin=bones)
    pack.add('sleeve', bones.fix(sleeve(rest.arm, fine), 'forearm'), skin=bones)

    # The spanner is modelled where it is in `grip`; the bone it hangs on doesn't move between poses.
    middle = HANDLE.middle * CM
    pack.add('spanner', bar_shape_to_hand(spanner(), HANDLE), pivot=middle, parent='bone:hand', touch=0.4)
    pack.grip('hand', at=HANDLE.at(0, HANDLE.half[1]) * CM, aim=(0, -1, 0), up=(0, 0, 1), parent='bone:hand')
    pack.dock('eye', eye=(-0.10, 0.28, 0.29), target=(-0.025, -0.012, -0.015), fov=45)
    pack.dock('thumb', eye=(-0.30, 0.10, 0.08), target=(-0.03, -0.015, -0.06), fov=35)
    pack.finish(grime=0.5, dust=0.3)


# --- skin -------------------------------------------------------------------------------------------------

def oil(skin: Shape, hand: Hand) -> None:
    """Washed, but never all of it: black in every crease, grey on the tips and across the palm."""
    p = skin.v / CM
    dark = np.zeros(len(p))
    smear = np.clip(noise(p, 1.6, 21, 3) * 1.4 + 0.3, 0, 1)
    for points, width, much in hand.creases:
        q = np.asarray(points)
        a, b = q[:-1], q[1:]
        d = b - a
        t = np.clip(((p[:, None] - a) * d).sum(2) / (d * d).sum(1), 0, 1)
        away = np.linalg.norm(p[:, None] - a - t[..., None] * d, axis=2).min(1)
        under = 1.0 if hand_side(points, hand) else 0.75                             # the back gets washed better
        dark = np.maximum(dark, under * much * np.clip(1.25 - away / (width * 0.8), 0, 1) * (0.7 + 0.8 * smear))
    for name in (*FINGERS, 'thumb'):
        tip = np.linalg.norm(p - hand.on(name, 2, 1.4, -0.6), axis=1)
        dark = np.maximum(dark, 0.7 * np.clip(1.5 - tip / 1.25, 0, 1) * (0.5 + smear))
        root = np.linalg.norm(p - hand.on(name, 1, 0.0, 0.9), axis=1)
        dark = np.maximum(dark, 0.85 * np.clip(1.4 - root / 1.2, 0, 1) * smear)
    palm = np.linalg.norm((p - [0.4, -2.4, -6.5]) / [3.6, 1.2, 3.2], axis=1)
    dark = np.maximum(dark, 0.6 * np.clip(1.25 - palm, 0, 1) * smear)
    for at, r, much in (((1.7, 1.9, -5.4), (1.9, 1.0, 2.8), 0.8), ((-3.4, 1.2, -7.6), (1.4, 1.2, 1.8), 0.7), ((-0.6, 2.0, 2.0), (1.4, 1.2, 2.4), 0.7)):
        back = np.linalg.norm((p - at) / np.array(r), axis=1)                     # wiped a forehead with it
        dark = np.maximum(dark, much * np.clip(1.4 - back, 0, 1) * np.clip(noise(p, 0.9, 5, 2) * 1.6 + 0.35, 0, 1))
    skin.point['dirt'] = np.clip(np.maximum(skin.point['dirt'] * 0.5, dark), 0, 1)


def hand_side(points, hand: Hand) -> bool:
    """Whether a crease is on the inside of the hand or a finger."""
    middle = np.asarray(points)[len(points) // 2]
    bones = [(hand.joints[n][i] * (1 - t) + hand.joints[n][i + 1] * t, hand.backs[n][i]) for n in hand.joints for i in range(3) for t in (0, 0.5)]
    at, back = min([(np.array([0, 0, z]), np.array([0, 1.0, 0])) for z in (0, -3, -6, -8)] + bones, key=lambda b: np.linalg.norm(b[0] - middle))
    return (middle - at) @ back < 0


def plaster(skin: Shape, hand: Hand) -> Shape:
    """Round the first bone of the first finger, put on with the other hand and it shows."""
    find = tree(skin)
    name, bone, start, wide = 'index', 0, 2.45, 1.55
    around = np.radians(np.linspace(-150, 232, 27))                                  # the end lies over the beginning
    rows = []
    for i, x in enumerate((0.0, 0.03, 0.5, 0.97, 1.0)):
        ring = []
        for k, a in enumerate(around):
            along = start + wide * (x - 0.5) + 0.30 * np.sin(a * 0.5 + 0.6)
            middle = hand.on(name, bone, along)
            way = unit(hand.on(name, bone, along, np.cos(a), np.sin(a)) - middle)
            hit, _, _, _ = find.ray_cast(middle * CM, way, 0.03)
            r = np.linalg.norm(np.array(hit) / CM - middle) if hit is not None else hand.thick(name)[0]
            lift = 0.0 if i in (0, 4) else 0.11
            pad = 0.10 * np.clip(1 - (a / 0.75) ** 2, 0, 1) * (i == 2)
            over = 0.09 * np.clip((k - len(around) + 4.5) / 2, 0, 1) + 0.02 * np.sin(5 * a + i)
            ring.append(middle + way * (r + lift + pad + over * (i not in (0, 4))))
        rows.append(ring)
    rows = np.array(rows)
    last = rows[:, -1] * 0.985 + hand.on(name, bone, start) * 0.015
    rows = np.concatenate([rows, last[:, None]], 1)
    band = Shape.grid(rows * CM).smooth(60)
    if ((band.face_centres() - hand.on(name, bone, start) * CM) * band.face_normals()).sum() < 0:
        band._turn_inside_out()
    band.material('weave', 'wool_cream')
    band.paint('dirt', lambda p, n: 0.55 * np.clip(noise(p, 0.012, 3, 2) + 0.35, 0, 1))
    band.point['dirt'].reshape(-1)[:] = np.maximum(band.point['dirt'], np.tile([0.8, 0.6, 0.05, 0.6, 0.8], (len(rows[0]), 1)).T.reshape(-1)[:len(band.v)])
    return _with(band, skin)


def _with(shape: Shape, skin: Shape) -> Shape:
    """Moves like the skin right below it."""
    near = [np.linalg.norm(skin.v - v, axis=1).argmin() for v in shape.v]
    shape.bones, shape.weights = list(skin.bones), skin.weights[near]
    return shape


# --- sleeve ---------------------------------------------------------------------------------------------------

def sleeve(arm: np.ndarray, fine: float) -> Shape:
    """Rolled up three times, each turn a little less careful than the one before."""
    way = unit(arm)
    side = unit(np.cross((0, 1, 0), way))
    top = np.cross(way, side)
    s = lump(0.008, ('weave', 'cloth_a'))

    def ring(z, a, b, slant, r, phase):
        k = np.arange(14) / 14 * 2 * np.pi
        wave = 1 + 0.025 * np.sin(3 * k + phase) + 0.02 * np.sin(5 * k + 2 * phase)
        return bead(way * z + (side * np.cos(k)[:, None] * a + top * np.sin(k)[:, None] * b) * wave[:, None]
                    + way * (slant * np.sin(k + phase) + 0.12 * np.sin(4 * k + phase))[:, None], r, True)
    s.add(limb(way * 15.5, way * 29, 5.0, 6.4), r=0.02)
    s.add(limb(way * 15.0, way * 18, 4.5, 5.0), r=0.01)
    s.add(ring(13.5, 4.75, 4.15, 0.45, 0.70, 0.4), ring(14.9, 5.05, 4.45, 0.35, 0.78, 1.7), ring(16.4, 5.35, 4.75, 0.55, 0.92, 3.1), r=0.0015)
    s.cut(limb(way * 8, way * 14.6, 4.2, 4.35), r=0.004)
    s.cut(egg(way * 35.5, (14, 14, 9)), r=0.006)
    for z, d, one, two in ((18.6, 0.7, 20, 190), (20.6, 0.8, -60, 110), (22.4, 0.7, 60, 230), (24.0, 0.6, -90, 60)):
        a = np.radians(np.linspace(one, two, 7))
        stroke(s, way * (z + 0.8 * np.sin(a * 1.5))[:, None] + (side * np.cos(a)[:, None] + top * np.sin(a)[:, None]) * 5.8, d, 2.2, (0.3, 0.3),
               bank=0.4, soft=True)
    shape = healed(s.shape(1700, detail=0.0022 * fine, uneven=0.0006))
    # the turned-out side of the cloth is paler
    shape = tint(shape, lambda p: 17.35 + 0.3 * np.sin(np.arctan2(p @ top, p @ side) + 3) - p @ way, 'weave', 'overall_worn')
    p = shape.v / CM
    spot = np.linalg.norm(p - way * 19.5 - side * -4.0 - top * 4.2, axis=1)
    shape.point['dirt'] = np.maximum(shape.point['dirt'], 0.8 * np.clip(1.2 - spot / 1.7 + 0.3 * noise(p, 1.5, 4, 2), 0, 1))
    return shape


# --- the spanner ------------------------------------------------------------------------------------------------

def spanner() -> Shape:
    """A cranked ring spanner, 13 one end and 12 the other. Lies along X, the 13 at +X, rings facing up."""
    wide, thick = HANDLE.half
    outline = rounded(rect(2 * wide * CM, 2 * thick * CM, 0), HANDLE.edge * CM, 2)
    ends = {13: (12.7, 1.62, 0.69), 12: (-9.8, 1.50, 0.64)}
    points = np.array([(-8.6, 0.75, 0), (-7.4, 0.6, 0), (-6.2, 0.05, 0), (-4.5, 0, 0), (0, 0, 0), (5.5, 0, 0), (7.8, 0.03, 0), (9.6, 0.62, 0),
                       (11.5, 0.8, 0)])
    handle = sweep(outline, spline(points * CM), up='y', step=0.05, angle=14, size=lambda t: (1 - 0.18 * np.abs(2 * t - 1) ** 6, 1), edge=0)
    parts = [handle.material('chrome', 'steel')]
    for size, (x, r, inner) in ends.items():
        y = 0.8 if size == 13 else 0.75
        hole = star(inner * 1.13 * CM, inner * CM, 12)
        head = plate(disc(r * CM, 22), 1.25 * CM, holes=[hole], edge=0.0022).material('chrome', 'steel')
        parts.append(head.move(x * CM, (y - 0.625) * CM, 0))
    size = 0.0078
    for word, x in (('13', 6.3), ('12', -5.0)):
        parts.append(text(word, size, depth=0.0006, font='slab', fine=0.4).material('chrome', 'steel').turn(y=180).move(x * CM, thick * CM, 0))
    whole = join(parts)
    # His initials, scratched in with a nail when tools still had owners.
    for x0, stroke_ in ((-0.4, [(0.5, 0.45), (0.1, 0.5), (0.05, 0.2), (0.45, 0.0), (0.4, -0.35), (0.0, -0.4)]),
                        (0.6, [(0.0, 0.5), (0.05, -0.2), (0.3, -0.42), (0.5, -0.2), (0.52, 0.48)])):
        line = spline(np.array([(-x0 - x, thick + 0.004, z) for x, z in stroke_]) * CM)
        whole = join(whole, sweep(rect(0.0011, 0.0003, 0), line, up='y', step=0.004, angle=30, edge=0).material('chrome', 'charcoal'))
    return whole.wear(0.7, 0.5)
