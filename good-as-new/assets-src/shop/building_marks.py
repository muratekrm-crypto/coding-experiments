"""What is written on the floor: by tyres, by oil, by a cat, with chalk, and by a machine that is gone.

Drawn like the floor itself, as a map: a place (x, z) of the plan is (x, -z) here.
"""
import numpy as np

from lib import *
from lib.chance import noise
from lib.lean import face, peg

from shop.building_hand import drawn, write
from shop.building_parts import nut, tile
from shop.building_skin import Spot, blot, denser

INK = 0.0014                            # how far a mark lies above the floor


def on_map(*points) -> np.ndarray:
    """From places on the plan to the drawing."""
    return np.array([(x, -z) for x, z in points], float)


def rough(points, seed: int, amount=0.03, step=0.28) -> np.ndarray:
    q = denser(np.asarray(points, float), step)
    return q + chance('rough', seed).normal(0, amount, q.shape)


# --- what happened while it was wet ---------------------------------------------------------------------------

def paw(at, turn: float, size=0.031, deep=0.007) -> list[Spot]:
    """A cat, in no hurry at all."""
    c, s = np.cos(np.radians(turn)), np.sin(np.radians(turn))
    m = np.array([[c, s], [-s, c]]) * size
    pad = np.array([(-0.42, -0.36), (0, -0.46), (0.42, -0.36), (0.45, 0.0), (0.18, 0.28), (-0.18, 0.28), (-0.45, 0.0)])
    out = [Spot(pad @ m + at, None, -deep, 0.006)]
    for x, y in ((-0.62, 0.42), (-0.24, 0.74), (0.24, 0.74), (0.62, 0.42)):
        toe = np.array([(0, -0.23), (0.17, -0.06), (0.11, 0.2), (-0.11, 0.2), (-0.17, -0.06)]) + (x, y)
        out.append(Spot(toe @ m + at, None, -deep, 0.0035))
    return out


def paws() -> list[Spot]:
    """It walks across, looks round, and leaves with a jump. Behind it the boot of the man who saw it."""
    walk = [((-1.86, 0.62), 74), ((-1.72, 0.735), 66), ((-1.63, 0.66), 70), ((-1.5, 0.8), 60), ((-1.42, 0.72), 66), ((-1.3, 0.88), 40)]
    out = [s for at, turn in walk for s in paw(np.array(at), turn)]
    for at, turn in (((-1.235, 0.98), 8), ((-1.17, 0.97), 24)):       # both hind legs together, deep
        out += paw(np.array(at), turn, 0.034, 0.011)
    c, s = np.cos(np.radians(52)), np.sin(np.radians(52))
    m = np.array([[c, s], [-s, c]])
    sole = np.array([(-0.045, 0.02), (0.045, 0.02), (0.056, 0.09), (0.05, 0.145), (0.02, 0.175), (-0.02, 0.17), (-0.05, 0.13), (-0.055, 0.075)])
    out.append(Spot(sole @ m + (-1.92, 0.9), None, -0.012, 0.01))
    for k in range(3):
        bar = np.array([(-0.036, 0.0), (0.036, 0.0), (0.036, 0.012), (-0.036, 0.012)]) + (0, 0.05 + k * 0.034)
        out.append(Spot(bar @ m + (-1.92, 0.9), ('concrete', 'grey_dark')))
    return out


# --- tyres and oil ---------------------------------------------------------------------------------------------

def rolled(s: int) -> Shape:
    """The lane of one wheel, as ribs of rubber: faint by the door, black where the wheel was turned on the
    spot. Before there was a pit, cars stood further in."""
    rng = chance('rolled', s)
    faint, dark, scrape = [], [], []
    for dx in (-0.1, -0.05, 0.0, 0.05, 0.1):
        z = 5.15
        while z > -4.4:
            long, much = rng.uniform(0.1, 0.42), np.interp(z, (-4.4, -4.1, -3.4, -1.4, 1.0, 3.6, 5.2), (0.2, 0.95, 0.8, 0.5, 0.4, 0.45, 0.2))
            if rng.random() < much * (0.72 if abs(dx) > 0.09 else 1):
                w = rng.uniform(0.012, 0.024, 2)
                x = s * 0.67 + dx + 0.02 * np.sin(np.array([z, z - long]) * 1.1 + s)
                frayed = rng.uniform(0, 0.05, 4)
                q = np.array([(x[0] - w[0], -z + frayed[0]), (x[0] + w[0], -z + frayed[1]), (x[1] + w[1], -z + long - frayed[2]), (x[1] - w[1], -z + long - frayed[3])])
                (dark if rng.random() < (much - 0.4) * 1.5 else faint).append(face(q, INK))
            z -= long + rng.uniform(-0.02, 0.04)
    # Turned on the spot, one rib after the other scrapes its own arc.
    for r in (0.03, 0.055, 0.082, 0.108, 0.135):
        for side in (0, 180):
            a = np.radians(np.linspace(-1, 1, 6) * rng.uniform(24, 58) + side + rng.normal(0, 14))
            scrape.append(drawn(np.column_stack([np.cos(a), np.sin(a)]) * r + (s * 0.67, 3.98), rng.uniform(0.012, 0.021), int(r * 1000) + side, step=0.05).move(0, INK, 0))
    return join(join(faint).material('concrete', 'wool_grey'), join(dark).material('concrete', 'concrete_dark'), join(scrape).material('concrete', 'grey_dark'))


