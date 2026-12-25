"""The walls of the bay and what happened to them.

It was tiled as far as the money went and painted to look tiled where it didn't. The dark bay was the
neighbour's (building_dark.py); the wall between was knocked out, and its scar still runs over floor,
door wall and corner.
"""
import numpy as np

from lib import *
from lib.lean import brick, cut_out, face, ink, peg
from lib.ops import trim

from shop.building_finds import eye_tile, lid_tile, number_plate, oil_tin_tile, scrape, slate_tile
from shop.building_hand import drawn, write
from shop.building_parts import bricks, mortar, nail, rag, screw, tile, tiles
from shop.building_plan import (BACK, BACK_DOOR, BACK_WALL, DARK_DOOR, DOOR, DOOR_WALL,
                                FRONT, LEFT, LEFT_WALL, LONG_BEAM_LOW, RIGHT, RIGHT_WALL, STOVE_HOLE, TILED, TOP, WINDOWS)
from shop.building_skin import Spot, blot, box_, coats, crack, fallen, mend, pale, skin, smear, tide
from shop.building_windows import window

HIGH = TOP - 0.03
OLD = ('plaster', 'plaster_old')
CEMENT = ('concrete', 'concrete')
# What the scraper found, from the first coat down to the plaster.
COATS = (('paint', 'plaster_blue', -0.4), ('paint', 'cream', -0.4), ('paint', 'pink', -0.4), ('paint', 'plaster_green', -0.4), ('plaster', 'white'))


def under_roof(points, wall=None) -> np.ndarray:
    """Plaster that came down from under the roof: its upper edge is the wall's."""
    q = np.array(points, float)
    rng = chance('under', len(q))
    q[1:-1] += rng.normal(0, 0.012, (len(q) - 2, 2))
    q[:, 1] = np.minimum(q[:, 1], HIGH - 0.02)
    return q if wall is None else np.column_stack([np.minimum(q[:, 0], wall), q[:, 1]])


def laid_bare(hole: np.ndarray, seed: int) -> Shape:
    """The bricks behind plaster that came down: burnt more or less, laid by eye, the joints full of pale mortar."""
    return bricks(hole.min(0) - 0.03, hole.max(0) + 0.03, hole, seed=seed, gap=0.014, joint='plaster_old', uneven=0.006,
                  colours=('brick', 'brick', 'rust', 'brick', 'brown', 'rust_light'))


def brush_edge(a0: float, a1: float, b: float, seed: int, wave=0.004) -> list:
    """The upper edge of a coat of paint, from right to left."""
    a = np.arange(a1, a0, -0.11)
    rng = chance('brush', a0, a1, seed=seed)
    return [(a1, b), *[(x, b + rng.normal(0, wave)) for x in a[1:]], (a0, b)]


def dado(a0: float, a1: float, seed: int, look=('paint', 'tile_blue', -0.35)) -> Spot:
    """Oil paint to the height of the tiles, for the part of the wall that never got any."""
    return Spot(np.array([(a0, -0.02), (a1, -0.02), *brush_edge(a0, a1, TILED, seed)]), look)


def painted_joints(a0: float, a1: float, seed: int, lost: float) -> Shape:
    """Somebody painted the joints of tiles onto the paint, with a ruler at first. `lost` metres on, the
    patience went."""
    rng = chance('joints', a0, seed=seed)
    parts, a, k = [], a0 + 0.2, 0
    while a < min(a1, a0 + lost + 0.5):
        care = np.clip((a - a0 - lost * 0.45) / lost, 0, 1)
        top = TILED - 0.03 if care < 0.5 else rng.uniform(0.7, 1.35)
        n = 7
        line = np.column_stack([a + np.cumsum(rng.normal(0, 0.0015 + 0.012 * care, n)), np.linspace(0.04, top, n)])
        parts.append(drawn(line, 0.009, seed + k, step=0.14))
        a, k = a + 0.2 + rng.normal(0, 0.003 + 0.02 * care), k + 1
    for j in range(1, 8):
        end = min(a1, a0 + lost * (1.15 - 0.12 * ((j * 5) % 7) / 7) - 0.07 * (7 - j))
        n = max(4, int((end - a0) / 0.25))
        t = np.linspace(0, 1, n)
        line = np.column_stack([a0 + (end - a0) * t, 0.2 * j + np.cumsum(rng.normal(0, 0.0012 + 0.006 * t, n)) + 0.03 * np.clip(t - 0.75, 0, 1) * (j % 3 - 1)])
        parts.append(drawn(line, 0.009, seed + 50 + j, step=0.14))
    return join(parts).move(0, 0.0014, 0).material('paint', 'cream', -0.3)


