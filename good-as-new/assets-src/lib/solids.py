"""Solid shapes. They stand on y = 0 around the Y axis, with rounded edges and lines that are never
quite straight. `wobble=0` gives an exact one, for faces that have to meet."""
import numpy as np
from mathutils.geometry import delaunay_2d_cdt

from .curves import Curve, _corner, area, around, disc
from .shape import Shape, grid_uv, join, unit


def tidy(shape: Shape, distance=1e-7) -> Shape:
    """Welds points that lie on each other and drops faces and corners that vanish by it."""
    _, first, same = np.unique(np.round(shape.v / distance), axis=0, return_index=True, return_inverse=True)
    same = same.reshape(-1)
    corners = same[shape.corners]
    keep = corners != corners[shape._next_corner()]
    counts = np.add.reduceat(keep.astype(np.int32), shape.starts)
    good = counts >= 3
    keep &= np.repeat(good, shape.counts)
    new = Shape(shape.v[first], counts[good], corners[keep], shape.uv[keep])
    new.surface, new.crease = shape.surface[good], shape.crease[good]
    new.hint = shape.hint[first]
    new.point = {k: a[first] for k, a in shape.point.items()}
    if shape.uv1 is not None:
        new.uv1 = shape.uv1[keep]
    return new


def _handmade(shape: Shape, wobble, seed) -> Shape:
    if wobble is None:
        return shape.wobble(seed=seed)
    return shape.wobble(wobble, seed=seed) if wobble > 0 else shape


# --- boxes ---------------------------------------------------------------------------------------

