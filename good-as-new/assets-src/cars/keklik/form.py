"""The shape of the Keklik: three upright boxes, plump and a little proud.

Everything that is painted is cut from the two solids at the end, `lower` up to the waist and
`upper` above it. Change a number here and every panel, gap, seal and trim follows.
"""
import numpy as np

from .skin import Chart, Skin, Through, ease, meet

FRONT_AXLE, REAR_AXLE, TRACK = -1.21, 1.21, 1.33
NOSE, TAIL = -1.872, 1.962          # the metal; the bumpers reach 1.93 forward and 2.02 back
WAIST = 0.925
BONNET_SIDE = 0.690                 # one line from the scuttle to the front bumper
SCUTTLE = -0.695                    # where the bonnet ends
DOOR = (-0.550, 0.238, 0.930)       # the gaps in front of, between and behind the doors
BOOT_SIDE, BOOT_FRONT = 0.590, 1.262
SILL = 0.300                        # lower edge of the doors


# --- the lower box ---------------------------------------------------------------------------------------

half_width = Through((-1.95, 0.794), (-1.5, 0.817), (-0.9, 0.833), (0.0, 0.840), (0.7, 0.839), (1.3, 0.834), (1.7, 0.819), (2.0, 0.800))
_deck = Through((-1.95, 0.850), (-1.70, 0.876), (-1.30, 0.908), (-0.90, 0.933), (-0.60, 0.947), (0.0, 0.955), (0.6, 0.962),
                (1.2, 0.968), (1.6, 0.956), (1.85, 0.938), (2.05, 0.922))


def crease(z):
    """The line along the side. It sinks a little towards the back door, then hops over the rear wheel."""
    return 0.722 - 0.014 * ease((np.asarray(z) + 1.6) / 2.3) + 0.090 * ease((np.asarray(z) - 0.60) / 0.48) - 0.012 * ease((np.asarray(z) - 1.15) / 0.9)


def _above(h):
    """How far something lies above the crease, without a kink where it starts."""
    return (h + np.sqrt(h * h + 0.005 ** 2)) / 2


def ledge(up, corner=0.0):
    """The step in over the crease. Round the car's corners (1) it is a wide hollow, or it would
    squeeze what it mirrors into a fan of thin lines."""
    return 0.0150 * (1 - np.exp(-up / (0.019 + 0.027 * corner)))


def side(y, z):
    """Nearly upright below the crease. Above it a small ledge, then it leans in to the windows."""
    h = y - crease(z)
    up = _above(h)
    down = up - h
    z = np.asarray(z)
    drop = 0.225 * up + 0.17 * up * up + ledge(up, ease((-1.10 - z) / 0.5) + ease((z - 1.20) / 0.5)) + 0.030 * down + 0.17 * down * down
    return half_width(z) - drop - 2.0 * np.maximum(0.37 - y, 0) ** 2


def ridge_width(z):
    return 0.060 + 0.060 * ease((np.asarray(z) + 1.95) / 1.5)


def deck(x, z):
    """Height of bonnet and boot. The bonnet has a keel, narrow at the beak and wide at the screen, with a
    crest so round that a lamp from the side finds no edge on it."""
    x = np.abs(x)
    g = 1 - np.sqrt((x / ridge_width(z)) ** 2 + 0.16)
    keel = 0.0180 * 0.5 * (g + np.sqrt(g * g + 0.03)) * ease((-0.2 - z) / 0.3)
    return _deck(z) - 0.047 * x * x + keel


def nose(x, y):
    """The crease comes round the corner and ends at the lamp, so that the lamp looks out from under it."""
    x = np.abs(x)
    brow = ledge(_above(y - crease(-1.8)), 1.0) * ease((x - 0.60) / 0.14)
    return NOSE + 0.32 * np.maximum(y - 0.62, 0) ** 2 + 0.30 * np.maximum(0.62 - y, 0) ** 2 + 0.075 * x * x + 0.07 * x ** 4 + brow


