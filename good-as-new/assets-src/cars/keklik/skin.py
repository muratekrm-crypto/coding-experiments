"""Car bodies as solids with smooth sides, and sheet metal cut out of their skin.

A body is described the way its maker would: how far out the side stands at every height, how high
the bonnet is at every width, where the nose ends. `meet` rounds the edges between those faces. The
result is one formula, so every panel cut from it lies exactly on the same surface and knows its
true normal: light runs across the gaps without a break, however few triangles there are.
"""
import numpy as np

from lib import Shape, join
from lib.shape import unit
from lib.solids import fill, inside, tidy


# --- lines and formulas ----------------------------------------------------------------------------

class Through:
    """A smooth line through (x, y) points, as a function. It runs on straight beyond its ends."""

    def __init__(self, *points):
        x, y = np.array(points, float).T
        h, n = np.diff(x), len(x)
        m, b = np.eye(n), np.zeros(n)
        for i in range(1, n - 1):
            m[i, i - 1:i + 2] = h[i - 1], 2 * (h[i - 1] + h[i]), h[i]
            b[i] = 6 * ((y[i + 1] - y[i]) / h[i] - (y[i] - y[i - 1]) / h[i - 1])
        self.x, self.y, self.h, self.m = x, y, h, np.linalg.solve(m, b)

    def __call__(self, at):
        at = np.asarray(at, float)
        x, y, h, m = self.x, self.y, self.h, self.m
        q = np.clip(at, x[0], x[-1])
        i = np.clip(np.searchsorted(x, q, 'right') - 1, 0, len(h) - 1)
        a, b = x[i + 1] - q, q - x[i]
        inner = (m[i] * a ** 3 + m[i + 1] * b ** 3) / (6 * h[i]) + (y[i] / h[i] - m[i] * h[i] / 6) * a + (y[i + 1] / h[i] - m[i + 1] * h[i] / 6) * b
        first = (y[1] - y[0]) / h[0] - h[0] * m[1] / 6
        last = (y[-1] - y[-2]) / h[-1] + h[-1] * m[-2] / 6
        return inner + np.where(at < x[0], (at - x[0]) * first, 0) + np.where(at > x[-1], (at - x[-1]) * last, 0)


def ease(t):
    """From 0 to 1 without a corner at either end."""
    t = np.clip(t, 0, 1)
    return t * t * t * (t * (6 * t - 15) + 10)


def meet(a, b, r, power=2.6):
    """Inside both faces, with the edge between them rounded. The curve starts flat, so a highlight
    glides into it, where a plain quarter circle would show a line."""
    u, w = np.maximum(a + r, 0), np.maximum(b + r, 0)
    return np.where((u > 0) & (w > 0), (u ** power + w ** power) ** (1 / power) - r, np.maximum(a, b))


# --- skins --------------------------------------------------------------------------------------------

class Chart:
    """How a flat drawing lies round a solid: `ray(q)` gives starts inside it and directions out of
    it for flat points, `back(p)` the flat point of a place in space. `level` and `flow` lay the rows of
    points along the lines of the car; `stops` are places along them that always get one."""
    stops = ()

    def ray(self, q):
        raise NotImplementedError

    def back(self, p):
        raise NotImplementedError