def drips(at, w: float, h: float, count: int, seed: int) -> Shape:
    """Under every car that stood here for a day."""
    rng = chance('drips', seed)
    out = []
    for _ in range(count):
        p, r = np.array(at) + rng.normal(0, 0.5, 2) * (w, h), 0.012 + 0.034 * rng.random() ** 2
        out.append(face(blot(p, r, r * rng.uniform(0.7, 1), int(rng.integers(1000)), 0.08, 0, 7), INK))
    return join(out).material('concrete', 'charcoal', 0.3)


def ring(at, r: float, wide: float, a0: float, a1: float, seed: int) -> Shape:
    """An oil drum leaves on a floor what a tea glass leaves on a table."""
    a = np.radians(np.linspace(a0, a1, 22))
    return drawn(np.column_stack([np.cos(a), np.sin(a)]) * r + (at[0], -at[1]), wide, seed)


def oil(at, w: float, h: float, seed: int, lean=0.0) -> list[Spot]:
    """It has been scrubbed, sanded and cursed, and is still there."""
    at = np.array(at)
    return [Spot(blot(at, w, h, seed, 0.22, lean, 24), ('concrete', 'grey_dark', 0.25)), Spot(blot(at + [w * 0.06, 0], w * 0.55, h * 0.56, seed + 1, 0.2, lean, 16), ('resin', 'charcoal'))]


def sawdust(at, w: float, h: float, seed: int) -> tuple[Spot, Shape]:
    """Thrown over it, and never swept up."""
    rng = chance('sawdust', seed)
    crumbs = []
    for _ in range(64):
        a, r = rng.uniform(0, 2 * np.pi), 0.95 + 0.75 * rng.random() ** 2.5
        p = np.array(at) + (np.cos(a) * w * r / 2, np.sin(a) * h * r / 2)
        crumbs.append(face(p + rng.uniform(-1, 1, (3, 2)) * rng.uniform(0.006, 0.019), INK))
    return Spot(rough(blot(at, w, h, seed, 0.3, 0, 18), seed, 0.013, 0.035), ('gasket', 'pine', -0.5), 0.005, 0.05), join(crumbs).material('gasket', 'pine', -0.5)


# --- the machine --------------------------------------------------------------------------------------------------

def machine() -> tuple[list[Spot], Shape]:
    """A lathe stood here for twenty years, its back to the wall that is gone. The floor kept its feet, the
    grease round them, the place where the turner stood, and the bolts."""
    x, z = -2.14, 0.4
    foot = [(-0.24, -0.76), (0.27, -0.76), (0.27, -0.2), (0.17, -0.13), (0.17, 0.33), (0.24, 0.38), (0.24, 0.72), (-0.24, 0.72), (-0.24, 0.38), (-0.17, 0.33), (-0.17, -0.13), (-0.24, -0.2)]
    q = on_map(*[(x + a, z + b) for a, b in foot])
    middle = q.mean(0)
    spots = [Spot(blot((x + 0.34, -z), 1.42, 2.0, 71, 0.09, 4, 30), ('concrete', 'wool_grey', 0.15)), Spot(blot((x + 0.63, -z + 0.12), 0.3, 0.74, 72, 0.1, -4, 16), ('concrete', 'grey_warm', 0.2)),
             # Closest to the iron it is thickest.
             Spot(middle + rough((q - middle) * [1.34, 1.11], 73, 0.022, 0.09), ('concrete', 'concrete_dark', 0.2)), Spot(rough(q, 74, 0.008, 0.12), ('concrete', 'rag_grey', -0.4))]
    iron = []
    for i, (a, b) in enumerate(((-0.19, -0.7), (0.21, -0.7), (0.21, -0.27), (-0.18, 0.44), (0.18, 0.44), (0.18, 0.66))):
        high = (0.034, 0.01, 0.04, 0.036, 0.008, 0.03)[i]
        bolt = peg((0, -0.01, 0), (0, high, 0), 0.009, 7)
        if i in (0, 3):
            bolt = join(bolt, nut(0.017, 'iron').move(0, 0.004, 0))
        if i == 2:
            bolt.turn(z=-24)
        iron.append(join(bolt.material('rust', 'iron'), face(blot((0, 0), 0.062, 0.05, 75 + i, 0.15, 30 * i, 8), INK).material('concrete', 'brown')).move(x + a, 0, z + b))
    return spots, join(iron)


