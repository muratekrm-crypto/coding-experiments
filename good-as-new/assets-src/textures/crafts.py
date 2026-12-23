"""One function per craft picture. Each returns the relief in millimetres, the roughness and the tone.

Roughness and tone are 0..1 around 0.5 and only say *where* a surface is duller or darker; how much
that matters, and in which colour, is decided at run time by the table in src/world/render/craft.ts.
"""
import numpy as np

from field import SIZE, blur, cells, cloud, dice, facets, fibres, grid, level, shifted, smooth, strokes

TAU = 2 * np.pi
PICTURES: dict[str, tuple[float, object]] = {}


def picture(tile: float):
    """Registers a picture that covers `tile` metres before it repeats."""
    def register(make):
        PICTURES[make.__name__] = (tile, make)
        return make
    return register


def folded(x: np.ndarray) -> np.ndarray:
    return 1 - np.abs(((x % 1) * 2) - 1)


def cracks(rng, across: int, width: float, wander: float, share: float) -> np.ndarray:
    """Thin wandering cracks, 0..1, on only `share` of the possible places."""
    warp = (cloud(rng, 2, 60, 1.2) * wander, cloud(rng, 2, 60, 1.2) * wander)
    near, second, _, _ = cells(rng, across, warp=warp)
    line = 1 - smooth(0, width, second - near)
    if share >= 0.5:
        return line
    return line * (1 - smooth(share - 0.08, share + 0.08, level(cloud(rng, 1, 3, 1))))


@picture(0.36)
def brushed(rng):
    broad, tone = strokes(rng, 150, (0.09, 0.2), (0.35, 0.9), 0.05, 0.055, 0.12)
    fine = cloud(rng, 40, 260, 0.4, along=30) * 0.012
    grit = np.maximum(cloud(rng, 60, 200, 0.2) - 2.6, 0) * 0.03
    relief = broad + fine * (1 + 0.5 * tone) + grit + cloud(rng, 2, 8, 1) * 0.05
    return relief, level(cloud(rng, 2, 30, 1, along=4) + tone * 0.4 + broad * 6), level(broad * 14 + tone * 0.8 + fine * 25 + cloud(rng, 2, 14, 1) * 0.25)


@picture(0.42)
def enamel(rng):
    broad, tone = strokes(rng, 90, (0.10, 0.22), (0.6, 1.0), 0.03, 0.024, 0.03)
    broad, tone = blur(broad, 1.4), blur(tone, 9)
    peel = cloud(rng, 50, 130, 0.3) * 0.0022
    nibs = blur(np.maximum(cloud(rng, 30, 160, 0.0) - 3.5, 0), 1.2) * 0.12
    relief = broad * 0.8 + peel + nibs + cloud(rng, 2, 7, 1) * 0.05
    swirl = fibres(rng, 260, 0.12, 0.7) * 0.8  # Hairlines from a dirty cloth.
    return relief, level(cloud(rng, 2, 20, 1.2) + np.minimum(swirl, 1.5) * 1.1), level(tone * 0.5 + broad * 22 + cloud(rng, 2, 12, 1) * 0.5)


@picture(0.13)
def cast(rng):
    sand = cloud(rng, 40, 210, 0.5)
    lumps = cloud(rng, 5, 24, 1.2)
    pits = smooth(1.5, 2.6, cloud(rng, 16, 70, 0.6))
    relief = sand * 0.045 + np.maximum(sand - 1, 0) * 0.05 + lumps * 0.10 - pits * 0.3
    return relief, level(sand * 0.6 + lumps + pits * 3), level(sand * 0.8 + lumps * 0.5 - pits * 4)


