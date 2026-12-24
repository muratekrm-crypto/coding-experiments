"""Cloth and prints. On clothes all of it meets at the seams: patterns repeat within 0.288 metres (art/people/cloth.py),
u runs around the body, v up. A mask of 1 shows the second ink."""
import numpy as np

from field import N, U, V, around, bend, noise, per, step
from layers import Layer, layer, relief


def fibres(seed, count, long, bow=1.6, wide=1.0):
    """Short curved hairs in all directions, light and dark ones."""
    rng = np.random.default_rng(seed)
    field = np.zeros((N, N))
    for _ in range(count):
        x, y, way, turn = rng.random() * N, rng.random() * N, rng.uniform(0, 2 * np.pi), rng.normal(0, bow)
        steps = int(rng.uniform(*long) * N)
        t = np.arange(steps) / max(steps, 1)
        angle = way + turn * t
        px, py = x + np.cumsum(np.cos(angle)), y + np.cumsum(np.sin(angle))
        value = (rng.uniform(0.4, 1) if rng.random() < 0.62 else -rng.uniform(0.4, 1)) * np.sin(np.pi * np.clip(t * 1.02, 0, 1)) ** 0.5
        i, j = np.floor(px).astype(int), np.floor(py).astype(int)
        fx, fy = px - i, py - j
        for di, dj, w in ((0, 0, (1 - fx) * (1 - fy)), (1, 0, fx * (1 - fy)), (0, 1, (1 - fx) * fy), (1, 1, fx * fy)):
            np.add.at(field, ((j + dj) % N, (i + di) % N), value * w * wide)
    return field / field.std()


def woven(count, seed, deep):
    """Linen with threads of uneven thickness, some of them slubbed."""
    wave = 0.16 / count
    a = (U + wave * noise(seed + 1, 2, 9, 1)) * count
    b = (V + wave * noise(seed + 2, 2, 9, 1)) * count
    i, j = np.floor(a), np.floor(b)
    fa, fb = a % 1 - 0.5, b % 1 - 0.5
    over = (i + j) % 2 == 0
    warp = np.cos(np.pi * fa) ** 0.8 * (0.5 + 0.5 * np.cos(2 * np.pi * fb))
    weft = np.cos(np.pi * fb) ** 0.8 * (0.5 + 0.5 * np.cos(2 * np.pi * fa))
    height = np.where(over, 0.35 + 0.65 * warp, 0.35 + 0.65 * weft)
    thread = np.where(over, per(i % count, seed), per(j % count + 500, seed)) - 0.5
    return 1 + deep * (height - 0.65) + 0.13 * thread, height + 0.3 * thread


@layer("weave", 0.144)
def weave():
    tone, height = woven(24, 1301, 0.5)
    return Layer(tone=tone + 0.02 * noise(1302, 2, 20, 0.8), rough=0.05 * (1 - height), lean=relief(height, 0.33))


@layer("denim", 0.144)
def denim():
    """Twill: blue ridges climb to the right, white threads show between them."""
    count = 24
    ridge = 0.5 + 0.5 * np.cos(2 * np.pi * (U * count - V * count * 0.5))
    thread = noise(1311, 26, 160, 0.1, along=0.12)
    worn = noise(1312, 1, 8, 1)
    return Layer(tone=1 + 0.3 * (0.5 - ridge) + 0.09 * thread + 0.06 * worn, rough=0.03 * ridge, lean=relief(ridge + 0.14 * thread, 0.3))


@layer("knit", 0.144)
def knit():
    """A hand-knitted jumper: large stitches, each of two threads."""
    columns, rows = 10, 12
    x = np.abs((U * columns) % 1 - 0.5) * 2
    leg = np.clip(1 - np.abs(x - 0.5) * 2, 0, 1)
    leg = np.sqrt(np.clip(1 - (1 - leg) ** 2.2, 0, 1))
    phase = V * rows - 0.62 * x
    stitch = np.abs(np.cos(np.pi * phase)) ** 0.75
    ply = 0.5 + 0.5 * np.cos(2 * np.pi * (V * rows * 3 + 2.1 * x))
    hairs = fibres(1321, 3400, (0.03, 0.09))
    height = leg * (0.5 + 0.5 * stitch) + 0.1 * ply * leg
    own = per(np.floor(phase) * 31 + np.floor(U * columns * 2), 1322)
    return Layer(tone=0.6 + 0.5 * height + 0.07 * (own - 0.5) + 0.035 * hairs, rough=0.04 * (1 - height), lean=relief(height + 0.045 * hairs, 0.47))


