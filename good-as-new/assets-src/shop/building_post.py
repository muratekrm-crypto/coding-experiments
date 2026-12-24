"""The post between the bays. On its side towards the light, how tall the apprentices were."""
import numpy as np

from lib import *
from lib.chance import noise3

from shop.building_hand import drawn, write
from shop.building_parts import nail, tile
from shop.building_plan import LONG_BEAM_LOW, POST
from shop.building_skin import Spot, blot, crack, skin

X, Z, WIDE = POST
EDGE = 0.016            # taken off the corners by the boards it was cast in
FACE = WIDE - 2 * EDGE
SIDE = FACE + EDGE * 2 ** 0.5
# From its corner towards the door on round: the side to the bay, to the back, to the dark, to the door.
TURNS = 4

# Height, name and age. Two hands wrote this; the pencils changed more often.
MARKS = ((1.455, 'Hasan 12', 'grey_dark'), (1.5, 'Ali 12', 'carbon_blue'), (1.552, 'Hasan 13', 'grey_dark'), (1.598, 'Orhan 14', 'red'), (1.645, 'Ali 14', 'carbon_blue'),
         (1.69, 'Hasan 15', 'grey_dark'), (1.738, 'Orhan 16', 'grey_dark'), (1.785, 'Ali 16', 'carbon_blue'))
LOWEST = (1.4, 'Cengiz 13', 'grey_dark')


def fold(p: np.ndarray) -> np.ndarray:
    """Wraps a flat drawing round the post: x runs round it, -z up, y stands out."""
    u, out = p[:, 0], p[:, 1]
    k = np.floor(u / SIDE)
    v = u - k * SIDE
    flat = np.minimum(v, FACE)
    past = np.clip((v - FACE) / (SIDE - FACE), 0, 1)
    # On the side to the bay, looking at it, u runs from the door's corner (right hand: -z) to the back.
    h = WIDE / 2
    a = -k * np.pi / 2
    local_x, local_z = np.full(len(u), h) - past * EDGE, h - EDGE - flat - past * EDGE
    nx, nz = np.cos(past * np.pi / 4), -np.sin(past * np.pi / 4)
    local_x, local_z = local_x + nx * out, local_z + nz * out
    c, s = np.cos(a), np.sin(a)
    return np.column_stack([X + local_x * c - local_z * s, -p[:, 2], Z + local_x * s + local_z * c])


def _fold(shape: Shape) -> Shape:
    shape.warp(fold)
    return shape


