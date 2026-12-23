"""Things that hold other things. Sizes are the real ones (0.008 is M8); heads, clips and threads
come out a third too big, as design section 12 asks.

Everything here points along +Y: a bolt's seat is at the origin, its head above, its shaft below.
So `bolt(.008, .02).aim('x').move(p)` screws into a wall whose outside looks towards +X.
"""
import numpy as np

from .arrange import circle_of
from .chance import chance
from .curves import Curve, circle, disc, path, rect, rounded
from .shape import Shape, join, unit
from .solids import box, cylinder, lathe, pipe, plate, ring, skin_along, sweep, tidy, tube

BIG = 1.33


def _hex(flats: float) -> np.ndarray:
    """A six-sided outline with rubbed corners. `flats` is the size of the spanner."""
    a = np.radians(np.arange(6) * 60)
    r = flats / np.sqrt(3)
    return rounded(np.stack([np.cos(a), np.sin(a)], 1) * r, flats * 0.07, 1)


def _flank(outline: np.ndarray, tall: float, both=False) -> np.ndarray:
    """Straight sides whose top (and bottom) is turned off to a cone: outline points × rows × 3."""
    reach = np.linalg.norm(outline, axis=1)
    far, near = reach.max(), reach.min()
    # The turning tool takes off the corners, so there the cone starts lower than on the flats.
    drop = tall * 0.06 + (reach - near) / (far - near) * (far - near) * 0.5
    rows = [(1.0, tall - drop), (0.975, tall - tall * 0.05), (0.85, np.full(len(outline), tall))]
    if both:
        rows = [(k, tall - y) for k, y in rows[::-1]] + rows
    else:
        rows = [(1.0, np.zeros(len(outline)))] + rows
    return np.stack([np.stack([outline[:, 0] * k, y * np.ones(len(outline)), -outline[:, 1] * k], 1) for k, y in rows], 1)


def _head(outline: np.ndarray, tall: float) -> Shape:
    points = _flank(outline, tall)
    round_ = np.arange(len(outline))
    ends = [Shape.from_faces(points[:, -1], [round_]), Shape.from_faces(points[:, 0], [round_[::-1]])]
    return tidy(join(Shape.grid(points, True, False), *ends)).project(seed=1)


def thread(r: float, length: float, pitch=None, sides=10, start=0.0) -> Shape:
    """A real spiral thread, coarse enough to see, from y = `start` downwards."""
    pitch = pitch or r * 0.5
    rows = max(2, int(round(length / pitch * 2)))
    a = np.arange(sides + 1) / sides * 2 * np.pi
    y = np.arange(rows + 1)[:, None] * pitch / 2 + a / (2 * np.pi) * pitch
    radius = np.where(np.arange(rows + 1)[:, None] % 2, r, r * 0.84) * np.ones(sides + 1)
    y = np.clip(y - pitch / 2, 0, length)
    radius = np.where(y >= length - 1e-9, r * 0.78, radius)
    points = np.stack([np.cos(a) * radius, start - y, np.sin(a) * radius], -1)
    shape = Shape.grid(points[:, ::-1])
    end = Shape.from_faces(points[-1, :-1], [np.arange(sides)], points[-1, :-1][:, [0, 2]])
    return tidy(join(shape, end)).smooth(70)


def bolt(size=0.008, length=0.02, head='hex', washer=True, threaded=0.6, colour='steel', seed=None) -> Shape:
    """head: 'hex', 'slot', 'cross', 'dome' (slotted, round), 'allen' or 'wing'. No `length`, no shaft:
    for bolts that never come out."""
    rng = chance('bolt', size, length, head, seed=seed)
    r, flats = size / 2, size * 1.6 * BIG
    tall = size * 0.66 * BIG
    if head == 'hex':
        top = _head(_hex(flats), tall)
        # A pressed flange, off centre by a hair, makes it a car bolt and not a drawing of one.
        top = join(top.move(0, size * 0.12, 0),
                   lathe([(0, 0), (flats * 0.66, 0), (flats * 0.64, size * 0.13), (flats * 0.45, size * 0.2)],
                         size * 0.03, 16, steps=1, wobble=0)) if washer else top
    elif head == 'allen':
        top = cylinder(size * 0.75 * BIG, size * BIG * 0.9, size * 0.1, 16, wobble=0)
        top.cut(plate(_hex(size * 0.85 * BIG), size, edge=0, wobble=0).move(0, size * 0.6, 0), r=size * 0.03)
    elif head in ('slot', 'cross', 'dome'):
        wide = size * BIG * 0.95
        profile = ([(0, 0), (wide, 0), (wide * 0.97, size * 0.2), (wide * 0.7, size * 0.52), (0, size * 0.62)] if head == 'dome'
                   else [(0, 0), (wide, 0), (wide, size * 0.5), (0, size * 0.58)])
        top = lathe(profile, size * 0.12, 16, wobble=0)
        blade = box(wide * 3, size, size * 0.27, r=0, wobble=0).move(0, size * 0.3, 0)
        if head == 'cross':
            blade = box(wide * 1.25, size, size * 0.27, r=0, wobble=0)
            blade.fuse(blade.copy().turn(y=90)).move(0, size * 0.25, 0)
        top.cut(blade.turn(y=rng.uniform(0, 180)), r=size * 0.03)
    elif head == 'wing':
        wing = plate(rounded([(0, 0), (size * 1.1, size * 0.2), (size * 2.3, size * 1.5), (size * 1.9, size * 2.1),
                              (size * 0.9, size * 1.2), (0, size * 1.1)], size * 0.3), size * 0.4, wobble=0).turn(x=90)
        top = join(cylinder(size, size, size * 0.15, 14, wobble=0), *[
            wing.copy().move(size * 0.05, 0, -size * 0.2).turn(y=a) for a in (3, 183)])
    else:
        raise ValueError(f"no bolt head '{head}': hex, slot, cross, dome, allen or wing")
    parts = [top.turn(y=rng.uniform(0, 360))]
    if length > 0:
        plain = length * (1 - threaded)
        parts.append(lathe([(r * 0.95, -plain), (r * 0.95, 0.0)], sides=10, wobble=0))
        parts.append(thread(r, length - plain, start=-plain).turn(y=rng.uniform(0, 360)))
    return join(parts).material('steel', colour)


