"""Metal and enamel, rubber, paper and card."""
import numpy as np

from field import V, Cells, U, bend, noise, per, step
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


def crumpled(seed, across, amount, crease=0.5):
    """Foil pressed onto something: flat facets that lean every way, with creases between them."""
    warp = 0.012
    big = Cells(seed, across, shake=0.95, du=warp * noise(seed + 1, 3, 18, 1), dv=warp * noise(seed + 2, 3, 18, 1))
    small = Cells(seed + 3, across * 3, shake=0.95)
    lean = [amount * (per(big.own, seed + 4 + k) - 0.5) + 0.45 * amount * (per(small.own, seed + 8 + k) - 0.5) for k in (0, 1)]
    line = np.exp(-(big.edge / 0.05) ** 2) + 0.5 * np.exp(-(small.edge / 0.07) ** 2)
    du, dv = relief(line, 0.3)
    return line, (lean[0] + crease * du, lean[1] + crease * dv)


@layer("hammered", 0.25)
def hammered():
    """Hammer finish: shallow round dents close to each other, on a sheet that is not quite flat."""
    line, lean = crumpled(1221, 7, 0.1, 0.33)
    dents = Cells(1222, 15, shake=0.7)
    height = np.minimum(dents.near, 0.75) ** 2
    du, dv = relief(height, 0.13)
    return Layer(tone=1 + 0.07 * (height - height.mean()), rough=0.05 * line, lean=(0.5 * lean[0] + du, 0.5 * lean[1] + dv))


@layer("tin", 0.3)
def tin():
    """Tinplate: a thin sheet that has been bent around something and leans a little another way everywhere."""
    line, lean = crumpled(1231, 9, 0.13, 0.33)
    return Layer(tone=1 + 0.05 * line, rough=0.08 * line, lean=lean)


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
