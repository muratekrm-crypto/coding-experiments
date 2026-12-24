"""The craft pictures of look A, puppet film: `python assets-src/looks/a/pictures.py [name …] [--sheet <file.png>]`.

Everything in the film stands on a table and is a sixth of its real size, and the hands that made it
are not. So in the metres of the game there is one brush, nine centimetres wide (a finger, times
six), for the car as for the wall; a thread is as thick as a match and a year ring as a finger.

The oven is the one of the plain look (`assets-src/textures/build.py`), only the recipes are new.
`tone` is more than light and dark here: where it is low the paint is thin and what lies under it
shows, and for painted things the picture of roughness is also the number of the brush stroke, so
every stroke can have a hue of its own (src/world/looks/a/surface.ts).
"""
import sys
from pathlib import Path

import numpy as np

HERE = Path(__file__).resolve()
sys.path.insert(0, str(HERE.parents[2] / 'textures'))
import build  # noqa: E402
import crafts  # noqa: E402
from crafts import cracks, timber  # noqa: E402
from field import SIZE, blur, cells, cloud, dice, facets, fibres, grid, level, shifted, smooth  # noqa: E402

TAU = 2 * np.pi
PICTURES: dict[str, tuple[float, object]] = {}
#: Metres. The one brush of the whole set, thinnest and widest.
BRUSH = (0.075, 0.105)


def wide(tile: float) -> tuple[float, float]:
    """The brush as a share of a tile."""
    return BRUSH[0] / tile, BRUSH[1] / tile


def picture(tile: float):
    """Registers a picture that covers `tile` metres before it repeats."""
    def register(make):
        PICTURES[make.__name__] = (tile, make)
        return make
    return register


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


def crosswise(spread: float):
    """The way somebody paints a wall: this way and that way, never twice the same."""
    return lambda rng: rng.choice([0.6, -0.75, 0.15, 1.3]) + rng.normal(0, spread) + (np.pi if rng.random() < 0.5 else 0)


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


# ---- Not a craft: marks that a look puts where it wants ----------------------------------------------

@picture(1.0)
def marks(rng):
    """Four thumbs (ridges, and where they touch), four runs of paint, and the streaks of a dry brush."""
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
    _, cover, drawn, _ = brush(rng, 60, (0.10, 0.2), (0.5, 0.95), along(0.03), hairs=26, ridge=0.1, lip=0.1, dry=1.3)
    dry = np.clip(level(drawn, 1.7) * smooth(0.1, 0.8, cover) + 0.15 * (broken - 0.5), 0, 1)
    return ridge, press * (0.4 + 0.6 * broken), blur(run, 1.0), dry


PICTURES['grime'] = (1.3, crafts.PICTURES['grime'][1])


# ---- Paint -------------------------------------------------------------------------------------------

@picture(1.15)
def enamel(rng):
    """Car paint, laid on with a brush as wide as a finger."""
    relief, cover, ridges, number = brush(rng, 230, wide(1.15), (0.30, 0.62), along(0.05), hairs=26, ridge=0.030, lip=0.15, dry=0.6, body=0.06, bow=0.05)
    nibs = blur(np.maximum(cloud(rng, 30, 160, 0.0) - 3.6, 0), 1.2) * 0.25
    rims = np.clip(relief - blur(relief, 5), 0, None)
    relief = relief + nibs + cloud(rng, 2, 6, 1) * 0.10
    # Nearly one tone: what tells the strokes apart is the light that grazes their rims.
    return relief, number, np.clip(0.63 + (number - 0.5) * 0.15 + ridges * 0.035 - (1 - cover) * 0.30 + level(rims, 3) * 0.10 - 0.05 + cloud(rng, 2, 12, 1) * 0.02, 0, 1)


@picture(0.62)
def gouache(rng):
    """Poster paint on card and wood: drier, thinner, and the ground shows between the hairs."""
    relief, cover, ridges, number = brush(rng, 130, (0.08, 0.15), (0.35, 0.95), along(0.06), hairs=12, ridge=0.13, lip=0.30, dry=1.0, body=0.12)
    grit = np.maximum(cloud(rng, 60, 200, 0.2) - 2.6, 0) * 0.06
    relief = relief + grit + cloud(rng, 2, 8, 1) * 0.15
    return relief, number, np.clip(0.60 + (number - 0.5) * 0.28 + ridges * 0.13 - (1 - cover) * 0.6 + cloud(rng, 2, 14, 1) * 0.03, 0, 1)


