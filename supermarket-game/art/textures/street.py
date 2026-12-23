"""What a year without a broom does, and yesterday's paper: drawings for Lantern Street."""
import numpy as np

from field import N, U, V, Cells, noise, step
from layers import Layer, layer


def even(a: np.ndarray) -> np.ndarray:
    """The same picture with every grey equally often: then a threshold of 0.3 covers three tenths of it."""
    rank = np.empty(a.size)
    rank[np.argsort(a, axis=None, kind="stable")] = np.arange(a.size)
    return (rank / (a.size - 1)).reshape(a.shape)


@layer("wear", 1.6)
def wear():
    """Where a surface wears first. Red: floors, in blotches. Green: walls, in runs that lead down. Blue: paint, which comes off in chips."""
    fine = noise(812, 24, 120, 0.6)
    floors = noise(811, 3, 14, 0.7) + 0.55 * noise(813, 10, 60, 0.8) + 0.3 * fine
    runs = 0.8 * noise(821, 6, 40, 0.5, along=1 / 5) + 0.75 * noise(822, 3, 16, 0.8) + 0.45 * noise(823, 14, 70, 0.7) + 0.25 * fine
    chips = Cells(831, 46, 34, du=0.004 * noise(832, 4, 20), dv=0.004 * noise(833, 4, 20))
    paint = 0.95 * (chips.random() - 0.5) + 0.85 * noise(834, 3, 14, 0.7) + 0.35 * noise(835, 12, 50) - 0.5 * (1 - step(chips.edge, 0.0, 0.1))
    return Layer(drawn=[even(floors), even(runs), even(paint), np.full((N, N), 0.5)])


#: Two pages side by side, each 0.4 m wide and 0.8 m high.
PAPER = 0.8


@layer("print", PAPER)
def newsprint():
    """Two pages of a newspaper: a name, headlines, pictures and columns that end where a sentence ends."""
    rng = np.random.default_rng(841)
    x, y = U * PAPER, V * PAPER
    mask = np.zeros((N, N))
    soft = PAPER / N

    def bar(x0, x1, y0, y1, dark=1.0):
        inside = step(x, x0 - soft, x0 + soft) * (1 - step(x, x1 - soft, x1 + soft)) * step(y, y0 - soft, y0 + soft) * (1 - step(y, y1 - soft, y1 + soft))
        np.maximum(mask, dark * inside, out=mask)

    def words(x0, x1, y0, high, longest, dark):
        at = x0
        while at < x1 - 0.004:
            wide = min(rng.uniform(0.35, 1) * longest, x1 - at)
            bar(at, at + wide, y0, y0 + high, dark)
            at += wide + 0.28 * longest * rng.uniform(0.35, 0.8) + 0.002

    def column(x0, x1, low, top):
        at = top
        while at > low + 0.01:
            is_last = rng.random() < 0.13
            words(x0, x0 + (x1 - x0) * (rng.uniform(0.3, 0.8) if is_last else 1), at - 0.0048, 0.0048, 0.02, 0.72)
            at -= 0.0105 + (0.005 if is_last else 0)

    for page in (0, 1):
        left, right = 0.4 * page + 0.022, 0.4 * page + 0.378
        top = 0.775
        if page == 0:
            words(left + 0.03, right - 0.03, top - 0.05, 0.05, 0.13, 1.0)
            bar(left, right, top - 0.066, top - 0.063)
            top -= 0.085
            words(left, right, top - 0.03, 0.03, 0.075, 0.95)
            words(left, right - 0.1, top - 0.07, 0.03, 0.075, 0.95)
            top -= 0.09
        third = (right - left - 0.024) / 3
        for k in range(3):
            x0 = left + k * (third + 0.012)
            stop = [0.44, 0.33, 0.5][k] if page else [0.4, 0.4, 0.52][k]
            column(x0, x0 + third, stop, top)
            words(x0, x0 + third, stop - 0.03, 0.017, 0.045, 0.9)
            column(x0, x0 + third, 0.03, stop - 0.045)
        # A picture stands across two of the columns, grey in grey.
        x0, y0 = left + page * (third + 0.012), 0.16 + 0.05 * page
        wide, high = 2 * third + 0.012, 0.15
        inside = (x > x0 - 0.004) & (x < x0 + wide + 0.004) & (y > y0 - 0.004) & (y < y0 + high + 0.004)
        mask[inside] = 0
        grey = np.clip(0.5 + 0.2 * noise(845 + page, 2, 9, 0.9) - 1.2 * (y - y0 - 0.07) * (1 if page else -1), 0.12, 0.85)
        mask[(x > x0) & (x < x0 + wide) & (y > y0) & (y < y0 + high)] = 0
        np.maximum(mask, np.where((x > x0) & (x < x0 + wide) & (y > y0) & (y < y0 + high), grey, 0), out=mask)
    return Layer(tone=1 + 0.02 * noise(842, 2, 12, 0.8) + 0.012 * noise(843, 30, 120), mask=mask)