@picture(0.1)
def turned(rng):
    fu = np.fft.fftfreq(SIZE, 1 / SIZE)
    def rings(low, high, fall):
        with np.errstate(divide='ignore'):
            weight = np.where((np.abs(fu) >= low) & (np.abs(fu) <= high), np.abs(fu) ** -fall, 0)
        line = np.fft.ifft(np.fft.fft(rng.standard_normal(SIZE)) * weight).real
        return np.tile(line / line.std(), (SIZE, 1))
    tool = rings(60, 128, 0.0)
    fine = rings(120, 400, 0.2)
    wander = cloud(rng, 30, 380, 0.3, along=60)
    deep = np.maximum(rings(20, 300, 0.1) - 2.0, 0)
    fade = 0.65 + 0.35 * np.clip(cloud(rng, 2, 9, 1, along=2), -1.5, 1.5)
    nicks = np.minimum(fibres(rng, 70, 0.10, 0.25), 1.2)
    relief = (tool * 0.0035 + fine * 0.0016 + wander * 0.0022 - deep * 0.008) * fade - nicks * 0.006
    return relief, level(cloud(rng, 2, 16, 1.1) + wander * 0.4 + nicks * 1.3), level(tool * 0.4 + wander * 0.8 - deep - nicks + fade)


@picture(0.3)
def polish(rng):
    hair = np.minimum(fibres(rng, 420, 0.10, 0.18), 1.3) + np.minimum(fibres(rng, 160, 0.22, 0.1, 0.5, 0.2), 1.3)
    pits = smooth(2.6, 3.6, cloud(rng, 40, 150, 0.2))
    relief = cloud(rng, 3, 10, 1.4) * 0.03 - hair * 0.0012 - pits * 0.02
    # Hands leave more on polished metal than anything else does.
    smear = level(cloud(rng, 3, 26, 1.0, along=2.2)) ** 1.6
    u, v = grid()
    prints = np.zeros_like(u)
    for _ in range(9):
        cu, cv, turn, size = *rng.random(2), rng.uniform(-0.7, 0.7), rng.uniform(0.026, 0.036)
        x, y = (u - cu + 0.5) % 1 - 0.5, (v - cv + 0.5) % 1 - 0.5
        x, y = x * np.cos(turn) - y * np.sin(turn), x * np.sin(turn) + y * np.cos(turn)
        r = np.hypot(x / size, y / (size * 1.45))
        lines = 0.5 + 0.5 * np.sin((np.hypot(x * 1.1, y + size * 0.4) / size) * 46 + cloud(rng, 3, 14, 1) * 0.9)
        prints = np.maximum(prints, (1 - smooth(0.75, 1.05, r)) * lines * rng.uniform(0.5, 1))
    return relief, np.clip(0.28 + smear * 0.45 + prints * 0.42 + hair * 0.16 + pits * 0.5, 0, 1), np.clip(0.72 - pits * 0.7 - hair * 0.05 + cloud(rng, 2, 9, 1) * 0.06, 0, 1)


@picture(0.45)
def sheet(rng):
    warp = (cloud(rng, 3, 40, 1.0) * 0.006, cloud(rng, 3, 40, 1.0) * 0.006)
    near, second, who, way = cells(rng, 18, 18, 0.95, warp)
    number = dice('sheet spangles').random((who.max() + 1, 3))
    tilt = number[who]
    feather = np.sin((way[..., 0] * np.cos(tilt[..., 0] * TAU) + way[..., 1] * np.sin(tilt[..., 0] * TAU)) * 42)
    edge = 1 - smooth(0, 0.07, second - near)
    scratch = np.minimum(fibres(rng, 170, 0.18, 0.12), 1.3)
    relief = cloud(rng, 2, 8, 1.3) * 0.35 - scratch * 0.012 - edge * 0.006 + feather * 0.0025
    return relief, np.clip(tilt[..., 1] * 0.6 + 0.2 + feather * 0.06 + scratch * 0.2 + cloud(rng, 2, 12, 1) * 0.08, 0, 1), \
        np.clip(0.25 + tilt[..., 2] * 0.5 + feather * 0.05 - edge * 0.15 + scratch * 0.25 + cloud(rng, 2, 12, 1) * 0.07, 0, 1)