@picture(2.3)
def wall(rng):
    """Plaster on a board, painted this way and that way, with the brush the car was painted with."""
    relief, cover, ridges, number = brush(rng, 620, wide(2.3), (0.09, 0.22), crosswise(0.3), hairs=9, ridge=0.23, lip=0.66, dry=0.8, body=0.42)
    lumps = cloud(rng, 4, 26, 1.1)
    split = cracks(rng, 4, 0.010, 0.02, 0.14)
    knocks = smooth(2.3, 2.7, cloud(rng, 10, 60, 0.7))
    relief = relief * 1.3 + lumps * 1.2 - split * 2.0 - knocks * 2.4
    return relief, number, np.clip(0.62 + (number - 0.5) * 0.26 + ridges * 0.05 - (1 - cover) * 0.22 - split * 0.4 - knocks * 0.35 + cloud(rng, 1, 7, 1.1) * 0.06, 0, 1)


@picture(2.1)
def floor(rng):
    """Poured plaster, dabbed with a sponge, scratched by thirty years of film sets."""
    relief, cover, ridges, number = brush(rng, 560, wide(2.1), (0.12, 0.32), crosswise(0.5), hairs=7, ridge=0.10, lip=0.22, dry=0.8, body=0.18)
    dabs = np.zeros((SIZE, SIZE))
    for count in (17, 29):
        warp = (cloud(rng, 6, 60, 1) * 0.10 / count, cloud(rng, 6, 60, 1) * 0.10 / count)
        near, _, who, _ = cells(rng, count, warp=warp)
        chosen = dice(f'dabs {count}').random(who.max() + 1)[who]
        dabs += (1 - smooth(0.25, 0.42, near)) * smooth(0.45, 0.6, chosen) * 0.5
    pores = smooth(0.4, 1.5, cloud(rng, 50, 220, 0.3))
    split = cracks(rng, 3, 0.010, 0.03, 0.2)
    scratch = np.minimum(fibres(rng, 22, 0.30, 0.25), 1.2)
    crumbs = blur(np.maximum(cloud(rng, 60, 240, 0.0) - 3.0, 0), 0.7)
    relief = relief + dabs * 0.25 - pores * dabs * 0.3 - split * 2.2 - scratch * 0.35 + crumbs * 1.6 + cloud(rng, 2, 9, 1.2) * 0.9
    tone = 0.55 + (number - 0.5) * 0.18 + ridges * 0.05 - (1 - cover) * 0.14 + dabs * (0.16 - pores * 0.12) - split * 0.45 + scratch * 0.07 + crumbs * 0.5 + cloud(rng, 1, 9, 1.2) * 0.06
    return relief, level(cloud(rng, 2, 40, 1) - dabs), np.clip(tone, 0, 1)


@picture(0.5)
def glaze(rng):
    """Tiles cut from card, each with two or three strokes of colour under thick varnish."""
    relief, cover, ridges, number = brush(rng, 34, (0.16, 0.30), (0.5, 0.95), along(0.25), hairs=9, ridge=0.10, lip=0.35, dry=0.8, body=0.15)
    pool = cloud(rng, 3, 11, 1.4)
    bubbles = smooth(3.0, 3.5, cloud(rng, 40, 110, 0.1))
    relief = blur(relief, 1.2) * 0.8 + pool * 0.30 - blur(bubbles, 1.2) * 0.25
    return relief, number, np.clip(0.58 + (number - 0.5) * 0.36 + ridges * 0.15 - (1 - cover) * 0.40 - bubbles * 0.4 + pool * 0.05, 0, 1)


# ---- Metal, which mostly isn't -------------------------------------------------------------------------

@picture(0.34)
def filler(rng):
    """Cast iron: filler dabbed on with a stiff brush, painted, then rubbed with graphite."""
    dab, cover, ridges, _ = brush(rng, 420, (0.05, 0.10), (0.06, 0.16), lambda r: r.uniform(-np.pi, np.pi), hairs=7, ridge=0.12, lip=0.20, dry=0.8, body=0.20)
    sand = cloud(rng, 50, 200, 0.4)
    pits = smooth(2.0, 2.6, cloud(rng, 14, 60, 0.6))
    relief = dab + sand * 0.050 - pits * 0.6 + cloud(rng, 3, 12, 1.2) * 0.25
    high = level(relief - blur(relief, 14), 1.8)
    return relief, np.clip(0.95 - high * 0.75, 0, 1), np.clip(0.36 + high * 0.34 + level(sand) * 0.08 - pits * 0.3 + (1 - cover) * -0.1, 0, 1)


