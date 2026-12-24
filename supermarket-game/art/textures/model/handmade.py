"""The model town: what a hand leaves on small things. Same names, sizes and rules as the grains of the folder above, but
the brush is as wide as a finger, the wool as thick as string, and metal is kitchen foil."""
from __future__ import annotations

import numpy as np

import cloth
import stone
import wood
from field import N, U, V, Cells, around, bend, noise, per, slopes, step
from layers import Layer

MADE: dict[str, callable] = {}


def grain(make):
    MADE[make.__name__.removesuffix("_")] = make
    return make


def strokes(seed, count, long, wide, turn, dry=0.5, bristles=15, edge=0.5, under=None, at=None, load=None):
    """Paint laid on stroke by stroke, the later ones over the earlier ones: height of the paint and tone. `long` and `wide`
    are ranges in parts of the picture, `turn` gives the direction of a stroke in radians for a random generator. A single stroke may
    say what is `under` it, where it lies and how much paint it brings."""
    rng = np.random.default_rng(seed)
    height, tone = under or (np.zeros((N, N)), np.zeros((N, N)))
    for _ in range(count):
        x, y, way = *(at or (rng.random(), rng.random())), turn(rng)
        half, broad = rng.uniform(*long) / 2, rng.uniform(*wide) / 2
        du, dv = (U - x + 0.5) % 1 - 0.5, (V - y + 0.5) % 1 - 0.5
        along = (du * np.cos(way) + dv * np.sin(way)) / half
        across = (dv * np.cos(way) - du * np.sin(way)) / broad + 0.12 * np.sin(along * 1.7 + rng.uniform(0, 6))
        close = (np.abs(along) < 1.25) & (np.abs(across) < 1.05)
        if not close.any():
            continue
        a, b = along[close], across[close]
        comb = np.interp((b + 1.1) * bristles, np.arange(int(bristles * 2.2) + 2), rng.standard_normal(int(bristles * 2.2) + 2))
        rag = np.interp((b + 1.1) * bristles, np.arange(int(bristles * 2.2) + 2), rng.random(int(bristles * 2.2) + 2))
        inside = step(1 - np.abs(b), 0.0, 0.12) * step(a, -1.05, -0.9) * (1 - step(a, 0.75 + 0.3 * rag, 0.9 + 0.35 * rag))
        # Towards its end the brush runs dry: only the longest bristles still leave paint.
        thin = step(a, 0.0, 1.0) * dry
        cover = inside * np.clip(1 - thin * step(-comb, -0.4, 0.8), 0, 1)
        ridge = np.exp(-(((1 - np.abs(b)) / 0.13) ** 2)) * edge
        laid = 0.35 * comb + ridge + 0.25 * np.exp(-(((a + 0.95) / 0.12) ** 2))
        height[close] += cover * (laid - 0.55 * height[close])
        tone[close] += cover * ((rng.standard_normal() if load is None else load) + 0.25 * comb - tone[close])
    return (height, tone) if under else (height, (tone - tone.mean()) / tone.std())


def flat(spread):
    return lambda rng: rng.normal(0, spread) + (np.pi if rng.random() < 0.5 else 0)


@grain
def brushwork():
    """Furniture: a brush as wide as a board, long strokes along it, and the ridge of paint each of them pushes aside."""
    height, tone = strokes(1031, 120, (0.5, 0.95), (0.075, 0.14), flat(0.025), dry=0.6, bristles=11, edge=0.75)
    return Layer(tone=1 + 0.045 * tone + 0.025 * height, rough=0.07 * tone, lean=slopes(height, 0.42))


@grain
def enamel():
    """Small things: a loaded brush, short strokes that run into each other."""
    height, tone = strokes(1201, 200, (0.25, 0.5), (0.09, 0.16), flat(0.5), dry=0.25, bristles=7, edge=0.5)
    return Layer(tone=1 + 0.024 * tone, rough=0.07 * tone, lean=slopes(height + 0.12 * noise(1202, 2, 8, 1.2), 0.24))