def nut(size=0.008, washer=False, colour='steel', seed=None) -> Shape:
    """Lies on y = 0. You can look through it, and there's thread in the hole."""
    rng = chance('nut', size, seed=seed)
    tall = size * 0.8 * BIG
    outline = _hex(size * 1.6 * BIG)
    a = np.arctan2(outline[:, 1], outline[:, 0])
    r, turns = size / 2 * 1.02, 6
    bore = [(r * 1.2, tall)] + [(r * (0.86 if i % 2 else 1.0), tall * (0.92 - 0.84 * i / turns)) for i in range(turns + 1)] + [(r * 1.2, 0.0)]
    inside = np.stack([np.stack([np.cos(a) * q, np.full(len(a), y), -np.sin(a) * q], 1) for q, y in bore], 1)
    points = np.concatenate([_flank(outline, tall, True), inside], 1)
    shape = tidy(Shape.grid(points, True, True)).project(seed=1)
    if washer:
        shape = join(shape.move(0, size * 0.2, 0), washer_of(size, colour=colour))
    return shape.turn(y=rng.uniform(0, 360)).material('steel', colour)


def washer_of(size=0.008, wide=2.1, spring=False, colour='zinc') -> Shape:
    """A flat washer for a bolt of this size, or a split spring washer."""
    r = size * wide / 2 * BIG
    if not spring:
        return pipe(r, size * 0.2, r - size * 0.56, sides=20, steps=1, wobble=0).material('steel', colour)
    split = circle((r + size * 0.55) / 2, 8, 352)
    split.p[:, 1] = np.linspace(0, size * 0.22, len(split.p))
    return sweep(rect(r - size * 0.55, size * 0.24, size * 0.03), split, up='y').stand().material('steel', colour)


def rivet(r=0.004, colour='aluminium') -> Shape:
    return lathe([(0, 0), (r * BIG, 0), (r * BIG * 0.86, r * 0.55), (0, r * 0.8)], r * 0.3, 12, steps=1, wobble=0).material('steel', colour)


def hose_clip(r: float, width=0.009, colour='zinc', screw=True, seed=None) -> Shape:
    """A worm-drive clip round a hose of radius `r` that runs along Y. The screw sits towards +X."""
    rng = chance('clip', r, width, seed=seed)
    width *= BIG
    thick = 0.0011
    out = r + thick / 2
    # The band overlaps itself: it starts under the housing and its tail sticks out a little.
    a = np.radians(np.linspace(-14, 382, 27))
    radius = out + np.interp(a, [a[0], a[0] + 0.6, a[-1] - 0.8, a[-1]], [0, 0, thick * 1.2, thick * 1.2 + r * 0.06])
    band = Curve(np.stack([np.cos(a) * radius, 0 * a, -np.sin(a) * radius], 1))
    strip = sweep(rect(thick, width, 0), band, up='y', edge=thick * 0.3, angle=16)
    parts = [strip]
    if screw:
        h = width * 0.62
        house = box(h * 1.05, width * 1.12, h * 2.1, r=h * 0.2, steps=2, wobble=0).centre().move(out + h * 0.52, 0, 0)
        worm = bolt(h * 0.72, 0, 'slot', washer=False).aim('z').move(out + h * 0.62, 0, h * 1.02)
        shaft = cylinder(h * 0.34, h * 0.5, sides=10, wobble=0).aim('-z').move(out + h * 0.62, 0, -h * 1.0)
        # Slots pressed into the band.
        slots = [box(thick * 1.2, width * 0.55, 0.0011, r=0, wobble=0).centre().move(out + thick * 0.35, 0, 0)
                 .turn(y=np.degrees(q)) for q in np.arange(0.5, 2.4, 0.0032 / max(r, 0.008))]
        parts += [house, worm, shaft]
        dark = join(slots).material('steel', 'iron') if slots else None
        shape = join(parts).material('steel', colour)
        shape = join(shape, dark) if dark else shape
    else:  # a sprung wire clip with two ears
        shape = join(parts).material('steel', colour)
        ear = box(0.007, width * 0.5, 0.0016, wobble=0).centre()
        shape = join(shape, *[ear.copy().move(out + 0.0035, 0, s * 0.004).turn(y=s * 6).material('steel', colour) for s in (1, -1)])
    return shape.turn(z=rng.uniform(-2.5, 2.5))


