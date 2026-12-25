"""The outside of the tow truck: a small lorry of 1953 with a nose, by a maker who put horns on it and
closed three years later. MANDA is a water buffalo, and that is how it drives.

The origin lies on the ground between the axles, the nose points to -z. Everything is as heavy at the front
as it is tired at the back.
"""
import numpy as np

from lib import *
from lib.chance import noise
from lib.lean import brick, cut_out, face, ink, peg, showing, wire
from lib.shape import vec

FRONT, REAR = -1.36, 1.24               # axles
TRACK, R = 0.70, 0.415                  # half the way between the wheels, and how big they are
ORANGE, DONOR, CREAM = ('enamel', 'orange', -0.35), ('enamel', 'blue_pale', -0.4), ('enamel', 'cream', -0.3)
RUST, IRON, CHROME = ('rust', 'rust'), ('steel', 'iron', -0.2), ('chrome', 'chrome', -0.3)
FLOOR, SILL = 0.60, 0.66
COWL = -0.62


def rusty(shape: Shape, seed: int, much=0.0, low=0.5) -> Shape:
    """The paint goes from below, where the road throws stones, and hardly ever on the roof."""
    shape.slice('y', [0.62, 0.78, 0.88])
    return shape.paint('bare', lambda p, n: np.clip(0.9 * noise(p, 0.2, seed + 1, 2) + 0.85 * np.exp(-np.clip(p[:, 1] - low, 0, 9) / 0.16) - 0.28 - 0.25 * (p[:, 1] - 0.6) + much, 0, 0.95)).paint('dirt', lambda p, n: np.clip(0.25 + 0.75 * np.exp(-np.clip(p[:, 1] - 0.35, 0, 9) / 0.28), 0, 0.9))


def shell(g: np.ndarray, keep: np.ndarray, thick: float, middle) -> Shape:
    """A closed ring of tin over the rows of `g`, without the cells where `keep` is False: outside, inside
    `thick` deeper towards `middle`, and a rim round every hole."""
    rows, columns = keep.shape
    inner = g - _out(g, middle) * thick
    points = np.concatenate([g.reshape(-1, 3), inner.reshape(-1, 3)])
    at = lambda i, j, k: i * columns + j % columns + k * g.shape[0] * columns
    outer, rims = [], []
    for i in range(rows):
        for j in range(columns):
            if not keep[i, j]:
                continue
            outer.append([at(i, j, 0), at(i, j + 1, 0), at(i + 1, j + 1, 0), at(i + 1, j, 0)])
            for (di, dj), (a, b) in {(-1, 0): ((i, j), (i, j + 1)), (1, 0): ((i + 1, j + 1), (i + 1, j)), (0, -1): ((i + 1, j), (i, j)), (0, 1): ((i, j + 1), (i + 1, j + 1))}.items():
                u, v = i + di, (j + dj) % columns
                if not (0 <= u < rows) or not keep[u, v]:
                    rims.append([at(*b, 0), at(*a, 0), at(*a, 1), at(*b, 1)])
    s = Shape.from_faces(points, outer)
    if (s.face_vectors() * (s.face_centres() - middle)).sum() < 0:
        outer = [q[::-1] for q in outer]
        rims = [q[::-1] for q in rims]
    n = len(points) // 2
    faces = outer + [[c + n for c in q[::-1]] for q in outer] + rims
    used, corners = np.unique(np.concatenate(faces), return_inverse=True)
    return Shape(points[used], np.array([4] * len(faces)), corners.reshape(-1)).smooth(38).project(seed=1)


def _out(g: np.ndarray, middle) -> np.ndarray:
    d = g - np.asarray(middle, float)
    d = d * [1.0, 0.35, 1.0]
    return d / np.maximum(np.linalg.norm(d, axis=2), 1e-6)[..., None]


# --- cab --------------------------------------------------------------------------------------------------------