def right_wall(pack: Pack) -> None:
    """Where one works. Over Sabri's stool a pale square: a photograph hung there until not long ago."""
    side = RIGHT_WALL
    a0, a1 = BACK, FRONT
    special = {(1, 2): 'missing', (2, 2): 'crack', (2, 1): 'white', (3, 1): 'white', (3, 2): 'white', (4, 0): 'missing', (1, 5): 'chip',
               (21, 6): 'crack', (22, 5): 'crack', (23, 5): 'crack', (23, 4): 'chip', (24, 3): 'crack', (25, 3): 'crack', (26, 2): 'crack', (27, 1): 'chip', (28, 0): 'missing',
               (25, 5): 'flower', (30, 5): 'flower', (27, 4): 'hole', (31, 1): 'brown', (32, 1): 'brown', (31, 2): 'brown', (29, 6): 'mustard', (33, 3): 'hole',
               (36, 4): 'white', (37, 1): 'crack', (39, 2): 'missing', (40, 2): 'missing', (40, 1): 'missing', (41, 5): 'chip', (43, 3): 'flower', (45, 3): 'hole',
               (46, 3): 'hole', (44, 1): 'crack', (45, 0): 'chip', (47, 6): 'white', (48, 5): 'plaster_green', (48, 4): 'plaster_green', (47, 0): 'missing', (35, 0): 'crack',
               (24, 7): 'white', (25, 7): 'white', (38, 7): 'brown', (41, 7): 'missing'}
    # Behind the bench and its board nobody will ever see how a tile was set.
    set_, bare = tiles(-5.0, a1, special, 11, far=lambda a: a < -0.7)
    fell_1 = under_roof([(1.45, 4), (1.47, 3.72), (1.44, 3.38), (1.62, 3.2), (1.6, 3.02), (1.85, 2.88), (2.1, 2.96), (2.3, 2.8), (2.52, 3.05), (2.86, 3.1), (2.9, 3.34), (3.2, 3.42), (3.22, 3.66), (3.42, 3.72), (3.46, 4)])
    fell_2 = fallen((-4.05, 2.98), 0.34, 0.5, 8, 24)
    fell_3 = under_roof([(-6.9, 4), (-6.82, 3.7), (-6.5, 3.62), (-6.42, 3.4), (-6.1, 3.46), (-5.98, 3.75), (-5.7, 3.8), (-5.66, 4)])
    window_ = box_(4.02, 4.78, 2.42, 3.16)     # there used to be a view, until the neighbour built
    damp = blot((-2.35, 3.35), 1.5, 1.65, 31, 0.16, 0, 34)
    damp = damp[damp[:, 1] < HIGH + 0.3]
    damp[:, 1] = np.minimum(damp[:, 1], HIGH - 0.015)
    spots = [
        dado(a0, -5.0, 1),
        Spot(damp, ('plaster', 'beige'), step=0.11), Spot(blot((-2.3, 3.3), 1.12, 1.15, 32, 0.15, 0, 30), OLD),
        Spot(blot((-2.2, 3.42), 0.72, 0.7, 33, 0.16, 0, 26), ('plaster', 'cream')),
        pale((0.72, 2.02), 0.33, 0.43, 1, lean=0.8),
        *[pale(p, w, h, i + 5, lean=l) for i, (p, w, h, l) in enumerate((((-6.55, 1.92), 0.42, 0.3, 0.6), ((-5.75, 1.88), 0.24, 0.32, -1.2)))],
        # A pipe burst behind the plaster; whoever closed it had only cement, and a bucket too much of it.
        mend([(-0.44, TILED), (-0.27, TILED), (-0.25, 2.3), (-0.29, 2.9), (-0.24, 3.4), (-0.15, 3.5), (-0.3, 3.62), (-0.47, 3.5), (-0.4, 3.0), (-0.45, 2.4)], CEMENT, 0.006, 0.02),
        mend(smear((0.42, 3.2), 0.74, 0.3, 12, 14), ('plaster', 'chalk'), 0.005, 0.02),
        mend(smear((3.28, 2.05), 0.36, 0.3, 15, -8), ('plaster', 'grey_warm'), 0.004, 0.02),
        # Three tries at a new colour. The wall has been waiting for the decision ever since.
        *[Spot(np.array([(a, 1.84), (a + 0.13, 1.845), (a + 0.135, 2.04 + 0.03 * k), (a + 0.1, 2.08 + 0.02 * k), (a + 0.04, 2.06), (a, 2.09 - 0.02 * k)]), ('paint', c, -0.4))
          for k, (a, c) in enumerate(((1.02, 'plaster_blue'), (1.18, 'mustard'), (1.35, 'pink')))],
        crack([(1.4, 1.52), (1.43, 2.0), (1.39, 2.55), (1.44, 3.0), (1.46, 3.36)], 0.009, 1),
        crack([(-1.18, 2.2), (-1.13, 2.7), (-1.2, 3.2), (-1.14, 3.8)], 0.009, 3), crack([(-3.38, 2.15), (-3.3, 2.7), (-3.36, 3.3), (-3.3, 3.85)], 0.008, 4),
        crack([(3.66, 1.52), (3.62, 1.95), (3.7, 2.4), (3.64, 2.85)], 0.007, 5), crack([(-1.14, 2.7), (-0.8, 2.85), (-0.52, 3.12)], 0.006, 6),
        crack([(2.3, 2.79), (2.42, 2.4), (2.36, 1.98), (2.6, 1.55)], 0.007, 7), crack([(4.78, 3.16), (4.86, 3.5), (4.84, 3.9)], 0.007, 8),
        crack([(-6.6, 2.4), (-6.2, 2.9), (-6.25, 3.5)], 0.006, 9), crack([(-5.4, 1.9), (-5.2, 2.5), (-5.3, 3.3), (-5.1, 3.9)], 0.007, 10)]
    outline = [(a0, -0.02), (a1, -0.02), (a1, HIGH), (a0, HIGH)]
    wall = skin(outline, [fell_1, fell_2, fell_3, window_], spots, OLD, seed=3, deep=0.04, torn=3)
    wall.paint('dirt', (tide(damp, 0.05, 0.75, 0.22, 4)))
    behind = [laid_bare(q, i) for i, q in enumerate((fell_1, fell_2, fell_3))]
    parts = [wall, *behind, *[mortar(q, 7 + i) for i, (q, w) in enumerate(bare) if w != 'hole'], old_window(window_)]
    pack.add('right_wall', side.lay(join(parts)))

    tile_at = lambda i, j: (-5.0 + 0.2 * i + 0.1, 0.2 * j + 0.1)
    fill = [side.hang(s, *at) for s, at in ((oil_tin_tile(), tile_at(27, 4)), (lid_tile(), tile_at(33, 3)), (number_plate(), (-5.0 + 0.2 * 46, 0.7)))]
    fill += [side.hang(mortar(box_(-0.19, 0.19, -0.095, 0.095), 3), -5.0 + 0.2 * 46, 0.7)]
    fake = side.lay(painted_joints(a0, -5.0, 4, 1.0))
    pack.add('right_wall-tiles', join(
        side.lay(set_), *fill, fake,
        side.hang(nail(0.003, 0.03, 20), 0.74, 2.262), *[side.hang(nail(0.0026, 0.024, b), a, y) for a, y, b in ((-6.55, 2.1, 10), (-5.74, 2.07, -30), (2.1, 2.75, 0), (3.5, 2.12, 35))],
        side.hang(write('bu mu?', 0.055, 0.005, 5).material('wood_painted', 'grey_dark', -0.4), 1.24, 1.775, 0.0015),
        side.hang(rag((0, 0, 0), 0.13, 'rag_grey', 3), 4.3, HIGH, 0.01)))


