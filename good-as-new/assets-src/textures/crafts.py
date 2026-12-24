"""One function per craft picture. Each returns the relief in millimetres, the roughness and the tone.

Everything in the film stands on a table and is a sixth of its real size, and the hands that made it
are not. So in the metres of the game a brush is nine centimetres wide, a thread as thick as a match
and a year ring as a finger. What people touch shows how it was made. What stands round them, walls,
floor and tiles, is quiet: one finds the trowel only on the second look.

Roughness and tone are 0..1 around 0.5 and only say *where* a surface is duller or darker; how much
that matters, and in which colour, is decided at run time by the table in src/world/looks/crafts.ts.
"""
import numpy as np

from field import SIZE, blur, cells, cloud, dice, facets, fibres, grid, level, shifted, smooth

TAU = 2 * np.pi
PICTURES: dict[str, tuple[float, object]] = {}
#: Pictures of four things that are no craft. They go into the file as they are.
RAW = {'marks', 'grime'}


def picture(tile: float):
    """Registers a picture that covers `tile` metres before it repeats."""
    def register(make):
        PICTURES[make.__name__] = (tile, make)
        return make
    return register



# ---- Tools of the trade ---------------------------------------------------------------------------------


def cracks(rng, across: int, width: float, wander: float, share: float) -> np.ndarray:
    """Thin wandering cracks, 0..1, on only `share` of the possible places."""
    warp = (cloud(rng, 2, 60, 1.2) * wander, cloud(rng, 2, 60, 1.2) * wander)
    near, second, _, _ = cells(rng, across, warp=warp)
    line = 1 - smooth(0, width, second - near)
    if share >= 0.5:
        return line
    return line * (1 - smooth(share - 0.08, share + 0.08, level(cloud(rng, 1, 3, 1))))


def around(cu: float, cv: float, turn: float) -> tuple[np.ndarray, np.ndarray]:
    """Across and along as seen from a point of the tile, turned; the seam is not felt up to half a tile away."""
    u, v = grid()
    x, y = (u - cu + 0.5) % 1 - 0.5, (v - cv + 0.5) % 1 - 0.5
    c, s = np.cos(turn), np.sin(turn)
    return x * c - y * s, x * s + y * c


def line_noise(rng, n: int, coarse: int) -> np.ndarray:
    """One line of bumps about `coarse` points wide, deviation 1."""
    line = np.convolve(rng.standard_normal(n + 4 * coarse), np.hanning(2 * coarse + 1), 'same')[2 * coarse:n + 2 * coarse]
    return line / (line.std() + 1e-9)