# Height, front, back, half the width, and how round the corners are.
_RINGS = [(0.56, -0.60, 0.60, 0.74, 0.10), (0.70, -0.63, 0.62, 0.79, 0.12), (0.95, -0.64, 0.63, 0.815, 0.13), (1.20, -0.63, 0.62, 0.80, 0.14), (1.27, -0.60, 0.61, 0.775, 0.15),
          (1.74, -0.43, 0.55, 0.70, 0.17), (1.84, -0.40, 0.53, 0.685, 0.18), (1.94, -0.36, 0.48, 0.64, 0.19), (2.01, -0.24, 0.36, 0.50, 0.19), (2.04, -0.05, 0.14, 0.20, 0.12)]
WAIST, HEAD = 4, 5                      # rows between which one looks out


def _ring(y, front, back, half, r) -> np.ndarray:
    """Points round the cab, from the middle of its front to its left and once round. Column by column they
    are the same places at every height: that is what doors and windows are cut along."""
    q = [(0.0, front - 0.045), (-half * 0.44, front - 0.022), (-(half - r) * 1.0, front + 0.012)]
    a = np.radians([25, 55, 90])
    q += [(-(half - r) - np.sin(t) * r, front + 0.012 + (1 - np.cos(t)) * r * 1.1) for t in a]
    z0, z1 = front + 0.012 + r * 1.1, back - r
    q += [(-half - 0.008, z0 + (z1 - z0) * k) for k in (0.10, 0.45, 0.80, 0.92)]
    q += [(-(half - r) - np.cos(t) * r, back - r + np.sin(t) * r) for t in np.radians([0, 35, 65])]
    q += [(-half * 0.60, back), (0.0, back + 0.012)]
    left = np.array(q)
    ring = np.concatenate([left, left[-2:0:-1] * [-1, 1]])
    return np.column_stack([ring[:, 0], np.full(len(ring), y), ring[:, 1]])


def cab() -> tuple[Shape, Shape, Shape, Shape, Shape]:
    """Body, left door, right door, panes, panes of the doors."""
    g = np.stack([_ring(*r) for r in _RINGS])
    columns = g.shape[1]                 # the middle of the back is number 14
    front, door_, back = (0, 1), (5, 6, 7, 8), (13,)
    rows = len(_RINGS) - 1
    mirror = lambda c: columns - 1 - c
    body = np.ones((rows, columns), bool)
    for c in (*front, *back):
        body[WAIST, [c, mirror(c)]] = False
    doors = []
    for left in (True, False):
        cols = [c if left else mirror(c) for c in door_]
        d = np.zeros_like(body)
        d[0:6, cols] = True
        body[0:6, cols] = False
        d[WAIST, cols[1:3]] = False
        doors.append(d)
    middle = (0, 1.25, 0.05)
    shape = shell(g, body, 0.03, middle)
    top = Shape.from_faces(g[-1], [np.arange(columns)])
    shape = join(shape, showing(top, (0, 1, 0)).project(seed=2), showing(top.copy(), (0, -1, 0)).move(0, -0.03, 0))
    leaves = [shell(g * [1.004, 1, 1], d, 0.045, middle) for d in doors]
    glass, own = [], []
    pane = lambda i, js: showing(Shape.grid(np.stack([g[i, js], g[i + 1, js]]) - _out(g, middle)[i:i + 2][:, js] * 0.015), (np.stack([g[i, js], g[i + 1, js]]) - middle).mean((0, 1)))
    glass += [pane(WAIST, [0, 1, 2]), pane(WAIST, [0, columns - 1, columns - 2]), pane(WAIST, [13, 14, 15])]
    own = [pane(WAIST, [6, 7, 8]), pane(WAIST, [columns - 6, columns - 7, columns - 8])]
    return shape, *leaves, join(*glass), own


# --- nose -------------------------------------------------------------------------------------------------------