class Skin:
    """The surface of a solid, seen through a chart. All drawings are in the chart's coordinates."""

    def __init__(self, solid, chart: Chart, depth=0.0, marks=(), far=1.2, facing=1):
        self.solid, self.chart, self.depth, self.marks, self.far, self.facing = solid, chart, depth, marks, far, facing

    def under(self, depth: float, facing=1) -> 'Skin':
        """The same skin, so much further in: glass, linings. With `facing` -1 it looks inwards."""
        return Skin(self.solid, self.chart, depth, self.marks, self.far, facing)

    def _surface(self, p, n):
        """Back out to the solid's own surface, where the chart is exact."""
        return p + n * (self.depth * self.facing)

    def lift(self, q):
        """Places and normals for flat points."""
        q = np.asarray(q, float).reshape(-1, 2)
        start, way = self.chart.ray(q)
        low, high = np.zeros(len(q)), np.full(len(q), self.far)
        f_low, f_high = self.solid(start), self.solid(start + way * self.far)
        if (f_low > 0).any() or (f_high < 0).any():
            bad = q[(f_low > 0) | (f_high < 0)][0]
            raise ValueError(f'the drawing leaves the skin at ({bad[0]:.3f}, {bad[1]:.3f})')
        for step in range(42):
            if step % 3 == 2:
                t = (low + high) / 2
            else:
                t = low + (high - low) * np.clip(f_low / (f_low - f_high), 0.02, 0.98)
            f = self.solid(start + way * t[:, None])
            under = f < 0
            low, f_low = np.where(under, t, low), np.where(under, f, f_low)
            high, f_high = np.where(under, high, t), np.where(under, f_high, f)
        p = start + way * ((low + high) / 2)[:, None]
        n = self.normal(p)
        return p - n * self.depth, n * self.facing

    def normal(self, p):
        e = 2e-4
        return unit(np.stack([self.solid(p + e * d) - self.solid(p - e * d) for d in np.eye(3)], 1))

    def at(self, a: float, b: float):
        p, n = self.lift([[a, b]])
        return p[0], n[0]

    # --- outlines -----------------------------------------------------------------------------------

    def _rim(self, loop, inset, step, angle, closed=True, rows=()):
        """Points along an outline, `inset` metres inside it, close together where it or the skin
        bends, and wherever one of the `rows` inside the panel ends. Returns flat points, places, normals, the direction out of the panel, and which
        points of the outline were taken."""
        q, style = loop
        p, n = self.lift(q)
        out = self._outward(q, p, n, closed)
        taken = np.arange(len(q))
        if np.any(inset):
            room, was = inset * np.ones(len(q)), p
            q = self.chart.back(self._surface(p, n) - out * room[:, None])
            p, n = self.lift(q)
            # In tight corners the moved line crosses itself; what came too near the outline goes.
            near = np.sqrt(((p[:, None] - was[None]) ** 2).sum(2).min(1))
            taken = np.flatnonzero(near >= room * 0.93 - 1e-6)
            q, p, n, style = q[taken], p[taken], n[taken], style[taken]
            out = self._outward(q, p, n, closed)
        ahead = unit(np.roll(p, -1, 0) - p)
        if not closed:
            ahead[-1] = ahead[-2]
        bend = np.arccos(np.clip((ahead * np.roll(ahead, 1, 0)).sum(1), -1, 1))
        turn = np.arccos(np.clip((n * np.roll(n, -1, 0)).sum(1), -1, 1))
        run = np.linalg.norm(np.roll(p, -1, 0) - p, axis=1)
        cost = run / step + np.degrees(np.maximum(turn, (bend + np.roll(bend, -1)) / 2)) / angle
        must = {0, len(q) if closed else len(q) - 1} | set(np.flatnonzero(style != np.roll(style, 1)).tolist())
        if not closed:
            cost[-1] = 0
        flat = self.chart.flow(q) if len(rows) else None
        ends = set()
        for axis, values in enumerate(rows):
            for value in values:
                off = flat[:, axis] - value
                after = np.flatnonzero((off > 0) != (np.roll(off, 1) > 0))
                ends |= {int(i if abs(off[i]) < abs(off[i - 1]) else (i - 1) % len(q)) for i in after if closed or i}
        travelled = np.concatenate([[0], np.cumsum(run)])
        for i in sorted(ends):
            if min(abs(travelled[i] - travelled[m]) for m in must) > 0.007:
                must.add(i)
        total = np.concatenate([[0], np.cumsum(cost)])
        chosen, marks = [], sorted(must)
        for a, b in zip(marks, marks[1:]):
            count = max(1, int(np.ceil(total[b] - total[a] - 0.3)))
            chosen += np.searchsorted(total, np.linspace(total[a], total[b], count, endpoint=False) - 1e-9).tolist()
        if not closed:
            chosen.append(len(q) - 1)
        pick = np.unique(np.clip(chosen, 0, len(q) - 1))
        return q[pick], p[pick], n[pick], out[pick], taken[pick]

    def _outward(self, q, p, n, closed):
        ahead = np.roll(p, -1, 0) - np.roll(p, 1, 0)
        if not closed:
            ahead[0], ahead[-1] = p[1] - p[0], p[-1] - p[-2]
        out = unit(np.cross(ahead, n))
        # Outlines have the metal on their left in the drawing; which side that is in space depends on the chart.
        flat = np.roll(q, -1, 0) - np.roll(q, 1, 0)
        some = np.arange(1, len(q) - 1)[::max(1, len(q) // 40)]
        moved = self.chart.back(self._surface(p[some], n[some]) + out[some] * 5e-4) - q[some]
        side = moved[:, 0] * flat[some, 1] - moved[:, 1] * flat[some, 0]
        return out if np.sum(np.sign(side)) > 0 else -out

    def line(self, runs, r=0.0, closed=False, step=0.12, angle=12, out=0.0):
        """A drawing as places, normals and sideways directions on the skin, for `strip`."""
        loop = outline(runs, r) if closed else (_dense(np.concatenate([_dense(x, False) for x in _runs(runs)])), None)
        if not closed:
            loop = (loop[0], np.zeros(len(loop[0]), int))
        _, p, n, side, _ = self._rim(loop, 0.0, step, angle, closed, ((), self.marks))
        return p + n * out, n, side

    # --- sheet metal ----------------------------------------------------------------------------------

    def panel(self, runs, r=0.011, gap=0.0065, bend=0.003, fold=0.014, holes=(), step=0.24, angle=17, back=0.0,
              inner=True) -> Shape:
        """Cuts a piece out along an outline and folds its edges in.

        runs    lines following each other round the piece; a run may be (points, style), where the
                style is 'fold', 'weld' (cut off as it is, a trim covers it) or a profile: how the
                edge goes on, as (outwards, up) steps
        r       radius of the corners between runs
        holes   (runs, r, fold) for each opening
        back    thickness of the sheet, when its inner side can be seen
        inner   whether it needs points inside; small flat pieces don't
        """
        cuts = [(*outline(lines, radius, clockwise=k > 0, styles=True), deep) for k, (lines, radius, deep) in enumerate([(runs, r, fold), *holes])]
        grid = self._grid([loop[0] for loop, _, _ in cuts], step, angle) if inner else ((), self.marks)
        contours = []
        for k, (loop, styles, deep) in enumerate(cuts):
            plain = (gap / 2 if k == 0 else 0) + bend
            room = np.array([0 if s == 'weld' else plain if s == 'fold' else s[-1][0] for s in styles])[loop[1]]
            shaped = np.array([not isinstance(s, str) for s in styles])[loop[1]]
            full = np.where(shaped, _from_ends(loop), 1.0)      # a shaped edge dies away where it ends
            *rim, pick = self._rim(loop, plain + (room - plain) * full, step, angle, rows=grid)
            rows = np.stack([_profile(s, bend, deep) for s in styles])[loop[1][pick]]
            simple = _profile('fold', bend, min(deep, 0.020))[None]
            contours.append((rim, simple + (rows - simple) * full[pick][:, None, None]))
        flats = [c[0][0] for c in contours]
        extra, lines = self._inside(flats, *grid) if inner else (np.zeros((0, 2)), [])
        border = np.concatenate(flats)
        flat, tris = fill(flats, extra, lines)
        p, n = self._known(flat, np.concatenate([border, extra]),
                           np.concatenate([c[0][1] for c in contours]), np.concatenate([c[0][2] for c in contours]), len(border))
        if (np.cross(p[tris[:, 1]] - p[tris[:, 0]], p[tris[:, 2]] - p[tris[:, 0]]) * n[tris[:, 0]]).sum() < 0:
            tris = tris[:, ::-1]
        parts = [_known(Shape.from_faces(p, tris), n)]
        if back:
            parts.append(_known(Shape.from_faces(p - n * back, tris[:, ::-1]), -n))
        for (_, rp, rn, out), rows in contours:
            parts += _edge(rp, rn, out, rows, back)
        return tidy(join(parts), 1e-6).project(seed=3)

    def _known(self, flat, known, p, n, border):
        """Places for the points of a triangulation: most are known already."""
        source = {tuple(q): i for i, q in enumerate(np.round(known, 9).tolist())}
        order = np.array([source.get(tuple(q), -1) for q in np.round(flat, 9).tolist()])
        new = (order < 0) | (order >= border)
        out_p, out_n = np.empty((len(flat), 3)), np.empty((len(flat), 3))
        out_p[~new], out_n[~new] = p[order[~new]], n[order[~new]]
        if new.any():
            out_p[new], out_n[new] = self.lift(flat[new])
        return out_p, out_n

    def _grid(self, flats, step, angle):
        """Rows and columns that follow the lines of the car, close together where it bends."""
        chart = self.chart
        ab = chart.flow(np.concatenate(flats))
        low, high = ab.min(0), ab.max(0)
        count = 90
        a, b = np.linspace(low[0], high[0], count), np.linspace(low[1], high[1], count)
        q = chart.unflow(np.stack(np.meshgrid(a, b, indexing='ij'), -1).reshape(-1, 2))
        good = inside(q, flats).reshape(count, count)
        n, p = np.zeros((count, count, 3)), np.zeros((count, count, 3))
        p[good], n[good] = self.lift(q[good.reshape(-1)])

        def stations(axis, values, marks):
            first = np.take(good & np.roll(good, -1, axis), range(count - 1), axis)
            dot = np.clip((n * np.roll(n, -1, axis)).sum(2), -1, 1)
            turn = np.where(first, np.degrees(np.arccos(np.take(dot, range(count - 1), axis))), 0)
            turn = np.sort(turn, 1 - axis).take(-max(1, count // 12), 1 - axis)  # one odd spot doesn't count
            run = np.where(first, np.linalg.norm(np.take(np.roll(p, -1, axis) - p, range(count - 1), axis), axis=2), 0).max(1 - axis)
            total = np.concatenate([[0], np.cumsum(run / step + turn / angle)])
            inner = [m for m in marks if values[0] < m < values[-1]]
            at = [0.0, *np.interp(inner, values, total), total[-1]]
            chosen = []
            for k, (x, y) in enumerate(zip(at, at[1:])):
                parts = max(1, int(np.ceil(y - x - 0.3)))
                chosen += np.interp(np.linspace(x, y, parts, endpoint=False)[(k == 0):], total, values).tolist()
            return np.unique(np.array([*chosen, *inner]))
        return stations(0, a, chart.stops), stations(1, b, self.marks)

    def _inside(self, flats, a, b):
        """The points where rows and columns cross inside the panel, and the lines between them and
        on to the rim. Lines are pairs of indices; the rim's points count from below zero."""
        chart, border = self.chart, np.concatenate(flats)
        if not len(a) or not len(b):
            return np.zeros((0, 2)), []
        grid = chart.unflow(np.stack(np.meshgrid(a, b, indexing='ij'), -1).reshape(-1, 2))
        keep = inside(grid, flats)
        real = self.lift(grid[keep])[0]
        close = np.full(len(real), np.inf)
        for flat in flats:              # not too near any side of an outline
            a_, b_ = self.lift(flat)[0], self.lift(np.roll(flat, -1, 0))[0]
            way = b_ - a_
            t = np.clip(((real[:, None] - a_) * way).sum(2) / (way * way).sum(1), 0, 1)
            close = np.minimum(close, np.linalg.norm(real[:, None] - (a_ + way * t[..., None]), axis=2).min(1))
        keep[keep] = close > 0.006
        extra = grid[keep]
        number = np.full(len(grid), -1)
        number[keep] = np.arange(len(extra))
        number = number.reshape(len(a), len(b))
        edge = chart.flow(border)
        pairs = []
        for axis, values, across in ((0, a, b), (1, b, a)):
            for k, value in enumerate(values):
                ids = number[k] if axis == 0 else number[:, k]
                on = np.flatnonzero(np.abs(edge[:, axis] - value) < 0.006)
                stops = [(across[j], ids[j]) for j in np.flatnonzero(ids >= 0)] + [(edge[i, 1 - axis], i - len(border)) for i in on]
                stops.sort()
                pairs += [(x, y) for (_, x), (_, y) in zip(stops, stops[1:]) if x >= 0 or y >= 0]
        if pairs:
            every = np.concatenate([extra, border])          # so that -1 is the rim's last point
            pairs = np.array(pairs)
            t = np.linspace(0.04, 0.96, 9)[:, None, None]
            along = every[pairs[:, 0]] * (1 - t) + every[pairs[:, 1]] * t
            fine = inside(along.reshape(-1, 2), flats).reshape(len(t), -1).all(0)
            pairs = [tuple(x) for x in pairs[fine].tolist()]
        return extra, pairs

    def sheet(self, runs, r=0.0, inset=0.0, step=0.14, angle=14, inner=True) -> Shape:
        """Just the skin inside an outline, without edges: glass and linings. `inset` metres narrower."""
        if inset:
            runs = self._rim(outline(runs, r), inset, 0.03, 8)[0]
            r = 0.0
        return self.panel([(x, 'weld') for x in _runs(runs)], r, step=step, angle=angle, inner=inner)

    def drape(self, shape: Shape, a: float, b: float, turn=0.0, out=0.0) -> Shape:
        """Lays a flat shape on the skin with its middle at (a, b), as whoever stands in front of it
        sees it: x to the right, -Z up. Badges, lamps, vents, handles."""
        e = 1e-3
        p, n = self.lift([[a, b], [a + e, b], [a, b + e]])
        hand = 1 if np.cross(p[1] - p[0], p[2] - p[0]) @ n[0] > 0 else -1
        size = np.linalg.norm(p[1] - p[0]) / e, np.linalg.norm(p[2] - p[0]) / e
        c, s = np.cos(np.radians(turn)), np.sin(np.radians(turn))

        def onto(v):
            x, y = v[:, 0] * c + v[:, 2] * s, v[:, 0] * s - v[:, 2] * c
            p, n = self.lift(np.stack([a + hand * x / size[0], b + y / size[1]], 1))
            return p + n * (v[:, 1:2] + out)
        return shape.warp(onto)


def _runs(runs):
    return [runs] if isinstance(runs, np.ndarray) or np.isscalar(runs[0][0]) else list(runs)


def _dense(q, closed=False, step=0.005):
    q = np.asarray(q, float)
    ends = np.roll(q, -1, 0) if closed else q[1:]
    out = []
    for a, b in zip(q, ends):
        count = max(1, int(np.ceil(np.linalg.norm(b - a) / step)))
        out.append(a + (b - a) * np.arange(count)[:, None] / count)
    if not closed:
        out.append(q[-1:])
    q = np.concatenate(out)
    keep = np.ones(len(q), bool)
    keep[1:] = np.linalg.norm(np.diff(q, axis=0), axis=1) > 1e-6
    if closed and np.linalg.norm(q[0] - q[-1]) < 1e-6:
        keep[-1] = False
    return q[keep]


def outline(runs, r=0.0, clockwise=False, styles=False):
    """Runs of points joined into one closed, dense outline, the corners between them rounded.
    Returns the points and the number of the style of each."""
    lines, kinds = [], []
    if isinstance(runs, np.ndarray):
        runs = [runs]
    for run in runs:
        points, kind = run if isinstance(run, tuple) else (run, 'fold')
        lines.append(np.asarray(points, float))
        kinds.append(kind)
    known = []
    for k in kinds:
        if k not in known:
            known.append(k)
    radii = [r] * len(lines) if np.isscalar(r) else list(r)
    out, style = [], []
    if len(lines) == 1:
        q = _dense(lines[0], True)
        out, style = [q], [np.zeros(len(q), int)]
    else:
        ready = [_dense(x) for x in lines]
        trimmed = []
        for i, q in enumerate(ready):  # radii[i] is the corner between run i and the one after it
            s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(q, axis=0), axis=1))])
            a, b = min(radii[i - 1], s[-1] * 0.45), min(radii[i], s[-1] * 0.45)
            t = np.concatenate([[a], s[(s > a + 1e-6) & (s < s[-1] - b - 1e-6)], [s[-1] - b]])
            trimmed.append(np.stack([np.interp(t, s, q[:, k]) for k in (0, 1)], 1))
        for i, q in enumerate(trimmed):
            out.append(q)
            style.append(np.full(len(q), known.index(kinds[i])))
            if radii[i] > 0:
                a, corner, b = q[-1], ready[i][-1], trimmed[(i + 1) % len(trimmed)][0]
                t = np.linspace(0, 1, 9)[1:-1, None]
                w = np.sqrt(0.5)
                arc = ((1 - t) ** 2 * a + 2 * w * t * (1 - t) * corner + t * t * b) / ((1 - t) ** 2 + 2 * w * t * (1 - t) + t * t)
                out.append(arc)
                style.append(np.full(len(arc), known.index(kinds[i])))
    q, style = np.concatenate(out), np.concatenate(style)
    keep = np.linalg.norm(q - np.roll(q, 1, 0), axis=1) > 1e-6
    q, style = q[keep], style[keep]
    x, y = q.T
    if ((x * np.roll(y, -1) - y * np.roll(x, -1)).sum() < 0) != clockwise:
        q, style = q[::-1].copy(), style[::-1].copy()
    return ((q, style), known) if styles else (q, style)


