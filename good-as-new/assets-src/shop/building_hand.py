"""Handwriting: letters as single strokes, for pencil, chalk and felt pen, with the wobble of a hand.

A font drawn round its edge looks printed, however rough it is. These letters are lines, as a hand
makes them, and cost a tenth.
"""
import numpy as np

from lib import *
from lib.chance import noise
from lib.lean import showing

# Strokes on a field one unit high (capitals), the baseline at 0. Lines of one letter are parted by a bar.
_LETTERS = {
    'A': '0,0 .32,1 .62,0|.12,.36 .5,.36', 'B': '0,0 0,1 .38,.94 .4,.62 0,.54 .48,.42 .46,.06 0,0', 'C': '.55,.86 .3,1 .04,.7 .04,.3 .3,0 .56,.16',
    'D': '0,0 0,1 .4,.86 .52,.5 .4,.12 0,0', 'E': '.5,1 0,1 0,0 .52,0|0,.52 .38,.54', 'F': '.5,1 0,1 0,0|0,.52 .36,.54',
    'G': '.55,.86 .3,1 .04,.7 .04,.3 .3,0 .56,.12 .56,.44 .32,.44', 'H': '0,0 0,1|.52,0 .52,1|0,.5 .52,.53', 'I': '.02,0 .02,1',
    'K': '0,0 0,1|.5,1 0,.45 .54,0', 'L': '0,1 0,0 .46,0', 'M': '0,0 .06,1 .34,.35 .62,1 .7,0', 'N': '0,0 0,1 .52,0 .52,1',
    'O': '.3,1 .04,.72 .04,.28 .3,0 .56,.28 .56,.72 .3,1', 'P': '0,0 0,1 .44,.92 .46,.58 0,.48', 'R': '0,0 0,1 .44,.92 .44,.6 0,.5 .52,0',
    'S': '.5,.88 .26,1 .06,.78 .44,.4 .46,.16 .22,0 0,.14', 'T': '0,1 .58,1|.29,1 .29,0', 'U': '0,1 .02,.24 .26,0 .5,.24 .52,1', 'V': '0,1 .28,0 .56,1',
    'Y': '0,1 .28,.52 .56,1|.28,.52 .28,0', 'Z': '0,1 .5,1 0,0 .54,0', 'X': '0,0 .52,1|0,1 .52,0', 'J': '.4,1 .4,.2 .2,0 0,.16',
    'Ç': '.55,.86 .3,1 .04,.7 .04,.3 .3,0 .56,.16|.3,0 .34,-.14 .22,-.2', 'Ş': '.5,.88 .26,1 .06,.78 .44,.4 .46,.16 .22,0 0,.14|.22,0 .28,-.14 .16,-.2',
    'İ': '.02,0 .02,.86|.02,1.08 .03,1.14', 'Ü': '0,1 .02,.24 .26,0 .5,.24 .52,1|.14,1.18 .15,1.24|.38,1.18 .39,1.24',
    'Ö': '.3,1 .04,.72 .04,.28 .3,0 .56,.28 .56,.72 .3,1|.18,1.18 .19,1.24|.42,1.18 .43,1.24', 'Ğ': '.55,.86 .3,1 .04,.7 .04,.3 .3,0 .56,.12 .56,.44 .32,.44|.14,1.24 .28,1.14 .44,1.24',
    '0': '.28,1 .04,.7 .04,.3 .28,0 .52,.3 .52,.7 .28,1', '1': '.02,.78 .22,1 .22,0', '2': '.02,.8 .26,1 .5,.76 .02,0 .54,0', '3': '.04,.96 .48,.96 .22,.56 .5,.34 .3,0 0,.12',
    '4': '.38,0 .38,1 0,.3 .54,.3', '5': '.48,1 .06,1 .04,.56 .4,.58 .48,.24 .22,0 0,.1', '6': '.44,1 .1,.56 .04,.2 .28,0 .5,.24 .3,.5 .06,.3', '7': '0,1 .52,1 .18,0|.12,.5 .42,.5',
    '8': '.28,.54 .06,.76 .28,1 .48,.76 .28,.54 .02,.24 .28,0 .52,.24 .28,.54', '9': '.48,.7 .24,.5 .04,.76 .28,1 .48,.76 .42,.3 .24,0',
    ',': '.06,.06 0,-.16', '.': '.02,.0 .05,.03', '+': '.02,.4 .46,.4|.24,.62 .24,.16', '-': '.02,.42 .4,.44', '=': '.02,.54 .44,.54|.02,.3 .44,.32', '×': '.04,.6 .4,.2|.04,.2 .4,.6',
    ':': '.04,.14 .06,.18|.04,.6 .06,.64', '/': '0,-.05 .4,1.05', '&': '.56,.4 .3,0 .06,.2 .4,.78 .26,1 .14,.78 .58,0', '?': '.02,.8 .24,1 .46,.78 .22,.44 .22,.28|.21,.04 .23,.08',
    'a': '.4,.5 .16,.52 .03,.26 .16,.02 .38,.2 .42,.52 .4,.1 .5,.0', 'b': '.02,1 .03,.05|.03,.36 .24,.52 .42,.28 .24,0 .03,.1', 'c': '.4,.44 .2,.52 .03,.26 .18,.0 .42,.1',
    'd': '.4,.42 .18,.52 .03,.26 .16,.0 .38,.14|.42,1 .4,.1 .48,.0', 'e': '.04,.26 .38,.32 .3,.5 .12,.46 .03,.22 .18,.0 .42,.1', 'f': '.4,.94 .26,1 .18,.8 .17,0|.02,.52 .34,.54',
    'g': '.4,.48 .18,.52 .04,.28 .18,.04 .38,.2|.42,.52 .4,-.16 .24,-.36 .03,-.26', 'h': '.02,1 .03,0|.03,.32 .22,.52 .36,.4 .37,0', 'i': '.04,.5 .05,.06 .12,.0|.05,.7 .06,.75', 'k': '.02,1 .03,0|.34,.5 .04,.22 .38,0',
    'l': '.03,1 .04,.08 .13,0', 'm': '.02,.5 .03,0|.03,.34 .16,.52 .27,.4 .28,0|.28,.34 .42,.52 .52,.4 .53,0', 'n': '.02,.5 .03,0|.03,.32 .2,.52 .35,.4 .36,0', 'o': '.22,.52 .03,.3 .12,.02 .32,.04 .4,.3 .22,.52',
    'r': '.02,.5 .03,0|.03,.3 .16,.5 .32,.46', 's': '.34,.44 .16,.52 .06,.38 .3,.2 .28,.03 .02,.05', 't': '.16,.86 .15,.1 .26,.0 .36,.06|.0,.54 .34,.56', 'u': '.02,.5 .04,.1 .18,.0 .34,.18|.37,.5 .36,.06 .46,.0',
    'y': '.02,.5 .06,.18 .2,.1 .36,.3|.4,.5 .36,-.18 .2,-.36 .04,-.28', 'z': '.02,.5 .38,.5 .02,.0 .4,.02', 'ş': '.34,.44 .16,.52 .06,.38 .3,.2 .28,.03 .02,.05|.16,.0 .2,-.12 .1,-.17', 'ç': '.4,.44 .2,.52 .03,.26 .18,.0 .42,.1|.22,.0 .25,-.12 .14,-.17',
    'ı': '.04,.5 .05,.06 .12,.0', 'ü': '.02,.5 .04,.1 .18,.0 .34,.18|.37,.5 .36,.06 .46,.0|.1,.7 .11,.75|.28,.7 .29,.75', 'ö': '.22,.52 .03,.3 .12,.02 .32,.04 .4,.3 .22,.52|.13,.7 .14,.75|.31,.7 .32,.75', 'v': '.02,.5 .18,.0 .36,.5',
}


