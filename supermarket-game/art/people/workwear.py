"""Trousers that go on above the waist, for those who kneel, climb and spill."""
import numpy as np

import wardrobe
from cloth import Dress, button, is_far, join, onto, patch, round_trunk, sew
from gowns import side_pockets, waistband
from volume import gradient, ramp


def dungarees(fine=980, bib=1.165, half=0.090, ease=0.022, turn_up=0.050, bottom=0.074, wide=0.012, waist=1.000, buttons=True, pocket=True, folds=1.0):
    """Wide trousers with a bib and two broad straps over a shirt. Slot 1 the cloth, slot 2 the band and the turned-up ends,
    slot 3 the buttons."""
    f = wardrobe.torso(0.027, 0.0, 0.0, over=None, folds=0.0, throat=0.013)
    top_ = lambda p: f(p) - 0.005 * ramp(p[:, 1], bib - 0.02, bib + 0.05)

    def sides(p):
        """Between the arms, and no wider than the straps where they begin."""
        w = np.interp(p[:, 1], [waist - 0.03, waist + 0.012, 1.110, bib, 1.220, 1.300, 1.40], [0.30, 0.150, 0.114, half + 0.012, half + 0.012, half + 0.032, half + 0.032])
        return np.abs(p[:, 0]) - w

    def neck(p):
        """Square above the bib, and deeper behind, where the straps come together."""
        behind = p[:, 2] < -0.02
        low = np.where(behind, waist + 0.055, bib)
        out = half - 0.030 + 0.027 * ramp(p[:, 1], 1.21, 1.30)          # clear of the collar
        inner = np.where(behind, out * ramp(p[:, 1], waist + 0.04, 1.26), out)
        return np.minimum(p[:, 1] - low, inner - np.abs(p[:, 0]))
    main = sew(top_, (-0.02, waist - 0.09, -0.24), (0.24, 1.42, 0.24), 0.0080, fine * 0.17, cuts=[(wardrobe.above(waist - 0.040), None), (sides, (0.004, 0.012)), (neck, (0.004, 0.012))],
               region=lambda c: np.zeros(len(c), int), dress=(Dress(round_trunk),), weigh=dict(skirt=1.0))
    legs = wardrobe.trousers(fine * 0.66, ease=ease, turn_up=turn_up, bottom=bottom, waist=waist, wide=wide, folds=folds)
    parts = [legs, main, waistband(top_, waist - 0.008, 0.032, lift=0.0065)]
    if not is_far():
        if buttons:
            p = onto(top_, np.array([[half - 0.014, bib - 0.020, 0.0]]), (0, 0, 1), 0.0, 0.25)
            g, _ = gradient(top_, p)
            b = button(p[0], g[0], 0.0120, 0.0045, mat='metal', sides=8).weigh()
            parts += [b, b.flipped()]
        if pocket:
            c = onto(top_, np.array([[0.0, bib - 0.082, 0.0]]), (0, 0, 1), 0.0, 0.25)[0]
            parts.append(patch(top_, c, (0, 0, 1), (0, 1, 0), 0.050, 0.044, 0.0050, nx=4, ny=2, bulge=0.004, gape=0.004).weigh())
        parts += side_pockets(top_, 0.880)
    return join(*parts)