def old_window(q: np.ndarray) -> Shape:
    """Closed with whatever blocks there were, the sill still in place and still used as one."""
    (a0, b0), (a1, b1) = q.min(0), q.max(0)
    blocks = bricks((a0 - 0.02, b0 - 0.02), (a1 + 0.02, b1 + 0.02), None, (0.29, 0.195), 4, -0.045, ('grey_warm', 'concrete', 'grey_cool'), 0.018)
    sill = brick(a1 - a0 + 0.16, 0.03, 0.15, 0.007, (5, 0, 0)).turn(x=1.5).material('concrete', 'chalk')
    sill.turn(x=90).move((a0 + a1) / 2, 0.052, -b0 + 0.006)
    rod = [peg((a0 - 0.05, 0.03, -b1 - 0.05), (a0 + 0.42, 0.03, -b1 - 0.04), 0.005, 5).material('steel', 'brass'),
           *[lathe([(0.011, 0), (0.014, 0.004), (0.011, 0.008)], sides=8, wobble=0).turn(z=90).move(a0 + x, 0.03, -b1 - 0.02).material('brass', 'brass') for x in (0.02, 0.05, 0.31)]]
    return join(blocks, sill, *rod)


def left_wall(pack: Pack) -> None:
    """Behind the stairs. Here somebody wanted to paint, began to scrape and found five others before him."""
    side = LEFT_WALL
    a0, a1 = side.ends
    special = {(1, 5): 'missing', (2, 5): 'missing', (2, 4): 'chip', (0, 2): 'white', (4, 3): 'crack', (5, 2): 'crack', (6, 1): 'missing', (7, 1): 'brown', (8, 4): 'flower',
               (10, 5): 'missing', (11, 5): 'missing', (11, 6): 'chip', (12, 2): 'hole', (3, 0): 'chip', (0, 0): 'missing', (0, 1): 'missing', (3, 7): 'brown', (1, 3): 'hole'}
    set_, bare = tiles(a0, 5.0, special, 23)
    # Between the column and the loft it came down in one piece, one night. Nobody was under it.
    fell = under_roof([(3.38, 4), (3.4, 3.6), (3.37, 3.3), (3.42, 2.95), (3.66, 2.82), (3.74, 2.62), (4.1, 2.56), (4.2, 2.72), (4.52, 2.7), (4.6, 2.96), (4.95, 3.08), (4.98, 3.4), (5.3, 3.5), (5.34, 3.76), (5.5, 4)])
    low = fallen((6.75, 2.62), 0.42, 0.3, 21)
    spots = [
        dado(5.0, a1, 2),
        *coats((2.82, 2.03), 0.62, 0.72, COATS, 9, 12), *coats((3.52, 1.86), 0.3, 0.2, COATS[:3], 12, -20),
        pale((4.3, 2.2), 0.46, 0.33, 9, lean=-1.5), pale((6.2, 3.05), 0.3, 0.4, 10), pale((6.1, 1.95), 0.36, 0.28, 11, lean=1),
        mend(smear((5.75, 2.75), 0.5, 0.34, 17, 6), ('plaster', 'chalk'), 0.005, 0.02),
        # A coat of blue was begun up here with what was left in a bucket.
        Spot(np.array([(2.2, 2.86), (2.34, 2.84), (2.36, 2.9), (2.49, 2.88), (2.5, 2.8), (2.62, 2.81), (2.63, 2.97), (2.75, 2.96), (2.78, 3.08), (2.89, 3.06), (2.9, 3.3), (3.02, 3.32), (3.01, 3.94), (2.2, 3.94)]), ('paint', 'plaster_blue', -0.4)),
        crack([(3.36, 1.55), (3.41, 2.1), (3.36, 2.55), (3.4, 2.94)], 0.009, 21), crack([(4.1, 2.55), (4.02, 2.2), (4.12, 1.85), (3.98, 1.56)], 0.006, 22),
        crack([(5.0, 1.55), (5.06, 2.15)], 0.007, 23), crack([(5.6, 2.4), (6.0, 2.8), (6.15, 3.3)], 0.006, 24), crack([(6.9, 2.5), (7.1, 3.0), (6.95, 3.7)], 0.007, 25)]
    wall = skin([(a0, -0.02), (a1, -0.02), (a1, HIGH), (a0, HIGH)], [fell, low], spots, OLD, seed=4, deep=0.04, torn=2)
    behind = [laid_bare(q, 30 + i) for i, q in enumerate((fell, low))]
    pack.add('left_wall', side.lay(join(wall, *behind, *[mortar(q, 40 + i) for i, (q, w) in enumerate(bare) if w != 'hole'])))
    fill = [side.hang(slate_tile(), a0 + 0.3, 0.7), side.hang(eye_tile(), a0 + 2.5, 0.5)]
    scraper = join(cut_out([(-0.035, 0.0), (0.035, 0.0), (0.02, 0.09), (-0.02, 0.09)], 0.0015, 0).material('steel', 'steel'),
                   cut_out(rounded([(-0.014, 0.085), (0.014, 0.085), (0.017, 0.19), (-0.017, 0.19)], 0.008, 1), 0.02, 0.006).move(0, -0.009, 0).material('wood', 'oak'))
    pack.add('left_wall-tiles', join(
        side.lay(set_), *fill, side.lay(painted_joints(5.0, a1, 6, 0.8)),
        side.hang(scraper.turn(y=172), 3.16, 2.36, 0.022), side.hang(nail(0.003, 0.04), 3.14, 2.4),
        *[side.hang(nail(0.0026, 0.024, b), a, y) for a, y, b in ((4.3, 2.385, 15), (6.2, 3.27, 0), (6.1, 2.11, 30))]))


