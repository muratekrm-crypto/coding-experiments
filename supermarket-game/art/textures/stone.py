"""Plaster, stone, tiles, bricks and what else a mason brings."""
import numpy as np

from field import U, V, Cells, bend, noise, per, soften, step
from layers import Layer, layer, relief


@layer("plaster", 1.5)
def plaster():
    """Drawn with a trowel: broad shallow waves with a few ridges, and sand."""
    wave = noise(51, 1.5, 9, 1.4)
    edge = np.abs(noise(52, 2, 9, 1.2))
    ridge = np.exp(-((edge / 0.09) ** 2)) * step(noise(53, 1, 4, 1), 0.1, 1.0)
    sand = noise(54, 60, 240, 0.2)
    pits = step(noise(55, 30, 120, 0.3), 2.3, 3.0)
    height = wave + 0.10 * ridge + 0.045 * sand - 0.5 * pits
    return Layer(tone=1 + 0.035 * wave + 0.02 * sand - 0.25 * pits + 0.03 * ridge, rough=0.03 * sand, lean=relief(height, 0.2))


@layer("roller", 0.9)
def roller():
    """Wall paint from a roller: a fine peel all over, faint tracks from top to bottom."""
    peel = noise(61, 55, 150, 0.25)
    track = noise(62, 2, 9, 0.8, along=0.12)
    cloud = noise(63, 1, 4, 1.3)
    return Layer(tone=1 + 0.012 * peel + 0.006 * track + 0.012 * cloud, rough=0.05 * peel + 0.04 * track, lean=relief(peel + 0.5 * track, 0.15))


@layer("stone", 1.0)
def stone():
    cloud = noise(71, 2, 24, 1.0)
    grit = noise(72, 60, 250, 0.1)
    pits = step(noise(73, 24, 90, 0.4), 1.9, 2.7)
    return Layer(tone=1 + 0.06 * cloud + 0.05 * grit - 0.3 * pits, rough=0.05 * grit, lean=relief(cloud * 0.8 + 0.3 * grit - 2.2 * pits, 0.24))


@layer("asphalt", 0.6)
def asphalt():
    grain = Cells(81, 62)
    shade = grain.random()
    height = np.sqrt(np.clip(1 - (grain.near / 0.62) ** 2, 0, 1))
    tone = 0.72 + 0.4 * shade * step(height, 0.1, 0.6) + 0.35 * (shade > 0.93) * height
    return Layer(tone=tone + 0.05 * noise(82, 1, 6, 1.2), rough=0.08 * (1 - height), lean=relief(height, 0.42))


def paved(count_u, count_v, gap, edge, shift=0.0):
    """Blocks in rows: distance to the joint, and one number per block. `shift` moves every other row by this share of a block."""
    row = np.floor(V * count_v)
    u = U * count_u + shift * (row % 2)
    column = np.floor(u) % count_u
    a, b = np.abs((u % 1) - 0.5) / count_u, np.abs((V * count_v) % 1 - 0.5) / count_v
    away = np.minimum(0.5 / count_u - a, 0.5 / count_v - b)
    return row * 37 + column, 1 - step(away, gap * 0.5, gap * 0.5 + 0.0022), away, step(away, gap * 0.5, gap * 0.5 + edge)


def leaning(number, seed, amount):
    """Every tile lies a little differently, so that each mirrors another part of the room."""
    return (per(number, seed) - 0.5) * amount, (per(number, seed + 1) - 0.5) * amount


@layer("tiles", 0.6)
def tiles():
    """Glazed wall tiles, four each way, with their joints."""
    number, joint, _, body = paved(4, 4, 0.006, 0.007)
    wavy = noise(91, 3, 14, 1.2)
    shade = per(number, 5)
    tone = (0.985 + 0.035 * shade - 0.055 * (shade < 0.14)) * (1 - 0.3 * joint) + 0.004 * wavy
    du, dv = relief(body * 1.6 + 0.02 * wavy, 0.4)
    lu, lv = leaning(number, 7, 0.028)
    return Layer(tone=tone, rough=0.45 * joint, lean=(du + lu * (1 - joint), dv + lv * (1 - joint)))