@picture(0.14)
def rust(rng):
    warp = (cloud(rng, 4, 70, 0.9) * 0.02, cloud(rng, 4, 70, 0.9) * 0.02)
    near, second, who, _ = cells(rng, 9, warp=warp)
    plate = dice('rust plates').random(who.max() + 1)[who]
    gap = 1 - smooth(0.0, 0.16, second - near)
    crumbs = cloud(rng, 30, 230, 0.5)
    blisters = smooth(0.4, 1.9, cloud(rng, 9, 44, 0.9))
    relief = plate * 0.28 - gap * 0.22 + crumbs * 0.05 + blisters * 0.34 + cloud(rng, 3, 12, 1) * 0.15
    return relief, level(crumbs + gap), level(plate * 1.6 + crumbs * 0.45 + blisters * 1.2 - gap * 1.6 + cloud(rng, 2, 9, 1) * 0.8)


@picture(0.16)
def rubber(rng):
    grain = cloud(rng, 80, 330, 0.0)
    flow = cloud(rng, 14, 120, 0.7, along=9)
    pores = smooth(2.3, 3.0, cloud(rng, 60, 220, 0.2))
    split = cracks(rng, 9, 0.035, 0.03, 0.1)
    relief = grain * 0.008 + flow * 0.014 - pores * 0.05 - split * 0.09 + cloud(rng, 3, 9, 1) * 0.06
    return relief, level(cloud(rng, 2, 20, 1.1) + grain * 0.2 - flow * 0.3), level(cloud(rng, 2, 24, 1) + flow * 0.5 - split * 3 - pores * 2)


@picture(0.34)
def gloss(rng):
    sag = cloud(rng, 3, 16, 1.4)
    pin = smooth(3.0, 3.8, cloud(rng, 40, 130, 0.1))
    swirl = np.minimum(fibres(rng, 200, 0.12, 0.6), 1.2)
    relief = sag * 0.05 - blur(pin, 1.5) * 0.14 + cloud(rng, 22, 60, 0.6) * 0.003
    return relief, level(cloud(rng, 2, 24, 1.1) + swirl * 1.3 + pin * 2), level(sag + cloud(rng, 4, 40, 0.9) * 0.6 - pin * 3)


@picture(0.12)
def leather(rng):
    warp = (cloud(rng, 5, 40, 1) * 0.008, cloud(rng, 5, 40, 1) * 0.008)
    near, second, who, _ = cells(rng, 40, 34, 0.95, warp)
    pebble = smooth(0, 0.42, second - near)
    fold = 1 - np.abs(cloud(rng, 4, 16, 1.0, along=0.6))
    crease = smooth(0.86, 1.0, fold)
    relief = pebble * 0.10 + dice('leather').random(who.max() + 1)[who] * 0.03 - crease * 0.16 + cloud(rng, 3, 9, 1) * 0.10
    return relief, np.clip(0.62 - pebble * 0.3 + cloud(rng, 2, 14, 1) * 0.1, 0, 1), np.clip(0.24 + pebble * 0.5 - crease * 0.3 + cloud(rng, 2, 14, 1) * 0.08, 0, 1)


@picture(0.12)
def felt(rng):
    under = np.minimum(fibres(rng, 9000, 0.13, 2.2), 3)
    over = np.minimum(fibres(rng, 3600, 0.20, 1.8), 2.2)
    clump = cloud(rng, 5, 34, 1.0)
    relief = blur(under, 0.7) * 0.07 + over * 0.11 + clump * 0.14
    return relief, level(cloud(rng, 3, 30, 1)), level(over * 1.0 + under * 0.5 + clump * 0.75)


