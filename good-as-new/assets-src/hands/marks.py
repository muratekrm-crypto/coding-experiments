"""What life has written on a hand: creases, a scar, the mark of a ring, a plaster, a watch. Centimetres.

A hand has a point every four millimetres, a crease is one millimetre wide. So lines aren't painted on
points: each is a ribbon laid into its groove, cut where the triangles below it meet (`ribbons`). It
stays sharp however few points the skin has, and another hand can go without.

What the game changes while it runs goes along in `uv1`, two numbers for each corner: how much blood is
under the skin there (0 a scar, `EVEN` as usual, 1 a knuckle in the cold) and how well dirt holds.
`mask.dirt` of the skin says where the day's work touches it. `src/hands/skin.ts` makes colours of them.
"""
from dataclasses import dataclass

import numpy as np

from hands.anyhand import FINGERS, Hand
from hands.sculpt import CM, line
from hands.sleeve import THREADS
from lib import Shape, join, plate, sweep
from lib.chance import noise
from lib.curves import disc, rect
from lib.ops import tree
from lib.shape import unit

EVEN = 0.35
THUMBS = (*FINGERS, 'thumb')
# Shines that tell apart what was drawn on the skin: a crease is dull, a scar shines a little.
CREASE, SCAR = -0.30, 0.30


@dataclass
class Line:
    """Something drawn on the skin. `wide` is half its width in the middle; it thins out over `ends` of its length."""
    points: np.ndarray
    wide: float
    red: float = 0.62
    holds: float = 1.0
    ends: float = 0.35
    shine: float = CREASE


def away(p: np.ndarray, one: Line) -> np.ndarray:
    """Distance from the middle of a line."""
    q = np.asarray(one.points, float)
    best = np.full(len(p), 1e9)
    for a, step in zip(q, np.diff(q, axis=0)):
        s = np.clip((p - a) @ step / max(step @ step, 1e-12), 0, 1)
        best = np.minimum(best, np.linalg.norm(p - a - s[:, None] * step, axis=1))
    return best


def ribbons(skin: Shape, lines: list[Line], lift=0.016) -> Shape:
    """All lines as strips on the skin, moving with it exactly: each point takes the weights of the spot below it."""
    find = tree(skin).find_nearest
    tri = skin.corners.reshape(-1, 3)
    corners = skin.v[tri] / CM
    normal = unit(np.cross(corners[:, 1] - corners[:, 0], corners[:, 2] - corners[:, 0]))
    soft = skin.point_normals()
    points, faces, uv1, hint, weights, open_, surfaces = [], [], [], [], [], [], []
    for one in lines:
        curve = line(one.points)
        n = max(8, int(curve.length / CM / 0.05))
        t = np.linspace(0, 1, n)
        spots = [find(q) for q in curve.at(t).tolist()]
        on, face = np.array([s[0] for s in spots]) / CM, np.array([s[2] for s in spots])
        keep = [0]
        for i in range(1, n - 1):                                                     # where one triangle ends and the next begins
            if face[i] != face[i + 1] and np.linalg.norm(on[i] - on[keep[-1]]) > 0.09:
                keep.append(i)
        if np.linalg.norm(on[-1] - on[keep[-1]]) < 0.09 and len(keep) > 1:
            keep.pop()
        keep.append(n - 1)
        first, count = len(points), len(keep)
        for j, i in enumerate(keep):
            f = face[i]
            share = _shares(on[i], corners[f])
            up = unit(share @ soft[tri[f]])
            along = on[keep[min(j + 1, count - 1)]] - on[keep[max(j - 1, 0)]]
            side = unit(np.cross(along, up))
            thin = np.clip(min(t[i], 1 - t[i]) / max(one.ends, 1e-6), 0.12, 1) ** 0.7 if one.ends else 1.0
            for k in (-1, 1):
                points.append(on[i] + side * k * one.wide * thin + up * lift)
                hint.append(up)
                uv1.append((one.red, one.holds * (0.55 + 0.45 * thin)))
                weights.append(share @ skin.weights[tri[f]])
        for j in range(count - 1):
            a = first + 2 * j
            faces.append([a, a + 1, a + 3, a + 2])
        surfaces += [one.shine] * (count - 1)
    out = Shape.from_faces(np.array(points) * CM, faces)
    if (out.face_normals() * np.add.reduceat(np.array(hint)[out.corners], out.starts, axis=0)).sum() < 0:
        out._turn_inside_out()
    out.project()
    shines = np.array(surfaces)
    for shine in np.unique(shines):
        out.material('clay', 'skin', float(shine), where=lambda c, n, shine=shine: shines == shine)
    out.hint, out.uv1 = np.array(hint), np.array(uv1)[out.corners]
    out.bones, out.weights = list(skin.bones), np.array(weights)
    return out