def patches(seed, count, beside, long, wide, **brush):
    """A wall as one paints it: a few strokes beside each other, then the next few the other way."""
    rng = np.random.default_rng(seed)
    height, tone = np.zeros((N, N)), np.zeros((N, N))
    for k in range(count):
        way = rng.uniform(0, np.pi)
        x, y, load = rng.random(), rng.random(), rng.standard_normal()
        many = int(rng.integers(*beside))
        for i in range(many):
            step_aside = (i - (many - 1) / 2) * wide * 0.8
            jolt = rng.normal(0, 0.02, 2)
            at = (x - step_aside * np.sin(way) + jolt[0] * np.cos(way), y + step_aside * np.cos(way) + jolt[0] * np.sin(way))
            height, tone = strokes(seed * 100 + k * 10 + i, 1, (long * 0.85, long * 1.15), (wide * 0.9, wide * 1.1), lambda _: way + rng.normal(0, 0.07) + np.pi * (i % 2),
                                   under=(height, tone), at=at, load=0.75 * load + 0.4 * rng.standard_normal(), **brush)
    return height, (tone - tone.mean()) / tone.std()


@grain
def roller():
    """Walls: a brush as wide as a hand, laid on in patches."""
    height, tone = patches(1061, 95, (3, 6), 0.24, 0.062, dry=0.75, bristles=9, edge=0.8)
    cloud = noise(1062, 1, 5, 1.3)
    return Layer(tone=1 + 0.012 * tone + 0.012 * cloud, rough=0.05 * tone, lean=slopes(height, 0.24))


@grain
def plaster():
    """Filler spread with a knife."""
    height, tone = strokes(1051, 190, (0.2, 0.45), (0.09, 0.2), lambda rng: rng.uniform(0, 2 * np.pi), dry=0.2, bristles=6, edge=0.6)
    sand = noise(1054, 60, 240, 0.2)
    return Layer(tone=1 + 0.02 * tone + 0.012 * sand, rough=0.03 * sand, lean=slopes(height + 0.03 * sand, 0.24))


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


@grain
def felt():
    hairs = fibres(1341, 4200, (0.05, 0.16))
    clump = noise(1344, 3, 16, 0.9)
    return Layer(tone=1 + 0.05 * hairs + 0.045 * clump, rough=0.02 * clump, lean=slopes(0.7 * hairs + 1.6 * clump, 0.34))


@grain
def paper():
    hairs = fibres(1261, 1500, (0.04, 0.12), wide=0.7)
    pulp = noise(1262, 8, 60, 0.6)
    return Layer(tone=1 + 0.018 * hairs + 0.018 * pulp, rough=0.03 * pulp, lean=slopes(0.5 * hairs + pulp, 0.13))


@grain
def card():
    """Corrugated board, whose waves are as wide as a pencil in this town."""
    waves = np.cos(2 * np.pi * 20 * (U + 0.0012 * noise(1271, 1, 6, 1)))
    hairs = fibres(1272, 1700, (0.04, 0.1), wide=0.8)
    cloud = noise(1274, 1, 8, 1.1)
    return Layer(tone=1 + 0.03 * waves + 0.05 * hairs + 0.03 * cloud, rough=0.03 * hairs, lean=slopes(waves + 0.12 * hairs, 0.2))


@grain
def knit():
    """A jumper from string: large stitches, each of two threads."""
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
    return Layer(tone=0.6 + 0.5 * height + 0.07 * (own - 0.5) + 0.035 * hairs, rough=0.04 * (1 - height), lean=slopes(height + 0.045 * hairs, 0.7))


@grain
def rib():
    height = np.abs(np.sin(np.pi * U * 8)) ** 0.7
    stitch = np.abs(np.cos(np.pi * (V * 12 - 0.5 * np.abs((U * 8) % 1 - 0.5))))
    hairs = fibres(1351, 3000, (0.03, 0.09))
    height = height * (0.82 + 0.18 * stitch)
    return Layer(tone=0.56 + 0.54 * height + 0.035 * hairs, rough=0.05 * (1 - height), lean=slopes(height + 0.05 * hairs, 0.7))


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


