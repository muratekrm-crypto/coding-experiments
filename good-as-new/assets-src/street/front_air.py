"""What crosses the picture above everybody's heads: poles, and cables that were each going to be the last."""
import numpy as np

from lib import *
from lib.lean import peg, wire
from lib.shape import vec

from street.front_plan import OURS, POLES, THEIRS, low_ball, rope_line


def _pole(x, z, high, seed, arms=1) -> tuple[Shape, list[np.ndarray]]:
    """A trunk that was straight in the wood, and the places on it where a cable holds."""
    rng = chance('pole', seed)
    lean = rng.normal(0, 0.10, 2)
    top = vec(x + lean[0], high, z + lean[1])
    shaft = lathe([(0.15, 0), (0.135, high * 0.5), (0.105, high), (0.0, high + 0.07)], sides=8, wobble=0).warp(lambda p: p + np.outer(p[:, 1] / high, [lean[0], 0, lean[1]]) + np.outer(0.05 * np.sin(p[:, 1] / high * 3), [1, 0, 0])).move(x, -0.05, z)
    parts = [shaft.material('wood', 'wool_grey', -0.2).paint('dirt', lambda p, n: np.clip(0.9 - p[:, 1] / 1.4, 0, 0.8))]
    holds = []
    for k in range(arms):
        y = high - 0.35 - 0.62 * k
        tilt = float(rng.normal(0, 0.05))
        parts.append(peg((x + lean[0], y - tilt, z - 0.85), (x + lean[0], y + tilt, z + 0.85), 0.05, 4).material('wood', 'walnut'))
        for s in (-0.75, -0.3, 0.3, 0.75):
            at = vec(x + lean[0], y + 0.05 + tilt * s, z + s)
            parts.append(lathe([(0.02, 0), (0.05, 0.02), (0.035, 0.07), (0.05, 0.08), (0, 0.14)], sides=6, wobble=0).move(at).material('porcelain', 'white'))
            holds.append(at + [0, 0.11, 0])
    return join(*parts), holds


def build(pack: Pack) -> None:
    poles, holds = [], []
    for i, (x, z) in enumerate(POLES):
        s, h = _pole(x, z, (8.1, 7.8, 7.9, 8.3)[i], 40 + i, (2, 1, 1, 1)[i])
        poles.append(s)
        holds.append(h)
    a, b, c, d = holds                  # from the shop: right, left, far right, far left
    box_ = join(lathe([(0, 0), (0.26, 0.02), (0.29, 0.1), (0.29, 0.85), (0.24, 0.93), (0, 0.95)], sides=9, wobble=0).smooth(50).move(POLES[0][0] + 0.12, 5.7, POLES[0][1] - 0.42).material('sheet', 'zinc'), peg((POLES[0][0] - 0.05, 5.68, POLES[0][1] - 0.7), (POLES[0][0] - 0.05, 5.68, POLES[0][1] + 0.1), 0.04, 4).material('steel', 'iron'))
    nest = lathe([(0.1, 0), (0.5, 0.12), (0.62, 0.34), (0.5, 0.36), (0.3, 0.26), (0, 0.24)], sides=11, wobble=0.05).move(POLES[2][0], 7.86, POLES[2][1]).material('rope', 'pine')      # the storks are in Africa and will want it back
    twigs = [peg(np.array([np.cos(t), 0, np.sin(t)]) * 0.45 + [POLES[2][0], 8.0 + 0.1 * np.sin(t * 3), POLES[2][1]], np.array([np.cos(t + 0.5), 0, np.sin(t + 0.5)]) * 0.86 + [POLES[2][0], 8.12 + 0.1 * np.sin(t * 5), POLES[2][1]], 0.012, 3) for t in np.arange(11) * 0.571]
    pack.add('air-poles', join(*poles, box_, nest, join(*twigs).material('wood', 'oak')), allow=('floating',))

    lines = []
    for one, two, sag in ((a, b, 0.75), (c, a, 0.6), (b, d, 0.55)):
        for k in range(4):
            lines.append(rope_line(one[k], two[k], sag * (0.88 + 0.09 * k), 0.013, 'charcoal', 3, 9))
    for start, end, sag, colour in ((a[4], (-5.4, 5.66, OURS + 0.07), 0.55, 'charcoal'), (a[5], (-8.9, 4.4, OURS), 0.5, 'charcoal'), (b[0], (9.4, 4.5, OURS), 0.4, 'charcoal'), (b[1], (4.0, 5.9, OURS), 0.5, 'charcoal'), (a[6], (-10.1, 6.6, THEIRS), 0.3, 'charcoal'),
                                    (a[7], (-3.3, 6.2, THEIRS), 0.45, 'charcoal'), (b[2], (3.9, 6.5, THEIRS), 0.35, 'charcoal'), (b[3], (11.4, 4.4, THEIRS), 0.25, 'charcoal'), (d[0], (24.4, 6.0, OURS), 0.4, 'charcoal'), (c[1], (-25.6, 5.6, OURS), 0.4, 'charcoal'), (c[3], (-24.0, 4.5, THEIRS), 0.3, 'charcoal'),
                                    ((-5.4, 5.58, OURS + 0.05), (-3.4, 6.3, THEIRS), 1.1, 'sanayi_blue')):      # Sabri's own line to the house across, from before Cengiz
        lines.append(rope_line(start, end, sag, 0.011, colour, 3, 8))
    pack.add('air-cables', join(*lines), allow=('floating',))

    # A pair of boots, thrown up the day somebody finished his time as an apprentice.
    p = a[2] * 0.62 + b[2] * 0.38 - [0, 0.74, 0]
    boot = lambda: join(lathe([(0.05, 0), (0.055, 0.12), (0.06, 0.2), (0, 0.2)], sides=7, wobble=0), low_ball(0.06, 7, 4).scale(0.95, 0.8, 1.7).move(0, 0.03, 0.07)).material('vinyl', 'brown')
    pack.add('air-boots', join(boot().turn(x=-35, y=20).move(0.07, -0.52, 0), boot().turn(x=-28, y=200).move(-0.06, -0.62, 0.02), wire([(0.07, -0.34, 0), (0, 0, 0), (-0.06, -0.44, 0.02)], 0.008, 3).material('rope', 'cream')), at=tuple(p), swings=True, allow=('floating',))
    # And a kite that will come down when it wants to.
    k = b[0] * 0.7 + d[0] * 0.3 - [0, 0.4, 0]
    q = np.array([(0, 0.5, 0), (-0.33, 0.1, 0.03), (0, 0.1, 0.07), (0.33, 0.1, 0.03), (0, -0.45, 0)])
    sail = Shape.from_faces(q, [[0, 1, 2], [0, 2, 3], [4, 2, 1], [4, 3, 2]])
    sail = join(sail, Shape.from_faces(q - [0, 0, 0.006], [[2, 1, 0], [3, 2, 0], [1, 2, 4], [2, 3, 4]])).project(seed=1).material('paper', 'yellow').material('paper', 'tile_blue', where=lambda p, n: p[:, 0] * p[:, 1] > 0.005)
    tail = wire([(0, -0.45, 0), (0.12, -0.8, 0.03), (-0.05, -1.15, 0.0), (0.1, -1.5, 0.05)], 0.008, 3, 'soft').material('rope', 'cream')
    pack.add('air-kite', join(sail, tail).turn(z=24), at=tuple(k), swings=True, allow=('floating',))