def post(pack: Pack) -> None:
    high = LONG_BEAM_LOW + 0.02
    whole = SIDE * TURNS
    rng = chance('post')
    ys = np.linspace(-0.02, high, 9)
    spots = []
    for k in range(TURNS):
        for u in (FACE, SIDE):
            if k == TURNS - 1 and u == SIDE:
                continue
            q = np.concatenate([np.column_stack([np.full(9, k * SIDE + u - 0.0005), ys]), np.column_stack([np.full(9, k * SIDE + u + 0.0005), ys[::-1]])])
            spots.append(Spot(q))
    low = 1.02
    edge = [(u, low + rng.normal(0, 0.008)) for u in np.linspace(whole, 0, 16)]
    spots.append(Spot(np.array([(0, -0.02), (whole, -0.02), *edge]), ('paint', 'mustard', -0.4)))
    # Black stripes by hand, so that nobody drives into it. Somebody did, every few years.
    for k in range(TURNS * 2 + 1):
        u = k * SIDE / 2 - 0.12
        for y in np.arange(-0.4, low, 0.34):
            q = np.array([(u, y), (u + SIDE / 2, y + 0.2), (u + SIDE / 2, y + 0.37), (u, y + 0.17)]) + rng.normal(0, 0.008, (4, 2))
            q[:, 1] = np.clip(q[:, 1], -0.02, low - 0.012 + 0.006 * (k % 3))
            q[:, 0] = np.clip(q[:, 0], 0.0, whole)
            if np.ptp(q[:, 1]) > 0.08 and np.ptp(q[:, 0]) > 0.02:
                spots.append(Spot(q, ('paint', 'charcoal', -0.4)))
    knocked = [blot((SIDE * 3 + FACE * 0.93, 0.5), 0.2, 0.42, 4, 0.16, 6, 16), blot((SIDE + FACE * 0.1, 0.8), 0.15, 0.24, 7, 0.16, -10, 13), blot((SIDE * 2 + FACE * 0.5, 0.35), 0.16, 0.2, 9, 0.18, 0, 12)]
    spots += [Spot(q, ('concrete', 'concrete'), -0.011, 0.02) for q in knocked]
    spots += [Spot(blot((SIDE * 1.5, 2.3), 0.26, 0.6, 12, 0.12, 0, 16), ('concrete', 'concrete')), Spot(blot((FACE * 0.55, 2.55), 0.26, 0.42, 13, 0.13, 8, 15), ('concrete', 'concrete')),
              crack([(SIDE * 3 + 0.05, 2.0), (SIDE * 3 + 0.12, 2.5), (SIDE * 3 + 0.06, 3.0)], 0.006, 3)]
    body = skin([(0, -0.02), (whole, -0.02), (whole, high), (0, high)], (), spots, ('plaster', 'plaster_old'), step=0.4, seed=41)
    body.warp(lambda p: p + noise3(p, 0.5, 6)[:, 1:2] * [0, 0.003, 0] * np.clip(np.minimum(p[:, :1], whole - p[:, :1]) / 0.05, 0, 1))
    # A strip of tyre, nailed round the corner the cars pass.
    tread = []
    for i in range(9):
        for j in range(3):
            u, y = SIDE * 3 + 0.12 + i * 0.044, 0.2 + j * 0.052 + 0.008 * (i % 2)
            q = np.array([(u - 0.018, y - 0.022), (u + 0.016, y - 0.018), (u + 0.018, y + 0.022), (u - 0.016, y + 0.018)])
            tread.append(tile(q, (0, 0), 0.012, 0.011, 0.003))
    base = tile(np.array([(SIDE * 3 + 0.09, 0.165), (SIDE * 3 + FACE, 0.168), (SIDE * 4, 0.168), (SIDE * 4 + 0.17, 0.165), (SIDE * 4 + 0.17, 0.345), (SIDE * 4, 0.342), (SIDE * 3 + FACE, 0.342), (SIDE * 3 + 0.09, 0.345)]), (0, 0), 0.0, 0.013, 0.003)
    base.slice('x', [SIDE * 3 + FACE, SIDE * 4])
    tyre_ = join(base, *tread).material('rubber', 'rubber').paint('dirt', 0.3)
    pins = [nail(0.006, 0.003).move(u, 0.012, -y) for u in (SIDE * 3 + 0.105, SIDE * 4 + 0.155) for y in (0.19, 0.32)]
    pack.add('post', _fold(join(body, tyre_, *pins, marks())), solid=True)


def marks() -> Shape:
    """Each with a book on his head and his heels to the post. Only one of them was measured once."""
    rng = chance('marks')
    parts = []
    for i, (y, name, colour) in enumerate((LOWEST, *MARKS)):
        left = 0.02 + 0.012 * (i % 3)
        line = drawn(np.array([(left, y + rng.normal(0, 0.0015)), (left + 0.07, y), (left + 0.112 + rng.uniform(0, 0.02), y + rng.normal(0, 0.002))]), 0.0032, i, soft=False)
        words = write(name, 0.027, 0.0028, 20 + i, loose=0.8, centre=False).move(left + 0.128, 0, -y + 0.004)
        parts.append(join(line, words).material('wood_painted', colour, -0.5))
    # Scratched out, with a nail and more than once. One can still read it.
    y = LOWEST[0]
    cuts = [((0.135, y + 0.018), (0.2, y + 0.002), (0.292, y + 0.02)), ((0.29, y + 0.004), (0.21, y + 0.022), (0.14, y + 0.004)), ((0.138, y + 0.011), (0.22, y + 0.012), (0.296, y + 0.009)),
            ((0.285, y + 0.03), (0.25, y - 0.008))]
    parts += [drawn(np.array(q), 0.0013, 60 + i, soft=False).move(0, 0.0003, 0).material('plaster', 'white', -0.5) for i, q in enumerate(cuts)]
    return join(parts).move(0, 0.0034, 0)
