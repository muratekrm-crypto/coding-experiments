"""Many of the same, never quite the same."""
import numpy as np

from .chance import chance
from .shape import Shape, join, vec


def _one(shape, i: int) -> Shape:
    return shape(i) if callable(shape) else shape.copy()


def _nudge(shape: Shape, rng, gap: float, loose: float) -> Shape:
    """Small shifts and turns, in proportion to the space there is."""
    if loose <= 0:
        return shape
    shape.turn(*(rng.normal(size=3) * loose * 10), at=shape.middle)
    return shape.move(rng.uniform(-1, 1, 3) * gap * loose * 0.5)


def row(shape, count: int, step, loose=0.1, seed=None) -> Shape:
    """`count` copies, each a `step` (x, y, z) further. `shape` may be a function of the number."""
    step = vec(step)
    rng = chance('row', count, step, seed=seed)
    gap = float(np.linalg.norm(step))
    return join([_nudge(_one(shape, i).move(step * i - step * (count - 1) / 2), rng, gap, loose) for i in range(count)])


def grid_of(shape, columns: int, rows: int, across, down, loose=0.05, missing=0.0, seed=None) -> Shape:
    """Rows and columns, such as tiles or shelves of tins. `missing` leaves some out."""
    across, down = vec(across), vec(down)
    rng = chance('grid', columns, rows, across, seed=seed)
    gap = float(min(np.linalg.norm(across), np.linalg.norm(down)))
    out = []
    for i in range(columns * rows):
        if rng.random() < missing:
            continue
        place = across * (i % columns - (columns - 1) / 2) + down * (i // columns)
        out.append(_nudge(_one(shape, i).move(place), rng, gap, loose))
    return join(out)


def circle_of(shape, count: int, axis='y', loose=0.03, seed=None) -> Shape:
    """Copies turned round an axis through the origin. Place the first one yourself."""
    rng = chance('circle', count, seed=seed)
    return join([_one(shape, i).turn_about(axis, 360 / count * (i + (rng.uniform(-1, 1) * loose if i else 0)))
                 for i in range(count)])


def scatter(shape, places, turn=360.0, size=0.0, seed=None) -> Shape:
    """One copy at each place (x, y, z), turned about Y by chance and up to `size` bigger or smaller."""
    rng = chance('scatter', len(places), seed=seed)
    return join([_one(shape, i).scale(1 + rng.uniform(-size, size)).turn(y=rng.uniform(-turn / 2, turn / 2)).move(p)
                 for i, p in enumerate(places)])