def _from_ends(loop, reach=0.14) -> np.ndarray:
    """0 where the style of an outline changes, 1 further than `reach` from there."""
    q, style = loop
    change = np.flatnonzero(style != np.roll(style, 1))
    if not len(change):
        return np.ones(len(q))
    near = np.min(np.linalg.norm(q[:, None] - np.concatenate([q[change], q[change - 1]])[None], axis=2), 1)
    return ease(near / reach)


ROWS = 6


def _profile(style, bend, fold):
    """How an edge goes on from the flat of the panel: rows of (outwards, up, normal out, normal up)."""
    if style == 'weld':
        return np.array([[0, 0, 0, 1.0]] * ROWS)
    if style == 'fold':
        half = np.sqrt(0.5)
        rows = [(0, 0, 0, 1), (bend * half, -bend * (1 - half), half, half), (bend, -bend, 1, 0), (bend, -max(fold, bend * 1.01), 1, 0)]
    else:
        p = np.array([(0, 0), *style], float)
        ahead = np.gradient(p, axis=0)
        rows = np.column_stack([p, -ahead[:, 1], ahead[:, 0]])
        rows[0, 2:] = 0, 1
        rows[:, 2:] /= np.linalg.norm(rows[:, 2:], axis=1)[:, None]
        rows = rows.tolist()
    if len(rows) > ROWS:
        raise ValueError(f'an edge has at most {ROWS - 1} steps')
    return np.array(rows + [rows[-1]] * (ROWS - len(rows)), float)