_NOSE = [(COWL + 0.02, 0.60, 1.235, 0.0), (-0.95, 0.555, 1.225, 0.0), (-1.30, 0.50, 1.20, 0.0), (-1.62, 0.445, 1.165, 0.0), (-1.84, 0.39, 1.12, 0.01), (-1.95, 0.335, 1.06, 0.03), (-1.995, 0.25, 0.975, 0.07)]


def _hood(z, half, top, lift, n=13) -> np.ndarray:
    a = np.linspace(0, np.pi, n)
    x = -np.sign(np.cos(a)) * np.abs(np.cos(a)) ** 0.62 * half
    y = 0.66 + lift + (top - 0.66 - lift) * np.sin(a) ** 0.55
    y += 0.022 * np.exp(-(x / 0.05) ** 2)       # a ridge along the middle
    return np.column_stack([x, y, np.full(n, z)])


def nose() -> Shape:
    g = np.stack([_hood(*r) for r in _NOSE])
    skin_ = showing(Shape.grid(g), (0, 1, 0)).smooth(60)
    front = showing(Shape.from_faces(g[-1], [np.arange(g.shape[1])]), (0, 0, -1))
    return join(skin_, front).project(seed=3)


def over_the_shoulder(z: float, up: float, side: int) -> tuple[np.ndarray, np.ndarray]:
    """A place on the tin and which way it faces there: `up` metres above the edge of the wing, measured
    along the sheet as it bends inwards. Goes by the facets, or half of every letter would lie under them."""
    rows = np.array([r[0] for r in _NOSE])
    k = int(np.clip(np.searchsorted(-rows, -z) - 1, 0, len(rows) - 2))
    t = (z - rows[k]) / (rows[k + 1] - rows[k])
    line = (_hood(*_NOSE[k]) * (1 - t) + _hood(*_NOSE[k + 1]) * t)[:7, :2] * [-side, 1]
    edge = 1.07 - 0.13 * (z + 1.42)
    long = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(line, axis=0), axis=1))])
    at = np.interp(edge, line[:, 1], long) + up
    i = int(np.clip(np.searchsorted(long, at), 1, 6))
    along = (line[i] - line[i - 1]) / (long[i] - long[i - 1])
    out = np.array([along[1], -along[0]]) * side
    return np.array([np.interp(at, long, line[:, 0]), np.interp(at, long, line[:, 1]), z]), np.array([*out, 0.0])


def name_on_bonnet(side: int) -> Shape:
    """MÜJDE is glad tidings. Nobody in this street has ever been glad to see it come."""
    def onto(p, out):
        # The right side is read from front to back, the left one from back to front.
        q = [over_the_shoulder(-1.10 - side * x, 0.115 - y, side) for x, _, y in p]
        return np.array([at + way * out for at, way in q])
    parts = []
    for look, out, off in ((('paint', 'oil_black', -0.4), 0.004, 0.011), (('paint', 'cream', -0.1), 0.0085, 0.0)):
        w = ink('MÜJDE', 0.20, 'slab', fine=0.3)
        w.scale(0.72 / w.size[0], 1, 1).dense(0.07).move(off, 0, off)
        parts.append(showing(w.warp(lambda p, out=out: onto(p, out)), (side, 0.6, 0)).material(*look))
    return join(*parts)


# --- wings ------------------------------------------------------------------------------------------------------