def back_wall(pack: Pack) -> None:
    """The office below, the loft above. No tiles were left for it, so somebody painted some."""
    side = BACK_WALL
    a0, a1 = LEFT, RIGHT
    d0, d1, dh = BACK_DOOR
    sx, sy, sr = STOVE_HOLE
    high = [under_roof([(2.0, 4), (2.05, 3.76), (2.25, 3.7), (2.3, 3.42), (2.5, 3.3), (2.52, 2.98), (2.7, 2.86), (2.72, 2.52), (2.96, 2.4), (2.96, 4)], RIGHT - 0.012)]
    panes = [WINDOWS['loft_1'], WINDOWS['loft_2'], WINDOWS['office']]
    door = box_(d0 - 0.05, d1 + 0.05, -0.02, dh + 0.05)
    outline = [(a0, -0.02), (door[0, 0], -0.02), (door[0, 0], door[2, 1]), (door[1, 0], door[2, 1]), (door[1, 0], -0.02), (a1, -0.02), (a1, HIGH), (a0, HIGH)]
    soot = blot((sx + 0.05, sy + 0.17), 0.42, 0.62, 7, 0.16, 6, 22)
    first = dado(a0, door[0, 0], 3)
    first.outline[:, 0] = np.minimum(first.outline[:, 0], door[0, 0])
    spots = [
        first, dado(door[1, 0], a1, 5),
        Spot(soot, step=0.05),
        # The stove once stood elsewhere: the first hole is shut with a lid.
        mend(smear((-0.45, 1.86), 0.36, 0.32, 19, 4), ('plaster', 'chalk'), 0.005, 0.02),
        mend(smear((-1.9, 3.3), 0.5, 0.62, 20, -5), ('plaster', 'chalk'), 0.005, 0.02),
        pale((-1.95, 1.93), 0.34, 0.26, 21, lean=1), pale((1.42, 1.9), 0.22, 0.3, 22, lean=-1),
        # The door used to open the other way.
        *[mend(box_(d0 - 0.115, d0 - 0.052, b, b + 0.12), ('plaster', 'white'), 0.003, 0.01) for b in (0.3, 1.6)],
        crack([(d1 + 0.05, dh + 0.05), (1.25, 2.35), (1.2, 2.7), (1.4, 2.98)], 0.007, 31), crack([(d0 - 0.05, dh + 0.05), (-0.1, 2.5), (-0.05, 3.1), (-0.3, 3.7)], 0.007, 32),
        crack([(-0.7, 3.52), (-0.5, 3.75), (-0.52, 3.94)], 0.006, 33), crack([(2.28, 1.96), (2.5, 2.2), (2.75, 2.25)], 0.006, 34)]
    hole = disc(sr + 0.012, 14, (sx, sy))
    wall = skin(outline, [*high, *[box_(*w) for w in panes], hole], spots, OLD, seed=6, deep=0.04, torn=1)
    wall.paint('dirt', near((sx + 0.03, 0.0, -sy - 0.1), 0.42, 0.95) * 0.85)
    behind = [laid_bare(q, 60 + i) for i, q in enumerate(high)]
    solid, glass = zip(*[window(w, g, 70 + i, special=s, bars=b) for i, (w, g, s, b) in enumerate(zip(
        panes, ((4, 2), (3, 2), (2, 1)), ({(1, 1): 'card', (3, 0): 'star', (2, 0): 'wiped'}, {(0, 1): 'gone', (1, 0): 'clean'}, {(1, 0): 'wiped'}), (6, 5, 3)))])
    lid = lathe([(0.082, 0), (0.084, 0.012), (0.074, 0.016), (0.06, 0.01), (0, 0.012)], sides=16, wobble=0).smooth(30).material('sheet', 'zinc').paint('dirt', 0.4)
    joints = join(painted_joints(a0, door[0, 0] - 0.02, 8, 1.75))
    pack.add('office-panes', side.lay(join(glass)), draw='glass')
    pack.add('office', join(side.lay(join(wall, *behind, *solid, joints)), side.hang(lid, -0.45, 1.86, 0.004), side.hang(collar(sr), sx, sy), side.hang(shield(), -1.14, 0.56, 0.03, -1.2),
                            *[side.hang(nail(0.0026, 0.024, b), a, y) for a, y, b in ((-1.95, 2.08, 0), (1.42, 2.07, 20))]))
    pack.add('stove_pipe_hole', None, at=side.world(sx, sy), aim='z', r=sr)