def _shares(p, corner) -> np.ndarray:
    """How near a point in a triangle is to each of its corners."""
    a, b = corner[1] - corner[0], corner[2] - corner[0]
    m = np.array([[a @ a, a @ b], [a @ b, b @ b]])
    v, w = np.linalg.solve(m + np.eye(2) * 1e-12, [a @ (p - corner[0]), b @ (p - corner[0])])
    share = np.clip([1 - v - w, v, w], 0, 1)
    return share / share.sum()


def blood(p: np.ndarray, hand: Hand) -> np.ndarray:
    """Where a hand that works is red: over the joints, at the tips, on the pads of the palm; pale inside the wrist."""
    red = np.zeros(len(p))

    def spot(at, r, much, way=None):
        d = p - at
        near = np.clip(1.15 - np.linalg.norm(d / np.asarray(r), axis=1), 0, 1)
        if way is not None:
            near = near * np.clip(d @ way / 0.5 + 0.4, 0, 1)
        np.maximum(red, much * near * near * (3 - 2 * near), out=red)
    for name in THUMBS:
        r, back = hand.thick(name), hand.backs[name]
        long = np.linalg.norm(np.diff(hand.joints[name], axis=0), axis=1)
        if name != 'thumb':
            spot(hand.on(name, 0, -0.1, r[0] * 0.9), (1.25, 1.1, 1.5), 0.52, back[0])
        spot(hand.on(name, 1, 0.0, r[1] * 0.8), 1.15, 0.62, back[1])
        spot(hand.on(name, 2, 0.0, r[2] * 0.8), 0.85, 0.42, back[2])
        spot(hand.on(name, 2, long[2] * 0.95, -0.2), (1.35, 1.35, 1.35), 0.68)
    for at, r, much in (((2.6, -2.2, -7.4), (1.7, 1.3, 1.5), 0.42), ((-2.3, -2.2, -8.4), (2.0, 1.2, 1.1), 0.36), ((2.7, -2.2, -3.2), (1.3, 1.2, 2.6), 0.46),
                        ((-2.6, -2.2, -4.0), (1.7, 1.6, 2.6), 0.42)):
        spot(np.array(at), r, much)
    pale = np.clip(1.2 - np.linalg.norm((p - [0.0, -1.9, 2.5]) / [2.0, 1.3, 5.0], axis=1), 0, 1) * 0.5
    pale = np.maximum(pale, np.clip(1.1 - np.linalg.norm((p - [-0.3, -2.4, -5.6]) / [1.3, 1.0, 1.9], axis=1), 0, 1) * 0.45)
    uneven = 0.10 * noise(p, 1.7, 31, 2) + 0.05 * noise(p, 0.7, 33)
    return np.clip(EVEN + red * (1 - EVEN) - pale * EVEN + uneven, 0.06, 1)