def weld(curve: Curve, width=0.006, colour='steel', seed=None) -> Shape:
    """A hand-laid bead: overlapping scales, never quite even."""
    rng = chance('weld', width, curve.length, seed=seed)
    count = max(3, int(curve.length / (width * 0.42)))
    t = (np.arange(count * 3 + 1) / (count * 3))
    swell = 1 + 0.16 * np.where(np.arange(len(t)) % 3 == 0, -1, np.where(np.arange(len(t)) % 3 == 1, 1, 0.35))
    swell = swell * (1 + rng.normal(0, 0.05, len(t)))
    ends = np.clip(np.minimum(t, 1 - t) * count / 1.2, 0.35, 1)
    pos, side, above, fwd = curve.frames(t)
    half = np.stack([np.cos(np.arange(8) / 8 * 2 * np.pi), np.sin(np.arange(8) / 8 * 2 * np.pi)], 1) * width / 2
    sections = half[None] * (swell * ends)[:, None, None]
    return skin_along(sections, pos, side, above, fwd, curve.closed).smooth(80).material('cast', colour)


def seam(curve: Curve, normal='y', stitch=0.007, gap=0.004, thick=0.0016, material=('weave', 'wool_cream'), seed=None) -> Shape:
    """Big hand stitches along a line that lies on something whose outside looks to `normal`."""
    from .shape import direction
    rng = chance('seam', curve.length, stitch, seed=seed)
    n = direction(normal)
    count = max(1, int(curve.length / (stitch + gap)))
    out = []
    for i in range(count):
        t = (i + 0.5 + rng.normal(0, 0.05)) / count
        half = stitch / curve.length / 2 * rng.uniform(0.85, 1.1)
        a, b = curve.at(np.clip(t - half, 0, 1)), curve.at(np.clip(t + half, 0, 1))
        side = np.cross(unit(b - a), n) * rng.normal(0, thick * 0.35)
        lift = n * thick * 0.55
        line = path([a - lift, a + lift + (b - a) * 0.18 + side, b + lift - (b - a) * 0.18 - side, b - lift], thick * 1.2)
        out.append(tube(line, thick / 2, sides=6, angle=30))
    return join(out).material(*material)


def hinge(length=0.06, wide=0.018, r=0.004, open=0.0, colour='steel') -> Shape:
    """Two leaves round a pin that lies along X. One leaf lies towards +Z, the other towards -Z and
    lifted by `open` degrees."""
    leaf = plate(rect(length, wide, wide * 0.2), 0.0022, [disc(0.0028, 10, (x * length * 0.3, 0)) for x in (-1, 1)], wobble=0)
    leaf = join(leaf, *[rivet(0.0028).move(x * length * 0.3, 0.0018, 0) for x in (-1, 1)]).move(0, r - 0.0011, wide / 2 + r * 0.6)
    knuckles = 5
    each = length / knuckles
    barrel = [cylinder(r, each * 0.94, r * 0.25, 12, wobble=0).aim('x').move(-length / 2 + each * i, r, 0) for i in range(knuckles)]
    pin = join(*[cylinder(r * 0.8, r * 0.7, r * 0.3, 10, wobble=0).aim(d).move(s * length / 2, r, 0) for d, s in (('x', 1), ('-x', -1))])
    other = leaf.copy().turn(y=180).turn(x=open, at=(0, r, 0))
    return join(leaf, other, pin, *barrel).material('steel', colour)


def split_pin(r=0.0015, wide=0.012, colour='zinc') -> Shape:
    """A cotter through a hole along Z, its legs bent round."""
    leg = path([(0, 0, wide), (r, 0, 0), (r, 0, -wide), (wide * 0.6, 0, -wide * 1.35)], r * 2)
    eye = ring(r * 2.4, r * 1.6, 12, wobble=0).move(0, -r * 0.8, wide + r * 1.6)
    return join(tube(leg, r, sides=6), tube(leg.copy().flip('x'), r, sides=6), eye).material('steel', colour)


def studs(shape: Shape, places, aim='y') -> Shape:
    """The same fastener at many places, each turned its own way."""
    rng = chance('studs', len(places))
    return join([shape.copy().turn(y=rng.uniform(0, 360)).aim(aim).move(p) for p in places])


def bolt_circle(r: float, count: int, size=0.008, **kw) -> Shape:
    """Bolts standing in a ring round the Y axis, heads up."""
    return circle_of(lambda i: bolt(size, **kw).move(r, 0, 0), count, loose=0.02)