@layer("checker", 0.8)
def checker():
    """Floor tiles in two colours, two each way. Laid by hand and walked on."""
    number, joint, _, body = paved(4, 4, 0.004, 0.006)
    mask = (np.floor(U * 4) + np.floor(V * 4)) % 2
    cloud = noise(95, 3, 40, 0.9)
    tone = (0.94 + 0.12 * per(number, 8)) * (1 - 0.45 * joint) * (1 + 0.03 * cloud)
    du, dv = relief(body * 0.8 + 0.03 * cloud, 0.2)
    lu, lv = leaning(number, 9, 0.02)
    return Layer(tone=tone, mask=mask, lean=(du + lu, dv + lv))


@layer("bricks", 0.96)
def bricks():
    """Four long, twelve high, half a brick shifted, in light mortar."""
    number, joint, _, body = paved(4, 12, 0.011, 0.012, 0.5)
    grit = noise(101, 40, 220, 0.3)
    cloud = noise(102, 4, 30, 1)
    tone = (0.78 + 0.34 * per(number, 11) - 0.16 * (per(number, 12) < 0.1)) * (1 + 0.07 * cloud + 0.05 * grit)
    tone = tone * (1 - joint) + joint * (1.42 + 0.06 * grit)
    return Layer(tone=tone, rough=0.05 * joint, lean=relief(body * 1.7 + 0.10 * grit + 0.08 * cloud, 0.5))


@layer("cobble", 1.2)
def cobble():
    """Setts of the harbour street in rows, round from a hundred years of carts."""
    rows = 10
    row = np.floor(V * rows)
    count = 8
    wander = 0.012 * noise(111, 2, 10, 1)
    u = (U + wander) * count + per(row, 13)
    column = np.floor(u) % count
    number = row * 53 + column
    a = np.abs((u % 1) - 0.5) * 2 * (0.94 + 0.12 * per(number, 14))
    b = np.abs(((V + 0.3 * wander) * rows) % 1 - 0.5) * 2
    away = np.clip((a**3.4 + b**3.4) ** (1 / 3.4), 0, 1.4)
    dome = np.sqrt(np.clip(1 - (away / 0.98) ** 3, 0, 1))
    grit = noise(112, 40, 220, 0.3)
    tone = (0.86 + 0.3 * per(number, 15)) * (0.3 + 0.7 * step(dome, 0.05, 0.5)) * (1 + 0.05 * grit)
    polish = -0.22 * step(dome, 0.75, 1.0)
    return Layer(tone=tone, rough=polish + 0.1, lean=relief(dome + 0.02 * grit, 0.72))


@layer("slabs", 1.2)
def slabs():
    """Pavement: two slabs each way, every other row shifted, their edges chipped."""
    chip = 0.004 * noise(121, 8, 60, 0.8)
    row = np.floor(V * 2)
    u = U * 2 + 0.5 * (row % 2)
    number = row * 7 + np.floor(u) % 2
    away = np.minimum(0.5 - np.abs(u % 1 - 0.5), 0.5 - np.abs((V * 2) % 1 - 0.5)) / 2 + np.minimum(chip, 0)
    joint = 1 - step(away, 0.002, 0.006)
    body = step(away, 0.002, 0.016)
    speck = Cells(122, 90)
    grit = noise(123, 50, 250, 0.1)
    cloud = noise(124, 1, 10, 1.2)
    tone = (0.95 + 0.1 * per(number, 16)) * (1 + 0.045 * cloud + 0.035 * grit) * (1 - 0.18 * (speck.random() > 0.9) * step(0.45 - speck.near, 0, 0.1)) * (1 - 0.55 * joint)
    return Layer(tone=tone, rough=0.05 * grit, lean=relief(body * 2.2 + 0.06 * grit + 0.12 * cloud, 0.32))