@layer("rib", 0.144)
def rib():
    """Cuffs and collars: round ribs from top to bottom."""
    height = np.abs(np.sin(np.pi * U * 8)) ** 0.7
    stitch = np.abs(np.cos(np.pi * (V * 12 - 0.5 * np.abs((U * 8) % 1 - 0.5))))
    hairs = fibres(1351, 3000, (0.03, 0.09))
    height = height * (0.82 + 0.18 * stitch)
    return Layer(tone=0.56 + 0.54 * height + 0.035 * hairs, rough=0.05 * (1 - height), lean=relief(height + 0.05 * hairs, 0.47))


@layer("cord", 0.144)
def cord():
    height = np.abs(np.sin(np.pi * U * 12)) ** 0.5
    nap = noise(1331, 20, 200, 0.4, along=0.2)
    return Layer(tone=0.6 + 0.52 * height + 0.06 * nap, rough=0.05 * (1 - height), lean=relief(height + 0.07 * nap, 0.44))


@layer("felt", 0.144)
def felt():
    """Pressed wool: hairs in all directions, and the clumps they have made."""
    hairs = fibres(1341, 4200, (0.05, 0.16))
    clump = noise(1344, 3, 16, 0.9)
    return Layer(tone=1 + 0.05 * hairs + 0.045 * clump, rough=0.02 * clump, lean=relief(0.7 * hairs + 1.6 * clump, 0.23))


# --- two inks -------------------------------------------------------------------------------------------

SOFT = 0.0007 / 0.288


def band(x, period, wide, soft=SOFT):
    """1 on bands of this width, 0 between them."""
    return step(wide / 2 - np.abs((x / period) % 1 - 0.5) * period, -soft, soft)


def printed(mask, seed):
    """Printed by hand on coarse linen: the edges follow the threads."""
    tone, height = woven(48, seed, 0.32)
    wander = 0.0016
    soft = bend(mask, wander * noise(1371, 6, 50, 0.7), wander * noise(1372, 6, 50, 0.7))
    return Layer(tone=tone, mask=np.clip(soft * (0.93 + 0.12 * (height - 0.5)), 0, 1), lean=relief(height, 0.24))


ROUND = 0.288
u, v = U * ROUND, V * ROUND
S = 0.0007


@layer("stripe", ROUND)
def stripe():
    return printed(band(v, 0.036, 0.0145, S), 1365)


@layer("band", ROUND)
def broad():
    return printed(band(v, 0.072, 0.036, S), 1366)


@layer("pin", ROUND)
def pin():
    return printed(band(u, 0.018, 0.0045, S), 1367)


@layer("awning", ROUND)
def awning():
    return printed(band(u, 0.048, 0.024, S), 1368)


@layer("check", ROUND)
def check():
    return printed(0.5 * band(u, 0.036, 0.018, S) + 0.5 * band(v, 0.036, 0.018, S), 1369)


@layer("dot", ROUND)
def dot():
    away = np.minimum(np.hypot(around(u, 0.036), around(v, 0.036)), np.hypot(around(u + 0.018, 0.036), around(v + 0.018, 0.036)))
    return printed(1 - step(away, 0.0058 - S, 0.0058 + S), 1370)


@layer("window", ROUND)
def window():
    return printed(np.maximum(band(u, 0.048, 0.003, S), band(v, 0.048, 0.003, S)), 1371)


@layer("tartan", ROUND)
def tartan():
    """Broad and narrow bands that cross; where both meet the second ink is full."""
    def sett(x):
        x = x % 0.144
        wide = step(0.024 - np.abs(x - 0.034), -S, S)
        lines = sum(step(0.0024 - np.abs(x - at), -S, S) for at in (0.082, 0.094))
        thin = step(0.0016 - np.abs(x - 0.034), -S, S)
        return np.clip(wide + lines - 0.7 * thin, 0, 1)
    return printed(0.5 * sett(u) + 0.5 * sett(v), 1380)