@picture(0.17)
def filed(rng):
    """Bright steel: a wooden dowel in silver paint, finished with coarse sandpaper."""
    relief, tone = crafts.PICTURES['turned'][1](rng)[::2]
    nicks = np.minimum(fibres(rng, 90, 0.10, 0.3), 1.2)
    relief = relief * 1.9 - nicks * 0.02 + cloud(rng, 3, 12, 1.2) * 0.05
    return relief, level(cloud(rng, 2, 16, 1.1) + nicks), np.clip(tone, 0, 1)


@picture(0.62)
def leaf(rng):
    """Chrome: kitchen foil laid over wood and rubbed down with a spoon. The wrinkles stay."""
    folds = sum(np.abs(cloud(rng, low, high, 1.2)) * depth for low, high, depth in ((2, 9, 0.30), (6, 20, 0.12)))
    crease = np.zeros((SIZE, SIZE))
    for _ in range(26):
        x, y = around(*rng.random(2), rng.normal(0, 0.7))
        length = rng.uniform(0.06, 0.24)
        line = np.exp(-(np.abs(x + 0.02 * np.sin(y * 21 + rng.uniform(0, 6))) / 0.0034))
        crease = np.maximum(crease, line * (1 - smooth(length * 0.6, length, np.abs(y))) * rng.uniform(0.4, 1))
    rubbed, _, ridges, _ = brush(rng, 70, (0.06, 0.12), (0.3, 0.7), along(0.35), hairs=5, ridge=0.02, lip=0.05, dry=0.4, body=0.0)
    relief = folds + crease * 0.22 + blur(rubbed, 1.5)
    return relief, np.clip(0.25 + crease * 0.6 + level(ridges) * 0.25, 0, 1), np.clip(0.80 - crease * 0.30 + ridges * 0.06 + cloud(rng, 2, 9, 1) * 0.05, 0, 1)


@picture(0.42)
def polish(rng):
    """Brass: gold paint, two coats, and the thumbs of whoever carried it to the set."""
    coat, cover, ridges, number = brush(rng, 60, (0.10, 0.18), (0.4, 0.9), along(0.12), hairs=9, ridge=0.05, lip=0.12, dry=0.8, body=0.05)
    relief = blur(coat, 0.8) + cloud(rng, 3, 10, 1.4) * 0.05
    seen = np.zeros((SIZE, SIZE))
    for _ in range(5):
        press, ridge = thumb(rng, *rng.random(2), rng.uniform(-0.8, 0.8), 0.085, 60)
        seen = np.maximum(seen, press * (0.5 + 0.5 * ridge))
    return relief, np.clip(0.25 + seen * 0.5 + (number - 0.5) * 0.25, 0, 1), np.clip(0.66 + ridges * 0.12 + (number - 0.5) * 0.2 - (1 - cover) * 0.5, 0, 1)


@picture(0.7)
def tin(rng):
    """Sheet metal: thin tin, beaten a little, scrubbed with wire wool."""
    near, second, who, _ = cells(rng, 13, 13, 0.95)
    dents = np.clip(1 - near * 1.5, 0, 1) * dice('tin dents').uniform(-1, 1, who.max() + 1)[who]
    scrub = np.minimum(fibres(rng, 900, 0.16, 0.9), 1.6)
    relief = blur(dents, 5) * 0.55 - scrub * 0.03 + cloud(rng, 2, 7, 1.3) * 0.5
    return relief, np.clip(0.42 + scrub * 0.25 + cloud(rng, 2, 12, 1) * 0.12, 0, 1), np.clip(0.52 + scrub * 0.20 + blur(dents, 5) * 0.16 + cloud(rng, 2, 14, 1) * 0.08, 0, 1)


# ---- Cloth, wool, clay ----------------------------------------------------------------------------------

@picture(0.29)
def knit(rng):
    """The stitches of the plain look, twice as big, with loose hair on top."""
    relief, rough, tone = crafts.PICTURES['knit'][1](rng)
    fuzz = np.minimum(fibres(rng, 900, 0.16, 2.6), 1.6)
    return relief * 2.4 + fuzz * 0.45, rough, np.clip(tone * 0.95 + fuzz * 0.10, 0, 1)


@picture(0.27)
def felt(rng):
    under = np.minimum(fibres(rng, 6500, 0.13, 2.4), 3)
    over = np.minimum(fibres(rng, 1700, 0.24, 2.0), 2.2)
    clump = cloud(rng, 5, 30, 1.0)
    pills = smooth(1.9, 2.6, cloud(rng, 14, 40, 0.8))
    relief = blur(under, 0.8) * 0.13 + over * 0.24 + clump * 0.35 + pills * 0.9
    return relief, level(cloud(rng, 3, 30, 1)), level(over * 1.1 + under * 0.45 + clump * 0.9 + pills)