@picture(0.105)
def knit(rng):
    # Rows of V stitches: two fat leaning strands per stitch, the lower ones tucked under.
    across, along = 12, 16
    warp_u = cloud(rng, 2, 9, 1.2) * 0.006
    warp_v = cloud(rng, 2, 9, 1.2) * 0.006
    u, v = grid()
    x, y = (u + warp_u) * across, (v + warp_v) * along
    height = np.full_like(u, -0.4)
    tone = np.zeros_like(u)
    who = np.zeros_like(u)
    for up in (1, 0, -1):
        row = np.floor(y) + up
        fy = y - row
        for side in (-1, 1):
            for over in (-1, 0, 1):
                col = np.floor(x) + over
                fx = x - col - 0.5
                seed = np.sin((col % across) * 127.1 + (row % along) * 311.7 + side * 74.7) * 43758.5453
                chance = seed - np.floor(seed)
                # A strand leans outwards going up and is one and a half rows long.
                t = (fy - 0.72) / 0.98
                centre = side * (0.09 + 0.17 * (t + 1)) + (chance - 0.5) * 0.05
                d = (fx - centre) / (0.215 * (1 + 0.1 * (chance - 0.5)))
                body = 1 - d * d - np.abs(t) ** 3.2
                h = np.sqrt(np.clip(body, 0, 1)) + 0.28 * t
                twist = np.sin((d * 1.5 * side + t * 5.2 + chance * 3) * np.pi)
                h = np.where(body > 0, h + twist * 0.10 * np.sqrt(np.clip(body, 0, 1)), -0.4)
                on = h > height
                height = np.where(on, h, height)
                tone = np.where(on, twist * 0.6 + h * 1.3 + chance * 0.5, tone)
                who = np.where(on, chance, who)
    fuzz = np.minimum(fibres(rng, 3800, 0.09, 2.4), 2)
    relief = height * 0.95 + fuzz * 0.10 + cloud(rng, 50, 200, 0.3) * 0.02
    return relief, level(cloud(rng, 3, 30, 1)), np.clip(0.10 + 0.34 * np.clip(height + 0.3, 0, 1.4) + 0.08 * tone + fuzz * 0.10 + (who - 0.5) * 0.08, 0, 1)


@picture(0.075)
def weave(rng):
    # Twill: every thread passes over two and under one, one step further in each row.
    count = 36
    u, v = grid()
    x = (u + cloud(rng, 2, 14, 1, along=3) * 0.0022) * count
    y = (v + cloud(rng, 2, 14, 1, across=3) * 0.0022) * count
    col, row = np.floor(x), np.floor(y)
    fx, fy = x - col - 0.5, y - row - 0.5
    fat_u = 0.40 + 0.09 * dice('weave u').random(count)[col.astype(int) % count]
    fat_v = 0.40 + 0.09 * dice('weave v').random(count)[row.astype(int) % count]
    warp = np.sqrt(np.clip(1 - (fx / fat_u) ** 2, 0, 1))
    weft = np.sqrt(np.clip(1 - (fy / fat_v) ** 2, 0, 1))
    phase_warp = np.cos((y - 0.5 - col) / 3 * TAU)
    phase_weft = np.cos((x - 0.5 - row - 0.0) / 3 * TAU)
    h_warp = warp * 0.75 + phase_warp * 0.42 + 0.14
    h_weft = weft * 0.75 - phase_weft * 0.42 - 0.14
    over = h_warp > h_weft
    ply = np.where(over, np.sin((fx * 1.4 + y * 0.55) * TAU), np.sin((fy * 1.4 + x * 0.55) * TAU))
    height = np.maximum(h_warp, h_weft) + ply * 0.05
    slub = cloud(rng, 4, 60, 0.6, along=12) * 0.6 + cloud(rng, 4, 60, 0.6, across=12) * 0.6
    fuzz = np.minimum(fibres(rng, 1500, 0.07, 1.6), 1.5)
    relief = height * 0.42 + fuzz * 0.05 + cloud(rng, 2, 8, 1.2) * 0.10
    return relief, level(slub), np.clip(0.36 + height * 0.22 + np.where(over, 0.08, -0.05) + slub * 0.06 + fuzz * 0.08, 0, 1)