def lines(words: str, size: float, seed=1, loose=1.0) -> list[np.ndarray]:
    """Every stroke as points (x, y) in metres, the first letter at the origin."""
    rng = chance('hand', words, seed=seed)
    out, x = [], 0.0
    for sign in words:
        if sign == ' ':
            x += 0.42
            continue
        strokes = [np.array([[float(v) for v in p.split(',')] for p in s.split()]) for s in _LETTERS[sign].split('|')]
        k, lift, lean = 1 + rng.normal(0, 0.06) * loose, rng.normal(0, 0.035) * loose, rng.normal(0.1, 0.05) * loose
        wide = max(max(s[:, 0].max() for s in strokes), 0.1)
        for s in strokes:
            q = s * k + rng.normal(0, 0.022, s.shape) * loose
            q[:, 0] += q[:, 1] * lean + x
            q[:, 1] += lift
            out.append(q * size)
        x += wide * k + 0.2 + rng.uniform(-0.04, 0.04) * loose
    return out


def write(words: str, size: float, wide: float, seed=1, loose=1.0, centre=True, cells=0, rubbed=0.0) -> Shape:
    """A line of writing lying on y = 0, its top towards -z."""
    strokes = lines(words, size, seed, loose)
    if centre:
        every = np.concatenate(strokes)
        strokes = [s - [(every[:, 0].min() + every[:, 0].max()) / 2, size / 2] for s in strokes]
    return join([drawn(s, wide, seed * 31 + i, cells, rubbed) for i, s in enumerate(strokes)])


