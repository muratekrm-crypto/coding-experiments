"""The mulberry under which the street decides things. A stand-in with the right place and size: `node:tree`
holds all of it, so whoever builds the real one (it has to move in the wind) takes this away in one piece.

Its trunk is limed up to the height of a child, as every tree in the country is that stands near an office.
"""
import numpy as np

from lib import *
from lib.lean import limb, showing

from street.front_ground import height
from street.front_plan import OURS, TREE, low_ball


GREENS = ('green', 'olive', 'green_dark', 'green', 'olive', 'mustard', 'green', 'green_dark', 'olive')
MIDDLE = np.array([0.05, 4.65, 0.25])   # of the crown
EYES = np.array([(0.3, 1.6, 5.2), (0.0, 1.6, 17.5)]) - TREE  # our door, and the pavement over there
OUTLINE, LYING = 170, 330              # leaves


def leaf(long: float, colour: str, sides=1) -> Shape:
    """A mulberry leaf cut out of felt: a heart with a jagged edge, folded along its rib. It lies with its
    stalk at the origin and points to -z."""
    half = np.array([(0, 0.0, 0.0), (0.25, 0.05, 0.13), (0.46, 0.08, -0.20), (0.35, 0.07, -0.36), (0.38, 0.06, -0.52), (0, -0.10, -1.0)]) * long
    fan = [[0, k, k + 1] for k in range(1, 5)]
    top = join(*[showing(Shape.from_faces(half * [s, 1, 1], fan), (0, 1, 0)) for s in (-1, 1)])
    if sides == 2:
        top = join(top, showing(top.copy(), (0, -1, 0)).move(0, -0.007, 0))
    return top.smooth(20).project(seed=1).material('felt', colour)


def clumps(rng) -> tuple[Shape, np.ndarray]:
    """The crown is many small tufts round a few large ones, as one builds a tree for a model railway: the
    large ones keep the light out, the small ones make its edge. What lies inside another isn't there."""
    balls = []
    for i in range(9):
        a, out = i * 2.39996, 1.5 * np.sqrt((i + 0.4) / 9)
        balls.append((low_ball(1.15, 8, 5).scale(1.1, 0.8, 1.1), 1.0, (np.cos(a) * out + 0.05, 4.75 + 0.5 * np.sin(i * 2.1), np.sin(a) * out + 0.25), 'green_dark'))
    count = 84
    for i in range(count):
        up = 1 - 1.52 * (i + 0.5) / count          # open below, where Sabri keeps his chair
        a, out = i * 2.39996, np.sqrt(1 - up ** 2)
        k = 1 + 0.16 * np.sin(a * 2 + 0.6) + float(rng.uniform(-0.09, 0.09))
        r = float(rng.uniform(0.48, 0.74))
        ball_ = low_ball(r, 11, 6).scale(1, 0.84, 1).turn(*rng.uniform(0, 90, 3)).wobble(r * 0.09, r * 0.9, 300 + i)
        balls.append((ball_, r * 0.9, tuple(MIDDLE + np.array([np.cos(a) * out * 2.75, up * 1.85, np.sin(a) * out * 2.75]) * k), ('green', 'green_dark', 'green')[i % 3]))
    at = np.array([(*p, r) for _, r, p, _ in balls])
    parts = []
    for i, (ball_, _, p, colour) in enumerate(balls):
        ball_.move(*p).material('sponge', colour)
        c = ball_.face_centres()
        hidden = np.linalg.norm(c[:, None] - at[None, :, :3], axis=2) < at[None, :, 3] * 0.93 - 0.04
        hidden[:, i] = False
        seen = ~hidden.any(1)
        if seen.any():
            used, corners = np.unique(ball_.corners[np.repeat(seen, ball_.counts)], return_inverse=True)
            parts.append(Shape(ball_.v[used], ball_.counts[seen], corners.reshape(-1)).material('sponge', colour))
    return join(*parts).smooth(180).project(seed=3), at