def touched(p: np.ndarray, hand: Hand) -> np.ndarray:
    """Where the work leaves its dirt: most at the tips and less up each finger, on pads and heel, and where a nose
    was wiped with the back of it. Wide and soft: the points of the back are a centimetre apart."""
    smear = np.clip(noise(p, 2.4, 21, 2) * 1.2 + 0.5, 0, 1)
    out = np.zeros(len(p))
    for name in THUMBS:
        joints, r = hand.joints[name], hand.thick(name)
        long = np.linalg.norm(np.diff(joints, axis=0), axis=1)
        near, along = np.full(len(p), 9.0), np.zeros(len(p))
        for i, start in enumerate(np.concatenate([[0], np.cumsum(long)[:-1]])):
            d = (joints[i + 1] - joints[i]) / long[i]
            t = np.clip((p - joints[i]) @ d, 0, long[i])
            off = np.linalg.norm(p - joints[i] - t[:, None] * d, axis=1)
            closer = off < near
            near[closer], along[closer] = off[closer], (start + t[closer]) / long.sum()
        on = np.clip(2.6 - near / r[1], 0, 1)
        np.maximum(out, on * (0.12 + 0.72 * along ** 1.6) * (0.72 + 0.5 * smear), out=out)
        for bone, far, back, wide, much in ((2, long[2] * 0.75, -0.55, 1.3, 1.0), (1, long[1] * 0.5, -0.6, 1.3, 0.75), (0, long[0] * 0.6, -0.7, 1.5, 0.5), (1, 0.0, 0.8, 1.1, 0.5)):
            away = np.linalg.norm(p - hand.on(name, bone, far, back), axis=1)
            np.maximum(out, much * np.clip(1.5 - away / wide, 0, 1) * (0.65 + 0.45 * smear), out=out)
    for at, r, much in (((0.4, -2.4, -7.6), (4.0, 1.2, 1.8), 0.85), ((2.9, -2.0, -3.6), (1.5, 1.3, 3.0), 0.8), ((-2.6, -2.3, -4.4), (1.7, 1.2, 2.4), 0.6),
                        ((1.7, 1.9, -5.0), (2.3, 1.2, 3.2), 0.62), ((-3.5, 0.8, -7.4), (1.8, 1.6, 2.2), 0.50), ((-0.8, 1.9, 4.6), (1.8, 1.4, 3.4), 0.62)):
        away = np.linalg.norm((p - at) / np.array(r), axis=1)
        np.maximum(out, much * np.clip(1.5 - away, 0, 1) * (0.25 + 0.9 * smear), out=out)
    return np.clip(out, 0, 1)


def nail_rims(hand: Hand) -> list[Line]:
    """Round each nail, where no brush ever gets everything out."""
    out = []
    for name in THUMBS:
        r = hand.thick(name)[3]
        long = np.linalg.norm(hand.joints[name][3] - hand.joints[name][2])
        wide = r * (0.94 if name == 'thumb' else 0.82)
        turn = np.linspace(-0.5, 0.5, 9) * 2.0
        u, t = np.sin(turn * np.pi / 2), 1 - np.cos(turn * np.pi / 2)
        out.append(Line(np.array([hand.on(name, 2, long * (0.42 + 0.72 * k), r * (0.86 - 0.34 * a * a), wide * a) for a, k in zip(u, t)]), 0.045, 0.55, 0.9, 0.2))
    return out


# --- things worn ----------------------------------------------------------------------------------------------

def with_skin(shape: Shape, skin: Shape) -> Shape:
    """Moves like the skin right below it."""
    near = [np.linalg.norm(skin.v - v, axis=1).argmin() for v in shape.v]
    shape.bones, shape.weights = list(skin.bones), skin.weights[near]
    return shape


