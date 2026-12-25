"""What one sits on in the Keklik: two seats in front and a bench behind, vinyl round the edges, woven
cloth in pipes in the middle, a cord in every seam.

A seat is horsehair over springs. New it is proud and round. Worn, it has taken the shape of whoever
sat there: lower towards the door, where people let themselves fall in, and split where they get out.
"""
import numpy as np

from lib import *
from lib.lean import brick, cut_out, hexed, peg, wire
from lib.shape import unit
from cars.keklik.sewn import flat, loft, skin, stitches

COVER, CLOTH, CORD = ('vinyl', 'cloth_a'), ('weave', 'cloth_b'), ('vinyl', 'cloth_b')
FLOOR = 0.262


class Stuffed:
    """A cushion lying on y = 0 with its outside up: boxed sides, a round edge, and pipes sewn along z in
    its middle field. `shape` bends whatever lies on it: (points) -> points."""
    SEAM = 0.045

    def __init__(self, w, d, h, r=0.035, field=0.70, ends=(0.86, 0.80), pipes=5, rows=5, deep=0.0105, crown=0.018, bend=None, corner=7):
        self.w, self.d, self.h, self.r, self.crown, self.corner = w, d, h, r, crown, corner
        self.field, self.ends, self.pipes, self.deep, self.rows, self.bend = field, ends, pipes, deep, rows, bend or (lambda p: p)

    def _plan(self, a, b):
        """Square drawing (-1…1) -> metres, its corners round."""
        far = np.maximum(np.maximum(np.abs(a), np.abs(b)), 1e-6)
        k = ((np.abs(a) / far) ** self.corner + (np.abs(b) / far) ** self.corner) ** (-1 / self.corner)
        k = 1 + (k - 1) * far ** 4
        return a * k * self.w / 2, b * k * self.d / 2

    def height(self, a, b):
        t = np.clip(np.minimum((1 - np.abs(a)) * self.w / 2, (1 - np.abs(b)) * self.d / 2) / self.r, 0, 1)
        y = self.h - self.r + self.r * np.sqrt(np.maximum(1 - (1 - t) ** 2, 0)) + self.crown * (1 - a ** 2) * (1 - b ** 2)
        inside_ = (np.abs(a) < self.field) * np.clip((self.ends[1] - b) / 0.10, 0, 1) * np.clip((b + self.ends[0]) / 0.10, 0, 1)
        if self.pipes:
            wave = np.abs(np.sin((a / self.field + 1) / 2 * self.pipes * np.pi)) ** 0.55
            y = y + inside_ * self.deep * (wave - 0.80)
        return y

    def on(self, q, out=0.0):
        """Places on it: q in the square drawing."""
        a, b = np.asarray(q, float).T
        x, z = self._plan(a, b)
        return self.bend(np.column_stack([x, self.height(a, b) + out, z]))

    def lift(self, q, out=0.0):
        q = np.asarray(q, float)
        p, e = self.on(q, out), 1e-3
        n = unit(np.cross(self.on(q + [0, e], out) - p, self.on(q + [e, 0], out) - p))
        # The frame of a back turns left into right, and then this would look into the stuffing.
        return p, np.where(((self.on(q, out + e) - p) * n).sum(1)[:, None] < 0, -n, n)

    def columns(self):
        roll = np.array([0, 0.20, 1.0]) if self.pipes else np.array([0, 0.35, 1.0])
        x = 1 - roll * self.r / (self.w / 2)
        mids = [] if x[-1] - self.field < 0.09 else [(x[-1] + self.field) / 2 + 0.01]
        if self.pipes:              # the seam runs along an edge of the mesh, so its thread lies on it
            mids = [self.field + self.SEAM]
        side = np.concatenate([x[x > self.field + self.SEAM + 0.02], mids, [self.field + 0.012]])
        if self.pipes:              # a pipe is flat on top and comes down steeply to its seam
            seam = np.arange(self.pipes) * 2 / self.pipes - 1
            inside_ = np.append((seam[:, None] + np.array([0, 0.26, 0.74]) * 2 / self.pipes).ravel(), 1) * self.field
        else:
            inside_ = np.linspace(-self.field, self.field, 3)
        z = 1 - roll * self.r / (self.d / 2)
        rows = np.concatenate([-z, np.linspace(-self.ends[0], self.ends[1], self.rows), z[::-1]])
        if self.pipes:
            rows = np.concatenate([rows, [-self.ends[0] + 0.10]])
        rows = np.unique(np.round(rows, 5))
        rows = rows[np.concatenate([[True], np.diff(rows) > 0.020])]
        rows[-1] = 1.0
        return np.concatenate([-side, inside_, side[::-1]]), rows

    def cover(self, cord=0.0046, sewn=True) -> Shape:
        a, b = self.columns()
        aa, bb = np.meshgrid(a, b, indexing='ij')
        flat_q = np.column_stack([aa.ravel(), bb.ravel()])
        top = self.on(flat_q).reshape(len(a), len(b), 3)
        body = Shape.grid(top)
        if body.face_vectors().sum(0) @ self._out() < 0:
            body._turn_inside_out()
        count = (len(a) - 1) * (len(b) - 1)
        i, j = np.meshgrid(np.arange(len(a) - 1), np.arange(len(b) - 1), indexing='ij')
        mid_a, mid_b = (a[:-1] + a[1:])[i] / 2, (b[:-1] + b[1:])[j] / 2
        cloth = ((np.abs(mid_a) < self.field) & (mid_b > -self.ends[0]) & (mid_b < self.ends[1])).reshape(-1) & bool(self.pipes)
        body.smooth(44).project(seed=2).material(*COVER)
        body.material(*CLOTH, where=lambda c, n: cloth[:count].astype(float))
        # Down the sides.
        rim = self._rim(24)
        x, z = self._plan(*rim.T)
        full = self.h - self.r
        lines = [self.bend(np.column_stack([x * k, np.full(len(x), y), z * k])) for y, k in ((full, 1.0), (0.0, 0.985))]
        side = loft(lines, ends=False, angle=70).material(*COVER)
        # The cord goes from corner to corner of the side it is sewn to, or it would sink in between them.
        edge = np.column_stack([x, z])
        ahead = unit(np.roll(edge, -1, 0) - np.roll(edge, 1, 0))
        out = np.column_stack([ahead[:, 1], -ahead[:, 0]])
        out *= np.sign((out * edge).sum())
        ring_ = [self.bend(np.column_stack([edge[:, 0] + out[:, 0] * k * cord, np.full(len(x), full + up * cord), edge[:, 1] + out[:, 1] * k * cord])) for k, up in ((-0.6, 0.6), (1.0, 0.9), (0.5, -1.0))]
        parts = [body, side, loft(ring_, ends=False, angle=80).material(*CORD)]
        if sewn and self.pipes:
            for line in self._seams():
                p, n = self.lift(line)
                parts.append(stitches(p + n * 0.0008, n, 0.034, 0.0050, 'wool_cream'))
        return join(parts)

    def _out(self):
        p = self.bend(np.array([[0, 0, 0], [0, 1.0, 0]]))
        return p[1] - p[0]

    def _rim(self, count):
        t = np.linspace(-1, 1, count // 4 + 1)[:-1]
        t = np.sin(t * np.pi / 2)
        o = np.ones(len(t))
        return np.concatenate([np.column_stack([t, -o]), np.column_stack([o, t]), np.column_stack([-t, o]), np.column_stack([-o, -t])])

    def _seams(self):
        z = self.columns()[1]
        z = z[np.abs(z) < 0.93]
        return [np.column_stack([np.full(len(z), k * (self.field + self.SEAM)), z]) for k in (-1, 1)]

    def drape(self, shape: Shape, a: float, b: float, out=0.0, turn=0.0) -> Shape:
        """Lays something flat onto it, in metres round a place of the square drawing."""
        s = shape.turn(y=turn)
        q = np.column_stack([a + s.v[:, 0] / (self.w / 2), b + s.v[:, 2] / (self.d / 2)])
        p, n = self.lift(q)
        s.v = p + n * (s.v[:, 1] + out)[:, None]
        s.hint = np.where((s.hint * s.hint).sum(1)[:, None] > 0.5, n, s.hint)
        e = 1e-3
        x, z = self.lift(q[:1] + [e, 0])[0] - self.lift(q[:1])[0], self.lift(q[:1] + [0, e])[0] - self.lift(q[:1])[0]
        if np.cross(z, x)[0] @ n[0] < 0:
            s._turn_inside_out()
        return s


def torn(long: float, wide: float, seed: int) -> Shape:
    """Where the vinyl has given way. It tears in steps and not along a line: lips that stand up here and lie
    flat there, a flap folded back that shows its cloth, and foam that has turned to crumbs, some of them outside."""
    rng = chance('torn', long, seed=seed)
    n = max(8, int(long / 0.0125))
    t = np.linspace(-1, 1, n)
    z = t * long / 2
    # Blunt where it began, at the seam, and running out to a point.
    slim = np.sqrt(np.clip((t + 1) * 4, 0, 1)) * np.maximum(1 - ((t + 1) / 2) ** 1.8, 0)
    edge = [np.concatenate([[0], slim[1:-1] * wide / 2 * rng.uniform(0.40, 1.60, n - 2), [0]]) for _ in range(2)]
    run = z + np.concatenate([[0], rng.normal(0, long * 0.012, n - 2), [0]])
    drift = 0.18 * wide * np.sin(t * 2.6 + seed)
    row = lambda x, y: np.column_stack([drift + x, np.broadcast_to(y, n), run])
    parts = []
    for s, e in zip((-1, 1), edge):
        curl = 0.0018 + 0.0050 * rng.uniform(0, 1, n) ** 2 * slim
        parts.append(skin(np.stack([row(s * (e + 0.0065), 0.0003), row(s * e, curl), row(s * (e - 0.0012), 0.0006)]), towards=(0, 9, 0), angle=35).material(*COVER))
        # Its torn edge: the woven back of the vinyl, paler.
        parts.append(skin(np.stack([row(s * (e + 0.0009), curl + 0.0003), row(s * (e - 0.0007), curl * 0.7)]), towards=(0, 9, 0), angle=35).material('weave', 'wool_cream'))
    across = np.linspace(-1, 1, 5)
    foam = np.stack([row(np.where(k < 0, edge[0], edge[1]) * k, 0.0006 + slim * (1 - abs(k)) ** 0.5 * rng.uniform(0.0002, 0.0052, n)) for k in across])
    bed = skin(foam, towards=(0, 9, 0), angle=70)
    tone = rng.uniform(0, 1, len(bed.counts))
    bed.material('sponge', 'beige', -0.8).material('sponge', 'paper_yellow', -0.8, where=lambda c, m: tone > 0.70).material('sponge', 'brown', -0.8, where=lambda c, m: tone < 0.10)
    flap_at = int(n * 0.6)
    x0, z0 = drift[flap_at] + edge[1][flap_at], z[flap_at]
    parts.append(skin([[(x0 + 0.001, 0.0030, z0 - 0.012), (x0 + 0.001, 0.0030, z0 + 0.010)], [(x0 + 0.010, 0.0078, z0 - 0.009), (x0 + 0.009, 0.0066, z0 + 0.007)], [(x0 + 0.017, 0.0030, z0 - 0.003), (x0 + 0.016, 0.0026, z0 + 0.002)]], towards=(0, 9, 0)).material('weave', 'wool_cream'))
    crumbs = []
    for _ in range(6):
        size, a = rng.uniform(0.0016, 0.0034), rng.uniform(0, 120)
        crumbs.append(Shape.from_faces([(np.cos(k) * size, 0, -np.sin(k) * size) for k in (0, 2.1, 4.2)] + [(0, size * 1.1, 0)], [(0, 1, 3), (1, 2, 3), (2, 0, 3)]).project().turn(y=a).move(rng.choice([-1, 1]) * rng.uniform(0.8, 1.8) * wide, 0.0002, rng.uniform(-0.6, 0.7) * long / 2))
    threads = [wire([(drift[i] - edge[0][i] * 1.1, 0.0035, z[i]), (drift[i] + 0.002, 0.0062, z[i] + 0.003), (drift[i] + edge[1][i] * k, 0.0042, z[i] + 0.007)], 0.0007, 3).material('rope', 'wool_cream') for i, k in ((2, 1.1), (4, 0.3), (6, 1.0)) if long > 0.1]
    return join(*parts, bed, join(crumbs).material('sponge', 'beige', -0.8), *threads)


# --- in front ----------------------------------------------------------------------------------------------------

SEAT = np.array([0.34, 0.352, 0.140])            # middle of a cushion's underside, on the right
WIDE, DEEP, TALL = 0.452, 0.480, 0.128
HINGE = np.array([0.34, 0.415, 0.372])
LEAN = 17.0


def sat(p, side: float, much: float):
    """Pressed down where somebody sits, more so towards the door."""
    x, z = p[:, 0], p[:, 2]
    top = np.clip(p[:, 1] / TALL, 0, 1) ** 2
    hollow = np.exp(-((x - side * 0.02) / 0.135) ** 2 - ((z - 0.055) / 0.150) ** 2)
    edge = np.exp(-((x - side * WIDE / 2) / 0.075) ** 2 - ((z - 0.02) / 0.17) ** 2)
    return top * (hollow * 0.036 + edge * 0.026) * much


def base(side: float, much: float):
    def f(p):
        q = p.copy()
        q[:, 1] -= sat(p, side, much)
        # The front edge is rounded off and higher, for the knees.
        q[:, 1] += 0.030 * np.clip(-(p[:, 2]) / (DEEP / 2), 0, 1) ** 1.5 - 0.022 * np.clip((-p[:, 2] - DEEP * 0.40) / (DEEP * 0.10), 0, 1) ** 2 * (p[:, 1] > 0.05)
        q[:, 0] *= 1 - 0.05 * np.clip(p[:, 2] / DEEP * 2, 0, 1)
        return q + SEAT * [side, 1, 1]
    return f


BACK_W, BACK_H, BACK_D = 0.440, 0.590, 0.075


def back_frame(side: float, front=True):
    """Local: x across, z downwards along the back, y out of it towards whoever sits there."""
    a = np.radians(LEAN)
    up, out = np.array([0, np.cos(a), np.sin(a)]), np.array([0, np.sin(a), -np.cos(a)])

    def place(p):
        high = 0.5 - p[:, 2] / BACK_H                   # 0 below, 1 on top
        x = p[:, 0] * (1 - 0.15 * np.clip(high, 0, 1) ** 2.2)
        curve = 0.016 * np.sin(np.clip(high, 0, 1) * np.pi) if front else 0.0      # it curls round the shoulders a little
        wing = (0.022 if front else 0) * (np.abs(p[:, 0]) / (BACK_W / 2)) ** 3 * np.clip(1.15 - high, 0, 1)
        y = p[:, 1] * (1 if front else -1) + curve * -0.4 + wing
        return HINGE * [side, 1, 1] + np.outer(BACK_H * high, up) + np.outer(y, out) + np.outer(x, [1, 0, 0])
    return place


def back_worn(place, side: float, much: float):
    def f(p):
        q = p.copy()
        hollow = np.exp(-(p[:, 0] / 0.13) ** 2 - ((p[:, 2] + 0.07) / 0.16) ** 2)
        shoulder = np.exp(-((p[:, 0] - side * BACK_W / 2) / 0.09) ** 2 - ((p[:, 2] + 0.20) / 0.12) ** 2)
        q[:, 1] -= np.clip(p[:, 1] / BACK_D, 0, 1) ** 2 * (hollow * 0.017 + shoulder * 0.016) * much
        return place(q)
    return f


def front_seat(side: float, old: float, tears=()) -> Shape:
    cushion_ = Stuffed(WIDE, DEEP, TALL, r=0.034, field=0.66, ends=(0.84, 0.90), pipes=5, rows=3, bend=base(side, old))
    back = Stuffed(BACK_W, BACK_H, BACK_D, r=0.030, field=0.66, ends=(0.72, 0.86), pipes=5, rows=3, crown=0.014, bend=back_worn(back_frame(side), side, old))
    behind = Stuffed(BACK_W, BACK_H, 0.030, r=0.022, field=0.80, pipes=0, rows=2, crown=0.006, bend=back_frame(side, False))
    parts = [cushion_.cover(), back.cover(sewn=False), behind.cover(cord=0.0040, sewn=False)]
    if old > 0.5:
        parts[0].paint('bare', near(cushion_.on([[side * 0.90, 0.05]])[0], 0.13) * 0.45).paint('dirt', 0.35)
        parts[1].paint('bare', near(back.on([[side * 0.86, -0.55]])[0], 0.11) * 0.35)
    for which, a, b, long, wide, turn, seed in tears:
        on = cushion_ if which == 'seat' else back
        parts.append(on.drape(torn(long, wide, seed), a, b, 0.0015, turn))
    # A pocket on the back, of the same vinyl, its rubber long since tired.
    m = back_frame(side, False)
    t = np.linspace(-1, 1, 9)
    rows = [np.column_stack([t * 0.165, np.full(9, 0.036) + k * (0.004 + 0.018 * (1 - t ** 4)) + 0.002 * np.sin(t * 9) * k, np.full(9, z)]) for z, k in ((0.215, 0.1), (0.200, 0.6), (0.110, 0.85), (0.030, 1.0), (0.026, 0.94), (0.034, 0.80))]
    out_ = m(np.array([[0, 1.0, 0.1]]))[0]
    parts.append(skin([m(r) for r in rows], towards=out_, angle=60).material(*COVER))
    parts.append(tube(Curve(m(rows[3] + [0, 0.001, -0.002])), 0.0042, sides=3, step=0.12).material(*CORD))
    return join(parts)


def irons(side: float) -> Shape:
    """Rails, a frame of tube, the hinge of the back with its lever, and the springs one sees from behind."""
    x, y, z = SEAT * [side, 1, 1]
    iron, dark = ('steel', 'zinc'), ('paint', 'charcoal')
    parts = []
    for s in (-1, 1):
        a = x + s * 0.165
        parts.append(brick(0.034, 0.016, 0.470, 0.003, wobble=0, open_=('-y', 'x' if s < 0 else '-x')).move(a, FLOOR, z + 0.010).material(*iron))
        parts.append(brick(0.022, 0.014, 0.430, 0.003, wobble=0, open_=('-y',)).move(a, FLOOR + 0.016, z - 0.004).material(*dark))
        parts += [peg((a, FLOOR + 0.026, z + q), (a, y + 0.004, z + q), 0.0090, 5).material(*dark) for q in (-0.170, 0.175)]
        cheek = cut_out_side([(-0.060, -0.035), (0.030, -0.045), (0.042, 0.030), (0.020, 0.090), (-0.010, 0.090), (-0.022, 0.020)])
        parts.append(cheek.aim((s, 0, 0), up='y').move(HINGE[0] * side + s * 0.222, HINGE[1], HINGE[2]).material(*dark))
    ring_ = rounded([(x - 0.190, z - 0.205), (x + 0.190, z - 0.205), (x + 0.190, z + 0.205), (x - 0.190, z + 0.205)], 0.04, 2)
    parts.append(tube(Curve(np.column_stack([ring_[:, 0], np.full(len(ring_), y - 0.004), ring_[:, 1]]), True), 0.0100, sides=4, step=0.5, angle=50).material(*dark))
    for k in (-0.10, 0.10):
        parts.append(coil(0.026, 0.066, 1.6).move(x + k, y - 0.052, z + 0.150))
        parts.append(peg((x + k, y - 0.050, z + 0.195), (x + k, y - 0.050, z + 0.08), 0.0035, 3).material(*iron))
    # The bar under the front edge one slides it with, bent up at the end by somebody's heel.
    parts.append(wire([(x - 0.10, FLOOR + 0.030, z - 0.19), (x - 0.10, FLOOR + 0.030, z - 0.262), (x + 0.10, FLOOR + 0.034, z - 0.262), (x + 0.10, FLOOR + 0.030, z - 0.19)], 0.0050, 4).material(*iron))
    o = HINGE * [side, 1, 1] + [side * 0.232, 0.004, 0]
    parts.append(lathe([(0.020, 0), (0.019, 0.007), (0.012, 0.010), (0, 0.010)], 0, 8, wobble=0).smooth(60).aim((side, 0, 0)).move(o).material('chrome', 'trim'))
    parts.append(wire([o + [side * 0.005, 0, 0], o + [side * 0.014, 0.012, -0.030], o + [side * 0.016, 0.022, -0.078]], 0.0056, 5).material('chrome', 'trim'))
    parts.append(ball(0.0108, 6, wobble=0).move(o + [side * 0.016, 0.022, -0.080]).material('bakelite', 'bakelite_black'))
    return join(parts)


def cut_out_side(q) -> Shape:
    return cut_out(np.array([(-a, b) for a, b in q]), 0.005, 0)


def coil(r: float, tall: float, turns: float) -> Shape:
    n = int(turns * 5) + 1
    t = np.linspace(0, 1, n)
    a = t * turns * 2 * np.pi
    k = r * (0.78 + 0.22 * np.abs(2 * t - 1))
    return tube(Curve(np.column_stack([np.cos(a) * k, t * tall, np.sin(a) * k])), 0.0028, sides=3, step=1, angle=60).material('steel', 'zinc')


# --- behind ---------------------------------------------------------------------------------------------------------

BENCH_W, BENCH_D, BENCH_H = 1.300, 0.440, 0.140
BENCH = np.array([0, 0.340, 0.800])


def bench(old: float) -> Shape:
    """Three have sat on it, though it was made for two and a half: a hollow on each side and a ridge between them."""
    def f(p):
        q = p.copy()
        top = np.clip(p[:, 1] / BENCH_H, 0, 1) ** 2
        for x, k in ((-0.33, 0.8), (0.31, 1.0)):
            q[:, 1] -= top * 0.040 * k * old * np.exp(-((p[:, 0] - x) / 0.17) ** 2 - ((p[:, 2] - 0.03) / 0.15) ** 2)
        q[:, 1] += 0.026 * np.clip(-p[:, 2] / (BENCH_D / 2), 0, 1) ** 1.5
        # Behind the doors the wheels come in.
        back_ = np.clip((p[:, 2] - 0.045) / 0.10, 0, 1)
        q[:, 0] *= 1 - 0.165 * back_ * back_ * (3 - 2 * back_)
        return q + BENCH
    seat = Stuffed(BENCH_W, BENCH_D, BENCH_H, r=0.036, field=0.86, ends=(0.80, 0.90), pipes=9, rows=3, bend=f, corner=12)
    a = np.radians(15)
    up, out = np.array([0, np.cos(a), np.sin(a)]), np.array([0, np.sin(a), -np.cos(a)])
    high = 0.455

    def g(p):
        h = 0.5 - p[:, 2] / high
        y = p[:, 1].copy()
        for x in (-0.31, 0.30):
            y -= np.clip(y / 0.09, 0, 1) ** 2 * 0.022 * old * np.exp(-((p[:, 0] - x) / 0.16) ** 2 - ((p[:, 2] + 0.02) / 0.15) ** 2)
        x = p[:, 0] * (1 - 0.055 * np.clip(h, 0, 1))
        return np.array([0, 0.452, 1.030]) + np.outer(high * h, up) + np.outer(y, out) + np.outer(x, [1, 0, 0])
    back = Stuffed(1.200, high, 0.090, r=0.034, field=0.86, ends=(0.70, 0.88), pipes=9, rows=3, crown=0.012, bend=g, corner=12)
    parts = [seat.cover(), back.cover(sewn=False)]
    if old > 0.5:
        parts[0].paint('bare', near(seat.on([[0.52, -0.92]])[0], 0.16) * 0.35).paint('dirt', 0.4)
        parts.append(seat.drape(torn(0.085, 0.017, 5), -0.905, 0.10, 0.0015, 4))
    # Buttons hold the back; one is missing, and its thread is still there.
    for x in (-0.44, -0.15, 0.44):
        parts.append(back.drape(lathe([(0.0115, 0), (0.0105, 0.0038), (0.0050, 0.0062), (0, 0.0066)], 0, 7, wobble=0).smooth(60).material(*COVER), x, -0.80, 0.001))
    parts.append(back.drape(join([wire([(0, 0.001, 0), (0.002 * s, 0.004, 0.006), (0.006 * s, 0.003, 0.016)], 0.0008, 3) for s in (-1, 1)]).material('rope', 'wool_cream'), 0.15, -0.80, 0.0))
    return join(parts)


def under_bench() -> Shape:
    """The board it stands on, painted black once, scratched by heels."""
    return skin([[(-0.62, 0.300, 0.592), (0.62, 0.300, 0.592)], [(-0.62, 0.345, 0.592), (0.62, 0.345, 0.592)], [(-0.53, 0.345, 0.98), (0.53, 0.345, 0.98)]], towards=(0, 0.9, 0), angle=30).material('paint', 'charcoal')


def seats(pack) -> None:
    first = None
    tears = {'driver': [('seat', -0.78, -0.10, 0.130, 0.042, 9, 1), ('back', -0.80, -0.42, 0.060, 0.013, -4, 2)], 'passenger': [('seat', 0.36, 0.52, 0.052, 0.013, 22, 3)]}
    for name, side, old in (('driver', -1.0, 1.0), ('passenger', 1.0, 0.7)):
        at = SEAT * [side, 1, 1]
        slot = pack.add(f'slot:seat_{name}', irons(side), pivot=at, allow=('floating',), slides=(0, 0, 1), ends=(-0.07, 0.07))
        pack.add(f'is:new:seat_{name}', front_seat(side, 0.12), pivot=at, parent=slot)
        pack.add(f'is:worn:seat_{name}', front_seat(side, old, tears[name]), pivot=at, parent=slot)
        pack.grip(f'seat_{name}', HINGE * [side, 1, 1] + [0, 0.52, 0.16], aim='y', parent=slot)
        places = [(x, z) for x in (-0.165, 0.165) for z in (-0.205, 0.226)]
        for k, (x, z) in enumerate(places):
            at_ = dict(at=(at[0] + x, FLOOR + 0.0155, at[2] + z), turn=(0, 17 * k, 0), parent=slot)
            first = pack.add(f'bolt:seat_{name}_bolt_{k + 1}', hexed(0.008, 0, 'zinc', washer=False), **at_) if first is None else pack.again(f'bolt:seat_{name}_bolt_{k + 1}', first, **at_)
    slot = pack.add('slot:seat_rear', under_bench(), pivot=BENCH)
    pack.add('is:new:seat_rear', bench(0.1), pivot=BENCH, parent=slot)
    pack.add('is:worn:seat_rear', bench(1.0), pivot=BENCH, parent=slot)
    pack.grip('seat_rear', BENCH + [0, 0.12, -0.21], aim=(0, 0.6, -0.8), parent=slot)
    for k, x in enumerate((-0.40, 0.40)):
        pack.again(f'bolt:seat_rear_bolt_{k + 1}', first, at=(x, 0.322, 0.5905), aim=(0, 0, -1), parent=slot)
