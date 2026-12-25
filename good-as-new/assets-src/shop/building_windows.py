"""Small steel windows, high up, and what became of their panes."""
import numpy as np

from lib import *
from lib.lean import brick, face, peg

from shop.building_parts import rag, strip, tile
from shop.building_skin import box_


def window(rect_, grid=(3, 2), seed=1, sill='concrete', deep=0.24, special=None, bars=4) -> tuple[Shape, Shape]:
    """A small steel window deep in the wall, wider inside than out, with bars and with panes that were
    last cleaned by somebody short. Returns what is solid and what is glass."""
    a0, a1, b0, b1 = rect_
    special = special or {}
    rng = chance('window', *rect_, seed=seed)
    o = np.array([a0 + 0.035, a1 - 0.03, b0 + 0.05, b1 - 0.02])     # the smaller opening outside
    inner, outer = box_(a0, a1, b0, b1), box_(*o)
    parts = []
    for i in range(4):
        p, q, r, s = inner[i], inner[(i + 1) % 4], outer[(i + 1) % 4], outer[i]
        rows = [np.linspace(np.append(x, y), np.append(z, y), 5) for x, z, y in ((p, q, 0.004), ((p + s) / 2, (q + r) / 2, -deep / 2), (s, r, -deep))]
        g = np.stack(rows)[:, :, [0, 2, 1]] * [1, 1, -1]
        g[1] += rng.normal(0, 0.003, (5, 3))
        parts.append(Shape.grid(g))
    reveals = join(parts)
    # All four look towards the middle of the opening.
    m = np.array([(a0 + a1) / 2, -deep / 2, -(b0 + b1) / 2])
    wrong = ((m - reveals.face_centres()) * reveals.face_vectors()).sum(1) < 0
    good, bad = _faces(reveals, ~wrong), _faces(reveals, wrong)
    if len(bad.counts):
        bad._turn_inside_out()
        good = join(good, bad)
    good.material('plaster', 'plaster_old').project(seed=seed)
    ledge = brick(a1 - a0 + 0.09, 0.028, 0.075, 0.006, (4, 0, 0)).move((a0 + a1) / 2 + 0.012, -0.022, 0)
    ledge.material(sill, 'grey_warm' if sill == 'concrete' else 'pine')
    ledge.turn(x=90).move(0, 0.014, -b0 + 0.004)
    frame, y = [], -deep + 0.045
    w, h = o[1] - o[0], o[3] - o[2]
    cols, rows_ = grid
    for i in range(cols + 1):
        edge = i in (0, cols)
        frame.append(strip((o[0] + w * i / cols, o[2]), (o[0] + w * i / cols, o[3]), 0.036 if edge else 0.02, y, 0.02 if edge else 0.014))
    for j in range(rows_ + 1):
        edge = j in (0, rows_)
        frame.append(strip((o[0], o[2] + h * j / rows_), (o[1], o[2] + h * j / rows_), 0.036 if edge else 0.02, y, 0.018 if edge else 0.012))
    frame = join(frame).material('paint', 'green_dark').wear(bare=1.8)
    grille = [peg((o[0] + w * (i + 0.5) / bars + rng.normal(0, 0.004), -deep * 0.42, -(b0 - 0.0)), (o[0] + w * (i + 0.5) / bars + rng.normal(0, 0.006), -deep * 0.42, -(b1 + 0.01)), 0.0075, 6)
              for i in range(bars)]
    grille.append(brick(a1 - a0 + 0.02, 0.006, 0.026, 0.0).move((a0 + a1) / 2, -deep * 0.42 - 0.003, -(b0 + (b1 - b0) * 0.52)))
    grille = join(grille).material('rust', 'rust')
    solid, glass = [good, ledge, frame, grille], []
    for i in range(cols):
        for j in range(rows_):
            q = box_(o[0] + w * i / cols + 0.008, o[0] + w * (i + 1) / cols - 0.008, o[2] + h * j / rows_ + 0.008, o[2] + h * (j + 1) / rows_ - 0.008)
            what = special.get((i, j), 'pane')
            if what == 'card':
                solid.append(tile(q + rng.normal(0, 0.004, (4, 2)), (1, -1.5), y - 0.004, 0.006, 0.002).material('cardboard', 'card'))
                continue
            if what == 'gone':
                solid.append(rag((q[:, 0].mean(), y + 0.012, -q[:, 1].mean()), np.ptp(q[:, 0]) * 1.3, 'rag_red', seed, np.ptp(q[:, 1]) / np.ptp(q[:, 0])))
                continue
            pane = _pane(q, y, 5)
            if what == 'star':
                solid += _star(q.mean(0) + [0.01, -0.012], y + 0.006, seed)
            pane.material('lens', 'chalk' if what != 'clean' else 'white', -0.4 if what != 'clean' else 0.2)
            low = q[:, 1].min()
            grime = Mask(lambda p, n, low=low: np.clip(0.45 + 0.35 * np.exp(-(-p[:, 2] - low) / 0.05), 0, 1)) + patchy(0.12, 0.5, seed + i) * 0.7
            if what == 'wiped':
                wiped = near((q[:, 0].mean(), y, -q[:, 1].mean()), 0.09, 0.4)
                grime = grime * ~wiped
            pane.paint('dirt', grime * (0.25 if what == 'clean' else 1.0))
            glass.append(pane)
    return join(solid), join(glass)


def _faces(shape: Shape, keep: np.ndarray) -> Shape:
    corners = shape.corners[np.repeat(keep, shape.counts)]
    used, corners = np.unique(corners, return_inverse=True)
    return Shape(shape.v[used], shape.counts[keep], corners.reshape(-1))


def _pane(q: np.ndarray, y: float, n: int) -> Shape:
    a, b = np.linspace(q[0, 0], q[1, 0], n), np.linspace(q[0, 1], q[3, 1], n)
    g = np.stack([np.stack([np.full(n, x), np.full(n, y), -b], 1) for x in a])
    s = Shape.grid(g)
    if s.face_vectors()[:, 1].sum() < 0:
        s._turn_inside_out()
    return s


def _star(at, y: float, seed: int) -> list[Shape]:
    """A stone came through once. The tape has been holding for eleven winters."""
    rng = chance('star', seed)
    out = []
    for k in range(3):
        d = np.radians(k * 60 + rng.uniform(-14, 14))
        v = np.array([np.cos(d), np.sin(d)])
        long, w = rng.uniform(0.06, 0.085), np.array([-v[1], v[0]]) * 0.011
        out.append(face(np.array([at - v * long - w, at + v * long * 0.9 - w, at + v * long + w, at - v * long * 0.92 + w]), y + k * 0.0006).material('paper', 'paper_yellow'))
    return out
