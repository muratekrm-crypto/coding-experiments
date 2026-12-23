"""Sheet metal: skins over a network of curves, panels cut out of them with folded edges, folded
strips, pressed trays and lids.

A car's side is one `Surface`. Doors, wings and window frames are cut out of that same surface, so
the light runs across all of them without a break.
"""
import numpy as np
from mathutils.bvhtree import BVHTree

from .curves import Curve, _corner, area, rounded
from .shape import Shape, aiming, direction, join, unit, vec
from .solids import fill, inset, inside, tidy

# Which two axes an outline is drawn in, for each direction it's looked at from.
PLANE = {'x': (2, 1), 'y': (0, 2), 'z': (0, 1)}


class Surface:
    """A smooth skin through rows of points, listed from one side to the other.

        side = Surface([sill, waist, shoulder, gutter], out='x')

    Each row is a Curve or a list of points and may bend as it likes; two rows close together make a
    crease. `out` says which way the outside looks. Outlines for `panel`, `trace` and `at` are drawn
    flat, as seen along `out`: in (z, y) for 'x', in (x, z) for 'y' and in (x, y) for 'z'.
    """

    def __init__(self, rows, out='y', fine=(220, 110)):
        lines = [r if isinstance(r, Curve) else Curve(np.array(r, float)) if len(r) > 2 else Curve(np.linspace(r[0], r[1], 9)) for r in rows]
        u = np.linspace(0, 1, fine[0])
        rails = np.stack([c.at(u) for c in lines], 1)
        gaps = np.linalg.norm(np.diff(rails, axis=1), axis=2).mean(0)
        self.at_rows = np.concatenate([[0], np.cumsum(gaps)]) / gaps.sum()
        v = np.unique(np.concatenate([np.linspace(0, 1, fine[1]), self.at_rows]))
        self.v, self.u = v, u
        self.p = _through(rails, self.at_rows, v)
        self.axis = out.lstrip('+-') if isinstance(out, str) else None
        self.out = direction(out)
        self._measure()

    def _measure(self) -> None:
        n = np.cross(np.gradient(self.p, axis=0), np.gradient(self.p, axis=1))
        n = unit(n)
        self.n = n if (n @ self.out).mean() >= 0 else -n
        self._tree = None

    def press(self, line, height: float, width: float, sharp=False) -> 'Surface':
        """Presses a ridge (or, below zero, a groove) along a line on the surface: a flat list of
        points as for `panel`, or a Curve. `sharp` makes a crease instead of a round swell."""
        curve = line if isinstance(line, Curve) else self.trace(line)
        q = curve.at(np.linspace(0, 1, 160))
        flat = self.p.reshape(-1, 3)
        d = np.full(len(flat), np.inf)
        for a in q:
            d = np.minimum(d, ((flat - a) ** 2).sum(1))
        t = np.clip(1 - np.sqrt(d) / width, 0, 1).reshape(self.p.shape[:2])
        self.p = self.p + self.n * ((t if sharp else t * t * (3 - 2 * t)) * height)[..., None]
        self._measure()
        return self

    # --- places on it ----------------------------------------------------------------------------

    def _flat(self, p: np.ndarray) -> np.ndarray:
        if self.axis is None:
            m = aiming(self.out)
            return np.stack([p @ m[:, 0], -p @ m[:, 2]], -1)
        a, b = PLANE[self.axis]
        return np.stack([p[..., a], p[..., b]], -1)

    def lift(self, flat: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
        """Places and normals on the surface behind points of a flat drawing."""
        nu, nv = self.p.shape[:2]
        if self._tree is None:
            i, j = np.meshgrid(np.arange(nu - 1), np.arange(nv - 1), indexing='ij')
            a, b, c, d = (i * nv + j).ravel(), ((i + 1) * nv + j).ravel(), ((i + 1) * nv + j + 1).ravel(), (i * nv + j + 1).ravel()
            self._faces = np.concatenate([np.stack([a, b, c], 1), np.stack([a, c, d], 1)])
            self._tree = BVHTree.FromPolygons(self.p.reshape(-1, 3).tolist(), self._faces.tolist(), all_triangles=True)
        points, normals = self.p.reshape(-1, 3), self.n.reshape(-1, 3)
        far = float((points @ self.out).max()) + 1
        if self.axis is None:
            m = aiming(self.out)
            starts = np.outer(flat[:, 0], m[:, 0]) - np.outer(flat[:, 1], m[:, 2]) + self.out * far
        else:
            starts = np.outer(np.ones(len(flat)), self.out * far)
            starts[:, PLANE[self.axis][0]], starts[:, PLANE[self.axis][1]] = flat[:, 0], flat[:, 1]
        way = (-self.out).tolist()
        at, face = np.empty((len(flat), 3)), np.empty(len(flat), int)
        for i, s in enumerate(starts.tolist()):
            hit, _, index, _ = self._tree.ray_cast(s, way)
            if hit is None:
                raise ValueError(f'the drawing leaves the surface at ({flat[i][0]:.3f}, {flat[i][1]:.3f})')
            at[i], face[i] = hit, index
        tri = points[self._faces[face]]
        total = np.linalg.norm(np.cross(tri[:, 1] - tri[:, 0], tri[:, 2] - tri[:, 0]), axis=1)
        w = np.stack([np.linalg.norm(np.cross(tri[:, (k + 1) % 3] - at, tri[:, (k + 2) % 3] - at), axis=1) for k in range(3)], 1)
        w /= np.maximum(total, 1e-15)[:, None]
        return at, unit((normals[self._faces[face]] * w[..., None]).sum(1))

    def trace(self, line, r=0.0, closed=False) -> Curve:
        """A flat drawing as a curve on the surface: for trims, seals, stitches and presses."""
        q = np.asarray(line, float)
        q = rounded(q, r) if closed else np.array([p for i in range(len(q)) for p in (
            [q[i]] if i in (0, len(q) - 1) else _corner(q[i - 1], q[i], q[i + 1], r))])
        return Curve(self.lift(_denser(q, 0.02, closed))[0], closed)

    def at(self, a: float, b: float) -> tuple[np.ndarray, np.ndarray]:
        """One place and its normal."""
        p, n = self.lift(np.array([[a, b]], float))
        return p[0], n[0]

    def place(self, shape: Shape, a: float, b: float, up=None, out=0.0) -> Shape:
        """Sets a shape on the surface, its +Y along the normal: handles, badges, rivets."""
        p, n = self.at(a, b)
        return shape.aim(n, up).move(p + n * out)

    # --- made of metal -----------------------------------------------------------------------------

    def shape(self, step=None, thick=0.0) -> Shape:
        """The whole surface as one sheet. With `thick` it gets a back and closed edges."""
        i, j = self._stations(step or float(np.ptp(self.p.reshape(-1, 3), 0).max()) / 24)
        return _sheet(self.p[np.ix_(i, j)], self.n[np.ix_(i, j)], thick)

    def _stations(self, step: float) -> tuple[np.ndarray, np.ndarray]:
        """Rows and columns of the fine grid to keep: at every given row, and closer where it bends."""
        def pick(p, n, must):
            run = np.linalg.norm(np.diff(p, axis=0), axis=2).mean(1)
            turn = np.degrees(np.arccos(np.clip((n[1:] * n[:-1]).sum(2), -1, 1))).max(1)
            cost = np.concatenate([[0], np.cumsum(run / step + turn / 11)])
            marks = sorted({0, len(cost) - 1, *must})
            chosen = []
            for a, b in zip(marks, marks[1:]):
                count = max(1, round(cost[b] - cost[a]))
                chosen += list(np.searchsorted(cost, np.linspace(cost[a], cost[b], count, endpoint=False)))
            return np.unique([*chosen, len(cost) - 1])
        rows = [int(np.argmin(np.abs(self.v - r))) for r in self.at_rows]
        return pick(self.p, self.n, []), pick(self.p.transpose(1, 0, 2), self.n.transpose(1, 0, 2), rows)

    def _rim(self, c: np.ndarray, step: float) -> np.ndarray:
        """Points along an outline: its own corners, and more wherever the surface under it bends."""
        fine = _denser(c, step / 8, True)
        n = self.lift(fine)[1]
        ahead = unit(np.roll(fine, -1, 0) - fine)
        corner = np.degrees(np.arccos(np.clip((ahead * np.roll(ahead, 1, 0)).sum(1), -1, 1))) > 3
        run = np.linalg.norm(np.roll(fine, -1, 0) - fine, axis=1)
        turn = np.degrees(np.arccos(np.clip((n * np.roll(n, -1, 0)).sum(1), -1, 1)))
        cost = np.concatenate([[0], np.cumsum(run / step + turn / 11)])
        marks = [*np.flatnonzero(corner).tolist(), len(fine)]
        if marks[0] != 0:
            marks.insert(0, 0)
        chosen: list[int] = []
        for a, b in zip(marks, marks[1:]):
            count = max(1, int(np.ceil(cost[b] - cost[a] - 0.05)))
            chosen += np.searchsorted(cost, np.linspace(cost[a], cost[b], count, endpoint=False)).tolist()
        return fine[np.unique(np.clip(chosen, 0, len(fine) - 1))]

    def panel(self, outline, r=0.01, gap=0.004, fold=0.012, bend=0.003, thick=0.0012, holes=(), step=None, back=True,
              skin=None, inside_=None) -> Shape:
        """Cuts a piece out along a flat outline and folds its edges back.

        r       corner radius, or one per corner        gap     space left to the neighbour, half of it here
        fold    how deep the edge goes in               bend    radius of that edge
        holes   outlines, or (outline, corner radius)   step    distance between points inside
        back    whether it has an inside to look at     skin, inside_   materials, as (name, colour)
        """
        cuts = [(rounded(outline, r), gap / 2 + bend)]
        for h in holes:
            shape, hr = h if isinstance(h, tuple) and len(h) == 2 and not np.isscalar(h[0][0]) and np.isscalar(h[1]) else (h, 0.01)
            cuts.append((rounded(shape, hr)[::-1], bend))
        step = step or max(0.012, float(np.ptp(cuts[0][0], 0).max()) / 14)
        rims = [self._rim(inset(c, d), step) for c, d in cuts]
        i, j = self._stations(step)
        points = self._flat(self.p[np.ix_(i, j)])
        number = np.full(points.shape[:2], -1)
        room = [inset(c, step * 0.3) for c in rims]
        good = inside(points.reshape(-1, 2), rims).reshape(number.shape)
        border = np.concatenate(rims)
        near = np.min(np.linalg.norm(points[good][:, None] - border[None], axis=2), 1) if good.any() else np.zeros(0)
        good[good] = near > step * 0.3
        good &= inside(points.reshape(-1, 2), room).reshape(number.shape)
        number[good] = np.arange(good.sum())
        extra = points[good]
        normals, places = self.n[np.ix_(i, j)][good], self.p[np.ix_(i, j)][good]
        # Triangles follow the rows of the network, where the creases are.
        lines = [(number[a, b], number[a + 1, b]) for a in range(number.shape[0] - 1) for b in range(number.shape[1])
                 if number[a, b] >= 0 and number[a + 1, b] >= 0]
        flat, tris = fill(rims, extra, lines)
        source = {tuple(q): k for k, q in enumerate(np.round(np.concatenate([border, extra]), 9).tolist())}
        rim_p, rim_n = self.lift(border)
        all_p, all_n = np.concatenate([rim_p, places]), np.concatenate([rim_n, normals])
        order = np.array([source.get(tuple(q), -1) for q in np.round(flat, 9).tolist()])
        if (order < 0).any():  # points the triangulation made itself, where lines cross
            made_p, made_n = self.lift(flat[order < 0])
            order[order < 0] = len(all_p) + np.arange(len(made_p))
            all_p, all_n = np.concatenate([all_p, made_p]), np.concatenate([all_n, made_n])
        p, n = all_p[order], all_n[order]
        t = np.cross(p[tris[:, 1]] - p[tris[:, 0]], p[tris[:, 2]] - p[tris[:, 0]])
        if (t * n[tris[:, 0]]).sum() < 0:
            tris = tris[:, ::-1]
        front = _known(Shape.from_faces(p, tris), n)
        parts, backs = [front], []
        if back:
            backs.append(_known(Shape.from_faces(p - n * thick, tris[:, ::-1]), -n))
        at = 0
        for c in rims:
            k = len(c)
            parts_, backs_ = _folded_edge(rim_p[at:at + k], rim_n[at:at + k], c, self, fold, bend, thick, back)
            parts.append(parts_)
            backs += backs_
            at += k
        outer = join(parts).project(seed=3)
        if skin:
            outer.material(*skin)
        if not backs:
            return tidy(outer)
        inner = join(backs).project(seed=4)
        if inside_ or skin:
            inner.material(*(inside_ or skin))
        return tidy(join(outer, inner), 1e-6)


def _known(shape: Shape, normals: np.ndarray) -> Shape:
    shape.hint = normals.copy()
    return shape


def _folded_edge(p, n, flat, surface, fold, bend, thick, back):
    along = unit(np.roll(p, -1, 0) - np.roll(p, 1, 0))
    out = unit(np.cross(along, n))
    # Outlines have the metal on their left; `out` has to point away from it.
    ahead = np.roll(flat, -1, 0) - np.roll(flat, 1, 0)
    right = np.stack([ahead[:, 1], -ahead[:, 0]], 1)
    if ((surface._flat(p + out * 1e-3) - surface._flat(p)) * right).sum() < 0:
        out = -out
    half = np.sqrt(0.5)
    outer = [(p, n), (p + out * bend * half - n * bend * (1 - half), unit(n + out)), (p + out * bend - n * bend, out),
             (p + out * bend - n * max(fold, bend), out)]
    lip = outer[-1][0] - out * thick
    inner = [(lip, -out), (p + out * (bend - thick) - n * bend, -out), (p - n * thick, -n)]

    def strip(rows):
        s = Shape.grid(np.stack([q for q, _ in rows], 1), True, False)
        s = _known(s, np.stack([m for _, m in rows], 1).reshape(-1, 3))
        if (s.face_normals() * s.hint[s.corners[s.starts]]).sum() < 0:
            s._turn_inside_out()
        return s
    first = strip(outer)
    edge = strip([(outer[-1][0], -n), (lip, -n)])
    return join(first, edge), [strip(inner)] if back else []


def _sheet(p: np.ndarray, n: np.ndarray, thick: float) -> Shape:
    top = Shape.grid(p)
    if (top.face_normals() * n[:-1, :-1].reshape(-1, 3)).sum() < 0:
        top._turn_inside_out()
    top = _known(top, n.reshape(-1, 3))
    if thick <= 0:
        return top.project(seed=3)
    q = p - n * thick
    under = Shape.grid(q)
    if (under.face_normals() * n[:-1, :-1].reshape(-1, 3)).sum() > 0:
        under._turn_inside_out()
    under = _known(under, -n.reshape(-1, 3))
    a, b = p.shape[:2]
    ids = np.arange(a * b).reshape(a, b)
    loop = np.concatenate([ids[:, 0], ids[-1, 1:], ids[-2::-1, -1], ids[0, -2:0:-1]])
    high, low = p.reshape(-1, 3)[loop], q.reshape(-1, 3)[loop]
    rim = Shape.grid(np.stack([high, low], 1), True, False)
    middle = p.reshape(-1, 3).mean(0)
    if (rim.face_normals() * (rim.face_centres() - middle)).sum() < 0:
        rim._turn_inside_out()
    return tidy(join(top, under, rim)).project(seed=3)


def _through(rails: np.ndarray, at: np.ndarray, v: np.ndarray) -> np.ndarray:
    """A smooth line through the rows at every column (Catmull and Rom's, for uneven steps)."""
    count = rails.shape[1]
    if count == 2:
        return rails[:, :1] + (rails[:, 1:] - rails[:, :1]) * v[None, :, None]
    slope = np.empty_like(rails)
    step = np.diff(at)
    secant = np.diff(rails, axis=1) / step[None, :, None]
    a, b = step[:-1][None, :, None], step[1:][None, :, None]
    slope[:, 1:-1] = (secant[:, :-1] * b + secant[:, 1:] * a) / (a + b)
    slope[:, 0], slope[:, -1] = 1.5 * secant[:, 0] - 0.5 * slope[:, 1], 1.5 * secant[:, -1] - 0.5 * slope[:, -2]
    i = np.clip(np.searchsorted(at, v, 'right') - 1, 0, count - 2)
    h = step[i]
    t = ((v - at[i]) / h)[None, :, None]
    h = h[None, :, None]
    return ((2 * t ** 3 - 3 * t ** 2 + 1) * rails[:, i] + (t ** 3 - 2 * t ** 2 + t) * h * slope[:, i]
            + (3 * t ** 2 - 2 * t ** 3) * rails[:, i + 1] + (t ** 3 - t ** 2) * h * slope[:, i + 1])


def _denser(q: np.ndarray, step: float, closed: bool) -> np.ndarray:
    """Adds points on straight runs until none is longer than `step`."""
    out = []
    ends = np.roll(q, -1, 0) if closed else q[1:]
    for a, b in zip(q, ends):
        count = max(1, int(np.ceil(np.linalg.norm(b - a) / step)))
        out += [a + (b - a) * k / count for k in range(count)]
    return np.array(out if closed else [*out, q[-1]])


# --- simple sheet metal ------------------------------------------------------------------------------------

def folded(profile, length: float, thick=0.0015, r=0.004, step=None, along='x', wobble=None, seed=None) -> Shape:
    """A strip folded along straight lines: angle irons, channels, gutters, shelves, guides.
    `profile` is the line of its outside, drawn in (z, y); the strip runs along x."""
    p = [vec(q) for q in profile]
    line = np.array([q for i in range(len(p)) for q in ([p[i]] if i in (0, len(p) - 1) else _corner(p[i - 1], p[i], p[i + 1], r))])
    ahead = unit(np.gradient(line, axis=0))
    off = np.stack([-ahead[:, 1], ahead[:, 0]], 1) * thick
    e = thick * 0.3
    section = np.concatenate([line, (line + off)[::-1]])
    section = rounded(section, [e if i in (0, len(line) - 1, len(line), 2 * len(line) - 1) else 0 for i in range(len(section))], 1)
    count = max(2, int(np.ceil(length / (step or length / 4))) + 1)
    x = np.linspace(-length / 2, length / 2, count)
    rows = np.stack([np.stack([np.full(len(section), q), section[:, 1], section[:, 0]], 1) for q in x])
    body = Shape.grid(rows, False, True)
    ends = Shape.from_faces(np.concatenate([rows[0], rows[-1]]), [np.arange(len(section)), np.arange(len(section))[::-1] + len(section)])
    shape = tidy(join(body, ends))
    if (np.einsum('ij,ij->i', shape.v[shape.corners[shape.starts]], shape.face_vectors())).sum() < 0:
        shape._turn_inside_out()
    shape.project(grain='x', seed=seed)
    if wobble != 0:
        shape.wobble(wobble, seed=seed)
    return shape.turn(y=90) if along == 'z' else shape


def dish(outline, steps, thick=0.0015, r=0.004, step=None, wobble=None, seed=None) -> Shape:
    """Pressed out of one sheet: trays, pans, lids, hub caps, lamp bowls. `steps` lead from the outer
    edge to the middle as (how far in, height); their corners are rounded with `r`. `step` puts
    points into the floor and along straight sides, so it can be dented."""
    outer = np.asarray(outline, float)
    if step:
        outer = np.concatenate([np.linspace(a, b, max(1, round(np.linalg.norm(b - a) / step)), endpoint=False)
                                for a, b in zip(outer, np.roll(outer, -1, 0))])
    outer = outer if area(outer) > 0 else outer[::-1]
    p = [vec(q) for q in steps]
    line = np.array([q for i in range(len(p)) for q in ([p[i]] if i in (0, len(p) - 1) else _corner(p[i - 1], p[i], p[i + 1], r))])
    ahead = unit(np.gradient(line, axis=0))
    off = np.stack([ahead[:, 1], -ahead[:, 0]], 1) * thick

    def rings(q):
        return np.stack([np.column_stack([c[:, 0], np.full(len(c), y), -c[:, 1]]) for c, y in ((inset(outer, d), y) for d, y in q)], 1)

    def skin(q, up):
        walls = rings(q)
        side = Shape.grid(walls, True, False)
        middle = inset(outer, q[-1][0])
        extra = None
        if step:
            low, high = middle.min(0), middle.max(0)
            n = np.maximum(2, np.round((high - low) / step)).astype(int)
            grid = np.stack(np.meshgrid(*[np.linspace(low[i], high[i], n[i] + 1)[1:-1] for i in (0, 1)]), -1).reshape(-1, 2)
            grid = grid[inside(grid, [inset(middle, step * 0.35)])]
            extra = grid
        flat, tris = fill([middle], extra)
        floor = Shape.from_faces(np.column_stack([flat[:, 0], np.full(len(flat), q[-1][1]), -flat[:, 1]]), tris)
        if up:
            return join(side, floor)
        side._turn_inside_out()
        floor._turn_inside_out()
        return join(side, floor)
    top, under = skin(line, True), skin(line + off, False)
    a, b = rings(line[:1])[:, 0], rings((line + off)[:1])[:, 0]
    middle = (a + b) / 2 + unit(a - a.mean(0)) * thick * 0.35
    rim = Shape.grid(np.stack([b, middle, a], 1), True, False)
    shape = tidy(join(top, under, rim)).project(seed=seed)
    return shape if wobble == 0 else shape.wobble(wobble, seed=seed)