def wing(side: int) -> Shape:
    """One pressing from the headlamp to the running board."""
    line = spline([(0, 0.50, -1.925), (0, 0.76, -1.94), (0, 0.98, -1.76), (0, 1.055, -1.42), (0, 0.985, -1.08), (0, 0.78, -0.84), (0, 0.56, -0.66), (0, 0.475, -0.42)])
    t = np.linspace(0, 1, 17)
    p, d = line.at(t), line.tangent(t)
    up = np.column_stack([0 * t, -d[:, 2], d[:, 1]])
    up = up * np.sign((up @ [0, 1, -0.3]))[:, None]
    s = np.array([0.0, 0.1, 0.32, 0.55, 0.76, 0.92, 1.0, 1.0])
    drop = np.array([0.03, 0.005, 0.0, 0.006, 0.028, 0.075, 0.13, 0.20])
    inner, outer = 0.36, np.interp(t, [0, 0.12, 0.5, 0.8, 1], [0.80, 0.885, 0.93, 0.90, 0.85])
    g = np.stack([np.stack([side * (inner + (o - inner) * s), y - drop * u[1] * k, z - drop * u[2] * k], 1) for (_, y, z), u, o, k in zip(p, up, outer, np.interp(t, [0, 0.15, 0.6, 1], [0.8, 1.0, 1.0, 0.45]))])
    top = showing(Shape.grid(g), (0, 1, 0)).smooth(60)
    under = showing(Shape.grid(g - up[:, None] * 0.012), (0, -1, 0)).smooth(60)
    return join(top, under.material('rust', 'soot')).project(seed=4 + side)


def lamp(side: int) -> tuple[Shape, Shape]:
    """A headlamp in its bowl, with an eyelid of tin that came down over the years. The left one is more awake."""
    at = vec(side * 0.60, 1.045, -1.815)
    bowl = lathe([(0, 0.0), (0.07, 0.02), (0.125, 0.10), (0.142, 0.18), (0.153, 0.205), (0.150, 0.222), (0.134, 0.216)], sides=16, wobble=0).smooth(50)
    bowl.material(*ORANGE).material(*CHROME, where=lambda p, n: p[:, 1] > 0.18)
    bowl.aim('-z', 'y').move(0, 0, 0.17)
    lens = lathe([(0.135, 0.0), (0.12, 0.022), (0.07, 0.042), (0, 0.05)], sides=16, wobble=0).smooth(80).aim('-z', 'y').move(0, 0, -0.04)
    awake, tilt = (0.42, 10) if side < 0 else (0.16, -13)       # how far up it looks, and which way it droops
    u, v = np.linspace(0, np.pi, 11), np.linspace(0, 1, 5)
    r = 0.160
    q = []
    for k in v:                         # from the rim above down to its lower edge, round the front of the glass
        edge = awake * r + 0.012 * np.sin(u)
        y = np.sin(u) * r * (1 - k) + np.minimum(edge, np.sin(u) * r * 0.88) * k
        x = -np.cos(u) * r
        flat = np.clip(1 - (x ** 2 + y ** 2) / r ** 2, 0, 1)
        q.append(np.column_stack([x, y, -0.052 - 0.062 * np.sqrt(flat)]))
    lid = showing(Shape.grid(np.stack(q)), (0, 0, -1)).smooth(70)
    lid = join(lid, showing(lid.copy(), (0, 0, 1)).move(0, 0, 0.005)).turn(z=tilt).material(*ORANGE)
    stalk = peg((0, -0.19, 0.08), (0, -0.09, 0.07), 0.045, 8).material(*ORANGE)
    return join(bowl, lid, stalk).project(seed=2).move(at), lens.move(at)


def grille() -> Shape:
    """A mouth that has eaten stones: seven bars once, five now, and none of them straight."""
    z = -2.0
    y0, y1 = 0.60, 1.0
    rim = np.array([(-0.24, y0 + 0.02), (-0.20, y0 - 0.05), (0.20, y0 - 0.05), (0.24, y0 + 0.02), (0.235, y1 - 0.10), (0.15, y1 - 0.01), (0, y1 + 0.02), (-0.15, y1 - 0.01), (-0.235, y1 - 0.10)])
    hollow = face(rim).aim('-z', 'y').move(0, 0, z - 0.012).material('rubber', 'soot')
    frame = wire([*[(x, y, z - 0.028) for x, y in rim], (*rim[0], z - 0.028)], 0.024, 6).material(*CHROME)
    bars = []
    for i, x in enumerate(np.linspace(-0.165, 0.165, 7)):
        if i in (2, 5):
            continue
        top = np.interp(abs(x), [0, 0.15, 0.24], [y1 + 0.01, y1 - 0.03, y1 - 0.11])
        low = y0 - 0.04 if i != 3 else y0 + 0.13        # and one that hangs from its upper end
        lean = (0.0, 0.012, 0, 0.05, -0.02, 0, 0.0)[i]
        bars.append(wire([(x, top, z - 0.03), (x + lean * 0.4, (low + top) / 2, z - 0.045), (x + lean, low, z - 0.03)], 0.0165, 6, 'soft'))
    return join(hollow, frame, join(*bars).material(*CHROME))