@picture(0.15)
def clay(rng):
    u, v = grid()
    dents = cloud(rng, 3, 9, 0.8)
    relief = dents * 0.22 + cloud(rng, 12, 36, 1.0) * 0.03
    ridges = np.zeros_like(u)
    for _ in range(11):
        cu, cv, turn = *rng.random(2), rng.uniform(-np.pi, np.pi)
        size = rng.uniform(0.05, 0.075)
        x, y = (u - cu + 0.5) % 1 - 0.5, (v - cv + 0.5) % 1 - 0.5
        x, y = x * np.cos(turn) - y * np.sin(turn), x * np.sin(turn) + y * np.cos(turn)
        r = np.hypot(x / size, y / (size * 1.4))
        inside = (1 - smooth(0.55, 1.05, r)) * rng.uniform(0.35, 1)
        relief -= (1 - smooth(0.2, 1.1, r)) * 0.13
        whorl = np.hypot(x * 1.25, y + size * 0.5) + 0.004 * np.sin(np.arctan2(y, x) * 2)
        ridges = np.where(inside > np.abs(ridges), inside * np.sin(whorl / size * 40 + cloud(rng, 3, 12, 1) * 0.5), ridges)
    smear = np.minimum(fibres(rng, 240, 0.16, 0.6, 0.4, 0.7), 1.2)
    relief += ridges * 0.016 - smear * 0.018 + cloud(rng, 120, 380, 0.0) * 0.0022
    return relief, level(cloud(rng, 3, 30, 1) - ridges * 0.5 + smear * 0.5), level(dents * 0.7 + cloud(rng, 3, 20, 1) + ridges * 0.35 - smear * 0.4)


@picture(0.085)
def hair(rng):
    sway = cloud(rng, 1, 5, 1.2, along=1.4) * 0.018 + cloud(rng, 4, 14, 1.0, along=3) * 0.004
    locks = shifted(cloud(rng, 7, 26, 0.7, along=16), sway, np.zeros_like(sway))
    strands = shifted(cloud(rng, 30, 100, 0.2, along=26), sway, np.zeros_like(sway))
    fine = shifted(cloud(rng, 90, 320, 0.1, along=26), sway, np.zeros_like(sway))
    stray = np.minimum(fibres(rng, 700, 0.35, 0.5, 0, 0.16), 1.6)
    relief = locks * 0.26 + strands * 0.10 + fine * 0.022 + stray * 0.13
    return relief, level(strands + locks), level(locks * 0.9 + strands * 0.7 + fine * 0.45 + stray * 0.8)


def timber(rng, knots: int):
    """Growth rings cut along the trunk, pores and a few knots. Returns relief, tone and how far
    each point sits along its ring."""
    u, v = grid()
    pull = np.zeros_like(u)
    eye = np.zeros_like(u)
    for _ in range(knots):
        cu, cv, size = *rng.random(2), rng.uniform(0.018, 0.032)
        x, y = (u - cu + 0.5) % 1 - 0.5, (v - cv + 0.5) % 1 - 0.5
        r = np.hypot(x / size, y / (size * 1.5))
        pull += np.sign(x + 1e-9) * size * 1.5 * np.exp(-(r / 1.9) ** 2) * (1 - np.exp(-np.abs(x / size) * 3))
        eye = np.maximum(eye, 1 - smooth(0.7, 1.15, r))
    bend = cloud(rng, 1, 4, 1.5, along=2.6) * 0.036 + cloud(rng, 4, 14, 1.2, along=7) * 0.004
    q = (u - pull + bend) % 1
    # Rings of uneven width: early wood is pale and wide, late wood is a thin dark line.
    edges = np.sort(np.concatenate([[0], np.cumsum(rng.uniform(0.6, 1.6, 15))]))
    edges /= edges[-1]
    at = np.searchsorted(edges, q, side='right') - 1
    at = np.clip(at, 0, len(edges) - 2)
    t = (q - edges[at]) / (edges[at + 1] - edges[at])
    late = np.where(t < 0.9, np.clip(t / 0.9, 0, 1) ** 3.2, 1 - (t - 0.9) / 0.1)
    fibre = shifted(cloud(rng, 40, 340, 0.3, along=45), bend, np.zeros_like(u))
    pores = np.minimum(fibres(rng, 2600, 0.028, 0.05, 0, 0.05), 1.3)
    pores = shifted(pores, bend + pull, np.zeros_like(u))
    tone = 0.70 - late * 0.42 + fibre * 0.055 - pores * 0.2 + cloud(rng, 1, 7, 1.1, along=5) * 0.06 - eye * 0.42
    relief = late * 0.055 + fibre * 0.012 - pores * 0.06 + eye * 0.05 + cloud(rng, 2, 7, 1.2, along=3) * 0.06
    return relief, tone, bend + pull


