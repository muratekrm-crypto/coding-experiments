"""Things that hang, sag and squash: cushions, hoses, belts, cables, springs, chains, tyres."""
import numpy as np

from .chance import chance, noise
from .curves import Curve, around, belt_line, hang, rect, rounded, spline, stadium
from .shape import Shape, join, unit, vec
from .solids import lathe, open_ends, plate, tidy, tube


# --- stuffed things -----------------------------------------------------------------------------------

def cushion(w: float, d: float, h: float, piping=0.004, tufts=(0, 0), points=16, seed=None) -> Shape:
    """A stuffed seat lying on y = 0, with a piped seam round its middle and creases that run in from
    the corners. `tufts` (across, along) pulls it in at that many buttons."""
    rng = chance('cushion', w, d, h, seed=seed)
    nx = max(8, int(points * w / max(w, d)))
    nz = max(8, int(points * d / max(w, d)))
    a, b = np.meshgrid(np.linspace(-1, 1, 2 * nx + 1), np.linspace(-1, 1, 2 * nz + 1), indexing='ij')
    # Points crowd towards the seam, where it curves most.
    a, b = np.sin(a * np.pi / 2 * 0.92) / np.sin(np.pi / 2 * 0.92), np.sin(b * np.pi / 2 * 0.92) / np.sin(np.pi / 2 * 0.92)
    # The cover is pulled in along the middle of each side, so the corners stick out.
    x = a * w / 2 * (1 - 0.035 * (1 - b ** 2) * np.abs(a)) * (1 - 0.05 * (a * b) ** 6)
    z = b * d / 2 * (1 - 0.035 * (1 - a ** 2) * np.abs(b)) * (1 - 0.05 * (a * b) ** 6)
    full = ((1 - np.abs(a) ** 3.2) * (1 - np.abs(b) ** 3.2)) ** 0.42
    corner = np.abs(a * b) ** 2
    crease = np.sin((np.abs(a) * w - np.abs(b) * d) / max(w, d) * 38 + rng.uniform(0, 6)) * corner * full * 0.10
    lumps = noise(np.stack([x, 0 * x, z], -1).reshape(-1, 3), max(w, d) * 0.3, int(rng.integers(1 << 30))).reshape(x.shape) * 0.06
    height = (full + crease + lumps * full) * h / 2
    parts = []
    if tufts[0] and tufts[1]:
        for i in range(tufts[0]):
            for j in range(tufts[1]):
                cx, cz = ((i + 0.5) / tufts[0] - 0.5) * w * 0.92, ((j + 0.5) / tufts[1] - 0.5) * d * 0.92
                r = np.hypot(x - cx, z - cz) / (min(w / tufts[0], d / tufts[1]) * 0.42)
                height = height * (1 - 0.62 * np.exp(-r ** 1.4 * 2.2))
                at = np.unravel_index(np.argmin(r), r.shape)
                r0 = h * 0.055
                button = lathe([(r0 * 1.6, -r0), (r0 * 1.5, 0), (r0, r0 * 0.7), (0, r0 * 0.8)], r0 * 0.5, 10, steps=1, wobble=0)
                parts.append(button.move(cx, h / 2 + height[at], cz))
    top = np.stack([x, h / 2 + height, z], -1)
    low = np.stack([x, h / 2 - height * 0.8, z], -1)
    skin = join(Shape.grid(top.transpose(1, 0, 2)), Shape.grid(low))
    skin = tidy(skin, 1e-6).smooth(80)
    border = np.concatenate([top[:, 0], top[-1, 1:], top[-2::-1, -1], top[0, -2:0:-1]])
    if piping:
        parts.append(tube(Curve(border * [1.004, 1, 1.004], True), piping / 2, sides=6, step=max(w, d) / 14))
    return join(skin, *parts)


# --- hoses, belts, cables --------------------------------------------------------------------------------