def shield() -> Shape:
    """Keeps the wall behind the stove from burning. It hung over a kiosk once and was longer; when the
    stove is lit, the orange on it glows."""
    w, h, r = 0.98, 0.94, 0.012
    corners = [(-w / 2, -h / 2), (w / 2, -h / 2), (w / 2, h / 2 - 0.06), (w / 2 - 0.05, h / 2), (-w / 2, h / 2)]
    sheet = cut_out(rounded(corners, r, 1), 0.006, 0.002, back=False).material('enamel', 'mustard')
    fruit = face(blot((0.05, 0.05), 0.62, 0.6, 3, 0.012, 0, 30), 0.0066).material('enamel', 'orange')
    shine_ = face(blot((-0.06, 0.17), 0.17, 0.09, 4, 0.05, 38, 12), 0.0072).material('enamel', 'mustard')
    leaf = [face(np.array(q), 0.0072).material('enamel', 'green') for q in (
        [(0.05, 0.33), (0.13, 0.385), (0.24, 0.39), (0.31, 0.35), (0.22, 0.315), (0.12, 0.305)], [(0.035, 0.34), (0.055, 0.34), (0.05, 0.43), (0.025, 0.43)])]
    word = ink('GAZOZ', 0.2, 'slab', fine=0.4)
    word = word.scale(1.18 / word.size[0], 1, 1).move(-0.02, 0.0078, 0.33).warp(lambda p: np.column_stack([p[:, 0], p[:, 1], p[:, 2] + 0.05 * p[:, 0] ** 2]))
    word = trim(word, (w / 2 - 0.006, 0, 0), (1, 0, 0))
    word = trim(word, (-w / 2 + 0.006, 0, 0), (-1, 0, 0)).material('enamel', 'cream')
    plate = join(sheet, fruit, shine_, *leaf, word)
    plate.paint('bare', near((-w / 2, 0, h / 2), 0.1, 0.8) * 0.9).paint('dirt', between('z', h / 2 - 0.22, h / 2 + 0.05, 0.2) * 0.6)
    pegs = [screw(0.013).move(x, 0.0065, z) for x in (-w / 2 + 0.045, w / 2 - 0.045) for z in (-h / 2 + 0.05 + 0.05 * (x > 0), h / 2 - 0.05)]
    return join(plate, *pegs)