def tail(x, y):
    """Behind, the crease goes right round, over the feathers and across the boot lid."""
    x = np.abs(x)
    lip = ledge(_above(y - crease(1.95)), ease((x - 0.35) / 0.35))
    return TAIL - 0.35 * np.maximum(y - 0.72, 0) ** 2 - 0.22 * np.maximum(0.72 - y, 0) ** 2 - 0.055 * x * x - 0.06 * x ** 4 - lip


def lower(p):
    x, y, z = p.T
    walls = meet(np.abs(x) - side(y, z), nose(x, y) - z, 0.115)
    walls = meet(walls, z - tail(x, y), 0.095)
    return meet(walls, y - deck(x, z), 0.036 + 0.024 * ease((-1.30 - z) / 0.6) + 0.010 * ease((z - 1.45) / 0.5))


def rail(p):
    """The line the bumpers run along: the body's own outline, a hand's width out, with calmer corners."""
    x, y, z = p.T
    walls = meet(np.abs(x) - half_width(z) - 0.012, nose(x, 0.46) - 0.030 - z, 0.165)
    return meet(walls, z - tail(x, 0.46) - 0.030, 0.145)


# --- the glasshouse ----------------------------------------------------------------------------------------

_roof = Through((-0.45, 1.438), (-0.15, 1.4805), (0.25, 1.4995), (0.6, 1.4935), (0.95, 1.467), (1.2, 1.436))
_tuck = Through((-0.65, 0.046), (-0.2, 0.013), (0.25, 0.0), (0.65, 0.007), (1.0, 0.030), (1.25, 0.056))


def glass_side(y, z):
    h = y - WAIST
    return 0.760 - 0.262 * h + 0.10 * h * (0.5 - h) - _tuck(z)


def roof(x, z):
    x = np.abs(x)
    return _roof(z) - 0.075 * x * x - 0.10 * x ** 4


def screen(x, y):
    h, x = y - 0.945, np.abs(x)
    return -0.610 + 0.665 * h - 0.10 * h * (0.48 - h) + 0.095 * x * x + 0.10 * x ** 4


def rear_screen(x, y):
    h, x = y - 0.945, np.abs(x)
    return 1.222 - 0.50 * h + 0.10 * h * (0.48 - h) - 0.085 * x * x - 0.10 * x ** 4


def upper(p):
    x, y, z = p.T
    walls = meet(np.abs(x) - glass_side(y, z), (screen(x, y) - z) * 0.83, 0.045)
    walls = meet(walls, (z - rear_screen(x, y)) * 0.89, 0.075)
    return meet(walls, y - roof(x, z), 0.058)


# --- how drawings lie on them ---------------------------------------------------------------------------------