# --- old paint ------------------------------------------------------------------------------------------------------

def flaked(points, seed: int) -> np.ndarray:
    """The edge of old floor paint. Feet decide where it goes, and it breaks off in chips."""
    q = denser(np.asarray(points, float), 0.1, closed=False)
    p = np.column_stack([q, np.full(len(q), seed * 3.1)])
    return q + 0.075 * np.column_stack([noise(p, 0.32, seed), noise(p, 0.32, seed + 9)]) + chance('flaked', seed).normal(0, 0.02, q.shape)


def chips(edge: np.ndarray, out: int, count: int, far: float, seed: int) -> Shape:
    """Pieces along such an edge, on the side `out` (left of its way or right): the further from it, the smaller."""
    rng = chance('chips', seed)
    parts = []
    for _ in range(count):
        i = rng.integers(len(edge) - 1)
        way = edge[i + 1] - edge[i]
        side = np.array([-way[1], way[0]]) / max(np.linalg.norm(way), 1e-6) * out
        k = rng.random() ** 1.6
        a = np.sort(rng.uniform(0, 2 * np.pi, 6)) + rng.uniform(0, 1)
        q = np.column_stack([np.cos(a), np.sin(a) * rng.uniform(0.5, 1)]) * ((0.062 - 0.045 * k) * rng.uniform(0.6, 1.25, 6))[:, None]
        parts.append(face(q + edge[i] + side * (0.05 + far * k) + rng.normal(0, 0.03, 2), INK))
    return join(parts)


def floor_paint(look, bare) -> tuple[list[Spot], Shape]:
    """The office was painted once, all of it. It is left under the stairs and along the walls, and gone
    where one walks: from the back door to the front, and round the stove."""
    left = flaked(on_map((-2.65, -3.42), (-1.95, -3.6), (-1.8, -4.3), (-1.6, -4.85), (-1.2, -5.25), (-0.75, -5.12), (-0.36, -5.5), (-0.22, -6.1), (0.02, -6.7), (0.1, -7.5)), 5)
    right = flaked(on_map((1.1, -7.5), (1.18, -6.9), (1.56, -6.4), (1.5, -5.75), (1.85, -5.35), (2.3, -5.28), (2.48, -4.8), (2.96, -4.5)), 6)
    warm = flaked(on_map((-1.62, -5.9), (-1.35, -6.2), (-0.9, -6.12), (-0.62, -5.85), (-0.85, -5.62), (-1.3, -5.68), (-1.62, -5.9)), 7)[:-1]
    spots = [Spot(np.vstack([left, on_map((-2.65, -7.5))]), look), Spot(np.vstack([right, on_map((2.96, -7.5))]), look), Spot(warm, bare)]
    kept = [chips(left, 1, 38, 0.5, 1), chips(right, 1, 34, 0.5, 2), chips(warm, -1, 7, 0.1, 3)]
    gone = [chips(left[4:], -1, 20, 0.4, 4), chips(right, -1, 20, 0.45, 5), chips(warm, 1, 9, 0.16, 6)]
    return spots, join(join(kept).material(*look), join(gone).material(*bare))


# --- by hand ----------------------------------------------------------------------------------------------------------

