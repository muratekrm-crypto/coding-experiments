"""The dark bay: the neighbour's half. Somebody began to render it, somebody began to whitewash it, and
children played in it; then the shutter was let down."""
import numpy as np

from lib import *
from lib.lean import brick, cut_out, peg

from shop.building_hand import drawn, write
from shop.building_parts import bricks
from shop.building_plan import DARK_BACK_WALL, DARK_WALL, WINDOWS
from shop.building_skin import Spot, blot, box_, crack, denser, mend, runs, skin, smear
from shop.building_walls import CEMENT, HIGH
from shop.building_windows import window

ROUND = 0.04        # metres that a wall goes on behind the next one, or the corner stands open


def hand(at, size: float, turn: float, left=False) -> list[Spot]:
    """A hand pressed into wet cement: a palm and five fingers."""
    c, s = np.cos(np.radians(turn)), np.sin(np.radians(turn))
    m = np.array([[c, s], [-s, c]])
    out = []
    for x, y, w, h, lean in ((0, 0, 0.46, 0.46, 0), (-0.19, 0.42, 0.1, 0.36, 10), (-0.065, 0.49, 0.105, 0.42, 3), (0.065, 0.47, 0.1, 0.4, -4), (0.18, 0.39, 0.09, 0.31, -11), (-0.33, 0.1, 0.1, 0.3, 48)):
        q = blot((0, 0), w, h, int(x * 100) + 50, 0.03, -lean, 10) + [x, y]
        q = q * [(-1 if left else 1), 1] * size @ m + at
        out.append(Spot(q, None, -0.0075, 0.009))
    return out


def kicks() -> list[Spot]:
    """What a dusty ball leaves on cement. One went high, and the pane up there is still missing."""
    out = []
    for i, (a, b, r) in enumerate(((-2.62, 0.98, 0.1), (-1.98, 0.7, 0.105), (-2.2, 1.52, 0.09), (-1.5, 0.42, 0.095), (-2.42, 1.75, 0.08), (-1.04, 1.02, 0.085))):
        whole = blot((a, b), r * 2, r * 1.9, 90 + i, 0.05, i * 40, 11)
        if i % 2:           # not every one hit it squarely
            bite = np.array([a, b]) + np.array([np.cos(i * 2.0), np.sin(i * 2.0)]) * r * 0.7
            d = whole - bite
            far = np.linalg.norm(d, axis=1)
            whole = bite + d * (np.maximum(far, r * 0.95) / far)[:, None]
        out.append(Spot(whole, ('concrete', 'rag_grey')))
    return out


def goal() -> Shape:
    """Chalk: two posts, a bar, and who was ahead when somebody called them in."""
    frame = [drawn(np.array(q), 0.026, 30 + i, cells=3, rubbed=0.32, step=0.04) for i, q in enumerate((((-3.02, 0.03), (-3.0, 0.7), (-3.03, 1.34)), ((-3.05, 1.33), (-2.2, 1.29), (-1.27, 1.32)), ((-1.29, 1.34), (-1.31, 0.7), (-1.28, 0.05))))]
    score = [drawn(np.array([(a, 1.43), (a + 0.008, 1.53)]), 0.011, 40 + i, soft=False, step=0.05) for i, a in enumerate((-2.96, -2.92, -2.885, -2.84, -2.74, -2.7, -1.62, -1.58, -1.53))]
    score.append(drawn(np.array([(-2.99, 1.45), (-2.81, 1.51)]), 0.011, 50, soft=False, step=0.07))
    return join(*frame, *score).move(0, 0.0014, 0).material('plaster', 'chalk', -0.5)