@picture(0.5)
def wood(rng):
    relief, tone, _ = timber(rng, 2)
    saw = cloud(rng, 24, 60, 0.4, across=14) * 0.010
    return relief * 1.5 + saw, level(cloud(rng, 2, 20, 1) - tone * 1.5), np.clip(tone, 0, 1)


@picture(0.5)
def flaking(rng):
    base, _, bend = timber(rng, 0)
    paint, tone = strokes(rng, 90, (0.08, 0.17), (0.5, 1.0), 0.02, 0.05, 0.1)
    split = np.minimum(fibres(rng, 150, 0.16, 0.05, 0, 0.03), 1)
    split = smooth(0.15, 0.7, blur(shifted(split, bend, np.zeros_like(bend)), 0.6))
    worn = cloud(rng, 3, 60, 0.9, along=3.5) + base * 6
    gone = smooth(1.35, 1.5, worn)  # Where the paint has let go altogether.
    lifted = smooth(1.05, 1.35, worn) * (1 - gone)
    relief = base * 0.7 + paint * (1 - gone) * 0.8 - gone * 0.20 + lifted * 0.10 - split * 0.35
    return relief, level(cloud(rng, 2, 20, 1) + tone * 0.6 + gone * 3), np.clip(0.62 + paint * 1.4 + tone * 0.06 - split * 0.35 - gone * 0.55 + lifted * 0.1, 0, 1)


@picture(0.26)
def card(rng):
    u, _ = grid()
    flute = np.cos((u + cloud(rng, 1, 6, 1, along=3) * 0.0012) * TAU * 38)
    pulp = np.minimum(fibres(rng, 5200, 0.035, 1.0), 2)
    specks = np.minimum(fibres(rng, 420, 0.012, 1.0), 1)
    scuff = smooth(0.9, 2.2, cloud(rng, 3, 50, 0.8))
    crease = smooth(0.975, 1.0, 1 - np.abs(cloud(rng, 1, 5, 1.3)))
    relief = flute * 0.018 + pulp * 0.012 + cloud(rng, 2, 8, 1.2) * 0.18 - crease * 0.12 + cloud(rng, 60, 260, 0.2) * 0.006
    return relief, level(cloud(rng, 2, 20, 1) + scuff), np.clip(0.52 + flute * 0.045 + pulp * 0.075 - specks * 0.4 + scuff * 0.16 - crease * 0.15 + cloud(rng, 2, 9, 1) * 0.06, 0, 1)


@picture(0.32)
def paper(rng):
    pulp = np.minimum(fibres(rng, 6500, 0.03, 1.3), 2)
    creased = blur(facets(rng, 3), 1.2)
    fold = level(np.abs(creased - blur(creased, 3)), 3)
    relief = creased * 9 + pulp * 0.008 + cloud(rng, 3, 14, 1.2) * 0.16
    return relief, level(cloud(rng, 2, 30, 1)), np.clip(0.6 + pulp * 0.07 - fold * 0.16 + cloud(rng, 2, 12, 1) * 0.08 - smooth(2.4, 3.2, cloud(rng, 20, 90, 0.3)) * 0.4, 0, 1)


