"""What a brush leaves: long strokes along a board, and the ridge of paint each of them pushes aside."""
import numpy as np

from field import N, U, V, step
from layers import Layer, layer, relief


def strokes(seed, count, long, wide, turn, dry=0.5, bristles=15, edge=0.5):
    """Paint laid on stroke by stroke, the later ones over the earlier ones: height of the paint and tone. `long` and `wide`
    are ranges in parts of the picture, `turn` is how far a stroke may lie askew, in radians."""
    rng = np.random.default_rng(seed)
    height, tone = np.zeros((N, N)), np.zeros((N, N))
    for _ in range(count):
        x, y, way = rng.random(), rng.random(), rng.normal(0, turn) + (np.pi if rng.random() < 0.5 else 0)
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
        tone[close] += cover * (rng.standard_normal() + 0.25 * comb - tone[close])
    return height, (tone - tone.mean()) / tone.std()


@layer("brushwork", 0.8)
def brushwork():
    """Furniture: a brush as wide as a board. Three coats have filled most of it, so it leans only a little."""
    height, tone = strokes(1031, 150, (0.45, 0.78), (0.075, 0.14), 0.025, dry=0.6, bristles=11, edge=0.75)
    return Layer(tone=1 + 0.045 * tone + 0.025 * height, rough=0.07 * tone, lean=relief(height, 0.14))


@layer("brushed", 0.3)
def brushed():
    """Metal brushed by hand."""
    height, tone = strokes(1211, 260, (0.35, 0.76), (0.04, 0.09), 0.03, dry=0.6)
    return Layer(tone=1 + 0.05 * tone + 0.03 * height, rough=0.07 * tone, lean=relief(height, 0.17))