def dark_bay(pack: Pack) -> None:
    """The neighbour's half. Cement as high as an arm reaches, then the naked blocks."""
    red = ('brick', 'brown', 'brick', 'rust', 'brown', 'brick', 'felt_brown')
    block = (0.292, 0.195)

    side = DARK_WALL
    a0, a1 = side.ends
    rng = chance('render', 2)
    edge, a = [(a1, 1.98)], a1
    while a > a0 + 0.35:        # every scallop is one sweep of an arm
        w = rng.uniform(0.3, 0.95)
        top = rng.uniform(1.88, 2.1)
        edge += [(a - 0.03, top + 0.01), (a - w * 0.35, top + 0.045), (a - w * 0.7, top + 0.04), (max(a - w, a0 + 0.02), top - 0.01)]
        a -= w
    edge.append((a0, 1.95))
    hands = [*hand((-0.42, 1.6), 0.2, 8), *hand((-0.66, 1.45), 0.135, -12, True)]
    rust = [Spot(runs(0.74, 1.4, 1.84, (0.5, 0.86, 0.3, 0.62), 17), ('concrete', 'brown')), Spot(runs(-4.6, -4.35, 1.84, (0.3, 0.55), 18), ('concrete', 'concrete_dark'))]
    spots = [*hands, *rust, *kicks(), mend(smear((-3.6, 1.15), 0.9, 0.66, 51, 6), ('concrete', 'grey_cool'), 0.005, 0.03),
             crack([(-1.7, 2.0), (-1.75, 1.5), (-1.55, 1.0), (-1.62, 0.5)], 0.008, 51), crack([(1.0, 1.95), (1.05, 1.4), (0.92, 0.9)], 0.007, 52),
             crack([(-4.6, 1.9), (-4.5, 1.3), (-4.62, 0.7)], 0.007, 53)]
    render = skin([(a0, -0.02), (a1 + ROUND, -0.02), (a1 + ROUND, 1.98), *edge], (), spots, CEMENT, seed=12, step=0.42)
    lip = _edge_of(np.array(edge), 0.0, -0.026).material(*CEMENT)
    panes = [WINDOWS['dark_1'], WINDOWS['dark_2']]
    upper = _walled(a0, a1 + ROUND, 1.84, HIGH + 0.02, panes, block, red, 13, _limed((-4.35, -3.3, -2.75)))
    solid, glass = zip(*[window(w, g, 80 + i, special=s, bars=5) for i, (w, g, s) in enumerate(zip(panes, ((3, 2), (3, 2)), ({(0, 1): 'card', (1, 0): 'wiped'}, {(2, 0): 'gone', (0, 0): 'star'})))])
    lintels = [brick(w[1] - w[0] + 0.36, 0.05, 0.11, 0.008, (4, 0, 0)).move((w[0] + w[1]) / 2, -0.036, -w[3] - 0.045).material(*CEMENT) for w in panes]
    frames = [_surround(w) for w in panes]
    sum_ = write('240+75', 0.075, 0.0045, 9).move(-1.05, 0.0012, -1.78)
    line = drawn(np.array([(-1.3, 1.72), (-1.05, 1.725), (-0.8, 1.715)]), 0.004, 4).move(0, 0.0012, 0)
    total = write('315 ?', 0.075, 0.0045, 10).move(-1.02, 0.0012, -1.64)
    pack.add('dark_wall', side.lay(join(render, lip, upper, *solid, *lintels, *frames, goal(), join(sum_, line, total).material('wood_painted', 'red', -0.4))))
    pack.add('dark_wall-panes', side.lay(join(glass)), draw='glass')

    side = DARK_BACK_WALL
    a0, a1 = side.ends
    edge = [(a1, 1.95), (-2.95, 1.98), (-3.3, 2.05), (-3.55, 1.94), (-3.85, 2.02), (-4.12, 1.86), (-4.4, 1.9), (-4.62, 1.66), (-4.6, 1.4), (-4.78, 1.22), (-4.72, 0.92), (-4.92, 0.72), (-4.86, 0.42), (-5.04, 0.24), (-5.0, -0.02)]
    render = skin([(-5.0, -0.02), (a1, -0.02), *edge[:-1]], (), [crack([(-3.4, 1.98), (-3.45, 1.4), (-3.3, 0.8)], 0.008, 61), crack([(-4.2, 1.8), (-4.0, 1.2), (-4.1, 0.6)], 0.006, 62)], CEMENT, seed=14, step=0.42)
    lip = _edge_of(np.array(edge), 0.0, -0.026).material(*CEMENT)
    low = _walled(a0 - ROUND, -4.55, -0.05, 1.95, (), block, red, 15, lambda a, b: 0.72)
    behind = _walled(-4.55, -3.2, 1.56, 1.95, (), block, red, 17, _limed((-5.75, -4.75)))     # where the render stops lower
    high = _walled(a0 - ROUND, a1, 1.95, HIGH + 0.02, (), block, red, 16, _limed((-5.75, -4.75)))
    pack.add('dark_back', side.lay(join(render, lip, low, behind, high)))
    pack.add('dark_mortar', heap(), solid=True)