def collar(r: float) -> Shape:
    """A tin collar round the hole of the stove pipe, dished, with one edge that never lay flat."""
    ring_ = lathe([(r + 0.002, -0.2), (r + 0.002, 0.012), (r + 0.012, 0.012), (r + 0.05, 0.006), (r + 0.062, 0.0015)], sides=20, wobble=0).smooth(35)
    ring_.warp(lambda p: p + np.outer(0.012 * np.clip((p[:, 0] + p[:, 2]) / 0.1 - 0.75, 0, 1), [0, 1, 0]))
    dark = lathe([(r + 0.002, -0.2), (0, -0.2)], sides=20, wobble=0)
    dark._turn_inside_out()
    return join(ring_.material('sheet', 'zinc').paint('dirt', 0.5), dark.material('concrete', 'soot'))


def door_wall(pack: Pack) -> None:
    """Both doors. Between them the end of a wall that isn't there any more."""
    side = DOOR_WALL
    a0, a1 = side.ends
    d0, d1, dh = -DOOR[1], -DOOR[0], DOOR[2]
    e0, e1, eh = -DARK_DOOR[1], -DARK_DOOR[0], DARK_DOOR[2]
    scar = np.array([(2.49, 0.0), (2.72, 0.0), (2.71, 0.42), (2.76, 0.8), (2.7, 1.2), (2.73, 1.65), (2.69, 2.1), (2.77, 2.5), (2.72, 2.95), (2.74, LONG_BEAM_LOW),
                     (2.47, LONG_BEAM_LOW), (2.5, 3.0), (2.45, 2.55), (2.51, 2.05), (2.46, 1.62), (2.5, 1.1), (2.47, 0.6)])
    outline = [(a0, -0.02), (d0, -0.02), (d0, dh), (d1, dh), (d1, -0.02), (e0, -0.02), (e0, eh), (e1, eh), (e1, -0.02), (a1, -0.02), (a1, HIGH), (a0, HIGH)]
    raw = Spot(np.array([(2.6, 0.0), (e0, 0.0), (e0, eh), (e1, eh), (e1, 0.0), (a1, 0.0), (a1, 3.02), *[(x, 3.05 + d) for x, d in ((5.95, 0.05), (5.7, 0.02), (5.62, 0.09), (5.3, 0.07), (5.02, 0.02), (4.96, 0.1), (4.6, 0.08), (4.32, 0.01), (4.25, 0.07), (3.9, 0.06), (3.66, 0.0), (3.6, 0.12), (3.2, 0.1), (2.95, 0.03))], (2.6, 3.1)]), CEMENT)
    spots = [
        raw, Spot(scar, ('concrete', 'grey_warm'), -0.028, 0.02),
        mend(smear((0.75, 3.42), 0.8, 0.3, 41, 3), ('plaster', 'chalk'), 0.005, 0.02),
        mend(smear((-2.3, 2.25), 0.4, 0.62, 42, 5), CEMENT, 0.006, 0.02),
        crack([(d0, dh), (-1.72, 3.3), (-1.68, 3.62), (-1.85, 3.9)], 0.008, 41), crack([(d1, dh), (2.1, 3.3), (2.05, 3.6), (2.2, 3.93)], 0.008, 42),
        crack([(-2.85, 1.7), (-2.6, 2.4), (-2.62, 3.1), (-2.4, 3.8)], 0.006, 43), crack([(0.3, 3.05), (0.36, 3.4), (0.24, 3.75)], 0.005, 44)]
    fell = under_roof([(-1.45, 4), (-1.4, 3.72), (-1.1, 3.66), (-1.02, 3.4), (-0.7, 3.3), (-0.42, 3.36), (-0.35, 3.62), (-0.12, 3.7), (-0.1, 4)])
    wall = skin(outline, [fell], spots, OLD, seed=8, deep=0.04, torn=1)
    rng = chance('scar', 1)
    stubs = []      # bricks of the old wall that broke off where they liked
    for k in range(int(3.36 / 0.085)):
        if rng.random() < 0.72:
            w = 0.085
            q = box_(2.6 - w + rng.normal(0, 0.012), 2.6 + w + rng.normal(0, 0.012), k * 0.085 + 0.01, k * 0.085 + 0.076) + rng.normal(0, 0.003, (4, 2))
            stubs.append(tile(q, rng.normal(0, 5, 2), -0.026, rng.uniform(0.016, 0.07 if k % 2 else 0.035), 0.007).material('concrete', 'brick', float(rng.uniform(-0.3, 0))))
    left, bare_1 = tiles(a0, d0 - 0.02, {(1, 3): 'crack', (2, 2): 'crack', (5, 1): 'chip', (6, 2): 'missing', (3, 4): 'hole', (6, 5): 'chip', (6, 0): 'missing', (4, 6): 'white', (0, 5): 'brown', (5, 0): 'crack'}, 31)
    right, bare_2 = tiles(d1 + 0.02, 2.47, {(0, 2): 'missing', (0, 3): 'chip', (1, 1): 'crack', (2, 5): 'chip', (2, 2): 'missing', (0, 0): 'chip', (1, 4): 'flower', (2, 0): 'missing'}, 33)
    bits = [mortar(q, 70 + i) for i, (q, w) in enumerate([*bare_1, *bare_2])]
    behind = laid_bare(fell, 77)
    # Colours of cars at the height of their bumpers, the way they came in.
    marks = [scrape(d0 - 0.03 - l, b, l, c, i) for i, (b, l, c) in enumerate(((0.47, 0.34, 'mustard'), (0.52, 0.2, 'cream'), (0.6, 0.27, 'turquoise'), (0.68, 0.16, 'tomato'), (0.44, 0.12, 'white')))]
    marks += [scrape(d1 + 0.03, b, l, c, 20 + i) for i, (b, l, c) in enumerate(((0.5, 0.3, 'tomato'), (0.58, 0.18, 'sanayi_blue'), (0.65, 0.24, 'cream')))]
    pack.add('door_wall', join(side.lay(join(wall, behind, *stubs, *bits, left, right, *marks)), side.hang(eye_tile(), a0 + 0.7, 0.9)))
    pack.add('door_wall-reveals', reveals())


