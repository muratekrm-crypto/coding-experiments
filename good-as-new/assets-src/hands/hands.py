"""The player's two hands: young, a little too big for the arms they hang on, and not a pair.

The right one has a scar across the back, from something that slipped before this story, and a plaster
from yesterday. The left one wears a watch that is too big, and the pale mark of a ring nobody asks about.
Both lie as a right hand lies in front of its owner: the wrist at the origin, fingers towards -Z, the back
up. The left one is mirrored when it is finished. They are modelled half closed, so no grip is far from
the clay; the grips are in `src/hands/grips.ts`, what oil, water, heat and four weeks do in `skin.ts` and `days.ts`.
"""
from dataclasses import dataclass, field, replace

import numpy as np

from hands.anyhand import ARCH, FINGERS, Build, Hand, pose
from hands.marks import EVEN, SCAR, THUMBS, Line, away, blood, nail_rims, plaster, ribbons, touched, watch
from hands.sculpt import CM, swell
from hands.sleeve import Arm, sleeve, wear_in, weigh
from lib import Pack, Shape, Skeleton, join
from lib.chance import noise
from lib.ops import simplify

PACK = 'hands'
LIMIT = 36_000
# How much of each part is left in the copy for a hand further off: together under 5,000 triangles and no part more
# than a millimetre off. The watch is too small to be made simpler, the lines are left out.
COPIES = {'skin': (0.46,), 'sleeve': (0.53,), 'plaster': (0.56,)}


@dataclass(frozen=True)
class Side:
    """One of the two, as if it were a right hand. Another person is another `Side`: their bones and how thin, young
    or swollen they are in `build`, the sleeve in `arm`, and what became of them in `character`. The colour of the
    skin and the dirt belong to the game (`LivingHand`)."""
    key: str
    build: Build
    rest: dict
    arm: Arm
    seed: int
    plasters: tuple                         # finger, bone, cm along it, how wide, turned by
    patch: bool = False
    spots: tuple = ()
    skin_tris: int = 5500
    sleeve_tris: int = 2700


LONG = {'index': (5.0, 3.0, 2.1), 'middle': (5.5, 3.45, 2.2), 'ring': (5.05, 3.2, 2.15), 'little': (3.95, 2.4, 1.95)}
THICK = {'index': (1.12, 1.00, 0.93, 0.83), 'middle': (1.14, 1.03, 0.95, 0.85), 'ring': (1.08, 0.97, 0.90, 0.81), 'little': (0.95, 0.84, 0.78, 0.70)}
YOUNG = Build(long=LONG, thick=THICK, thumb=((-2.5, -1.0, -2.3), (4.95, 3.7, 2.5), (1.72, 1.28, 1.18, 1.02)),
              wrist=(2.55, 1.78), arm=(3.55, 3.0), knuckle=0.30, vein=0.5, lean=0.38, plump=0.6)
RIGHT = Side('r', YOUNG, pose((33, 47, 24, -9), (35, 48, 25, -2.5), (37, 50, 26, 6), (39, 50, 25, 15), ((-0.62, -0.13, -0.77), (-0.46, 0.70, 0.42), 9, 12)),
             Arm(), 5, (('index', 1, 1.45, 1.7, 0), ('middle', 1, 1.55, 1.4, 25), ('thumb', 2, 0.32, 1.15, 160)),
             patch=True, spots=((17.5, 150, 2.0, 0.75), (21.0, 200, 2.4, 0.5), (30.0, 100, 3.0, 0.4)))
LEFT = Side('l', replace(YOUNG, wrist=(2.5, 1.72), arm=(3.45, 2.95), knuckle=0.26, vein=0.65),
            pose((28, 40, 20, -10), (33, 46, 24, -2), (38, 52, 27, 6), (43, 54, 28, 16), ((-0.68, -0.10, -0.72), (-0.42, 0.74, 0.36), 7, 10)),
            Arm(elbow=(1.2, -1.6, 25.5), up=(0.16, 0.58, 0.80), rolled=14.4), 8,
            (('thumb', 1, 1.7, 1.5, 10), ('ring', 1, 1.6, 1.35, -20), ('index', 2, 0.30, 1.05, 170)),
            spots=((18.5, 60, 2.2, 0.55), (22.0, 170, 1.8, 0.65)))


def build(pack: Pack, fine=1.0, sides=(RIGHT, LEFT)) -> None:
    pack.slots(skin='skin_2', hair='skin_1', cloth_a='overall_blue', cloth_b='overall_worn')
    for side in sides:
        add(pack, side, fine)
    # What the day leaves on them comes and goes in the game; here is only what never washes out.
    pack.finish(ground=None, grime=0.0, dust=0.0, wear=0.0, reach=0.03)