def _edge(p, n, out, rows, thick):
    """The strip of metal along a rim: `rows` is points × steps × 4."""
    at = p[:, None] + out[:, None] * rows[..., :1] + n[:, None] * rows[..., 1:2]
    normal = unit(out[:, None] * rows[..., 2:3] + n[:, None] * rows[..., 3:4])

    def skin(points, normals):
        s = _known(Shape.grid(points, True, False), normals.reshape(-1, 3))
        f, m = s.face_vectors(), s.hint[s.corners[s.starts]]
        if (f * m).sum() < 0:
            s._turn_inside_out()
        return s
    parts = [skin(at, normal)]
    if thick:
        under = at - normal * thick
        parts.append(skin(under, -normal))
        lip = np.stack([at[:, -1], under[:, -1]], 1)
        parts.append(skin(lip, np.repeat(-n[:, None], 2, 1)))
    return parts


def _known(shape: Shape, normals) -> Shape:
    shape.hint = np.array(normals, float).reshape(-1, 3)
    return shape


def strip(section, p, n, side, closed=False) -> Shape:
    """Lays a section along places on a skin: seals, trims, gutters. The section is drawn as
    (sideways, up from the skin), anticlockwise; it may be a list with one for every place."""
    section = np.asarray(section, float)
    if section.ndim == 2:
        section = np.repeat(section[None], len(p), 0)
    rows = p[:, None] + side[:, None] * section[..., :1] + n[:, None] * section[..., 1:]
    body = Shape.grid(rows, closed, True)
    parts = [body]
    if not closed:
        k = np.arange(section.shape[1])
        parts.append(Shape.from_faces(np.concatenate([rows[0], rows[-1]]), [k, k[::-1] + len(k)]))
    shape = tidy(join(parts), 1e-6)
    middle = rows.mean(1)
    near = middle[np.argmin(np.linalg.norm(shape.face_centres()[:, None] - middle[None], axis=2), 1)]
    if (shape.face_vectors() * (shape.face_centres() - near)).sum() < 0:
        shape._turn_inside_out()
    return shape.project(seed=5)