@picture(0.25)
def weave(rng):
    relief, rough, tone = crafts.PICTURES['weave'][1](rng)
    fuzz = np.minimum(fibres(rng, 420, 0.13, 1.8), 1.5)
    return relief * 3.0 + fuzz * 0.25, rough, np.clip(tone + fuzz * 0.08, 0, 1)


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
    return crafts.PICTURES['leather'][1](rng)


# ---- Wood, card, paper -------------------------------------------------------------------------------------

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
    return tuple(x * k for x, k in zip(crafts.PICTURES['card'][1](rng), (2.2, 1, 1)))


@picture(0.5)
def paper(rng):
    return tuple(x * k for x, k in zip(crafts.PICTURES['paper'][1](rng), (1.6, 1, 1)))


# ---- The rest: the recipe of the plain look, but seen from as near as a camera on a table is -----------------

@picture(0.5)
def gloss(rng):
    """Varnish out of a tin: it sagged, it caught dust, and somebody touched it too early."""
    sag = cloud(rng, 3, 14, 1.4)
    pin = smooth(3.0, 3.8, cloud(rng, 40, 130, 0.1))
    varnish, _, ridges, number = brush(rng, 40, (0.10, 0.2), (0.3, 0.8), along(0.3), hairs=8, ridge=0.04, lip=0.14, dry=0.5, body=0.05)
    press, ridge = thumb(rng, 0.3, 0.6, 0.4, 0.09, 56)
    relief = sag * 0.22 - blur(pin, 1.5) * 0.3 + blur(varnish, 1.0) + press * ridge * 0.03
    return relief, np.clip(level(cloud(rng, 2, 24, 1.1)) * 0.6 + press * 0.4 * (0.5 + 0.5 * ridge), 0, 1), np.clip(0.52 + sag * 0.09 + ridges * 0.09 + (number - 0.5) * 0.16 - pin * 0.4, 0, 1)


@picture(0.30)
def rubber(rng):
    """Black modelling wax rolled by hand: soft dents, the odd nail mark."""
    flow = cloud(rng, 6, 40, 0.9, along=5)
    dent = cloud(rng, 3, 12, 1.0)
    nail = np.minimum(fibres(rng, 90, 0.05, 0.9), 1.1)
    grain = cloud(rng, 80, 300, 0.0)
    relief = flow * 0.10 + dent * 0.30 - blur(nail, 0.8) * 0.22 + grain * 0.012
    return relief, level(cloud(rng, 2, 20, 1.1) - flow * 0.3), level(dent * 0.6 + flow * 0.5 - nail * 1.6 + cloud(rng, 2, 14, 1) * 0.7)


@picture(0.27)
def rust(rng):
    """Sawdust and dry pigment sprinkled into wet glue."""
    return tuple(x * k for x, k in zip(crafts.PICTURES['rust'][1](rng), (2.0, 1, 1)))


@picture(0.2)
def sponge(rng):
    return tuple(x * k for x, k in zip(crafts.PICTURES['sponge'][1](rng), (2.2, 1, 1)))


@picture(0.095)
def rope(rng):
    return tuple(x * k for x, k in zip(crafts.PICTURES['rope'][1](rng), (1.9, 1, 1)))


@picture(0.8)
def asphalt(rng):
    return tuple(x * k for x, k in zip(crafts.PICTURES['asphalt'][1](rng), (1.7, 1, 1)))


@picture(0.3)
def foil(rng):
    return tuple(x * k for x, k in zip(crafts.PICTURES['foil'][1](rng), (1.9, 1, 1)))


@picture(0.17)
def cork(rng):
    return tuple(x * k for x, k in zip(crafts.PICTURES['cork'][1](rng), (1.9, 1, 1)))


#: Four pictures in one that are no material: they go into the file as they are.
RAW = {'marks', 'grime'}
bake = build.make


def make(name: str):
    # The oven only knows one raw picture and calls it `grime`.
    if name not in RAW or name == 'grime':
        return bake(name)
    build.PICTURES = {**PICTURES, 'grime': PICTURES[name]}
    build.OUT, folder = build.OUT / name, build.OUT
    build.OUT.mkdir(exist_ok=True)
    _, info, size, seconds = bake('grime')
    (build.OUT / 'grime.webp').rename(folder / f'{name}.webp')
    build.OUT.rmdir()
    build.OUT, build.PICTURES = folder, PICTURES
    return name, {**info, 'file': f'{name}.webp'}, size, seconds


if __name__ == '__main__':
    build.PICTURES = PICTURES
    build.make = make
    build.OUT = HERE.parents[3] / 'public' / 'assets' / 'looks' / 'a' / 'craft'
    build.main()