class Belt(Chart):
    """Round the lower box. Along the side a drawing is simply (z, y). In front of `front` it bends
    round the corner to the nose, behind `rear` to the tail, and above `high` over to the top."""
    core, front, rear, high, r, tall = 0.50, -1.60, 1.70, 0.80, 0.27, 0.13

    def __init__(self):
        self.quarter = self.r * np.pi / 2

    def _round(self, u):
        """Where rays start, seen from above, and their direction: x, z, dx, dz."""
        front, rear, k = self.front, self.rear, self.quarter
        a = np.where(u < front, -np.clip((front - u) / self.r, 0, np.pi / 2), np.clip((u - rear) / self.r, 0, np.pi / 2))
        far = np.maximum(np.maximum(front - k - u, u - rear - k), 0)
        return self.core - far, np.clip(u, front, rear), np.cos(a), np.sin(a)

    def ray(self, q):
        x, z, dx, dz = self._round(q[:, 0])
        tilt = np.clip((q[:, 1] - self.high) / self.tall, 0, None)
        start = np.stack([x, np.minimum(q[:, 1], self.high), z], 1)
        return start, np.stack([dx * np.cos(tilt), np.sin(tilt), dz * np.cos(tilt)], 1)

    def back(self, p):
        x, y, z = p.T
        front, rear, k = self.front, self.rear, self.quarter
        a = np.arctan2(np.where(z < front, front - z, np.where(z > rear, z - rear, 0)), x - self.core)
        out = np.hypot(x - self.core, np.where(z < front, z - front, np.where(z > rear, z - rear, 0)))
        flat = x < self.core
        ahead = np.where(flat, k + self.core - x, a * self.r)
        out = np.where(flat, np.where(z < 0, front - z, z - rear), out)
        u = np.where(z < front, front - ahead, np.where(z > rear, rear + ahead, z))
        v = np.where(y <= self.high, y, self.high + np.arctan2(y - self.high, out) * self.tall)
        return np.stack([u, v], 1)

    # Rows of points follow the crease.
    stops = (0.60, 0.68, 0.76, 0.84, 0.92, 1.00, 1.08)
    corners = (-1.785, -1.76, -1.735, -1.71, -1.685, -1.65, -1.58, 1.62, 1.70, 1.755, 1.785, 1.81, 1.835, 1.86, 1.89)     # what bends most, mirrors most
    low_end, high_end, middle = 0.30, 0.96, 0.722

    def level(self, q):
        return self.flow(q)[:, 1]

    def _crease(self, u):
        return crease(np.clip(u, self.front, self.rear))

    def flow(self, q):
        u, v = q.T
        c = self._crease(u)
        b = np.where(v < c, self.low_end + (v - self.low_end) * (self.middle - self.low_end) / (c - self.low_end),
                     self.high_end - (self.high_end - v) * (self.high_end - self.middle) / (self.high_end - c))
        return np.stack([u, np.where((v < self.low_end) | (v > self.high_end), v, b)], 1)

    def unflow(self, q):
        u, b = q.T
        c = self._crease(u)
        v = np.where(b < self.middle, self.low_end + (b - self.low_end) * (c - self.low_end) / (self.middle - self.low_end),
                     self.high_end - (self.high_end - b) * (self.high_end - c) / (self.high_end - self.middle))
        return np.stack([u, np.where((b < self.low_end) | (b > self.high_end), b, v)], 1)


class Lid(Chart):
    """Over the top and round one end: bonnet and nose (`way` -1), boot and tail (+1). A drawing is
    (x, z) on top; past `turn` it goes on round the edge and down the end."""
    high, r = 0.74, 0.17

    def __init__(self, way: int, turn: float, keel=False):
        self.way, self.turn, self.keel = way, turn, keel
        self.quarter = self.r * np.pi / 2

    def _s(self, z):
        return (z - self.turn) * self.way

    def ray(self, q):
        x, s = q[:, 0], self._s(q[:, 1])
        a = np.clip(s / self.r, 0, np.pi / 2)
        down = np.maximum(s - self.quarter, 0)
        start = np.stack([x, self.high - down, np.where(s < 0, q[:, 1], self.turn)], 1)
        return start, np.stack([0 * x, np.cos(a), np.sin(a) * self.way], 1)

    def back(self, p):
        x, y, z = p.T
        s = self._s(z)
        a = np.arctan2(np.maximum(s, 0), np.maximum(y - self.high, 0))
        s = np.where(s < 0, s, np.where(y < self.high, self.quarter + self.high - y, a * self.r))
        return np.stack([x, self.turn + s * self.way], 1)

    def down(self, y):
        """The drawing coordinate of a height on the end of the car."""
        return self.turn + self.way * (self.quarter + self.high - y)

    # Rows run along the car and close in with the keel; in front they bend with the edge of the bonnet.
    def level(self, q):
        return self.flow(q)[:, 1]

    straight, beak = -1.45, -1.85

    def _bow(self, x):
        """How much shorter the bonnet is so far from its middle."""
        return 1 - (0.0134 * x * x + 0.037 * x ** 6) / (self.straight - self.beak)

    def flow(self, q):
        x, z = q.T
        if not self.keel:
            return np.stack([z, x], 1)
        w, side, d = ridge_width(np.maximum(z, NOSE)) * 1.1, np.sign(x), self.straight - z
        a = np.where(d > 0, self.straight - d / self._bow(x), z)
        x = np.abs(x)
        return np.stack([a, side * np.where(x < w, x / w * 0.1, 0.1 + (x - w) / (0.8 - w) * 0.7)], 1)

    def unflow(self, q):
        a, b = q.T
        if not self.keel:
            return np.stack([b, a], 1)
        z = a
        for _ in range(12):             # keel and bow depend on each other
            w = ridge_width(np.maximum(z, NOSE)) * 1.1
            x = np.where(np.abs(b) < 0.1, np.abs(b) / 0.1 * w, w + (np.abs(b) - 0.1) / 0.7 * (0.8 - w))
            z = np.where(a < self.straight, self.straight - (self.straight - a) * self._bow(x), a)
        return np.stack([np.sign(b) * x, z], 1)