def feather(length: float, width: float, bow=0.10, points=8) -> np.ndarray:
    """The Keklik's own mark: a feather, quill down at the origin, tip up, bent a little to the right."""
    t = 1 - (1 - np.linspace(0, 1, points + 1)) ** 1.8      # close together round the tip
    half = np.maximum(t, 1e-9) ** 0.72 * np.sqrt(np.maximum(1 - t ** 3.2, 0))
    half = half / half.max() * width / 2
    middle = bow * length * t * t
    right, left = np.stack([middle + half, t * length], 1), np.stack([middle - half, t * length], 1)
    return np.concatenate([right[1:], left[-2:0:-1], [[0, -length * 0.004]]])


def pillow(outline, height: float, rings=((1.0, 0.0), (0.97, 0.45), (0.80, 0.80), (0.45, 1.0)), foot=0.0) -> Shape:
    """A low dome over a flat outline, lying on y = 0: lamp glasses, badges, cushions. `rings` are
    (size, share of the height), from the rim to the middle."""
    q = np.asarray(outline, float)
    middle = q.mean(0)
    rows = [np.column_stack([q[:, 0], 0 * q[:, 0] - foot, -q[:, 1]])] if foot else []
    for k, h in rings:
        c = middle + (q - middle) * k
        rows.append(np.column_stack([c[:, 0], 0 * c[:, 0] + h * height, -c[:, 1]]))
    grid = np.stack(rows, 1)
    side = Shape.grid(grid, True, False)
    top = Shape.from_faces(np.concatenate([grid[:, -1], [[middle[0], rings[-1][1] * height * 1.02, -middle[1]]]]),
                           [(i, (i + 1) % len(q), len(q)) for i in range(len(q))])
    shape = tidy(join(side, top), 1e-6)
    if (shape.face_normals()[:, 1] * np.abs(shape.face_vectors()[:, 1])).sum() < 0:
        shape._turn_inside_out()
    return shape.project(seed=6)


def mirrored(shape: Shape) -> Shape:
    return join(shape, shape.copy().flip('x'))