def add(pack: Pack, side: Side, fine: float) -> None:
    k, arm = side.key, side.arm
    hand = Hand(side.rest, side.build, arm.way * 19.0)
    skin, lines = flesh(hand, side, fine)
    nails = hand.nails('hair', edge=('clay', 'hair'), below=('clay', 'hair'), lift=0.09)
    nails.uv1 = nail_numbers(nails, hand)
    whole = join(skin, nails)

    pieces = {'skin': whole, 'lines': lines, 'sleeve': weigh(wear_in(sleeve(arm, fine, side.sleeve_tris, side.patch, side.seed), arm, side.spots), arm)}
    for i, (name, bone, at, wide, turned) in enumerate(side.plasters):
        pieces[f'plaster_{name}'] = plaster(skin, hand, name, bone, at, wide, turned, seed=side.seed + i)
    turns = {}
    if k == 'l':
        pieces['watch'], hands, turns = watch(skin, hand)
        pieces.update(hands)

    bones = skeleton(k, hand, arm, turns)
    radii = {n: list(hand.thick(n)) for n in THUMBS}
    for name, shape in pieces.items():
        rename(shape, k, arm, name if name in turns else None)
        if k == 'l':
            shape.flip('x')
        # The rest pose goes along, so that nobody has to write it down twice. Both hands lie in the same
        # place and wear every plaster at once, so none of it may shade the others.
        props = dict(rest=side.rest, arch=ARCH, radii=radii) if name == 'skin' else {}
        pack.add(f'{k}_{name}', shape, skin=bones, lods=COPIES.get(name.split('_')[0], ()), touch=0, **props)


# --- skin ------------------------------------------------------------------------------------------------

def flesh(hand: Hand, side: Side, fine: float) -> tuple[Shape, Shape]:
    """The skin, and the lines that lie on it."""
    lines: list[Line] = []
    skin = hand.skin(side.skin_tris, 0.10 * fine, uneven=0.00022, seed=side.seed, extra=lambda h, stroke: character(h, stroke, hand, side, lines))
    folds = [Line(np.asarray(p), 0.022 + 0.055 * width, 0.62, dark) for p, width, dark in hand.creases] + nail_rims(hand)
    p = skin.v / CM
    red, holds = blood(p, hand), np.zeros(len(p))
    for one in folds:                                                                 # oil creeps out of a crease, and the skin beside it is rubbed red
        d = away(p, one)
        holds = np.maximum(holds, one.holds * 0.6 * np.clip(1 - d / 0.42, 0, 1) ** 1.4)
        red = np.maximum(red, 0.58 * np.clip(1.3 - d / 0.3, 0, 1))
    for one in lines:                                                                 # a scar's edge has never quite calmed down
        if one.shine == SCAR and one.wide > 0.07 and one.ends:
            red = np.maximum(red, 0.70 * np.clip(1.4 - away(p, one) / 0.3, 0, 1))
    skin.point['dirt'] = touched(p, hand)
    skin.uv1 = np.stack([np.clip(red, 0, 1), holds], 1)[skin.corners]
    skin.uv = unrolled(skin, hand)
    return skin, ribbons(skin, folds + lines)