def brush(rng, count: int, width: tuple[float, float], length: tuple[float, float], turns, *,
          hairs: int, ridge: float, lip: float, dry: float = 0.6, body: float = 0.2, bow: float = 0.25):
    """Strokes laid one over the other with a loaded brush that runs dry.

    `turns` gives the direction of a stroke, 0 along V. Widths and lengths are shares of the tile, `hairs` is
    how many ridges a brush draws, `ridge`, `lip` and `body` are millimetres. Returns the relief, how
    well covered every point is (0 is where the ground shows through), the ridges alone, and a number per stroke.
    """
    relief, cover_all, ridges, number = (np.zeros((SIZE, SIZE)) for _ in range(4))
    number += 0.5
    n = 512
    for _ in range(count):
        w, l = rng.uniform(*width), rng.uniform(*length)
        x, y = around(*rng.random(2), turns(rng))
        t = y / (l / 2)
        a = (x - rng.normal(0, w * bow) * (t * t - 0.4)) / (w / 2)
        near = (np.abs(t) < 1.1) & (np.abs(a) < 1.15)
        if not near.any():
            continue
        t, a = t[near], a[near]
        coarse = max(2, n // (hairs * 2))
        marks = line_noise(rng, n, coarse) + 0.6 * line_noise(rng, n, coarse * 3)
        later = 0.75 * marks + 0.65 * line_noise(rng, n, coarse)       # hairs wander on their way
        at = (np.clip(a, -1, 1) + 1) / 2 * (n - 1)
        way = np.clip((t + 1) / 2, 0, 1)
        drag = np.interp(at, np.arange(n), marks) * (1 - way) + np.interp(at, np.arange(n), later) * way
        rim = 1 - np.abs(a) + 0.05 * drag * (0.4 + way)
        load = 1.25 - dry * way ** 1.5
        thick = smooth(0.0, 0.55, load + 0.34 * drag - 0.45)
        ends = smooth(0.0, 0.05, 1 - np.abs(t) + 0.035 * drag * (0.5 + way) - 0.02)
        on = smooth(0.0, 0.05, rim) * ends
        cover = on * (0.25 + 0.75 * thick)
        # Paint is pushed aside and stands up at the edge, and where the brush was set down.
        wall = np.exp(-((rim - 0.05) / 0.055) ** 2) * (0.5 + 0.5 * np.interp(at, np.arange(n), later))
        dab = np.exp(-((1 - np.abs(t) - 0.03) / 0.025) ** 2) * (t < 0)
        mass = body * load + drag * ridge * (0.55 + 0.45 * way) + np.maximum(wall, 0) * lip + dab * lip * 0.8
        below = relief[near]
        relief[near] = below * (1 - cover) + (below * 0.3 + mass) * cover
        cover_all[near] = np.maximum(cover_all[near] * (1 - on * 0.75), cover)
        ridges[near] = ridges[near] * (1 - cover) + (drag * 0.5 + np.maximum(wall, 0) * 0.8) * cover
        number[near] = number[near] * (1 - cover) + rng.random() * cover
    return relief, cover_all, ridges, number


def along(spread: float):
    return lambda rng: rng.normal(0, spread) + (np.pi if rng.random() < 0.5 else 0)


def thumb(rng, cu: float, cv: float, turn: float, size: float, lines: float):
    """A thumb pressed into the tile. Returns how deep each point lies (0..1) and the ridges (-1..1)."""
    x, y = around(cu, cv, turn)
    x, y = x / size, y / (size * 1.45)
    r = np.hypot(x, y * (1 + 0.12 * np.sign(y)))
    press = 1 - smooth(0.25, 1.05, r)
    bend = 0.16 * np.sin(x * 2.2 + rng.uniform(0, 6)) + 0.12 * np.sin(y * 3.1 + rng.uniform(0, 6))
    # A loop: arches above, and below them the lines run out side by side.
    side = rng.choice([-1, 1])
    q = np.hypot(x + 0.16 * side * y * y, np.maximum(y + 0.12, 0) * 0.85) + 0.16 * side * np.minimum(y, 0) * x + bend * 0.12
    # Nobody rolls a thumb: only a part of it touches, and dry skin leaves gaps.
    gaps = level(cloud(rng, 7, 40, 0.6), 1.6)
    partly = smooth(0.15, 0.7, 1 - np.hypot(x - rng.uniform(-0.3, 0.3), y - rng.uniform(-0.45, 0.35)) + (gaps - 0.5) * 0.9)
    ridge = np.sin(q * lines) * (1 - smooth(0.62, 0.95, r)) * partly
    return press, ridge


# ---- Not a craft: marks that are put where they are wanted, and unevenness everything shares ------------------


@picture(1.0)
def marks(rng):
    """Four thumbs (ridges, and where they touch), four runs of paint, and the shade of a plane tree."""
    ridge, press, run = (np.zeros((SIZE, SIZE)) for _ in range(3))
    broken = level(cloud(rng, 8, 60, 0.8), 1.6)
    for i, (cu, cv) in enumerate([(0.25, 0.25), (0.75, 0.25), (0.25, 0.75), (0.75, 0.75)]):
        p, r = thumb(rng, cu, cv, rng.uniform(-0.25, 0.25), 0.135 + 0.01 * i, 58)
        press = np.maximum(press, p)
        ridge = np.where(p > 0, r, ridge)
        # A run hangs from the top of its cell: a thin neck, and a bead where it stopped.
        x, y = around(cu + rng.uniform(-0.03, 0.03), cv, 0.0)
        end = rng.uniform(0.02, 0.15)
        neck = 0.012 + 0.010 * smooth(end - 0.12, end, y) + 0.02 * smooth(-0.14, -0.22, y)
        wander = 0.008 * np.sin(y * 19 + i)
        d = (x - wander) / neck
        tail = np.hypot((x - wander) / 0.024, (y - end) / 0.034)
        inside = np.maximum(np.where((y > -0.22) & (y < end), np.sqrt(np.clip(1 - d * d, 0, 1)) * 0.6, 0),
                            np.sqrt(np.clip(1 - tail * tail, 0, 1)))
        run = np.maximum(run, inside * smooth(-0.235, -0.17, y))
    ridge = 0.5 + 0.5 * ridge * (0.55 + 0.45 * broken)
    clumps = level(cloud(rng, 2, 7, 1.0), 1.5)
    holes = level(cloud(rng, 12, 30, 0.6), 1.5)
    leaves = blur(smooth(0.46, 0.60, clumps * 0.62 + holes * 0.38), 1.6)
    return ridge, press * (0.4 + 0.6 * broken), blur(run, 1.0), leaves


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


# ---- Paint -------------------------------------------------------------------------------------------

@picture(0.55)
def enamel(rng):
    """Car paint, laid on by hand along the panel, and thick enough to flow together before it dried.

    The colour is one colour. What is left of the brush is a relief of hundredths, for the gloss to stumble over.
    """
    laid, _, _, number = brush(rng, 90, (0.11, 0.18), (0.55, 1.0), along(0.018), hairs=16, ridge=0.020, lip=0.045, dry=0.15, body=0.02, bow=0.03)
    nibs = blur(np.maximum(cloud(rng, 26, 120, 0.0) - 4.0, 0), 1.4) * 0.12
    relief = blur(laid, 1.6, along=3.0) + nibs + cloud(rng, 2, 5, 1.2) * 0.05 + cloud(rng, 26, 60, 0.4) * 0.0012
    haze = level(cloud(rng, 2, 24, 1.2) + np.minimum(fibres(rng, 260, 0.12, 0.7), 1.5) * 0.7)
    return relief, haze, np.clip(0.6 + cloud(rng, 1, 5, 1) * 0.02 + (number - 0.5) * 0.03 - blur(nibs, 1) * 0.6, 0, 1)


@picture(0.62)
def gouache(rng):
    """Satin paint on tools, shelves and doors: a dry brush, and one sees where it lifted off."""
    relief, cover, ridges, number = brush(rng, 130, (0.08, 0.15), (0.35, 0.95), along(0.05), hairs=12, ridge=0.10, lip=0.20, dry=0.8, body=0.08)
    grit = np.maximum(cloud(rng, 60, 200, 0.2) - 2.6, 0) * 0.05
    relief = blur(relief, 0.8) + grit + cloud(rng, 2, 8, 1) * 0.15
    return relief, number, np.clip(0.58 + (number - 0.5) * 0.12 + ridges * 0.07 - (1 - cover) * 0.22 + cloud(rng, 2, 14, 1) * 0.03, 0, 1)


# ---- What stands still and keeps quiet ------------------------------------------------------------------

@picture(2.3)
def wall(rng):
    """Plaster put on with a steel trowel. From across the room it is one plain surface."""
    u, v = grid()
    sweep = np.zeros((SIZE, SIZE))
    for _ in range(80):
        radius, wide = rng.uniform(0.16, 0.42), rng.uniform(0.35, 0.8)
        cu, cv, middle = *rng.random(2), rng.uniform(-np.pi, np.pi)
        x, y = (u - cu + 0.5) % 1 - 0.5, (v - cv + 0.5) % 1 - 0.5
        a = (np.arctan2(y, x) - middle + np.pi) % TAU - np.pi
        band = (np.hypot(x, y) - radius) / 0.055
        cover = (1 - smooth(0.6, 1.0, np.abs(band))) * (1 - smooth(wide * 0.5, wide, np.abs(a)))
        lip = np.exp(-((band - 0.85) / 0.10) ** 2)
        sweep = sweep * (1 - cover) + (rng.normal(0, 0.35) + band * 0.25 + lip * 0.9) * cover
    sand = cloud(rng, 90, 300, 0.2)
    split = cracks(rng, 3, 0.007, 0.03, 0.12)
    knocks = smooth(2.7, 3.1, cloud(rng, 10, 50, 0.7))
    relief = blur(sweep, 1.0) * 0.42 + cloud(rng, 2, 9, 1.3) * 1.6 + sand * 0.045 - split * 1.6 - knocks * 1.8
    return relief, level(sand * 0.3 + cloud(rng, 2, 20, 1)), np.clip(
        0.60 + cloud(rng, 1, 5, 1.2) * 0.035 + blur(sweep, 3) * 0.018 + sand * 0.010 - split * 0.34 - knocks * 0.25, 0, 1)


@picture(2.1)
def floor(rng):
    """Concrete, smoothed with a wooden float fifty years ago and swept every evening since."""
    sand = cloud(rng, 110, 380, 0.1)
    swept = cloud(rng, 22, 120, 0.7, along=9)
    pits = np.maximum(smooth(3.0, 3.5, cloud(rng, 60, 180, 0.2)), smooth(3.2, 3.7, cloud(rng, 24, 80, 0.3)))
    split = cracks(rng, 2, 0.0055, 0.05, 0.22)
    worn = cloud(rng, 1, 6, 1.3)
    scratch = blur(np.minimum(fibres(rng, 26, 0.16, 0.25), 1.1), 0.6)
    relief = sand * 0.040 + swept * 0.035 + worn * 1.4 - pits * 0.7 - split * 1.7 - scratch * 0.22
    tone = 0.57 + worn * 0.030 + cloud(rng, 5, 22, 1) * 0.018 + swept * 0.010 + sand * 0.012 - pits * 0.22 - split * 0.38 + scratch * 0.06
    return relief, level(cloud(rng, 2, 14, 1.1) + swept * 0.35 + sand * 0.2), np.clip(tone, 0, 1)


@picture(0.7)
def glaze(rng):
    """Glazed clay. Nothing on it but the glaze: it ran, it pooled, and here and there a bubble burst."""
    pool = cloud(rng, 3, 8, 1.4)
    skin = cloud(rng, 9, 22, 0.8)
    pin = smooth(3.7, 4.2, cloud(rng, 46, 120, 0.1))
    relief = pool * 0.34 + skin * 0.020 - blur(pin, 1.2) * 0.12
    return relief, level(cloud(rng, 2, 16, 1.2)), np.clip(0.60 + pool * 0.045 - pin * 0.3, 0, 1)


# ---- Metal ----------------------------------------------------------------------------------------------

@picture(0.19)
def sand_cast(rng):
    """Cast iron as it comes out of the sand, and graphite where hands have polished the tops of the grains."""
    sand = cloud(rng, 46, 170, 0.35)
    grains = np.where(sand > 0, sand, sand * 0.5)
    lumps = cloud(rng, 3, 14, 1.2)
    pits = smooth(2.0, 2.7, cloud(rng, 14, 50, 0.6))
    relief = grains * 0.075 + lumps * 0.16 - pits * 0.45
    tops = level(grains + lumps * 0.35 - pits * 3, 1.9)
    return relief, np.clip(0.92 - tops * 0.62, 0, 1), np.clip(0.30 + tops * 0.42 - pits * 0.25, 0, 1)


@picture(0.17)
def filed(rng):
    """Bright steel: turned, and then gone over with coarse paper."""
    fu = np.fft.fftfreq(SIZE, 1 / SIZE)
    def rings(low, high, fall):
        with np.errstate(divide='ignore'):
            weight = np.where((np.abs(fu) >= low) & (np.abs(fu) <= high), np.abs(fu) ** -fall, 0)
        line = np.fft.ifft(np.fft.fft(rng.standard_normal(SIZE)) * weight).real
        return np.tile(line / line.std(), (SIZE, 1))
    tool, fine = rings(60, 128, 0.0), rings(120, 400, 0.2)
    wander = cloud(rng, 30, 380, 0.3, along=60)
    deep = np.maximum(rings(20, 300, 0.1) - 2.0, 0)
    fade = 0.65 + 0.35 * np.clip(cloud(rng, 2, 9, 1, along=2), -1.5, 1.5)
    nicks = np.minimum(fibres(rng, 80, 0.10, 0.3), 1.2)
    relief = (tool * 0.0060 + fine * 0.0026 + wander * 0.0042 - deep * 0.014) * fade - nicks * 0.026 + cloud(rng, 3, 12, 1.2) * 0.05
    return relief, level(cloud(rng, 2, 16, 1.1) + nicks), level(tool * 0.4 + wander * 0.8 - deep - nicks + fade)


@picture(0.62)
def plated(rng):
    """Chrome that was plated over a body made by hand: the mirror is not quite flat, and it has caught a few pocks."""
    waves = cloud(rng, 2, 6, 1.3) * 0.11 + cloud(rng, 7, 20, 1.0) * 0.010
    pocks = smooth(3.1, 3.7, cloud(rng, 40, 130, 0.2)) * smooth(-0.2, 1.2, cloud(rng, 1, 5, 1))
    wiped = np.minimum(fibres(rng, 260, 0.16, 0.25, 0.3, 0.3), 1.2)
    relief = waves - blur(pocks, 0.8) * 0.12 - wiped * 0.0010
    return relief, np.clip(0.16 + level(cloud(rng, 2, 18, 1.1)) * 0.30 + wiped * 0.12 + pocks * 0.6, 0, 1), np.clip(0.80 - pocks * 0.7 + cloud(rng, 2, 9, 1) * 0.03, 0, 1)


@picture(0.42)
def polish(rng):
    """Brass and copper: rubbed with a rag along its length, and the thumbs of whoever carried it to the set."""
    coat, cover, ridges, number = brush(rng, 60, (0.10, 0.18), (0.4, 0.9), along(0.12), hairs=9, ridge=0.05, lip=0.12, dry=0.8, body=0.05)
    relief = blur(coat, 0.8) + cloud(rng, 3, 10, 1.4) * 0.05
    seen = np.zeros((SIZE, SIZE))
    for _ in range(5):
        press, ridge = thumb(rng, *rng.random(2), rng.uniform(-0.8, 0.8), 0.085, 60)
        seen = np.maximum(seen, press * (0.5 + 0.5 * ridge))
    return relief, np.clip(0.25 + seen * 0.5 + (number - 0.5) * 0.25, 0, 1), np.clip(0.66 + ridges * 0.12 + (number - 0.5) * 0.2 - (1 - cover) * 0.5, 0, 1)


@picture(0.7)
def tin(rng):
    """Sheet metal: thin, beaten a little, scrubbed with wire wool."""
    near, second, who, _ = cells(rng, 13, 13, 0.95)
    dents = np.clip(1 - near * 1.5, 0, 1) * dice('tin dents').uniform(-1, 1, who.max() + 1)[who]
    scrub = np.minimum(fibres(rng, 900, 0.16, 0.9), 1.6)
    relief = blur(dents, 5) * 0.55 - scrub * 0.03 + cloud(rng, 2, 7, 1.3) * 0.5
    return relief, np.clip(0.42 + scrub * 0.25 + cloud(rng, 2, 12, 1) * 0.12, 0, 1), np.clip(0.52 + scrub * 0.20 + blur(dents, 5) * 0.16 + cloud(rng, 2, 14, 1) * 0.08, 0, 1)


@picture(0.27)
def rust(rng):
    warp = (cloud(rng, 4, 70, 0.9) * 0.02, cloud(rng, 4, 70, 0.9) * 0.02)
    near, second, who, _ = cells(rng, 9, warp=warp)
    plate = dice('rust plates').random(who.max() + 1)[who]
    gap = 1 - smooth(0.0, 0.16, second - near)
    crumbs = cloud(rng, 30, 230, 0.5)
    blisters = smooth(0.4, 1.9, cloud(rng, 9, 44, 0.9))
    relief = plate * 0.28 - gap * 0.22 + crumbs * 0.05 + blisters * 0.34 + cloud(rng, 3, 12, 1) * 0.15
    return relief * 2.0, level(crumbs + gap), level(plate * 1.6 + crumbs * 0.45 + blisters * 1.2 - gap * 1.6 + cloud(rng, 2, 9, 1) * 0.8)


@picture(0.3)
def foil(rng):
    relief = sum(facets(rng, count) * depth for count, depth in ((4, 34), (9, 26), (21, 16)))
    relief = blur(relief, 0.7)
    fold = np.abs(relief - blur(relief, 2.2))
    return relief * 1.9, np.clip(0.2 + level(fold) * 0.35 + cloud(rng, 3, 30, 1) * 0.07, 0, 1), np.clip(0.80 - level(fold) * 0.3 + cloud(rng, 3, 20, 1) * 0.06, 0, 1)


# ---- Cloth, wool, clay ----------------------------------------------------------------------------------

@picture(0.29)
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
    loose = np.minimum(fibres(rng, 900, 0.16, 2.6), 1.6)
    relief = height * 2.3 + fuzz * 0.24 + loose * 0.45
    return relief, level(cloud(rng, 3, 30, 1)), np.clip(0.10 + 0.34 * np.clip(height + 0.3, 0, 1.4) + 0.08 * tone + fuzz * 0.10 + loose * 0.10 + (who - 0.5) * 0.08, 0, 1)


@picture(0.27)
def felt(rng):
    under = np.minimum(fibres(rng, 6500, 0.13, 2.4), 3)
    over = np.minimum(fibres(rng, 1700, 0.24, 2.0), 2.2)
    clump = cloud(rng, 5, 30, 1.0)
    pills = smooth(1.9, 2.6, cloud(rng, 14, 40, 0.8))
    relief = blur(under, 0.8) * 0.13 + over * 0.24 + clump * 0.35 + pills * 0.9
    return relief, level(cloud(rng, 3, 30, 1)), level(over * 1.1 + under * 0.45 + clump * 0.9 + pills)


@picture(0.15)
def weave(rng):
    # Twill: every thread passes over two and under one, one step further in each row. Four millimetres
    # a thread: at seven a rag on the bench looked like the skin of a fish.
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
    loose = np.minimum(fibres(rng, 420, 0.13, 1.8), 1.5)
    relief = height * 1.26 + fuzz * 0.15 + loose * 0.25 + cloud(rng, 2, 8, 1.2) * 0.30
    return relief * 0.6, level(slub), np.clip(0.36 + height * 0.22 + np.where(over, 0.08, -0.05) + slub * 0.06 + fuzz * 0.08 + loose * 0.08, 0, 1)


@picture(0.30)
def clay(rng):
    """Skin: kneaded, pressed into place with thumbs, smoothed here and there with a wet finger."""
    relief = cloud(rng, 2, 6, 0.8) * 0.9 + cloud(rng, 8, 26, 1.0) * 0.12
    ridges = np.zeros((SIZE, SIZE))
    dent = np.zeros((SIZE, SIZE))
    for i in range(26):
        # Most dents were smoothed with a wet finger afterwards. Few kept their lines.
        press, ridge = thumb(rng, *rng.random(2), rng.uniform(-np.pi, np.pi), rng.uniform(0.055, 0.095), 34)
        ridge = ridge * (i % 5 == 0)
        strength = rng.uniform(0.35, 1)
        dent = np.maximum(dent, press * strength)
        ridges = np.where(press > 0.02, ridge * strength * press ** 0.3, ridges)
    rim = np.exp(-((dent - 0.10) / 0.07) ** 2)
    smear, _, drawn, _ = brush(rng, 16, (0.08, 0.13), (0.25, 0.5), lambda r: r.uniform(-np.pi, np.pi), hairs=6, ridge=0.05, lip=0.22, dry=0.3, body=0.0)
    tool = np.minimum(fibres(rng, 34, 0.12, 0.7), 1.1)
    relief = relief - dent * 1.5 + rim * 0.35 + ridges * 0.075 + smear * 0.8 - blur(tool, 1.0) * 0.25
    return relief, level(cloud(rng, 3, 30, 1) - ridges * 0.35), np.clip(0.62 - dent * 0.20 + ridges * 0.045 + rim * 0.10 + drawn * 0.05 - tool * 0.2 + cloud(rng, 3, 16, 1) * 0.09, 0, 1)


@picture(0.16)
def yarn(rng):
    """Hair: strands of wool yarn glued on side by side, each of three plies, with loose ends."""
    sway = cloud(rng, 1, 4, 1.3, along=1.5) * 0.030
    u, v = grid()
    count = 15
    x = (u + sway) * count
    who = np.floor(x).astype(int) % count
    r = dice('yarn strands').random((count, 3))[who]
    fx = (x % 1) * 2 - 1
    round_ = np.sqrt(np.clip(1 - (fx / (0.86 + 0.14 * r[..., 0])) ** 2, 0, 1))
    ply = np.sin((fx * 0.55 + v * (12 + np.floor(r[..., 1] * 4)) + r[..., 2]) * TAU)
    loose = np.minimum(fibres(rng, 1500, 0.20, 1.2, 0, 0.45), 1.8)
    relief = round_ * 2.1 + ply * round_ * 0.42 + loose * 0.35 + r[..., 1] * 0.5
    return relief, level(cloud(rng, 3, 30, 1)), np.clip(0.10 + round_ * 0.42 + ply * round_ * 0.10 + loose * 0.13 + (r[..., 0] - 0.5) * 0.22, 0, 1)


@picture(0.2)
def leather(rng):
    warp = (cloud(rng, 5, 40, 1) * 0.008, cloud(rng, 5, 40, 1) * 0.008)
    near, second, who, _ = cells(rng, 40, 34, 0.95, warp)
    pebble = smooth(0, 0.42, second - near)
    fold = 1 - np.abs(cloud(rng, 4, 16, 1.0, along=0.6))
    crease = smooth(0.86, 1.0, fold)
    relief = pebble * 0.10 + dice('leather').random(who.max() + 1)[who] * 0.03 - crease * 0.16 + cloud(rng, 3, 9, 1) * 0.10
    return relief, np.clip(0.62 - pebble * 0.3 + cloud(rng, 2, 14, 1) * 0.1, 0, 1), np.clip(0.24 + pebble * 0.5 - crease * 0.3 + cloud(rng, 2, 14, 1) * 0.08, 0, 1)


# ---- Wood, card, paper -------------------------------------------------------------------------------------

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


@picture(1.05)
def wood(rng):
    """Balsa and lolly sticks: the year rings of a small tree on what should be a thick plank."""
    relief, tone, _ = timber(rng, 1)
    saw = cloud(rng, 24, 60, 0.4, across=14) * 0.03
    fuzz = np.minimum(fibres(rng, 420, 0.05, 0.1, 0, 0.12), 1)
    return relief * 6.0 + saw - fuzz * 0.12, level(cloud(rng, 2, 20, 1) - tone * 1.5), np.clip((tone - 0.5) * 1.25 + 0.52 - fuzz * 0.12, 0, 1)


@picture(0.85)
def flaking(rng):
    base, _, bend = timber(rng, 0)
    paint, cover, ridges, number = brush(rng, 80, (0.07, 0.13), (0.4, 0.95), along(0.04), hairs=10, ridge=0.16, lip=0.35, dry=1.0, body=0.2)
    split = np.minimum(fibres(rng, 70, 0.20, 0.05, 0, 0.03), 1)
    split = smooth(0.15, 0.7, blur(shifted(split, bend, np.zeros_like(bend)), 0.8))
    worn = cloud(rng, 3, 40, 0.9, along=3.0) + base * 5
    gone = smooth(1.35, 1.45, worn)
    lifted = smooth(1.05, 1.35, worn) * (1 - gone)
    relief = base * 2.4 * (0.35 + 0.65 * gone) + paint * (1 - gone) - gone * 0.8 + lifted * 0.5 - split * 0.9
    tone = 0.62 + (number - 0.5) * 0.24 + ridges * 0.10 - (1 - cover) * 0.18 - split * 0.35 + lifted * 0.06
    return relief, number, np.clip(np.maximum(tone, 0.40) * (1 - gone) + 0.06 * gone, 0, 1)


@picture(0.42)
def card(rng):
    u, _ = grid()
    flute = np.cos((u + cloud(rng, 1, 6, 1, along=3) * 0.0012) * TAU * 38)
    pulp = np.minimum(fibres(rng, 5200, 0.035, 1.0), 2)
    specks = np.minimum(fibres(rng, 420, 0.012, 1.0), 1)
    scuff = smooth(0.9, 2.2, cloud(rng, 3, 50, 0.8))
    crease = smooth(0.975, 1.0, 1 - np.abs(cloud(rng, 1, 5, 1.3)))
    relief = flute * 0.018 + pulp * 0.012 + cloud(rng, 2, 8, 1.2) * 0.18 - crease * 0.12 + cloud(rng, 60, 260, 0.2) * 0.006
    return relief * 2.2, level(cloud(rng, 2, 20, 1) + scuff), np.clip(0.52 + flute * 0.045 + pulp * 0.075 - specks * 0.4 + scuff * 0.16 - crease * 0.15 + cloud(rng, 2, 9, 1) * 0.06, 0, 1)


@picture(0.5)
def paper(rng):
    pulp = np.minimum(fibres(rng, 6500, 0.03, 1.3), 2)
    creased = blur(facets(rng, 3), 1.2)
    fold = level(np.abs(creased - blur(creased, 3)), 3)
    relief = creased * 9 + pulp * 0.008 + cloud(rng, 3, 14, 1.2) * 0.16
    return relief * 1.6, level(cloud(rng, 2, 30, 1)), np.clip(0.6 + pulp * 0.07 - fold * 0.16 + cloud(rng, 2, 12, 1) * 0.08 - smooth(2.4, 3.2, cloud(rng, 20, 90, 0.3)) * 0.4, 0, 1)


# ---- Rubber, varnish, and what is strewn ----------------------------------------------------------------------

@picture(0.42)
def gloss(rng):
    """Moulded, dipped or poured: it sagged a little, it caught dust, and it has been wiped ever since."""
    sag = cloud(rng, 3, 12, 1.4)
    pin = smooth(3.4, 4.0, cloud(rng, 40, 120, 0.1))
    wiped = np.minimum(fibres(rng, 200, 0.12, 0.6), 1.2)
    relief = sag * 0.13 - blur(pin, 1.4) * 0.16 + cloud(rng, 18, 44, 0.6) * 0.004
    return relief, np.clip(level(cloud(rng, 2, 24, 1.1)) * 0.6 + wiped * 0.22 + pin * 0.5, 0, 1), np.clip(0.55 + sag * 0.06 - pin * 0.35, 0, 1)


@picture(0.26)
def rubber(rng):
    """Black rubber that has gone grey: a bloom that lies on it like breath, and cracks as fine as hairs where it perished."""
    bloom = cloud(rng, 3, 26, 1.0)
    flow = cloud(rng, 8, 60, 0.8, along=6)
    grain = cloud(rng, 90, 300, 0.0)
    split = cracks(rng, 13, 0.030, 0.03, 0.16)
    relief = flow * 0.045 + cloud(rng, 3, 9, 1) * 0.16 + grain * 0.010 - split * 0.10
    return relief, level(bloom * 0.8 + grain * 0.25), np.clip(0.44 + bloom * 0.09 + flow * 0.04 + grain * 0.02 - split * 0.3, 0, 1)


@picture(0.2)
def sponge(rng):
    height = np.zeros((SIZE, SIZE))
    for count, depth in ((9, 1.0), (19, 0.7), (41, 0.4)):
        warp = (cloud(rng, 6, 50, 1) * 0.12 / count, cloud(rng, 6, 50, 1) * 0.12 / count)
        near, _, who, _ = cells(rng, count, warp=warp)
        size = 0.32 + 0.26 * dice(f'sponge {count}').random(who.max() + 1)[who]
        height -= np.sqrt(np.clip(1 - (near / size) ** 2, 0, 1)) * depth
    relief = height * 1.6 + cloud(rng, 60, 240, 0.3) * 0.09
    return relief * 2.2, level(cloud(rng, 3, 30, 1)), np.clip(0.86 + height * 0.52 + cloud(rng, 40, 200, 0.4) * 0.05, 0, 1)


@picture(0.095)
def rope(rng):
    # Three strands laid round each other, seen as slanting bulges, each spun from yarn.
    u, v = grid()
    wander = cloud(rng, 2, 8, 1.2) * 0.012
    x = (u + v + wander) * 4
    bulge = np.sqrt(np.clip(1 - ((x % 1) * 2 - 1) ** 2, 0, 1))
    yarn = np.sin((u * 13 - v * 9 + wander * 3) * TAU) * 0.5 + np.sin((u * 27 - v * 19 + wander * 6) * TAU) * 0.3
    loose = np.minimum(fibres(rng, 2200, 0.12, 1.3, -0.6, 0.5), 2)
    relief = bulge * 1.5 + yarn * bulge * 0.10 + loose * 0.12
    return relief * 1.9, level(cloud(rng, 3, 30, 1)), np.clip(0.16 + bulge * 0.42 + yarn * 0.09 + loose * 0.14, 0, 1)


@picture(0.8)
def asphalt(rng):
    warp = (cloud(rng, 10, 50, 1.2) * 0.002, cloud(rng, 10, 50, 1.2) * 0.002)
    near, second, who, _ = cells(rng, 34, warp=warp)
    number = dice('asphalt stones').random((who.max() + 1, 2))[who]
    stone = smooth(0.06, 0.28, second - near) * smooth(0.25, 0.45, number[..., 0])
    grit = cloud(rng, 100, 420, 0.1)
    relief = stone * (0.7 + number[..., 1] * 0.8) + grit * 0.09 + cloud(rng, 2, 10, 1.2) * 0.7
    return relief * 1.7, np.clip(0.72 - stone * 0.3 + cloud(rng, 2, 14, 1) * 0.08, 0, 1), np.clip(0.24 + stone * (0.12 + number[..., 1] * 0.42) + grit * 0.035 + cloud(rng, 1, 9, 1) * 0.05, 0, 1)


@picture(0.17)
def cork(rng):
    warp = (cloud(rng, 8, 60, 1.0) * 0.005, cloud(rng, 8, 60, 1.0) * 0.005)
    near, second, who, _ = cells(rng, 19, warp=warp)
    number = dice('cork grains').random((who.max() + 1, 2))[who]
    gap = 1 - smooth(0, 0.12, second - near)
    crumbs = cloud(rng, 40, 260, 0.4)
    holes = smooth(1.9, 2.5, cloud(rng, 20, 80, 0.5))
    relief = number[..., 0] * 0.10 - gap * 0.09 + crumbs * 0.02 - holes * 0.3
    return relief * 1.9, level(crumbs), np.clip(0.34 + number[..., 1] * 0.42 - gap * 0.22 + crumbs * 0.05 - holes * 0.35, 0, 1)