def reveals() -> Shape:
    """The thickness of the wall in both doorways, with a steel edge where the cars go through."""
    parts = []
    for x0, x1, high in (DOOR, DARK_DOOR):
        for x, s in ((x0, 1), (x1, -1)):
            n = 6
            y = np.linspace(-0.02, high, n)
            g = np.stack([np.stack([x + 0.006 * noise(np.column_stack([0 * y, y, 0 * y + z]), 0.5, 4), y, np.full(n, z)], 1) for z in (FRONT, 5.12, 5.27)])
            p = Shape.grid(g)
            if p.face_vectors()[:, 0].sum() * s < 0:
                p._turn_inside_out()
            parts.append(p.material(*(OLD if x0 == DOOR[0] else CEMENT)))
        g = np.stack([np.stack([np.linspace(x0, x1, 5), np.full(5, high), np.full(5, z)], 1) for z in (FRONT, 5.27)])
        p = Shape.grid(g)
        if p.face_vectors()[:, 1].sum() > 0:
            p._turn_inside_out()
        parts.append(p.material('concrete', 'concrete'))
    iron = []
    for x, s, dent in ((DOOR[0], 1, 0.55), (DOOR[1], -1, 0.62)):
        bar_ = brick(0.05, 1.12, 0.008, 0.002, (0, 5, 0)).move(-s * 0.02, 0, 0)
        leg = brick(0.007, 1.12, 0.05, 0.002, (0, 5, 0)).move(s * 0.004, 0, 0.024)
        bar_ = join(bar_, leg).warp(lambda p, d=dent, s=s: p + np.outer(np.exp(-((p[:, 1] - d) / 0.09) ** 2) * 0.016, [-s, 0, 0.6]))
        iron.append(bar_.move(x, 0.0, FRONT - 0.006))
    return join(*parts, join(iron).material('paint', 'yellow').wear(bare=2.4).paint('bare', patchy(0.08, 0.5, 4) * 0.8)).project()