def unrolled(skin: Shape, hand: Hand) -> np.ndarray:
    """The marks of the thumbs that made it run round each finger and round the arm, as one who rolls clay leaves
    them. Seen from six sides, as everything else is, a hand would be a patchwork."""
    p, bones = skin.v / CM, skin.bones
    main = np.array([b.rstrip('123') for b in bones])
    share = np.stack([skin.weights[:, main == n].sum(1) for n in THUMBS], 1)
    of_face = np.add.reduceat(share[skin.corners], skin.starts, axis=0) / skin.counts[:, None]
    part = np.where(of_face.max(1) > 0.5, of_face.argmax(1), -1)[skin.face_of_corner]
    middle, corner = skin.face_centres()[skin.face_of_corner] / CM, p[skin.corners]

    def round_(at, heads, tails, backs, r):
        """How far along a row of bones, and how far round the nearest of them."""
        q = at[:, None] - heads
        d = tails - heads
        long = np.linalg.norm(d, axis=1)
        t = np.clip((q * d).sum(2) / long, 0, long)
        off = np.linalg.norm(q - t[..., None] * (d / long[:, None]), axis=2)
        i = off.argmin(1)
        k = np.arange(len(at))
        side = np.cross(d / long[:, None], backs)
        angle = np.arctan2((q[k, i] * side[i]).sum(1), (q[k, i] * backs[i]).sum(1))
        return np.concatenate([[0], np.cumsum(long)[:-1]])[i] + (q[k, i] * (d / long[:, None])[i]).sum(1), angle, r
    def rolled(name, mine):
        if name:
            joints = hand.joints[name]
            row = joints[:-1], joints[1:], hand.backs[name], hand.thick(name)[1]
        else:
            row = np.array([hand.arm * 1.6]), np.array([[0, 0, -9.0]]), np.array([[0, 1.0, 0]]), 3.0
        along, angle, r = round_(corner[mine], *row)
        _, centre, _ = round_(middle[mine], *row)
        angle = centre + (angle - centre + np.pi) % (2 * np.pi) - np.pi     # no face reaches across the seam, which lies inside
        return np.stack([angle * r, along], 1), np.abs(centre)

    uv, turned = rolled(None, slice(None))
    for n, name in enumerate(THUMBS):
        some = share[skin.corners, n]
        mine = part == n
        near = np.flatnonzero(mine | (some > 0.02))
        own, off = rolled(name, near)
        # On the back it goes over into the hand without a seam: laid against it as well as it will go, then mixed.
        back = (off < 1.9) & (turned[near] < 1.9)
        both = back & (some[near] > 0.25) & (some[near] < 0.75)
        a, b = own[both], uv[near][both]
        m = (a - a.mean(0)).T @ (b - b.mean(0))
        turn = np.arctan2(m[0, 1] - m[1, 0], m[0, 0] + m[1, 1])
        c, s = np.cos(turn), np.sin(turn)
        own = (own - a.mean(0)) @ np.array([[c, s], [-s, c]]) + b.mean(0)
        mix = np.where(back, some[near], mine[near])[:, None]
        uv[near] = uv[near] * (1 - mix) + own * mix
    return uv * CM


def character(h, stroke, hand: Hand, side: Side, lines: list) -> None:
    """What makes it this hand and no other."""
    way = side.arm.way
    # two bones and a tendon in the arm, the outer one ending in a knob
    stroke([(-1.0, 1.9, 1.0), way * 6 + [-1.2, 2.2, 0], way * 12 + [-1.4, 2.6, 0]], -0.10, 1.5, (0.3, 0.4), soft=True)
    stroke([(0.8, 2.0, 2.2), way * 7 + [0.8, 2.4, 0], way * 13 + [0.6, 2.7, 0]], 0.14, 1.6, (0.4, 0.4), soft=True)
    swell(h, (side.build.wrist[0] * 0.92, 0.75, 1.5), (1.0, 0.9, 1.1), 0.22)
    for x, deep in ((-0.35, -0.10), (0.35, -0.08)):                                   # the two cords inside the wrist
        stroke([(x, -1.8, -0.6), way * 4 + [x, -2.0, 0], way * 9 + [x * 1.6, -2.4, 0]], deep, 0.6, (0.2, 0.5), soft=True)
    if side.key == 'r':
        # On the ridge behind the first knuckle: there a spanner that slips hits something, and there one sees it.
        path = np.array([(-3.0, 1.55, -7.9), (-2.55, 1.75, -6.9), (-2.0, 1.85, -5.8), (-1.8, 1.9, -4.7), (-2.15, 1.8, -3.6)])
        cut = _on(h, path)
        stroke(cut, -0.06, 0.42, (0.15, 0.2), 0.35)
        lines.append(Line(cut, 0.125, 0.0, 0, 0.3, SCAR))
        for t in (0.14, 0.31, 0.47, 0.64, 0.82):                                      # sewn by somebody in a hurry
            a, b = _along(cut, t - 0.02), _along(cut, t + 0.02)
            d = np.cross((b - a) / np.linalg.norm(b - a), (0, 1, 0)) + (b - a) * 0.6 * np.sin(t * 9)
            lines.append(Line(_on(h, np.array([_along(cut, t) + d * s for s in (-0.42, 0.0, 0.40)])), 0.052, 0.04, 0, 0.2, SCAR))
    else:
        ring = lambda turn: [hand.on('ring', 0, 1.5, 1.15 * np.cos(t), 1.15 * np.sin(t)) for t in np.radians(turn)]
        for turn in (np.linspace(-20, 200, 8), np.linspace(160, 380, 8)):             # years of the same ring leave a waist
            stroke(ring(turn), 0.06, 0.8, (0.1, 0.1), soft=True)
        lines.append(Line(_on(h, np.array(ring(np.linspace(-115, 115, 9)))), 0.23, 0.04, 0, 0, SCAR))
        swell(h, hand.on('thumb', 1, 0.3, 1.2), (0.8, 0.8, 0.8), 0.05)