def hose(curve: Curve, r: float, wall=None, flatten=1.0, kinks=(), ends=0.0, ribs=0.0, sides=None, step=None, seed=None) -> Shape:
    """A rubber hose with open ends. In tight bends it goes flat by itself, `flatten` times as much
    as usual. `kinks` are (place, amount) of old folds. `ends` is the length that sits, a little
    wider, on a pipe. `ribs` is the distance between rings of a corrugated one."""
    rng = chance('hose', curve.length, r, seed=seed)
    wall = wall or r * 0.24
    step = min(step or r * 1.7, ribs / 4 if ribs else 1e9)
    t = curve.stations(step, 9)
    if ribs:
        t = np.linspace(0, 1, int(curve.length / ribs) * 4 + 1)
    _, side, up, _ = curve.frames(t)
    k = sides or max(12, around(r))
    a = np.arange(k) / k * 2 * np.pi
    round_ = np.stack([np.cos(a), np.sin(a)], 1)
    # Which way it bends, and how hard, in the plane of each cross-section.
    e = min(0.02, r / curve.length)
    pull = (curve.tangent(np.clip(t + e, 0, 1)) - curve.tangent(np.clip(t - e, 0, 1))) / (2 * e * curve.length)
    bend = np.stack([(pull * side).sum(1), (pull * up).sum(1)], 1)
    hard = np.linalg.norm(bend, axis=1)
    flat = np.clip((hard * r - 0.12) * 0.6, 0, 0.3) * flatten
    for place, amount in kinks:
        flat = np.maximum(flat, amount * np.exp(-((t - place) * curve.length / (r * 1.1)) ** 2))
    steady = unit(bend + [1e-6, 0])
    sections = np.empty((len(t), k, 2))
    lumps = noise(np.stack([t * curve.length, 0 * t, 0 * t], 1), r * 6, int(rng.integers(1 << 30))) * 0.02
    for i in range(len(t)):
        x, y = steady[i], np.array([-steady[i][1], steady[i][0]])
        in_, out = round_ @ x, round_ @ y
        f = min(flat[i], 0.8)
        q = np.outer(in_ * (1 - f), x) + np.outer(out * (1 + f * 0.45), y)
        sections[i] = q * r * (1 + lumps[i])
    along = t * curve.length
    grow = np.ones(len(t))
    if ends:
        for d in (along, curve.length - along):
            grow += 0.07 * (1 / (1 + np.exp((d - ends) / (r * 0.12))))
    if ribs:
        grow *= 1 + 0.09 * np.cos(np.arange(len(t)) * np.pi / 2) * np.clip(np.minimum(along, curve.length - along) / (r * 1.5) - 0.8, 0, 1)
    sections *= grow[:, None, None]
    return open_ends(sections, curve, t, wall).smooth(70 if ribs else 55).material('rubber', 'hose')


def belt_section(width=0.012, thick=0.009, kind='v') -> np.ndarray:
    """The cut through a belt, its back up: 'v', 'flat' or 'poly' with ribs."""
    if kind == 'flat':
        return rounded([(-width / 2, -thick / 2), (width / 2, -thick / 2), (width / 2, thick / 2), (-width / 2, thick / 2)], thick * 0.25)
    if kind == 'poly':
        ribs = max(3, int(width / 0.0035))
        x = np.linspace(width / 2, -width / 2, ribs * 2 + 1)
        teeth = [(q, thick / 2 - thick * (0.45 if i % 2 == 0 else 1)) for i, q in enumerate(x)]
        return np.array([(-width / 2, thick / 2), *teeth[::-1], (width / 2, thick / 2)])
    low = width * 0.56
    return rounded([(-low / 2, -thick / 2), (low / 2, -thick / 2), (width / 2, thick * 0.28), (width / 2, thick / 2),
                    (-width / 2, thick / 2), (-width / 2, thick * 0.28)], [thick * 0.1] * 2 + [0] + [thick * 0.14] * 2 + [0])


def belt(curve: Curve, width=0.012, thick=0.009, kind='v', cogs=0.0, inside=None, step=None) -> Shape:
    """A fan belt along a closed curve, its narrow side to the middle of the loop. `cogs` is the
    distance between notches cut into the inside. `inside` is an axis the loop goes round, if it
    isn't the one it seems to go round."""
    p = curve.at(np.linspace(0, 1, 60, endpoint=False))
    axis = unit(np.cross(p - p.mean(0), np.roll(p, -1, 0) - p.mean(0)).sum(0)) if inside is None else vec(inside)
    outline = belt_section(width, thick, kind)
    if cogs:
        count = max(8, int(curve.length / cogs))
        t = np.arange(count * 4) / (count * 4)
    else:
        t = curve.stations(step or curve.length / 24, 11)
    pos, _, _, fwd = curve.frames(t)
    out = unit(np.cross(fwd, axis))          # away from the middle of the loop
    side = np.cross(fwd, out)
    sections = np.repeat(outline[None], len(t), 0)
    if cogs:
        notch = np.isin(np.arange(len(t)) % 4, (0, 1))
        deep = sections[..., 1] < 0
        sections[..., 1] = np.where(deep & notch[:, None], sections[..., 1] * 0.25, sections[..., 1])
    points = np.stack([p + s[:, :1] * sd + s[:, 1:] * o for s, p, sd, o in zip(sections, pos, side, out)])
    return Shape.grid(points, True, True).smooth(40).material('rubber', 'belt')


def belt_on(pulleys, width=0.012, thick=0.009, slack=0.0, **kw) -> Shape:
    """A belt round pulleys (x, y, r) as seen from +Z, in the plane z = 0."""
    return belt(belt_line(pulleys, slack), width, thick, **kw)