def _edge_of(line: np.ndarray, y0: float, y1: float) -> Shape:
    g = np.stack([np.column_stack([line[:, 0], np.full(len(line), y), -line[:, 1]]) for y in (y0, y1)], 1)
    g[:, 1] += [0, 0, -0.012]
    s = Shape.grid(g)
    if s.face_vectors()[:, 2].sum() > 0:
        s._turn_inside_out()
    return s


def _limed(ladder):
    """Whitewash, begun from a ladder: as far as an arm reaches from every place where it stood."""
    def much(a, b):
        near_ = max(1 - ((a - at) / 0.72) ** 2 - ((b - 2.0) / (1.45 - 0.3 * i)) ** 2 for i, at in enumerate(ladder))
        return np.clip(near_ * 5, 0, 0.88)
    return much


def _walled(a0, a1, b0, b1, windows, block, colours, seed, wash=None) -> Shape:
    """Hollow bricks, the mortar pressed out between them. Bricks at a window end where it begins."""
    parts, places = [], sorted({a0, a1, *[w[k] for w in windows for k in (0, 1)]})
    if not windows:
        return bricks((a0, b0), (a1, b1), None, block, seed, -0.026, colours, 0.017, wash=wash, plain=3.1).paint('dirt', 0.42)
    for l, r in zip(places, places[1:]):
        hit = next((w for w in windows if w[0] <= l + 1e-6 and r <= w[1] + 1e-6), None)
        spans = [(b0, b1)] if hit is None else [(b0, hit[2]), (hit[3], b1)]
        parts += [bricks((l, lo), (r, hi), None, block, seed, -0.026, colours, 0.017, wash=wash, plain=3.1).paint('dirt', 0.42) for lo, hi in spans]
    return join(parts)


def _surround(w) -> Shape:
    """Mortar smeared round a window, to hide what is behind."""
    a0, a1, b0, b1 = w
    rng = chance('surround', *w)
    outer = denser(box_(a0 - 0.07, a1 + 0.07, b0 - 0.06, b1 + 0.02), 0.13)
    outer = outer + rng.normal(0, 0.013, outer.shape)
    return skin(outer, [box_(a0, a1, b0, b1)], (), CEMENT, step=9.0, deep=0.036, seed=2).move(0, 0.002, 0)


def heap() -> Shape:
    """The last bucket of mortar, and the trowel that went hard in it."""
    lump_ = lathe([(0.36, -0.01), (0.3, 0.05), (0.21, 0.1), (0.13, 0.15), (0.05, 0.17), (0, 0.172)], sides=14, wobble=0).smooth(60)
    lump_.scale(1.15, 1, 0.85).warp(lambda p: p + noise3(p, 0.16, 5) * [0.035, 0.022, 0.035]).stand(-0.012).material(*CEMENT)
    blade = cut_out([(0, 0.17), (-0.055, 0.06), (-0.05, 0), (0.05, 0), (0.055, 0.06)], 0.002, 0).material('rust', 'rust')
    neck = peg((0, 0.002, 0), (0, 0.05, 0.05), 0.006, 6).material('rust', 'rust')
    grip = peg((0, 0.05, 0.045), (0, 0.065, 0.17), 0.015, 8).material('wood', 'oak')
    trowel = join(blade, neck, grip).turn(x=58).turn(y=24).move(0.03, 0.2, 0.0)
    crumbs = [ball(r, sides=5, wobble=0).scale(1, 0.6, 1).move(x, -0.005, z).material(*CEMENT) for x, z, r in ((0.45, 0.1, 0.02), (0.38, 0.25, 0.014), (-0.3, 0.3, 0.022), (0.1, 0.38, 0.017))]
    return join(lump_, trowel, *crumbs).project().move(-5.3, 0, -1.75)