def petals(du, dv, size, count, turn):
    """Distance field of a small flower: below 0 inside."""
    away, angle = np.hypot(du, dv), np.arctan2(dv, du) + turn
    return away - size * (0.62 + 0.38 * np.abs(np.cos(count * angle / 2)) ** 0.7)


@layer("flower", ROUND)
def flower():
    """A summer dress: small flowers, some turned, with two leaves each."""
    cell = 0.036
    mask = np.zeros_like(U)
    for ox, oy, seed in ((0, 0, 1), (cell / 2, cell / 2, 2)):
        i, j = np.floor((u + ox) / cell) % 8, np.floor((v + oy) / cell) % 8
        number = i * 17 + j * 5
        du = (u + ox) % cell - cell / 2 - (per(number, seed) - 0.5) * 0.006
        dv = (v + oy) % cell - cell / 2 - (per(number, seed + 5) - 0.5) * 0.006
        turn = per(number, seed + 9) * 6.3
        big = seed == 1
        bloom = 1 - step(petals(du, dv, 0.0098 if big else 0.0062, 5, turn), -S, S)
        heart = 1 - step(np.hypot(du, dv) - (0.0024 if big else 0.0016), -S, S)
        leaves = np.zeros_like(U)
        for side in (1.1, -1.0):
            a = turn + side
            x, y = du - 0.0135 * np.cos(a), dv - 0.0135 * np.sin(a)
            along, beside = x * np.cos(a) + y * np.sin(a), y * np.cos(a) - x * np.sin(a)
            leaves = np.maximum(leaves, 1 - step(np.hypot(along / 1.9, beside) - 0.0021, -S, S))
        mask = np.maximum(mask, np.clip(bloom - heart, 0, 1) if not big else np.maximum(np.clip(bloom - heart, 0, 1), 0.7 * leaves))
    return printed(mask, 1372)


@layer("wallpaper", 0.6)
def wallpaper():
    """Sprigs between fine double lines, printed a little unevenly by a wooden roller."""
    x, y = U * 0.6, V * 0.6
    s = 0.0011
    lines = np.maximum(step(0.0014 - around(x, 0.15), -s, s), step(0.0008 - np.abs(around(x, 0.15) - 0.006), -s, s))
    column = np.floor(x / 0.15)
    dx = x % 0.15 - 0.075
    dy = (y + 0.075 * (column % 2)) % 0.15 - 0.075
    oval = lambda px, py, a, b, turn: np.hypot(((dx - px) * np.cos(turn) + (dy - py) * np.sin(turn)) / a, ((dy - py) * np.cos(turn) - (dx - px) * np.sin(turn)) / b)
    inside = lambda d, size: 1 - step(d, 1 - s / size, 1 + s / size)
    stem = step(0.0011 - np.abs(dx - 0.006 * np.sin(dy * 55)), -s, s) * step(0.046 - np.abs(dy + 0.006), 0, 0.002)
    shape = stem
    for px, py, a, b, turn in ((0, 0.046, 0.006, 0.015, 0), (0.0095, 0.043, 0.0052, 0.0135, -0.5), (-0.0095, 0.043, 0.0052, 0.0135, 0.5),
                               (0.017, 0.006, 0.015, 0.0052, 0.6), (-0.018, -0.012, 0.015, 0.0052, -0.6), (0.016, -0.030, 0.012, 0.0045, 0.5)):
        shape = np.maximum(shape, inside(oval(px, py, a, b, turn), min(a, b)))
    veins = inside(oval(0.017, 0.006, 0.011, 0.0009, 0.6), 0.0009) + inside(oval(-0.018, -0.012, 0.011, 0.0009, -0.6), 0.0009)
    worn = 0.9 + 0.1 * step(noise(361, 20, 160, 0.4), -1.6, 0.6)
    mask = np.clip(np.maximum(shape - 0.8 * veins, 0.8 * lines), 0, 1) * worn
    felt = noise(362, 20, 180, 0.4)
    return Layer(tone=1 + 0.012 * felt + 0.015 * noise(363, 1, 6, 1), mask=mask, lean=relief(felt, 0.05))