@picture(0.9)
def plaster(rng):
    u, v = grid()
    sweep = np.zeros_like(u)
    for _ in range(64):
        cu, cv, r = *rng.random(2), rng.uniform(0.12, 0.3)
        middle, wide = rng.uniform(-np.pi, np.pi), rng.uniform(0.5, 1.1)
        x, y = (u - cu + 0.5) % 1 - 0.5, (v - cv + 0.5) % 1 - 0.5
        d = np.hypot(x, y)
        a = (np.arctan2(y, x) - middle + np.pi) % TAU - np.pi
        band = np.abs(d - r) / 0.05
        cover = (1 - smooth(0.75, 1.0, band)) * (1 - smooth(wide * 0.7, wide, np.abs(a)))
        lines = np.interp(np.clip((d - r) / 0.05, -1, 1), np.linspace(-1, 1, 80), rng.standard_normal(80))
        lip = np.exp(-((band - 0.9) / 0.09) ** 2) * 1.6
        sweep = sweep * (1 - cover) + (lines * 0.35 + lip + rng.normal(0, 0.5)) * cover
    lumps = cloud(rng, 4, 40, 1.1)
    sand = cloud(rng, 120, 420, 0.0)
    split = cracks(rng, 4, 0.012, 0.03, 0.16)
    knocks = smooth(2.0, 2.7, cloud(rng, 8, 50, 0.7))
    relief = sweep * 0.35 + lumps * 0.42 + sand * 0.05 - split * 0.9 - knocks * 0.9
    return relief, level(sand * 0.2 + lumps), np.clip(0.60 + lumps * 0.05 + sweep * 0.05 + sand * 0.02 - split * 0.45 - knocks * 0.3 + cloud(rng, 1, 6, 1.1) * 0.08, 0, 1)


@picture(1.1)
def concrete(rng):
    sand = cloud(rng, 150, 460, 0.0)
    float_marks = cloud(rng, 5, 60, 1.0, along=1.8)
    holes = np.zeros_like(sand)
    for low, high, limit in ((90, 260, 2.7), (40, 120, 2.9), (16, 50, 3.0)):
        holes = np.maximum(holes, smooth(limit, limit + 0.5, cloud(rng, low, high, 0.2)))
    stones = smooth(1.0, 1.7, cloud(rng, 36, 90, 0.4))
    split = cracks(rng, 3, 0.011, 0.045, 0.2)
    stain = cloud(rng, 1, 14, 1.3)
    relief = sand * 0.05 + float_marks * 0.35 - holes * 0.8 - split * 1.2 + stones * 0.06
    return relief, level(stain + float_marks * 0.5 + sand * 0.12), np.clip(0.56 + stain * 0.11 + sand * 0.028 + float_marks * 0.035 + stones * 0.08 - holes * 0.32 - split * 0.45, 0, 1)


@picture(0.3)
def glaze(rng):
    warp = (cloud(rng, 3, 30, 1.2) * 0.012, cloud(rng, 3, 30, 1.2) * 0.012)
    near, second, _, _ = cells(rng, 20, warp=warp)
    line = (1 - smooth(0.0, 0.035, second - near)) * smooth(-0.6, 0.8, cloud(rng, 2, 7, 1))
    sag = cloud(rng, 3, 12, 1.4)
    pin = smooth(3.1, 3.7, cloud(rng, 40, 120, 0.1))
    relief = sag * 0.10 - line * 0.012 - blur(pin, 1.2) * 0.12
    return relief, level(cloud(rng, 2, 24, 1.1) + line * 2 + pin * 2), np.clip(0.62 + sag * 0.09 - line * 0.42 - pin * 0.5 + cloud(rng, 5, 40, 0.8) * 0.025, 0, 1)


@picture(0.09)
def sponge(rng):
    height = np.zeros((SIZE, SIZE))
    for count, depth in ((9, 1.0), (19, 0.7), (41, 0.4)):
        warp = (cloud(rng, 6, 50, 1) * 0.12 / count, cloud(rng, 6, 50, 1) * 0.12 / count)
        near, _, who, _ = cells(rng, count, warp=warp)
        size = 0.32 + 0.26 * dice(f'sponge {count}').random(who.max() + 1)[who]
        height -= np.sqrt(np.clip(1 - (near / size) ** 2, 0, 1)) * depth
    relief = height * 1.6 + cloud(rng, 60, 240, 0.3) * 0.09
    return relief, level(cloud(rng, 3, 30, 1)), np.clip(0.86 + height * 0.52 + cloud(rng, 40, 200, 0.4) * 0.05, 0, 1)