def box(x: float, y: float, z: float, r=None, steps=None, wobble=None, seed=None) -> Shape:
    """A soft box. `r` rounds its edges, `steps` (even) is how finely."""
    size = np.array([x, y, z], float)
    r = min(0.01, size.min() * 0.12) if r is None else r
    r = min(r, size.min() * 0.499)
    steps = steps or (4 if r > 0.014 else 2)
    if r <= 0:
        rims = np.zeros(1)
    else:
        rims = r * np.tan(np.linspace(0, np.pi / 4, steps // 2 + 1))  # even steps round the edge
    lines = []
    for s in size:
        inner = s / 2 - r
        extra = max(1, int(round(3 * s / size.max()))) if wobble != 0 else 1
        middle = np.linspace(-inner, inner, extra + 1)[1:-1]
        lines.append(np.concatenate([-(inner + rims[::-1]), middle, inner + rims]) if r > 0
                     else np.concatenate([[-s / 2], middle, [s / 2]]))
    sides = []
    for a in range(3):
        b, c = (a + 1) % 3, (a + 2) % 3
        for sign in (1, -1):
            q = np.empty((len(lines[b]), len(lines[c]), 3))
            q[..., a] = sign * size[a] / 2
            q[..., b], q[..., c] = lines[b][:, None], lines[c][None, :]
            if sign < 0:
                q = q[::-1]
            core = np.clip(q, -(size / 2 - r), size / 2 - r)
            sides.append(Shape.grid(core + unit(q - core) * r if r > 0 else q))
    shape = tidy(join(sides)).move(0, y / 2, 0).project(seed=seed)
    return _handmade(shape, wobble, seed)


# --- turned things ---------------------------------------------------------------------------------

def lathe(profile, r=0.0, sides=None, closed=False, grain='round', steps=None, wobble=None, seed=None) -> Shape:
    """Turns a profile of (radius, height) round the Y axis. List it from the bottom up along the
    outside. `r` rounds the profile's corners, one radius or one per point, in so many `steps`.
    `closed` joins the last point to the first, for rings and tyres."""
    p = [np.asarray(q, float) for q in profile]
    radii = [r] * len(p) if np.isscalar(r) else list(r)
    line = []
    for i, q in enumerate(p):
        if not closed and i in (0, len(p) - 1):
            line.append(q)
        else:
            line.extend(_corner(p[i - 1], q, p[(i + 1) % len(p)], radii[i], steps))
    line = np.array(line)
    line[:, 0] = np.maximum(line[:, 0], 0)
    sides = sides or around(line[:, 0].max())
    a = np.arange(sides) / sides * 2 * np.pi
    ring = np.stack([np.cos(a), np.zeros(sides), -np.sin(a)], 1)
    points = ring[:, None] * line[None, :, :1] + np.array([0, 1, 0]) * line[None, :, 1:]
    uv = grid_uv(points, True, closed)
    if grain != 'round':
        uv = uv[..., ::-1]
    shape = tidy(Shape.grid(points, True, closed, uv))
    return _handmade(shape, wobble, seed)


def cylinder(r: float, h: float, edge=None, sides=None, **kw) -> Shape:
    edge = min(0.004, min(r, h) * 0.2) if edge is None else edge
    return lathe([(0, 0), (r, 0), (r, h), (0, h)], edge, sides, **kw)


def cone(r0: float, r1: float, h: float, edge=None, sides=None, **kw) -> Shape:
    edge = min(0.004, max(r0, r1) * 0.2, h * 0.2) if edge is None else edge
    return lathe([(0, 0), (r0, 0), (r1, h), (0, h)], edge, sides, **kw)


def pipe(r: float, h: float, wall: float, edge=None, sides=None, **kw) -> Shape:
    """A straight tube, open at both ends: sleeves, bushes, collars, washers."""
    edge = min(wall, h) * 0.35 if edge is None else edge
    return lathe([(r - wall, 0), (r, 0), (r, h), (r - wall, h)], edge, sides, closed=True, **kw)


def ball(r: float, sides=None, wobble=None, seed=None) -> Shape:
    """Stands on y = 0 like everything else."""
    sides = sides or max(10, around(r))
    a = np.linspace(-np.pi / 2, np.pi / 2, sides // 2 + 1)
    return lathe(np.stack([np.cos(a) * r, np.sin(a) * r + r], 1), 0, sides, wobble=wobble, seed=seed)


def ring(r: float, thick: float, sides=None, round_sides=None, **kw) -> Shape:
    """A round ring lying flat, like an O-ring or a steering wheel's rim. `r` is to its middle."""
    k = round_sides or max(6, around(thick / 2))
    a = np.arange(k) / k * 2 * np.pi
    section = np.stack([r + np.cos(a) * thick / 2, thick / 2 + np.sin(a) * thick / 2], 1)
    return lathe(section, 0, sides or around(r) + 4, closed=True, **kw)


# --- flat things ------------------------------------------------------------------------------------

def inset(outline: np.ndarray, d: float) -> np.ndarray:
    """Moves an outline to its left: inwards for counter-clockwise ones. Where there isn't enough
    room it moves less instead of crossing itself."""
    before = unit(outline - np.roll(outline, 1, 0))
    after = unit(np.roll(outline, -1, 0) - outline)
    na, nb = np.stack([-before[:, 1], before[:, 0]], 1), np.stack([-after[:, 1], after[:, 0]], 1)
    n = unit(na + nb)
    move = n * (d / np.maximum((n * nb).sum(1), 0.35))[:, None]
    for _ in range(6):
        new = outline + move
        turned = ((np.roll(new, -1, 0) - new) * after).sum(1) <= 1e-9
        if not turned.any():
            break
        move[turned | np.roll(turned, 1)] *= 0.5
    return outline + move


def inside(p: np.ndarray, contours) -> np.ndarray:
    """Which points lie inside an odd number of outlines."""
    odd = np.zeros(len(p), bool)
    for c in contours:
        a, b = c, np.roll(c, -1, 0)
        for (x0, y0), (x1, y1) in zip(a, b):
            crosses = (y0 > p[:, 1]) != (y1 > p[:, 1])
            if y0 != y1:
                odd ^= crosses & (p[:, 0] < (x1 - x0) * (p[:, 1] - y0) / (y1 - y0) + x0)
    return odd


def fill(contours, extra=None, lines=()) -> tuple[np.ndarray, np.ndarray]:
    """Triangles between outlines, by way of extra points and along extra lines (index pairs)."""
    points = np.concatenate([*contours, *([extra] if extra is not None and len(extra) else [])])
    edges, at = [], 0
    for c in contours:
        ids = np.arange(at, at + len(c))
        edges += list(zip(ids.tolist(), np.roll(ids, -1).tolist()))
        at += len(c)
    edges += [(int(a) + at, int(b) + at) for a, b in lines]
    # Blender works in single precision here, so everything is measured from the middle in units of
    # the shape's own size.
    middle, size = points.mean(0), max(np.ptp(points, 0).max(), 1e-9)
    out = delaunay_2d_cdt(((points - middle) / size).tolist(), edges, [], 0, 1e-6, True)
    back = [ids[0] if ids else -1 for ids in out[3]]
    coords = np.array([points[b] if b >= 0 else np.array(c) * size + middle for b, c in zip(back, out[0])])
    faces = np.array(out[2], int)
    good = inside(coords[faces].mean(1), contours)
    return coords, faces[good]


def plate(outline, thick: float, holes=(), edge=None, step=None, back=True, wobble=None, seed=None) -> Shape:
    """A flat piece with rounded rims, lying on y = 0. `outline` and `holes` are flat outlines seen
    from above, their y pointing to -Z. `step` puts points inside the faces, for bending and dents."""
    outer = np.asarray(outline, float)
    outer = outer if area(outer) > 0 else outer[::-1]
    contours = [outer] + [h if area(h) < 0 else h[::-1] for h in map(np.asarray, holes)]
    edge = min(thick * 0.3, 0.003) if edge is None else min(edge, thick * 0.499)
    up = [(0, edge), (0, thick - edge), (edge * 0.293, thick - edge * 0.293), (edge, thick)]
    down = [(edge, 0.0), (edge * 0.293, edge * 0.293)]
    rims = (down if back else []) + (up if back else [(0, 0.0)] + up[1:])
    if edge <= 0:
        rims = [(0, 0.0), (0, thick)]
    parts = []
    for c in contours:
        walls = np.stack([_lift(inset(c, d), y) for d, y in rims], 1)
        parts.append(Shape.grid(walls, True, False))
    top = [inset(c, edge) for c in contours]
    if len(contours) == 1 and not step:
        face, tris = top[0], [np.arange(len(top[0]))]
    else:
        extra = None
        if step:
            low, high = outer.min(0), outer.max(0)
            n = np.maximum(1, np.round((high - low) / step)).astype(int)
            gx, gy = [np.linspace(low[i], high[i], n[i] + 1)[1:-1] for i in (0, 1)]
            extra = np.stack(np.meshgrid(gx, gy), -1).reshape(-1, 2)
            away = np.concatenate([inset(c, edge + step * 0.35) for c in contours])
            extra = extra[inside(extra, top)]
            if len(extra):
                near = np.min(np.linalg.norm(extra[:, None] - away[None], axis=2), 1)
                extra = extra[near > step * 0.3]
        face, tris = fill(top, extra)
    parts.append(Shape.from_faces(_lift(face, thick), tris))
    if back:
        parts.append(Shape.from_faces(_lift(face, 0.0), [t[::-1] for t in tris]))
    return _handmade(tidy(join(parts)).project(seed=seed), wobble, seed)


def _lift(p: np.ndarray, y: float) -> np.ndarray:
    return np.column_stack([p[:, 0], np.full(len(p), y), -p[:, 1]])


def flange(circles, thick: float, bore=0.0, eyes=0.0, **kw) -> Shape:
    """A cast flange: a band round circles (x, y, r), a big hole in the first and one eye in each other."""
    from .curves import lug
    holes = [disc(bore, at=circles[0][:2])] if bore else []
    holes += [disc(eyes, max(8, around(eyes)), c[:2]) for c in circles[1:]] if eyes else []
    return plate(lug(*circles), thick, holes, **kw)


def fins(x: float, y: float, z: float, count: int, thick=None, loose=0.12, seed=None) -> Shape:
    """A row of thin ribs that stand on y = 0 and run along x, spread over z."""
    from .arrange import row
    thick = thick or z / count * 0.4
    rib = box(x, y, thick, r=thick * 0.4)
    return row(rib, count, (0, 0, (z - thick) / max(count - 1, 1)), loose=loose, seed=seed)


# --- along a line ------------------------------------------------------------------------------------

def sweep(outline, curve: Curve, size=None, roll=None, up=None, open_outline=False, caps=True, edge=None,
          step=None, angle=14.0) -> Shape:
    """Pushes a flat outline along a curve. `size` scales it: a number per place, or f(t) giving one
    number or (across, up). `roll` turns it, f(t) in degrees. `up` keeps its top to one side."""
    outline = np.asarray(outline, float)
    if not open_outline and area(outline) < 0:
        outline = outline[::-1]
    t = curve.stations(step, angle)
    pos, side, above, fwd = curve.frames(t, up)
    sections = np.repeat(outline[None], len(t), 0)
    if size is not None:
        k = np.array([np.ones(2) * size(x) for x in t]) if callable(size) else np.ones(2) * np.interp(
            t, np.linspace(0, 1, len(size)), size)[:, None]
        sections = sections * k[:, None]
    if roll is not None:
        a = np.radians([roll(x) for x in t])[:, None]
        x, y = sections[..., 0], sections[..., 1]
        sections = np.stack([x * np.cos(a) - y * np.sin(a), x * np.sin(a) + y * np.cos(a)], -1)
    return skin_along(sections, pos, side, above, fwd, curve.closed, open_outline, caps, edge)


def skin_along(sections, pos, side, above, fwd, closed, open_outline=False, caps=True, edge=None) -> Shape:
    """The skin over a row of cross-sections (places × points × 2), with rounded ends."""
    if caps and not closed and not open_outline:
        reach = [np.linalg.norm(sections[i] - sections[i].mean(0), axis=1).min() for i in (0, -1)]
        ends = []
        for which, small in ((0, reach[0]), (-1, reach[1])):
            e = min(small * 0.3, 0.004) if edge is None else min(edge, small * 0.95)
            rings = [(1 - e / small, 0.0), (1 - 0.293 * e / small, 0.293 * e)] if e > 0 else []
            ends.append((e, [(k, d if which == 0 else -d) for k, d in rings]))
        first = [((sections[0] - sections[0].mean(0)) * k + sections[0].mean(0), pos[0] + fwd[0] * d, 0) for k, d in ends[0][1]]
        last = [((sections[-1] - sections[-1].mean(0)) * k + sections[-1].mean(0), pos[-1] + fwd[-1] * d, -1) for k, d in ends[1][1]]
        body_pos = pos.copy()
        body_pos[0] = pos[0] + fwd[0] * ends[0][0]
        body_pos[-1] = pos[-1] - fwd[-1] * ends[1][0]
        rows = first + [(sections[i], body_pos[i], i) for i in range(len(pos))] + last[::-1]
    else:
        rows = [(sections[i], pos[i], i) for i in range(len(pos))]
    points = np.stack([p + s[:, :1] * side[i] + s[:, 1:] * above[i] for s, p, i in rows])
    shape = Shape.grid(points, closed, not open_outline)
    if caps and not closed and not open_outline:
        k = points.shape[1]
        ids = np.arange(k)
        caps_shape = Shape.from_faces(np.concatenate([points[0], points[-1]]), [ids, ids[::-1] + k],
                                      np.concatenate([rows[0][0], rows[-1][0][::-1]]))
        shape = tidy(join(shape, caps_shape))
    return shape


def tube(curve: Curve, r: float, wall=None, sides=None, step=None, angle=14.0) -> Shape:
    """A round rod or wire along a curve. With `wall` it's a pipe whose open ends you can look into."""
    if wall is None:
        return sweep(disc(r, sides or max(6, around(r))), curve, step=step, angle=angle)
    t = curve.stations(step, angle)
    sections = np.repeat(disc(r, sides or max(8, around(r)))[None], len(t), 0)
    return open_ends(sections, curve, t, wall)


def open_ends(sections, curve: Curve, t, wall: float) -> Shape:
    """Like `skin_along`, but the ends are holes with a rounded rim and a dark inside."""
    pos, side, above, fwd = curve.frames(t)
    r = np.linalg.norm(sections[0], axis=1).mean()
    inner, lip, depth = 1 - wall / r, wall * 0.35, min(r * 2.5, curve.length * 0.45)
    rows = [(inner, depth), (inner, lip), (inner + lip / r, 0.0), (1 - lip / r, 0.0)]
    first = [(sections[0] * k, pos[0] + fwd[0] * d, 0) for k, d in rows]
    last = [(sections[-1] * k, pos[-1] - fwd[-1] * d, -1) for k, d in rows]
    body = pos.copy()
    body[0], body[-1] = pos[0] + fwd[0] * lip, pos[-1] - fwd[-1] * lip
    rings = first + [(sections[i], body[i], i) for i in range(len(t))] + last[::-1]
    points = np.stack([p + s[:, :1] * side[i] + s[:, 1:] * above[i] for s, p, i in rings])
    shape = Shape.grid(points, False, True)
    k = points.shape[1]
    ids = np.arange(k)
    ends = Shape.from_faces(np.concatenate([points[0], points[-1]]), [ids, ids[::-1] + k],
                            np.concatenate([rings[0][0], rings[-1][0][::-1]]))
    return tidy(join(shape, ends))


# --- wheels ------------------------------------------------------------------------------------------

def pulley(r: float, width: float, bore: float, hub=None, holes=0, depth=None, web=None) -> Shape:
    """A V-belt pulley around the Y axis. `r` is where the belt runs, `holes` lighten the web."""
    depth = depth or width * 0.45
    hub, web = hub or bore * 1.9, web or width * 0.3
    rim, inner, h, flank = r + depth * 0.35, r - depth * 0.8, width, width * 0.16
    low, high = h / 2 - web / 2, h / 2 + web / 2
    profile = [(bore, 0), (hub, 0), (hub, low), (inner, low), (inner, 0), (rim, 0), (rim, flank),
               (r - depth * 0.65, h * 0.4), (r - depth * 0.65, h * 0.6), (rim, h - flank), (rim, h), (inner, h),
               (inner, high), (hub, high), (hub, h), (bore, h)]
    shape = lathe(profile, min(width * 0.05, 0.002), closed=True, wobble=0)
    if holes:
        from .arrange import circle_of
        middle = (hub + inner) / 2
        drill = cylinder((inner - hub) * 0.32, h * 2, edge=0, sides=14, wobble=0).move(middle, -h / 2, 0)
        shape.cut(circle_of(drill, holes, loose=0), r=min(width * 0.04, 0.0015))
    return shape


def gear(r: float, width: float, teeth: int, bore: float, tall=None) -> Shape:
    """A toothed wheel around the Y axis. `r` is to the tips."""
    tall = tall or r * 2.2 / teeth * 1.6
    a = (np.arange(teeth * 4).reshape(teeth, 4) * 0 + np.array([0, 0.22, 0.5, 0.72])
         + np.arange(teeth)[:, None]) / teeth * 2 * np.pi
    radius = np.tile([r - tall, r, r, r - tall], teeth)
    outline = np.stack([np.cos(a.ravel()), np.sin(a.ravel())], 1) * radius[:, None]
    return plate(outline, width, [disc(bore)], edge=width * 0.08, wobble=0)