def plaster(skin: Shape, hand: Hand, name: str, bone: int, start: float, wide=1.5, turned=0.0, seed=0) -> Shape:
    """Cloth plaster round a finger, put on with the other hand and it shows: the end lies askew over the beginning."""
    find = tree(skin)
    around = np.radians(np.linspace(-150, 226, 16) + turned)
    rows = []
    for i, x in enumerate((0.0, 0.05, 0.28, 0.5, 0.72, 0.95, 1.0)):
        ring = []
        for k, a in enumerate(around):
            along = start + wide * (x - 0.5) + 0.26 * np.sin((a - np.radians(turned)) * 0.5 + 0.6 + seed)
            middle = hand.on(name, bone, along)
            way = unit(hand.on(name, bone, along, np.cos(a), np.sin(a)) - middle)
            hit, _, _, _ = find.ray_cast(middle * CM, way, 0.03)
            r = np.linalg.norm(np.array(hit) / CM - middle) if hit is not None else hand.thick(name)[bone]
            lift = 0.0 if i in (0, 6) else 0.10 if i in (1, 5) else 0.13
            pad = 0.11 * np.clip(1 - ((a - np.radians(turned)) / 0.75) ** 2, 0, 1) * (i == 3)
            over = 0.09 * np.clip((k - len(around) + 3.5) / 2, 0, 1) + 0.02 * np.sin(5 * a + i + seed)
            ring.append(middle + way * (r + lift + pad + over * (i not in (0, 6))))
        rows.append(ring)
    rows = np.array(rows)
    last = rows[:, -1] * 0.985 + hand.on(name, bone, start) * 0.015
    rows = np.concatenate([rows, last[:, None]], 1)
    band = Shape.grid(rows * CM).smooth(60)
    if ((band.face_centres() - hand.on(name, bone, start) * CM) * band.face_normals()).sum() < 0:
        band._turn_inside_out()
    band.material('weave', 'wool_cream')
    band.uv *= THREADS * 2.2                                               # gauze is finer than cloth
    edge = np.tile([0.55, 0.30, 0.05, 0.03, 0.05, 0.30, 0.55], (len(rows[0]), 1)).T.reshape(-1)[:len(band.v)]
    band.point['dirt'] = np.clip(edge * (0.7 + 0.5 * noise(band.v, 0.012, 3 + seed, 2)), 0, 1)
    return with_skin(band, skin)


@dataclass(frozen=True)
class Watch:
    """A man's watch from a sweet shop's window in 1961, too big for this wrist. `z` is cm up the arm."""
    z: float = 3.1
    r: float = 1.62
    tall: float = 0.64