@picture(0.05)
def rope(rng):
    # Three strands laid round each other, seen as slanting bulges, each spun from yarn.
    u, v = grid()
    wander = cloud(rng, 2, 8, 1.2) * 0.012
    x = (u + v + wander) * 4
    bulge = np.sqrt(np.clip(1 - ((x % 1) * 2 - 1) ** 2, 0, 1))
    yarn = np.sin((u * 13 - v * 9 + wander * 3) * TAU) * 0.5 + np.sin((u * 27 - v * 19 + wander * 6) * TAU) * 0.3
    loose = np.minimum(fibres(rng, 2200, 0.12, 1.3, -0.6, 0.5), 2)
    relief = bulge * 1.5 + yarn * bulge * 0.10 + loose * 0.12
    return relief, level(cloud(rng, 3, 30, 1)), np.clip(0.16 + bulge * 0.42 + yarn * 0.09 + loose * 0.14, 0, 1)


@picture(0.4)
def asphalt(rng):
    warp = (cloud(rng, 10, 50, 1.2) * 0.002, cloud(rng, 10, 50, 1.2) * 0.002)
    near, second, who, _ = cells(rng, 34, warp=warp)
    number = dice('asphalt stones').random((who.max() + 1, 2))[who]
    stone = smooth(0.06, 0.28, second - near) * smooth(0.25, 0.45, number[..., 0])
    grit = cloud(rng, 100, 420, 0.1)
    relief = stone * (0.7 + number[..., 1] * 0.8) + grit * 0.09 + cloud(rng, 2, 10, 1.2) * 0.7
    return relief, np.clip(0.72 - stone * 0.3 + cloud(rng, 2, 14, 1) * 0.08, 0, 1), np.clip(0.24 + stone * (0.12 + number[..., 1] * 0.42) + grit * 0.035 + cloud(rng, 1, 9, 1) * 0.05, 0, 1)


@picture(0.16)
def foil(rng):
    relief = sum(facets(rng, count) * depth for count, depth in ((4, 34), (9, 26), (21, 16)))
    relief = blur(relief, 0.7)
    fold = np.abs(relief - blur(relief, 2.2))
    return relief, np.clip(0.2 + level(fold) * 0.35 + cloud(rng, 3, 30, 1) * 0.07, 0, 1), np.clip(0.80 - level(fold) * 0.3 + cloud(rng, 3, 20, 1) * 0.06, 0, 1)


@picture(0.09)
def cork(rng):
    warp = (cloud(rng, 8, 60, 1.0) * 0.005, cloud(rng, 8, 60, 1.0) * 0.005)
    near, second, who, _ = cells(rng, 19, warp=warp)
    number = dice('cork grains').random((who.max() + 1, 2))[who]
    gap = 1 - smooth(0, 0.12, second - near)
    crumbs = cloud(rng, 40, 260, 0.4)
    holes = smooth(1.9, 2.5, cloud(rng, 20, 80, 0.5))
    relief = number[..., 0] * 0.10 - gap * 0.09 + crumbs * 0.02 - holes * 0.3
    return relief, level(crumbs), np.clip(0.34 + number[..., 1] * 0.42 - gap * 0.22 + crumbs * 0.05 - holes * 0.35, 0, 1)


@picture(1.3)
def grime(rng):
    """Not a craft: four sorts of unevenness every surface shares. Clouds, spots, scuffs, runs."""
    clouds = level(cloud(rng, 1, 90, 1.25), 2.4)
    spots = np.zeros((SIZE, SIZE))
    for low, high, limit in ((90, 300, 2.2), (30, 110, 2.3), (12, 44, 2.35)):
        spots = np.maximum(spots, smooth(limit, limit + 0.7, cloud(rng, low, high, 0.4)))
    spots = np.clip(spots * 0.75 + level(cloud(rng, 20, 250, 0.6), 3) * 0.35, 0, 1)
    scuffs = np.minimum(fibres(rng, 420, 0.05, 0.2), 1) * 0.7 + np.minimum(fibres(rng, 60, 0.18, 0.4), 1) * 0.6
    scuffs = np.clip(blur(scuffs, 0.5) + level(cloud(rng, 6, 120, 0.9, along=3), 2.6) * 0.35, 0, 1)
    runs = level(cloud(rng, 8, 150, 0.7, along=12) + cloud(rng, 1, 9, 1) * 0.8, 2.3)
    return clouds, spots, scuffs, runs