def horns() -> Shape:
    """The badge: a buffalo seen from in front, in the chromed zinc of better days."""
    y, z = 1.115, -1.955
    parts = [wire([(s * 0.012, y, z), (s * 0.09, y + 0.012, z - 0.004), (s * 0.155, y + 0.055, z), (s * 0.148, y + 0.118, z + 0.006)], 0.0165, 6, 'soft') for s in (-1, 1)]
    head = lathe([(0, -0.055), (0.022, -0.05), (0.03, -0.02), (0.038, 0.012), (0.024, 0.032), (0, 0.036)], sides=8, wobble=0).smooth(60).scale(1, 1, 0.6).move(0, y, z - 0.012)
    plate_ = join(cut_out(rect(0.27, 0.062, 0.02), 0.008).material(*CHROME), ink('MANDA', 0.036, 'badge', y=0.0086).material('paint', 'tomato')).aim('-z', 'y').move(0, 1.012, -2.036)
    return join(join(*parts, head).project(seed=1).material(*CHROME), plate_)


def bumper() -> Shape:
    """A length of railway rail. It has never lost, but the corners of its mouth have come down."""
    x = np.linspace(-0.93, 0.93, 14)
    line = np.array([(-0.07, 0.085), (0.0, 0.085), (0.0, 0.055), (-0.022, 0.03), (-0.022, -0.03), (0.0, -0.055), (0.0, -0.085), (-0.07, -0.085)])
    down = -0.085 * (np.abs(x) / 0.93) ** 2.4 + 0.012 * np.sin(x * 5)
    back = 0.10 * (np.abs(x) / 0.93) ** 3
    g = np.stack([np.column_stack([a + 0.95 * line[:, 1] * (abs(a) < 0.92), 0.475 + line[:, 1] + d, -2.13 + b - line[:, 0]]) for a, d, b in zip(x, down, back)])
    s = showing(Shape.grid(g, False, True), (0, 0, 0))
    if (s.face_vectors() * (s.face_centres() - [0, 0.45, -2.06])).sum() < 0:
        s._turn_inside_out()
    stripe = lambda p, n: np.searchsorted(x, p[:, 0] - 0.95 * (p[:, 1] - 0.475 - np.interp(p[:, 0], x, down))) % 2 == 0
    ends = [showing(Shape.from_faces(g[i], [np.arange(len(line))]), (k, 0, 0)) for i, k in ((0, -1), (-1, 1))]
    s = join(s, *ends).smooth(30).project(grain='x', seed=4).material('paint', 'yellow', -0.4)
    s.material('paint', 'charcoal', -0.4, where=stripe)
    s.paint('bare', lambda p, n: np.clip(1.2 * noise(p, 0.16, 7, 2) - 0.1, 0, 0.8))
    irons = [brick(0.09, 0.10, 0.26, 0.01).move(k * 0.45, 0.40, -1.95).material(*RUST) for k in (-1, 1)]
    rings = [wire([(k * 0.62, 0.385, -2.14), (k * 0.62, 0.32, -2.19), (k * 0.62, 0.335, -2.10), (k * 0.62, 0.40, -2.10)], 0.014, 5, 'soft').material(*IRON) for k in (-1, 1)]
    return join(s, *irons, *rings)