class House(Chart):
    """Round the glasshouse. Along the side a drawing is (z, y); at the ends it bends round the pillars."""
    core, r = 0.50, 0.215

    def _ends(self, y):
        return screen(0 * y, y) + 0.20, rear_screen(0 * y, y) - 0.20

    def ray(self, q):
        u, y = q.T
        front, rear = self._ends(y)
        k = self.r * np.pi / 2
        a = np.where(u < front, -np.clip((front - u) / self.r, 0, np.pi / 2), np.clip((u - rear) / self.r, 0, np.pi / 2))
        far = np.maximum(np.maximum(front - k - u, u - rear - k), 0)
        return np.stack([self.core - far, y, np.clip(u, front, rear)], 1), np.stack([np.cos(a), 0 * a, np.sin(a)], 1)

    def back(self, p):
        x, y, z = p.T
        front, rear = self._ends(y)
        beyond = np.where(z < front, front - z, np.where(z > rear, z - rear, 0))
        a = np.where(x < self.core, self.r * np.pi / 2 + self.core - x, np.arctan2(beyond, x - self.core) * self.r)
        return np.stack([np.where(z < front, front - a, np.where(z > rear, rear + a, z)), y], 1)

    def level(self, q):
        return q[:, 1]

    def flow(self, q):
        return q

    unflow = flow


class Above(Chart):
    """The roof and the pillars' faces seen from above: a drawing is (x, z)."""

    def ray(self, q):
        # Rays fan out a little, so that they meet the steep pillars too.
        x, z = q.T
        return np.stack([x * 0.80, 0 * x + 0.80, 0.3 + (z - 0.3) * 0.80], 1), np.stack([x * 0.32, 0 * x + 1, (z - 0.3) * 0.32], 1)

    def back(self, p):
        x, y, z = p.T
        k = 0.80 + 0.32 * (y - 0.80)
        return np.stack([x / k, 0.3 + (z - 0.3) / k], 1)

    def level(self, q):
        return q[:, 0]

    def flow(self, q):
        return q[:, ::-1]

    unflow = flow


class Face(Chart):
    """Seen straight from the front (`way` -1) or from behind (+1): a drawing is (x, y)."""

    def __init__(self, way: int, start=0.0):
        self.way, self.start = way, start

    def ray(self, q):
        x, y = q.T
        return np.stack([x, y, 0 * x + self.start], 1), np.stack([0 * x, 0 * x, 0 * x + self.way], 1)

    def back(self, p):
        return p[:, :2].copy()

    def level(self, q):
        return q[:, 1]

    def flow(self, q):
        return q

    unflow = flow


_c = Belt.middle
BELT = Skin(lower, Belt(), marks=(_c - 0.012, _c - 0.001, _c + 0.012, _c + 0.034, _c + 0.060))
BONNET = Skin(lower, Lid(-1, -1.62, keel=True), marks=(-0.0909, 0.0, 0.0909))
BONNET.chart.stops = tuple(BONNET.chart.down(y) for y in (0.512, 0.475, 0.390))    # above and behind the bumper, where its shade ends
BOOT = Skin(lower, Lid(1, 1.72))
BOOT.chart.stops = tuple(BOOT.chart.down(crease(1.95) + d) for d in (0.040, 0.011, -0.001, -0.012))
RAIL = Skin(rail, Belt())
HOUSE = Skin(upper, House())
ROOF = Skin(upper, Above())
FRONT = Skin(lower, Face(-1), far=2.4)
BACK = Skin(lower, Face(1), far=2.4)
SCREEN = Skin(upper, Face(-1), far=1.6)
REAR_SCREEN = Skin(upper, Face(1, 0.2), far=1.6)