@grain
def weave():
    tone, height = woven(24, 1301, 0.5)
    return Layer(tone=tone + 0.02 * noise(1302, 2, 20, 0.8), rough=0.05 * (1 - height), lean=slopes(height, 0.5))


@grain
def denim():
    count = 24
    ridge = 0.5 + 0.5 * np.cos(2 * np.pi * (U * count - V * count * 0.5))
    thread = noise(1311, 26, 160, 0.1, along=0.12)
    worn = noise(1312, 1, 8, 1)
    return Layer(tone=1 + 0.3 * (0.5 - ridge) + 0.09 * thread + 0.06 * worn, rough=0.03 * ridge, lean=slopes(ridge + 0.14 * thread, 0.45))


@grain
def cord():
    height = np.abs(np.sin(np.pi * U * 12)) ** 0.5
    nap = noise(1331, 20, 200, 0.4, along=0.2)
    return Layer(tone=0.6 + 0.52 * height + 0.06 * nap, rough=0.05 * (1 - height), lean=slopes(height + 0.07 * nap, 0.66))


def printed(name):
    """The patterns of the folder above, printed by hand on coarse linen: their edges follow the threads."""
    def make():
        mask = getattr(cloth, name)().mask
        tone, height = woven(48, 1360 + len(name), 0.32)
        wander = 0.0016
        soft = bend(mask, wander * noise(1371, 6, 50, 0.7), wander * noise(1372, 6, 50, 0.7))
        return Layer(tone=tone, mask=np.clip(soft * (0.93 + 0.12 * (height - 0.5)), 0, 1), lean=slopes(height, 0.36))
    make.__name__ = {"broad": "band"}.get(name, name)
    grain(make)


for name in ("stripe", "broad", "pin", "awning", "check", "dot", "window", "tartan", "flower"):
    printed(name)


@grain
def hair():
    """Combed clay: strands as thick as a pencil lead, along v."""
    lean = 0.022 * np.sin(2 * np.pi * V) + 0.012 * np.sin(4 * np.pi * V + 1)
    thick = bend(noise(1291, 5, 18, 0.5, along=0.05), lean, 0)
    fine = bend(noise(1292, 24, 90, 0.2, along=0.05), lean, 0)
    groove = np.exp(-((thick + 0.4) / 0.28) ** 2)
    return Layer(tone=1 + 0.07 * thick - 0.16 * groove + 0.05 * fine, rough=0.05 * fine, lean=slopes(thick - 0.9 * groove + 0.22 * fine, 0.6))


def crumpled(seed, across, amount, crease=0.5):
    """Foil pressed onto something: flat facets that lean every way, with creases between them."""
    warp = 0.012
    big = Cells(seed, across, shake=0.95, du=warp * noise(seed + 1, 3, 18, 1), dv=warp * noise(seed + 2, 3, 18, 1))
    small = Cells(seed + 3, across * 3, shake=0.95)
    lean = [amount * (per(big.own, seed + 4 + k) - 0.5) + 0.45 * amount * (per(small.own, seed + 8 + k) - 0.5) for k in (0, 1)]
    line = np.exp(-(big.edge / 0.05) ** 2) + 0.5 * np.exp(-(small.edge / 0.07) ** 2)
    du, dv = slopes(line, 0.3)
    return line, (lean[0] + crease * du, lean[1] + crease * dv)


@grain
def tin():
    line, lean = crumpled(1231, 9, 0.2)
    return Layer(tone=1 + 0.05 * line, rough=0.08 * line, lean=lean)


@grain
def brushed():
    """Silver paint: brushed, but by hand."""
    height, tone = strokes(1211, 260, (0.35, 0.8), (0.04, 0.09), flat(0.03), dry=0.6)
    return Layer(tone=1 + 0.05 * tone + 0.03 * height, rough=0.07 * tone, lean=slopes(height, 0.26))


@grain
def hammered():
    line, lean = crumpled(1221, 7, 0.16)
    dents = Cells(1222, 15, shake=0.7)
    height = np.minimum(dents.near, 0.75) ** 2
    du, dv = slopes(height, 0.2)
    return Layer(tone=1 + 0.07 * (height - height.mean()), rough=0.05 * line, lean=(0.5 * lean[0] + du, 0.5 * lean[1] + dv))