def drawn(points, wide: float, seed=1, cells=0, rubbed=0.0, soft=True, step=None) -> Shape:
    """One stroke, in pieces of about `step`. `cells` splits it across into so many threads and `rubbed` takes some of them away:
    chalk on rough concrete touches only the high places."""
    q = np.asarray(points, float)
    q3 = np.column_stack([q[:, 0], np.zeros(len(q)), -q[:, 1]])
    line = spline(q3) if soft and len(q) > 2 else path(q3)
    step = step or wide * (1.0 if cells else 3.2)
    n = int(np.clip(line.length / step, 1 if len(q) == 2 and not cells else 3, 220))
    t = np.linspace(0, 1, n + 1)
    p, d = line.at(t), line.tangent(t)
    side = np.column_stack([-d[:, 2], np.zeros(len(d)), d[:, 0]])
    across = np.linspace(-0.5, 0.5, max(cells, 1) + 1)
    ends = np.interp(t, [0, 0.06, 0.92, 1], [0.5, 1, 0.92, 0.35])
    w = wide * ends * (1 + 0.22 * noise(p, wide * 5, seed))
    grid = p[:, None] + side[:, None] * (w[:, None] * across[None])[..., None]
    if not cells:
        s = Shape.grid(grid)
        return showing(s, (0, 1, 0)).project(seed=1).wear(bare=0)
    rng = chance('chalk', n, cells, seed=seed)
    grid[1:-1, 1:-1, 0] += rng.uniform(-0.3, 0.3, grid[1:-1, 1:-1, 0].shape) * wide / cells * ends[1:-1, None]
    middle = (grid[:-1, :-1] + grid[1:, 1:]) / 2
    flat = middle.reshape(-1, 3)
    worn = noise(flat, wide * 2.2, seed + 5, 2) * 0.55 + noise(flat, 0.16, 77) * 0.75 + rng.normal(0, 0.16, len(flat))
    keep = worn.reshape(middle.shape[:2]) > rubbed * 1.5 - 0.75
    a, b = np.nonzero(keep)
    if not len(a):
        a, b = np.array([0]), np.array([0])
    corners = np.stack([grid[a, b], grid[a + 1, b], grid[a + 1, b + 1], grid[a, b + 1]], 1)
    s = Shape(corners.reshape(-1, 3), np.full(len(a), 4), np.arange(len(a) * 4))
    return showing(s, (0, 1, 0)).project(seed=1).wear(bare=0)