def coin() -> Shape:
    """Pressed into the cement for a joke. Fifty years of fingernails, screwdrivers and one chisel."""
    x, z = 1.32, 2.42
    parts = [lathe([(0.0175, -0.002), (0.0175, 0.0012), (0.015, 0.0018), (0.0145, 0.0012), (0, 0.0012)], sides=14, wobble=0).material('brass', 'brass').move(x, 0, z)]
    rng = chance('coin')
    for k in range(9):
        a = k / 9 * 2 * np.pi + rng.normal(0, 0.2)
        d = np.array([np.cos(a), np.sin(a)])
        r0, r1 = 0.02, rng.uniform(0.032, 0.06)
        side = np.array([-d[1], d[0]]) * rng.uniform(0.0015, 0.0035)
        parts.append(face(np.array([d * r0 - side, d * r1, d * r0 + side]) + (x, -z), 0.0012).material('concrete', 'chalk'))
    return join(parts)


def guide() -> Shape:
    """A yellow line for those who drive in. The first one went crooked, and paint was dear."""
    wrong = np.array([(-0.95, -4.75), (-0.99, -4.1), (-1.08, -3.5), (-1.24, -2.95)])
    right = np.array([(-0.97, -4.8), (-0.965, -3.4), (-0.985, -2.0), (-0.97, -0.6), (-0.975, 0.7)])
    out = [drawn(right, 0.062, 71, 4, 0.6), drawn(wrong, 0.058, 72, 4, 0.66)]
    out += [drawn(np.array([(x - 0.1, y - 0.07), (x + 0.1, y + 0.07)]), 0.03, 73 + i, 2, 0.4) for i, (x, y) in enumerate(((-1.1, -3.42), (-1.17, -3.15)))]
    return join(out).move(0, 0.0016, 0).material('paint', 'mustard', -0.4)


def chalk() -> Shape:
    """Sabri hears with his hands. What he feels he draws on the floor, and rubs it out with his foot."""
    white = ('plaster', 'chalk', -0.6)
    t = np.linspace(0, 1, 34)
    beats = np.sin(t * 7 * 2 * np.pi) * 0.075
    beats[(t > 0.555) & (t < 0.7)] *= 0.07                  # one of them doesn't come
    wave_ = np.column_stack([1.3 + t * 0.92, -0.98 + beats + 0.03 * t])
    parts = [drawn(wave_, 0.02, 3, 3, 0.28)]
    parts += [drawn(np.array(q), 0.021, 11 + i, 3, 0.34) for i, q in enumerate((
        ((1.78, -1.42), (1.62, -1.32), (1.5, -1.16)), ((1.5, -1.16), (1.525, -1.255)), ((1.5, -1.16), (1.6, -1.2))))]
    number = write('0,4', 0.2, 0.02, 7, cells=3, rubbed=0.4).turn(y=9).move(1.62, 0, 0.42)
    foot = join(*[drawn(np.array(q), 0.05, 40 + i, 4, 0.78) for i, q in enumerate((((1.56, -0.47), (1.72, -0.43), (1.86, -0.44)), ((1.58, -0.52), (1.78, -0.5), (1.92, -0.52))))])
    return join(*parts, number, foot).move(0, 0.0016, 0).material(*white)


def seksek() -> Shape:
    """Hopscotch, on the way to the back door. Whoever jumped here has children who are too old for it, and
    the stone, which is a piece of the wall, still lies on the seven."""
    w, parts, k = 0.31, [], 90

    def cell(x: float, y: float, sign: str) -> None:
        nonlocal k
        parts.append(write(sign, 0.15, 0.02, k).move(x, 0, -y))

    def line(*q) -> None:
        nonlocal k
        k += 1
        parts.append(drawn(np.array(q), 0.024, k, 2, 0.32, len(q) > 2, 0.085))

    y = 0.0
    for signs in ('1', '2', '3', '45', '6', '78'):
        n = len(signs)
        line((-w * n / 2 - 0.02, y), (w * n / 2 + 0.03, y + 0.01))
        for i in range(n + 1):
            x = (i - n / 2) * w
            line((x + 0.01, y - 0.015), (x - 0.008, y + w + 0.02))
        for i, sign in enumerate(signs):
            cell((i - (n - 1) / 2) * w, y + w / 2, sign)
        y += w
    line((-w, y), (w, y))
    a = np.linspace(0, np.pi, 9)
    line(*zip(np.cos(a) * w, y + np.sin(a) * w * 0.9))
    stone = tile(np.array([(-0.035, -0.03), (0.04, -0.022), (0.03, 0.035), (-0.02, 0.03)]), (4, -3), 0.004).turn(y=30).move(-w * 0.62, 0, -(y - w * 0.32)).material('tile', 'tile_blue')
    return join(join(parts).move(0, 0.0016, 0).material('plaster', 'chalk', -0.6), stone).turn(y=-3).move(-1.36, 0, -1.98)