def _on(h, points) -> np.ndarray:
    from hands.sculpt import line, onto
    return onto(h, line(points).at(np.linspace(0, 1, max(2 * len(points), 5))) / CM, 1.5)


def _along(points: np.ndarray, t: float) -> np.ndarray:
    d = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(points, axis=0), axis=1))])
    return np.array([np.interp(t * d[-1], d, points[:, i]) for i in range(3)])


def nail_numbers(nails: Shape, hand: Hand) -> np.ndarray:
    """A nail is pink in the middle, pale at the end, and dirty where it ends and where it begins."""
    c = nails.v[nails.corners] / CM
    red, holds, best = np.zeros(len(c)), np.zeros(len(c)), np.full(len(c), 9.0)
    for name in THUMBS:
        r, long = hand.thick(name)[3], np.linalg.norm(hand.joints[name][3] - hand.joints[name][2])
        at, d, back = hand.on(name, 2, 0), hand.on(name, 2, 1) - hand.on(name, 2, 0), hand.backs[name][2]
        q = c - at
        away = np.linalg.norm(q - np.clip(q @ d, 0, long)[:, None] * d, axis=1)
        mine = away < best
        best[mine] = away[mine]
        t = ((q @ d) / long - 0.44) / 0.86
        across = np.abs(q @ np.cross(d, back)) / r
        low = (q @ back) < r * 0.40
        red[mine] = np.where(t > 0.80, 0.05, 0.50)[mine]
        holds[mine] = np.clip(np.maximum(np.where(t > 0.80, 0.55, 0.0), np.maximum(np.clip(across - 0.45, 0, 1) * 1.6, np.clip(0.12 - t, 0, 0.12) * 5)), 0, 1)[mine]
        holds[mine & low & (t > 0.7)] = 1.0
    return np.stack([red, holds], 1)


# --- bones -----------------------------------------------------------------------------------------------

def skeleton(k: str, hand: Hand, arm: Arm, turns: dict) -> Skeleton:
    """The forearm has three bones in a row that share its turning, or the wrist would twist up like a sweet's
    paper. The upper arm has one at each end, so that the game can make it slimmer towards the eye."""
    s, w = Skeleton(k), np.array([-1.0 if k == 'l' else 1.0, 1, 1])
    elbow = np.array(arm.elbow, float)

    def bone(name, head, tail, parent, back):
        s.bone(f'{k}_{name}', np.asarray(head) * w * CM, np.asarray(tail) * w * CM, parent and f'{k}_{parent}', np.asarray(back) * w)
    bone('top', arm.shoulder + arm.to * 4, arm.shoulder, None, arm.inside)
    bone('upper', arm.shoulder, elbow, 'top', arm.inside)
    bone('fore1', elbow, elbow * 0.55, 'upper', (0, 1.0, 0))
    bone('fore2', elbow * 0.55, elbow * 0.2, 'fore1', (0, 1.0, 0))
    bone('fore3', elbow * 0.2, np.zeros(3), 'fore2', (0, 1.0, 0))
    for name, (head, tail, back, parent) in hand.bones.items():
        if name != 'forearm':
            bone(name, head, tail, 'fore3' if parent == 'forearm' else parent, back)
    for name, (middle, twelve, up) in turns.items():
        bone(name, middle, middle + twelve, 'fore3', up)
    return s


def rename(shape: Shape, k: str, arm: Arm, only=None) -> None:
    """From the kit's names to this side's, and the forearm shared out among its three bones."""
    if only:
        shape.bones, shape.weights = [f'{k}_{only}'], np.ones((len(shape.v), 1))
        return
    if 'forearm' in shape.bones:
        i = shape.bones.index('forearm')
        t = np.clip((shape.v / CM) @ arm.way / np.linalg.norm(arm.elbow), 0, 1)
        far = np.clip((t - 0.06) / 0.40, 0, 1)
        near = np.clip((t - 0.46) / 0.40, 0, 1)
        fore = shape.weights[:, i:i + 1] * np.stack([near, far - near, 1 - far], 1)
        shape.weights = np.concatenate([np.delete(shape.weights, i, 1), fore], 1)
        shape.bones = [b for b in shape.bones if b != 'forearm'] + ['fore1', 'fore2', 'fore3']
    shape.bones = [f'{k}_{b}' for b in shape.bones]