def watch(skin: Shape, hand: Hand, w: Watch = Watch()) -> tuple[Shape, dict[str, Shape], dict[str, tuple]]:
    """The watch without its hands, the hands lying at twelve, and where they turn: middle, towards twelve, out of the dial."""
    find = tree(skin)
    way = unit(hand.arm)
    side = unit(np.cross((0, 1, 0), way))
    top = np.cross(way, side)
    middle = way * w.z

    def r_at(a, z):
        d = side * np.sin(a) + top * np.cos(a)
        hit, _, _, _ = find.ray_cast((way * z) * CM, d, 0.06)
        return np.linalg.norm(np.array(hit) / CM - way * z), d
    high, _ = r_at(0.0, w.z)
    up = unit(top - side * 0.10)                                                      # it slides to the outside of the wrist
    # Twelve is at the strap, on the side of the little finger, and the crown looks at the hand. It is
    # laid out as in a mirror, because the whole arm goes through one at the end.
    twelve = unit(np.cross(way, up))
    twelve = twelve if twelve[0] > 0 else -twelve
    across = -unit(way - up * (way @ up))
    foot = middle + up * (high - 0.05)
    m = np.stack([across, up, np.cross(across, up)], 1)
    put = lambda s, lift=0.0: s.transform(m, (foot + up * lift) * CM)

    turn = np.arange(20) / 20 * 2 * np.pi
    round_ = np.stack([np.cos(turn), 0 * turn, np.sin(turn)], 1)
    rim = [(0.88, 0.0), (1.0, 0.10), (1.0, 0.42), (0.94, 0.60), (0.85, 0.66), (0.80, 0.50)]
    face = 0.51 * w.tall / 0.72
    case = Shape.grid(np.array([round_ * w.r * r + np.array([0, h * w.tall / 0.72, 0]) for r, h in rim]) * CM, False, True).smooth(40)
    dial = Shape.from_faces((round_ * w.r * 0.81 + np.array([0, face, 0])) * CM, [np.arange(20)])
    for s in (case, dial):
        if ((s.face_centres() - np.array([0, -0.01, 0])) * s.face_normals()).sum() < 0:
            s._turn_inside_out()
    parts = [put(case.material('chrome', 'chrome', -0.25)), put(dial.material('enamel', 'cream', 0.4))]
    for i in range(12):                                                              # twelve strokes, the quarters longer
        a = i / 12 * 2 * np.pi
        long, thick = (0.30, 0.10) if i % 3 == 0 else (0.18, 0.055)
        out = across * np.sin(a) + twelve * np.cos(a)
        along = np.cross(up, out)
        c, n = foot + up * (face + 0.015) + out * (w.r * 0.80 - 0.10 - long / 2), up
        quad = np.array([c - out * long / 2 - along * thick / 2, c + out * long / 2 - along * thick / 2, c + out * long / 2 + along * thick / 2, c - out * long / 2 + along * thick / 2])
        one = Shape.from_faces(quad * CM, [np.arange(4)])
        if one.face_normals()[0] @ n < 0:
            one._turn_inside_out()
        parts.append(one.material('enamel', 'charcoal', 0.4))
    crown = plate(disc(0.21 * CM, 8), 0.26 * CM, edge=0.0005).material('chrome', 'chrome', -0.2)
    parts.append(crown.transform(np.stack([up, across, np.cross(up, across)], 1), (foot + across * (w.r - 0.03) + up * w.tall * 0.38) * CM))
    # The glass can't be seen, what is on it can: two scratches from a wall, and the light in the dial's lacquer.
    for x, z, a, long, wide in ((-0.28, 0.35, 0.62, 1.55, 0.05), (0.05, 0.10, 0.80, 0.95, 0.035), (-0.55, -0.35, 0.45, 0.5, 0.03)):
        d = across * np.cos(a) + twelve * np.sin(a)
        n = np.cross(up, d)
        c = foot + up * (0.68 * w.tall / 0.72) + across * x + twelve * z
        shard = Shape.from_faces(np.array([c - d * long / 2, c + n * wide / 2, c + d * long / 2, c - n * wide / 2]) * CM, [np.arange(4)])
        if shard.face_normals()[0] @ up < 0:
            shard._turn_inside_out()
        parts.append(shard.material('paint', 'white', 0.2, clean=True))

    # The strap: two halves that dive under the case, a buckle below.
    a = np.radians(np.linspace(24, 336, 17))
    rows = []
    for off, lift in ((-0.82, 0.02), (-0.72, 0.17), (0.72, 0.17), (0.82, 0.02)):
        ring = []
        for k, one in enumerate(a):
            r, d = r_at(one, w.z + off)
            slack = 0.05 + 0.22 * np.clip(-np.cos(one), 0, 1) ** 2                    # one hole too wide
            narrow = 1 - 0.13 * np.clip(-np.cos(one), 0, 1)
            ring.append(way * (w.z + off * narrow) + d * (r + slack + lift))
        rows.append(ring)
    strap = Shape.grid(np.array(rows) * CM).smooth(50)
    if ((strap.face_centres() - middle * CM) * strap.face_normals()).sum() < 0:
        strap._turn_inside_out()
    strap.material('vinyl', 'walnut', -0.1)
    strap.point['dirt'] = np.clip(0.35 + 0.5 * noise(strap.v, 0.012, 8, 2), 0, 0.8)
    parts.append(strap)
    r, d = r_at(np.pi, w.z)
    b = way * w.z + d * (r + 0.36)
    frame_ = [b + side * x + way * z for x, z in ((-0.45, -0.95), (0.45, -0.95), (0.45, 0.95), (-0.45, 0.95))]
    parts.append(sweep(rect(0.0016, 0.0013, 0), line(frame_, True), up=tuple(d), step=0.02, angle=60, edge=0).material('brass', 'brass'))
    body = join(parts)
    body.bones, body.weights = ['forearm'], np.ones((len(body.v), 1))

    hands, turns = {}, {}
    for name, long, back, wide, high_, colour in (('hour', 0.74, 0.20, 0.21, 0.035, 'charcoal'), ('minute', 1.12, 0.24, 0.14, 0.055, 'charcoal'),
                                                  ('second', 1.14, 0.34, 0.045, 0.075, 'tomato')):
        c = foot + up * (face + high_)
        tip = Shape.from_faces(np.array([c - twelve * back - across * wide * 0.4, c - across * wide / 2, c + twelve * long, c + across * wide / 2,
                                         c - twelve * back + across * wide * 0.4]) * CM, [np.arange(5)])
        if tip.face_normals()[0] @ up < 0:
            tip._turn_inside_out()
        hands[name] = tip.material('enamel', colour, 0.3)
        turns[name] = (c, twelve, up)
    return body, hands, turns