@grain
def glaze():
    """Pressed from clay and varnished: shallow dents of a thumb."""
    dent = noise(1173, 2, 7, 1.0)
    return Layer(tone=1 + 0.02 * dent, rough=0.04 * noise(1174, 3, 20, 0.8), lean=slopes(dent + 0.08 * noise(1175, 10, 40, 0.8), 0.12))


@grain
def leather():
    crease = np.exp(-((np.abs(noise(1253, 3, 14, 1.0)) / 0.07) ** 2))
    pulp = noise(1254, 10, 70, 0.6)
    return Layer(tone=1 - 0.14 * crease + 0.03 * pulp, rough=0.06 * crease, lean=slopes(-crease + 0.2 * pulp, 0.36))


@grain
def rubber():
    pulp = noise(1241, 14, 80, 0.4)
    return Layer(tone=1 + 0.04 * pulp + 0.05 * noise(1242, 2, 20, 0.9), rough=0.05 * pulp, lean=slopes(pulp, 0.2))


def plank(seed, rings):
    """Balsa: a tree as thin as an arm, so its rings are wide; open pores, and the marks of a small saw across it."""
    tone, height = wood.timber(seed, rings=rings, contrast=0.26, pores=0.0)
    fibre = noise(seed + 8, 10, 60, 0.4, along=12)
    pores = step(noise(seed + 9, 16, 70, 0.1, along=8), 1.35, 2.1)
    saw = noise(seed + 10, 24, 60, 0.4, along=0.04) * step(noise(seed + 11, 2, 6, 1), -0.2, 1.0)
    return tone + 0.05 * fibre - 0.2 * pores + 0.02 * saw, 0.6 * height + 0.4 * fibre - 1.4 * pores + 0.45 * saw


@grain
def wood_():
    tone, height = plank(1004, 11)
    return Layer(tone=tone, rough=0.14 * (1 - tone), lean=slopes(height, 0.22))


@grain
def boards():
    """Eight sticks beside each other, stained one by one, each held by two pins."""
    count = 8
    row = np.floor(V * count)
    inside = (V * count) % 1
    tone, height = plank(1011, 20)
    shift = per(row, 3)
    tone, height = bend(tone, shift, per(row, 4)), bend(height, shift, per(row, 4))
    end = around(U - per(row, 5), 1.0)
    # Cut by eye: no gap is quite straight.
    crooked = 0.0022 * noise(1012, 1, 4, 1.2, along=2)
    side = np.minimum(inside / count + crooked, (1 - inside) / count - crooked)
    gap = np.minimum(side, end + 0.0012 * noise(1013, 2, 12, 1))
    dark = 1 - step(gap, 0.0018, 0.006)
    near = 1 - step(gap, 0.003, 0.02)
    pins = np.zeros_like(tone)
    for at in (0.28, 0.72):
        pins = np.maximum(pins, 1 - step(np.hypot(end - 0.016, (inside - at) / count), 0.0036, 0.0052))
    stain = noise(1017, 1, 6, 1.2, along=3)
    tone = tone * (0.80 + 0.40 * per(row, 6)) * (1 - 0.8 * dark) * (1 - 0.15 * near) * (1 - 0.5 * pins) * (1 + 0.055 * stain)
    rounded = -5.0 * np.exp(-np.maximum(side, 0) * 150) - 3.0 * np.exp(-np.maximum(end, 0) * 150) + 1.6 * pins
    return Layer(tone=tone, rough=0.04 * stain + 0.18 * dark, lean=slopes(height * 0.4 + rounded, 0.42))


@grain
def terrazzo():
    """Chips of coloured card in paint."""
    made = stone.terrazzo()
    pulp = noise(1133, 10, 90, 0.5)
    du, dv = slopes(made.mask * 0.9 + 0.1 * pulp, 0.16)
    return Layer(tone=made.tone + 0.02 * pulp, mask=made.mask, rough=made.rough, lean=(du, dv))