@layer("terrazzo", 0.8)
def terrazzo():
    """
    Chips of marble in cement, ground flat: white ones are the second ink, the others darker or lighter cement. Most of it is
    cement, and few chips are dark: it lies on the counter, where people look all day for what is small and matters.
    """
    mask, tone, du, dv = np.zeros_like(U), np.ones_like(U), np.zeros_like(U), np.zeros_like(U)
    for seed, count, share, small in ((131, 100, 0.26, 0.12), (132, 52, 0.3, 0.1), (133, 28, 0.24, 0.08)):
        chips = Cells(seed, count, shake=0.95, du=0.004 * noise(seed + 9, 10, 60, 0.5))
        which, shade = chips.random(), chips.random()
        there = step(chips.edge, small, small + 0.03 * count / 20) * (which < share)
        white = shade > 0.45
        mask = mask * (1 - there) + 0.6 * there * white
        look = np.where(white, 0.96 + 0.06 * shade, np.where(shade < 0.08, 0.66 + shade, 0.88 + 0.3 * (shade - 0.08)))
        tone = tone * (1 - there) + there * look
    cloud = noise(134, 1, 8, 1)
    fine = noise(135, 60, 250, 0)
    tone = tone * (1 + 0.02 * cloud) + 0.012 * fine
    return Layer(tone=tone, mask=mask, lean=relief(0.3 * noise(136, 3, 16, 1.2), 0.02))


@layer("lino", 1.0)
def lino():
    """Marbled: colour drawn out into streaks and folded over."""
    fold = noise(141, 1, 6, 1.3)
    streak = noise(142, 6, 90, 0.8, along=5)
    veins = np.exp(-((np.abs(noise(143, 4, 40, 0.9, along=4)) / 0.16) ** 2))
    fields = [soften(a, 0.5) for a in (streak, veins)]
    streak, veins = (bend(a, 0.03 * fold, 0.05 * noise(144, 1, 5, 1.2)) for a in fields)
    fine = noise(145, 60, 250, 0)
    return Layer(tone=1 + 0.05 * streak + 0.13 * veins + 0.012 * fine, rough=0.02 * streak, lean=relief(noise(146, 20, 90, 0.5), 0.05))


@layer("cork", 0.3)
def cork():
    grain = Cells(151, 34, shake=0.95)
    shade = grain.random()
    dark = 1 - step(grain.edge, 0.02, 0.1)
    holes = (grain.random() > 0.94) * step(grain.edge, 0.12, 0.2)
    tone = 0.78 + 0.42 * shade - 0.18 * dark - 0.4 * holes + 0.04 * noise(152, 40, 200, 0.2)
    return Layer(tone=tone, rough=0.05 * dark, lean=relief(step(grain.edge, 0, 0.3) * (0.6 + 0.4 * shade) - holes, 0.22))


@layer("glaze", 0.5)
def glaze():
    """Thick glaze never lies quite flat."""
    wavy = noise(161, 2, 16, 1.2)
    return Layer(tone=1 + 0.02 * wavy, rough=0.03 * wavy, lean=relief(wavy, 0.12))


@layer("roof", 1.2)
def roof():
    """Clay tiles in overlapping rows; +v is up the roof."""
    rows, count = 4, 6
    v = V * rows
    row = np.floor(v)
    inside = v % 1
    u = U * count + 0.5 * (row % 2)
    number = row * 31 + np.floor(u) % count
    across = np.abs((u % 1) - 0.5) * 2
    side = step(across, 0.94, 1.0)
    arch = np.sqrt(np.clip(1 - 0.55 * across**2, 0, 1))
    height = 0.55 * (1 - inside) * step(inside, 0.0, 0.05) + 0.25 * arch - 0.3 * side
    shade = 1 - 0.62 * np.exp(-(1 - inside) * 13)
    tone = (0.82 + 0.34 * per(number, 17)) * shade * (1 - 0.4 * side) * (1 + 0.05 * noise(171, 8, 120, 0.7))
    return Layer(tone=tone, lean=relief(height, 0.6))
