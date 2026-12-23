"""Wood: always along u."""
import numpy as np

from field import U, V, around, bend, noise, per, step
from layers import Layer, layer, relief


def timber(seed, rings=34, contrast=0.15, pores=0.3):
    """Tone and height of a board cut from a trunk that bends a little: one long flame in the middle, straight lines
    beside it. Every ring grows darker and ends sharply. Fibres and pores run along it."""
    turn = 2 * np.pi * (U + 0.17 * seed)
    depth = 0.085 + 0.05 * np.sin(turn) + 0.012 * np.sin(2 * turn + seed) + 0.003 * noise(seed, 2, 7, 1.2)
    aside = V - 0.5 + 0.03 * np.sin(turn + 1.3) + 0.008 * noise(seed + 1, 2, 8, 1.4, along=3)
    away = np.hypot(aside, depth) + 0.0016 * noise(seed + 4, 8, 60, 0.7, along=4)
    grown = away * rings + 0.55 * np.sin(away * 31 + seed)
    ring = grown % 1
    late = step(ring, 0.1, 0.88) ** 1.6 * (1 - step(ring, 0.88, 1.0)) * (0.35 + 0.65 * per(np.floor(grown), seed))
    fibre = noise(seed + 2, 24, 220, 0.4, along=22)
    dash = step(noise(seed + 3, 50, 256, 0, along=14), 1.7, 2.5)
    tone = 1 - contrast * (late - 0.3) + 0.045 * fibre - pores * 0.5 * dash
    return tone, late * -0.6 + 0.35 * fibre - 1.2 * dash


@layer("wood", 0.8)
def wood():
    tone, height = timber(4)
    return Layer(tone=tone, rough=0.12 * (1 - tone), lean=relief(height, 0.08))


@layer("boards", 1.6)
def boards():
    """Eight boards beside each other, one end and two nails in each."""
    count = 8
    row = np.floor(V * count)
    inside = (V * count) % 1
    tone, height = timber(11, rings=64, contrast=0.17)
    # every board is another piece of the same tree
    shift = per(row, 3)
    tone, height = bend(tone, shift, per(row, 4)), bend(height, shift, per(row, 4))
    end = around(U - per(row, 5), 1.0)
    side = np.minimum(inside, 1 - inside) / count
    gap = np.minimum(side, end)
    dark = 1 - step(gap, 0.0008, 0.0032)
    near = 1 - step(gap, 0.002, 0.012)
    nails = np.zeros_like(tone)
    for at in (0.25, 0.75):
        away = np.hypot(end - 0.011, (inside - at) / count)
        nails = np.maximum(nails, 1 - step(away, 0.0022, 0.0036))
    worn = noise(17, 1, 5, 1.2, along=2)
    tone = tone * (0.86 + 0.28 * per(row, 6)) * (1 - 0.72 * dark) * (1 - 0.1 * near) * (1 - 0.5 * nails) * (1 + 0.035 * worn)
    rounded = -1.4 * np.exp(-side * 260) * 3
    return Layer(tone=tone, rough=0.1 * worn * 0.35 + 0.18 * dark - 0.06 * step(worn, 0.5, 2), lean=relief(height * 0.35 + rounded, 0.3))


@layer("plywood", 1.2)
def plywood():
    """Peeled off a turning trunk: wide flames, and here and there a plug where a knot was."""
    flame = noise(21, 1, 4, 2.2, along=2.6) + 0.02 * noise(23, 8, 60, 0.7, along=5)
    ring = (flame * 5) % 1
    late = step(ring, 0.1, 0.88) ** 1.5 * (1 - step(ring, 0.88, 1.0))
    fibre = noise(22, 30, 220, 0.3, along=26)
    tone = 1 - 0.15 * (late - 0.35) + 0.035 * fibre
    height = 0.3 * fibre - 0.4 * late
    for x, y in ((0.22, 0.31), (0.71, 0.78)):
        away = np.hypot(U - x, (V - y) * 1.9)
        plug = 1 - step(away, 0.029, 0.031)
        tone = tone * (1 - plug) + plug * bend(tone, 0.4, 0.17) * 0.94
        tone *= 1 - 0.3 * np.exp(-((away - 0.03) / 0.0016) ** 2)
    return Layer(tone=tone, rough=0.05 * fibre, lean=relief(height, 0.07))


@layer("brushwork", 0.4)
def brushwork():
    """Paint laid on with a brush: ridges along the stroke, and strokes that begin and end."""
    bristle = noise(31, 14, 150, 0.7, along=16)
    stroke = noise(32, 3, 12, 1.2, along=5)
    lines = bend(bristle, 0, 0.004 * noise(33, 2, 6, 1))
    height = lines * (0.55 + 0.45 * step(stroke, -1.2, 1.4)) + 0.5 * stroke
    return Layer(tone=1 + 0.03 * lines + 0.035 * stroke, rough=0.05 * lines + 0.03 * stroke, lean=relief(height, 0.24))


@layer("straw", 0.16)
def straw():
    """Plaited: flat strands, over two and under two."""
    count = 16
    i, j = np.floor(U * count), np.floor(V * count)
    a, b = (U * count) % 1 - 0.5, (V * count) % 1 - 0.5
    over = ((i + j) % 4) < 2
    along_v = np.sqrt(np.clip(1 - (a / 0.52) ** 2, 0, 1)) * (0.75 + 0.25 * np.cos(np.pi * b))
    along_u = np.sqrt(np.clip(1 - (b / 0.52) ** 2, 0, 1)) * (0.75 + 0.25 * np.cos(np.pi * a))
    height = np.where(over, along_v, along_u)
    strand = np.where(over, per(i, 8), per(j + 100, 8))
    lines = np.where(over, noise(41, 40, 200, 0.2, along=0.06), noise(42, 40, 200, 0.2, along=16))
    tone = (0.8 + 0.4 * strand) * (0.35 + 0.65 * step(height, 0.1, 0.75)) * (1 + 0.05 * lines)
    return Layer(tone=tone, rough=0.1 * (1 - height), lean=relief(height + 0.03 * lines, 0.6))