def foliage(at: np.ndarray, rng) -> tuple[list[Shape], list[Shape]]:
    """Single leaves on the tufts, thick where our door and the far pavement look. Those that make the outline
    stand off it and show the eye their flat side, or it would see nothing but edges; they are cut from
    double felt, for the sky is behind them. The others lie on their tuft and have one side."""
    tufts = at[9:]
    outline, lying, taken = [], [], np.zeros((0, 3))
    while len(outline) < OUTLINE or len(lying) < LYING:
        x, y, z, r = tufts[int(rng.integers(len(tufts)))]
        d = rng.normal(size=3)
        d /= np.linalg.norm(d)
        p = np.array([x, y, z]) + d * r * [1, 0.92, 1]
        behind_wall = p[2] < OURS + 0.35 - TREE[2]
        if behind_wall or (np.linalg.norm(p - at[:, :3], axis=1) < at[:, 3] * 0.97).any():
            continue
        eyes = EYES - p
        eyes /= np.linalg.norm(eyes, axis=1)[:, None]
        facing = eyes @ d
        k = int(np.argmin(abs(facing - 0.1)))
        stands = abs(facing[k] - 0.1) < 0.3 and (p - MIDDLE) @ d > 0.9
        if not stands and facing.max() < 0.35 or len(outline if stands else lying) >= (OUTLINE if stands else LYING):
            continue
        if len(taken) and np.linalg.norm(taken - p, axis=1).min() < 0.15:
            continue
        taken = np.concatenate([taken, p[None]])
        n = len(taken)
        colour = GREENS[n % 9] if n % 9 != 5 or n % 2 else 'olive'
        if stands:
            one = leaf(float(rng.uniform(0.34, 0.50)), colour, 2)
            one.aim(tuple(eyes[k] + rng.normal(0, 0.28, 3)), tuple(d + [0, -0.35, 0] + rng.normal(0, 0.3, 3)))
            outline.append(one.move(p - d * 0.06))
        else:
            one = leaf(float(rng.uniform(0.32, 0.46)), colour)
            one.aim(tuple(d + rng.normal(0, 0.16, 3)), tuple([0, -1, 0] + rng.normal(0, 0.45, 3)))
            lying.append(one.move(p + d * 0.03))
    return outline, lying


def build(pack: Pack) -> None:
    rng = chance('mulberry', 2)
    trunk = limb([(0, -0.08, 0), (0.05, 0.7, 0.02), (-0.06, 1.5, 0.05), (0.08, 2.3, 0.0), (0.05, 2.75, 0.02)], (0.36, 0.25, 0.21, 0.23, 0.17), 10)
    trunk.warp(lambda p: p * np.column_stack([1 + 0.16 * np.sin(np.arctan2(p[:, 2], p[:, 0]) * 3 + p[:, 1] * 2), np.ones(len(p)), 1 + 0.12 * np.sin(np.arctan2(p[:, 2], p[:, 0]) * 4)]))
    forks = [limb(q, s, 6) for q, s in (
        ([(0.05, 2.2, 0), (0.7, 3.0, 0.3), (1.5, 3.9, 0.5), (1.9, 4.8, 0.4)], (0.14, 0.11, 0.08, 0.04)),
        ([(0.0, 2.4, 0), (-0.7, 3.2, 0.5), (-1.6, 3.8, 1.0), (-2.2, 4.5, 1.4)], (0.14, 0.11, 0.08, 0.04)),
        ([(0.05, 2.5, 0), (0.1, 3.4, -0.6), (-0.3, 4.3, -1.2), (-0.4, 5.2, -1.4)], (0.13, 0.10, 0.07, 0.04)),
        ([(0.05, 2.6, 0), (0.2, 3.6, 0.4), (0.1, 4.8, 1.0), (0.3, 5.8, 1.1)], (0.12, 0.09, 0.06, 0.03)))]
    wood = join(trunk, *forks).smooth(80).project(grain='y', seed=1).material('wood', 'wool_grey')
    wood.slice('y', [1.12]).material('paint', 'white', -0.7, where=lambda p, n: p[:, 1] < 1.12)

    crown, at = clumps(rng)
    outline, lying = foliage(at, rng)
    low = at[9:][np.argsort(at[9:, 1])[:12]]
    fruit = join(*[low_ball(0.045, 5, 3).scale(1, 1.5, 1).move(*(p[:3] + [float(rng.uniform(-0.3, 0.3)), -p[3] * 0.86, float(rng.uniform(-0.3, 0.3))])) for p in low]).material('resin', 'purple')
    node = pack.add('node:tree', at=TREE)
    node.add('tree-wood', wood, solid='round', allow=('floating',))
    node.add('tree-crown', join(crown, fruit), lods=(0.45, 0.2), allow=('floating',))
    # Further off only the leaves of the outline are left, and then none.
    node.add('tree-leaves', join(*lying), lods=(0.02,), allow=('floating',))
    node.add('tree-outline', join(*outline), lods=(0.6, 0.03), allow=('floating',))

    fallen = [leaf(0.15 + 0.01 * i, c).scale(1, 0.4, 1).turn(y=t).move(x, float(height(x, z)) + 0.016, z) for i, (x, z, t, c) in enumerate(((5.3, 8.3, 40, 'mustard'), (6.7, 7.5, 200, 'olive'), (4.2, 7.4, 120, 'mustard'), (2.7, 7.9, 290, 'green'), (8.6, 8.2, 10, 'olive'), (3.6, 9.6, 75, 'mustard')))]
    pack.add('tree-fallen', join(*fallen), allow=('floating',))