def cable(points, r=0.002, sag=0.0, wobble=None, sides=None, seed=None) -> Shape:
    """A wire through points. Between two points only, `sag` lets it hang; otherwise give more points."""
    line = hang(*points, sag) if len(points) == 2 and sag else points if isinstance(points, Curve) else spline(points)
    if wobble != 0:
        line.wobble(wobble or min(line.length * 0.006, r * 2), seed=seed)
    return tube(line, r, sides=sides or max(5, min(8, around(r)))).material('rubber', 'black')


def loom(curve: Curve, colours, r=0.0012, twist=1.5, ties=0.05, seed=None) -> Shape:
    """A bundle of coloured wires, wound a little round each other and taped here and there."""
    rng = chance('loom', curve.length, len(colours), seed=seed)
    count = len(colours)
    big = r * (1.05 if count == 1 else 1 / np.sin(np.pi / max(count, 2)) if count < 6 else 2.2)
    t = np.linspace(0, 1, max(12, int(curve.length / 0.008)))
    pos, side, up, _ = curve.frames(t)
    parts = []
    for i, colour in enumerate(colours):
        a = i / count * 2 * np.pi + t * twist * curve.length * 20 + noise(np.stack([t * curve.length, 0 * t + i, 0 * t], 1), 0.05, 3) * 0.6
        reach = big if count < 7 or i else 0.0
        parts.append(tube(Curve(pos + (side * np.cos(a)[:, None] + up * np.sin(a)[:, None]) * reach), r, sides=6).material('rubber', colour))
    for i in range(int(curve.length / ties) if ties else 0):
        at = (i + 0.5 + rng.uniform(-0.25, 0.25)) * ties / curve.length
        if at < 0.98:
            half = rng.uniform(0.003, 0.006) / curve.length
            parts.append(tube(curve.part(max(0, at - half), min(1, at + half)), big + r * 1.25, sides=10).material('rubber', 'black', 0.3))
    return join(parts)


def spring(r: float, height: float, turns: float, wire: float, ground=True, sides=8) -> Shape:
    """A coil spring standing on y = 0. The last turns lie close, as on real ones."""
    a = np.linspace(0, turns * 2 * np.pi, int(turns * 18) + 1)
    s = a / a[-1]
    if ground and turns > 2.5:
        close = 0.9 / turns
        rise = np.interp(s, [0, close, 1 - close, 1], [0, wire * 2.1, height - wire * 4.1, height - wire * 2])
    else:
        rise = s * (height - 2 * wire)
    points = np.stack([np.cos(a) * r, rise + wire, -np.sin(a) * r], 1)
    return tube(Curve(points), wire, sides=sides, angle=22).material('steel', 'steel')


def chain(curve: Curve, link=0.018, wire=0.0022, seed=None) -> Shape:
    """Welded links along a curve, every other one on edge, each hanging in the next."""
    rng = chance('chain', curve.length, link, seed=seed)
    pitch = link - 2 * wire * 1.05
    count = max(2, int(curve.length / pitch))
    outline = stadium(link - wire, link * 0.62 - wire)
    one = tube(Curve(np.column_stack([outline[:, 1], outline[:, 0], 0 * outline[:, 0]]), True), wire / 2, sides=6, angle=40)
    links = [curve.place(one.copy().turn(z=rng.uniform(-4, 4)), (i + 0.5) / count, 90 * (i % 2) + rng.uniform(-9, 9)) for i in range(count)]
    return join(links).material('steel', 'zinc')


def tyre(r: float, width: float, rim: float, tread=24) -> Shape:
    """Lies round the Y axis. `tread` is how many blocks go round. To give it weight, stand it up and
    `press` it: `tyre(…).turn(z=90).stand(-.008).press(0)`."""
    h = width
    wall = r - rim
    profile = [(rim, h * 0.14), (rim + wall * 0.12, h * 0.06), (rim + wall * 0.45, -h * 0.02), (r - wall * 0.2, h * 0.05),
               (r - wall * 0.05, h * 0.14), (r, h * 0.3), (r + wall * 0.02, h * 0.5), (r, h * 0.7), (r - wall * 0.05, h * 0.86),
               (r - wall * 0.2, h * 0.95), (rim + wall * 0.45, h * 1.02), (rim + wall * 0.12, h * 0.94), (rim, h * 0.86)]
    body = lathe(profile, wall * 0.08, max(32, around(r)), steps=1, wobble=0)
    parts = [body]
    if tread:
        size = 2 * np.pi * r / tread
        for lane, (y, turn, w) in enumerate(((0.25, 14, 0.2), (0.5, 0, 0.22), (0.75, -14, 0.2))):
            block = plate(rect(size * 0.72, h * w, size * 0.05), wall * 0.08, edge=wall * 0.02, back=False, wobble=0).aim('x').turn(x=turn)
            for i in range(tread):
                parts.append(block.copy().move(r - wall * (0.03 if lane == 1 else 0.055), h * y, 0).turn(y=360 / tread * (i + 0.5 * (lane % 2))))
    return join(parts).material('rubber', 'rubber')

