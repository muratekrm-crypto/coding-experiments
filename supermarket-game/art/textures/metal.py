"""Metal and enamel, rubber, paper and card."""
import numpy as np

from field import U, V, Cells, bend, noise, step
from layers import Layer, layer, relief


@layer("smooth", 0.2)
def smooth():
    return Layer()


@layer("enamel", 0.5)
def enamel():
    """Sprayed and baked: a shallow peel, hardly to be seen but in the light it mirrors. A few wipe marks."""
    peel = noise(201, 9, 60, 0.8)
    wave = noise(202, 1, 6, 1.2)
    wipes = noise(203, 5, 60, 0.7, along=7)
    return Layer(tone=1 + 0.012 * wave, rough=0.16 * wipes * step(noise(204, 1, 4, 1), -0.2, 1.4) + 0.05 * wave, lean=relief(peel + 1.4 * wave, 0.14))


@layer("brushed", 0.3)
def brushed():
    lines = noise(211, 40, 256, 0.15, along=60)
    cloud = noise(212, 1, 8, 1, along=2)
    return Layer(tone=1 + 0.05 * lines + 0.03 * cloud, rough=0.09 * lines + 0.05 * cloud, lean=relief(lines, 0.16))


@layer("hammered", 0.25)
def hammered():
    """Hammer finish: shallow round dents close to each other."""
    dents = Cells(221, 22, shake=0.6)
    height = np.minimum(dents.near, 0.7) ** 2
    return Layer(tone=1 + 0.10 * (height - height.mean()), rough=0.05 * noise(222, 2, 30, 0.8), lean=relief(height, 0.3))


@layer("tin", 0.3)
def tin():
    """Tinplate: rolled, with fine scratches from the shelves it has stood in."""
    rolled = noise(231, 20, 200, 0.4, along=40)
    scratch = np.zeros_like(U)
    rng = np.random.default_rng(232)
    for _ in range(46):
        x, y, turn, long = rng.random(), rng.random(), rng.uniform(-0.5, 0.5), rng.uniform(0.04, 0.2)
        du, dv = (U - x + 0.5) % 1 - 0.5, (V - y + 0.5) % 1 - 0.5
        a, b = du * np.cos(turn) + dv * np.sin(turn), dv * np.cos(turn) - du * np.sin(turn)
        scratch = np.maximum(scratch, np.exp(-((b / 0.0011) ** 2)) * step(long - np.abs(a), 0, 0.03) * rng.uniform(0.3, 1))
    return Layer(tone=1 + 0.03 * rolled + 0.10 * scratch, rough=0.05 * rolled + 0.25 * scratch, lean=relief(rolled + 3 * scratch, 0.07))


@layer("rubber", 0.2)
def rubber():
    peel = noise(241, 40, 150, 0.2)
    dust = noise(242, 2, 20, 0.9)
    return Layer(tone=1 + 0.03 * peel + 0.06 * dust, rough=0.05 * dust, lean=relief(peel, 0.2))


@layer("leather", 0.15)
def leather():
    warp = 0.006 * noise(251, 6, 40, 0.8)
    skin = Cells(252, 44, 36, shake=0.9, du=warp)
    swell = step(skin.edge, 0.0, 0.24)
    crease = np.exp(-((np.abs(noise(253, 2, 8, 1.1)) / 0.05) ** 2))
    return Layer(tone=1 + 0.16 * (swell - 0.7) - 0.10 * crease + 0.03 * noise(254, 1, 8, 1), rough=0.08 * (1 - swell), lean=relief(swell - 0.7 * crease, 0.3))


@layer("paper", 0.2)
def paper():
    """Uncoated: a soft felt of fibres, a few of them darker."""
    felt = noise(261, 20, 180, 0.4)
    cloud = noise(262, 3, 24, 0.8)
    fibre = step(np.abs(noise(263, 20, 90, 0.3, along=3)), 2.4, 3.2) + step(np.abs(noise(264, 20, 90, 0.3, along=0.33)), 2.4, 3.2)
    return Layer(tone=1 + 0.02 * felt + 0.016 * cloud - 0.10 * fibre, rough=0.03 * felt, lean=relief(felt, 0.12))


@layer("card", 0.3)
def card():
    """Corrugated board: the waves inside show through the brown paper, from top to bottom."""
    waves = np.cos(2 * np.pi * 48 * (U + 0.0006 * noise(271, 1, 6, 1)))
    felt = noise(272, 20, 200, 0.4)
    fleck = step(noise(273, 30, 160, 0.2, along=2.5), 2.5, 3.3)
    cloud = noise(274, 1, 8, 1.1)
    return Layer(tone=1 + 0.028 * waves + 0.03 * felt - 0.28 * fleck + 0.03 * cloud, rough=0.03 * felt, lean=relief(waves + 0.28 * felt, 0.16))


@layer("skin", 0.2)
def skin():
    """Painted, not photographed: only a breath of unevenness."""
    pores = noise(281, 40, 160, 0.2)
    return Layer(tone=1 + 0.012 * pores + 0.02 * noise(282, 2, 12, 1), rough=0.05 * pores, lean=relief(pores, 0.08))


@layer("hair", 0.288)
def hair():
    """Strands along v, a little wavy, some lighter than others."""
    lean = 0.018 * np.sin(2 * np.pi * V) + 0.009 * np.sin(4 * np.pi * V + 1)
    thick = bend(noise(291, 9, 40, 0.4, along=0.04), lean, 0)
    fine = bend(noise(292, 40, 200, 0.2, along=0.03), lean, 0)
    return Layer(tone=1 + 0.12 * thick + 0.05 * fine, rough=0.05 * fine, lean=relief(thick + 0.35 * fine, 0.42))
