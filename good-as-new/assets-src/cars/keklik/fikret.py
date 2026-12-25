"""What Fikret keeps in his taxi: himself, mostly. He lives in it, 220 kilometres a day.

Wooden beads for his back, a meter that is older than the car, blue eyes against the envy of others in
five sizes, receipts that he will sort one day, a pillow for the rank, and sunflower shells wherever a
shell can fall. And a photograph on a pin, its back to the seats: he turns it round when a passenger asks.
"""
import numpy as np

from lib import *
from lib.lean import brick, cut_out, ink, peg, stroke, wire
from lib.ops import tree
from lib.shape import unit
from cars.keklik import seats
from cars.keklik.board import PAD, on_face
from cars.keklik.hayri import on_pad
from cars.keklik.helm import FLOOR, GEAR, LEAN, RIM, THICK, WAY, WHEEL
from cars.keklik.seats import Stuffed
from cars.keklik.sewn import eye, flat, loft, skin, stack


class Lying:
    """The skin of a seat as it is drawn: with few corners and pressed in where somebody sits, it lies up to a
    centimetre beside what it was worked out from."""

    def __init__(self, on, shape: Shape):
        self.on, self.cast = on, tree(shape).ray_cast

    def lift(self, q) -> tuple[np.ndarray, np.ndarray]:
        p, n = self.on.lift(q)
        out = p.copy()
        for i, (at, way) in enumerate(zip(p, n)):
            hit = self.cast((at + way * 0.022).tolist(), (-way).tolist(), 0.04)[0]
            if hit is not None:
                out[i] = hit
        return out, n


def beads(on, cols, rows, a0, a1, b0, b1, sat, seed: int, gone=None) -> Shape:
    """Wooden beads as big as a thumbnail, a little longer than wide, threaded along and across, so they lie in
    squares and the string shows between them. `sat`: where (a, b, how far) eleven years have made them dark and
    shiny. The one that is `gone` lies under the seat."""
    rng = chance('beads', cols, rows, seed=seed)
    aa, bb = np.linspace(a0, a1, cols), np.linspace(b0, b1, rows)
    a, b = (g.ravel() for g in np.meshgrid(aa, bb, indexing='ij'))
    keep = np.ones(a.size, bool) if gone is None else np.arange(a.size) != gone
    q = np.column_stack([a, b])[keep]
    p, n = on.lift(q)
    along = unit(on.lift(q + [0, 0.02])[0] - on.lift(q - [0, 0.02])[0])
    side = unit(np.cross(n, along))
    along = np.cross(side, n)
    size = rng.uniform(0.95, 1.04, len(p))[:, None]
    lean = np.radians(rng.normal(0, 5, len(p)))[:, None]
    along, side = along * np.cos(lean) + side * np.sin(lean), side * np.cos(lean) - along * np.sin(lean)
    turn = (np.arange(8) + 0.5) / 8 * 2 * np.pi
    out = [side * np.cos(k) * 0.0106 + along * np.sin(k) * 0.0130 for k in turn]
    v = np.stack([p + o * size + n * 0.0026 for o in out] + [p + n * 0.0098 * size], 1)
    base, count = np.arange(len(p)) * 9, len(p)
    s = Shape.from_faces(v.reshape(-1, 3), np.concatenate([np.stack([base + i, base + (i + 1) % 8, base + 8], 1) for i in range(8)]))
    if (s.face_vectors() * np.tile(n, (8, 1))).sum() < 0:
        s._turn_inside_out()
    s.hint = np.stack([unit(unit(o) + n * 0.12) for o in out] + [n], 1).reshape(-1, 3)        # as if they were round
    s = s.smooth(180).wear(bare=0.1)
    # One grain along each bead, not one for each of its faces.
    whose = s.corners // 9
    away = s.v[s.corners] - p[whose]
    s.uv = np.stack([(away * along[whose]).sum(1), (away * side[whose]).sum(1)], 1) + rng.uniform(0, 0.5, (count, 2))[whose]
    old = np.exp(-(((q - sat[:2]) / sat[2]) ** 2).sum(1)) + rng.normal(0, 0.05, count)
    s.material('wood', 'oak')
    for least, colour, shine in ((0.30, 'oak', 0.5), (0.62, 'walnut', 0.7)):
        s.material('wood', colour, shine, where=lambda c, m, k=least: np.tile(old > k, 8))
    return join(s, _strings(on, aa, bb))


def _strings(on, aa, bb) -> Shape:
    """One along every row and one along every column, just over the cloth."""
    parts = []
    for fixed, along, flip in ((aa, bb, False), (bb, aa, True)):
        run = np.unique(np.append(along[::3], along[-1]))
        for k in fixed:
            q = np.column_stack([np.full(len(run), k), run])
            p, n = on.lift(q[:, ::-1] if flip else q)
            side = unit(np.cross(n, np.gradient(p, axis=0))) * 0.0014
            parts.append(skin([p - side + n * 0.0032, p + side + n * 0.0032], towards=p.mean(0) + n.mean(0), angle=80))
    return join(parts).material('rope', 'grey_dark').wear(bare=0)


def seat_cover(old: float) -> Shape:
    seat = Stuffed(seats.WIDE, seats.DEEP, seats.TALL, r=0.034, field=0.66, ends=(0.84, 0.90), pipes=0, bend=seats.base(-1.0, old))
    back = Stuffed(seats.BACK_W, seats.BACK_H, seats.BACK_D, r=0.030, field=0.66, ends=(0.72, 0.86), pipes=0, crown=0.014, bend=seats.back_worn(seats.back_frame(-1.0), -1.0, old))
    drawn = seats.front_seat(-1.0, old)
    seat, back = Lying(seat, drawn), Lying(back, drawn)
    parts = [beads(seat, 13, 13, -0.68, 0.68, -0.80, 0.76, (-0.05, 0.10, 0.42), 1, 74), beads(back, 12, 15, -0.70, 0.70, -0.74, 0.76, (-0.05, 0.05, 0.45), 2)]
    # Two strings hold it round the head of the seat.
    for x in (-0.42, 0.42):
        q = [back.lift([[x, z]])[0][0] for z in (-0.74, -0.90, -0.985)]
        parts.append(wire([*q, q[-1] + [0, 0.004, 0.030], q[-1] + [0, -0.030, 0.052]], 0.0024, 4, bend='soft').material('rope', 'beige'))
    return join(parts)


def meter() -> Shape:
    """From another decade: cast, green, with a flag that says whether he is free, and a sum in numbers that
    have been wrong since the money changed."""
    w, h, d = 0.128, 0.078, 0.074
    case = loft([np.column_stack([q[:, 0], q[:, 1], np.full(len(q), z)]) for q, z in ((_rounded(w * 0.92, h * 0.92), -d / 2), (_rounded(w, h), -d / 2 + 0.010), (_rounded(w, h), d / 2 - 0.008), (_rounded(w * 0.95, h * 0.94), d / 2))], angle=40).move(0, h / 2 + 0.008, 0).material('enamel', 'plaster_green')
    z = d / 2
    front = lambda s, x, y, out=0.0006: s.aim('z', up='y').move(x, y, z + out)
    window_ = front(stack((0.092, 0.030, 0.004, 0), (0.092, 0.030, 0.004, 0.0045), (0.084, 0.022, 0.003, 0.0045), (0.084, 0.022, 0.003, 0.0012), steps=1).material('chrome', 'trim'), -0.006, 0.054)
    pane = front(flat(rect(0.084, 0.022, 0.001), 'soot', 0, 'rubber', clean=True), -0.006, 0.054, 0.0019)
    digits = front(ink('42,50', 0.0145, 'plate', 0.35).material('paper', 'white').wear(bare=0), -0.006, 0.054, 0.0024)
    word = front(ink('TAKSİ', 0.0085, 'slab', 0.4).material('paint', 'cream').wear(bare=0), -0.034, 0.026)
    keys = [front(lathe([(0.0062, 0), (0.0062, 0.0055), (0.0045, 0.0075), (0, 0.0078)], 0, 7, wobble=0).smooth(50).material('bakelite', c), x, 0.026) for x, c in ((0.008, 'bakelite_black'), (0.026, 'red'), (0.044, 'bakelite_black'))]
    feet = [brick(0.010, 0.012, 0.050, 0.002, wobble=0, open_=('-y',)).move(s * 0.045, -0.002, 0).material('steel', 'iron') for s in (-1, 1)]
    # The flag: down it runs, up he is free.
    arm = wire([(w / 2 - 0.004, 0.052, 0.006), (w / 2 + 0.012, 0.052, 0.006), (w / 2 + 0.014, 0.098, 0.006)], 0.0030, 4).material('chrome', 'trim')
    flag = stack((0.050, 0.022, 0.004, -0.0015), (0.050, 0.022, 0.004, 0.0015), steps=1).material('enamel', 'tomato')
    says = ink('BOŞ', 0.0120, 'slab', 0.4).material('paint', 'white').wear(bare=0).move(0, 0.0019, 0)
    return join(case, window_, pane, digits, word, *keys, *feet, arm, join(flag, says).aim('z', up='y').move(w / 2 + 0.012, 0.108, 0.006))


def _rounded(w, h):
    return rounded([(-w / 2, -h / 2), (w / 2, -h / 2), (w * 0.46, h / 2), (-w * 0.46, h / 2)], 0.012, 1)


def photograph() -> Shape:
    """Glued to card, in a frame of bent wire that turns on its pin. In front: a girl in a school smock, her
    plaits, a certificate, a father half cut off, laughing. Behind: a price for the airport."""
    w, h = 0.068, 0.088
    y = lambda k: 0.0014 + k * 0.0003
    card = brick(w, 0.0016, h, 0.0004, wobble=0).move(0, -0.0002, 0).material('paper', 'white')
    p = lambda q, c, k: flat(q, c, y(k))
    picture = [p([(-0.030, -0.036), (0.030, -0.036), (0.030, 0.040), (-0.030, 0.040)], 'blue_pale', 0), p([(-0.030, -0.036), (0.030, -0.036), (0.030, -0.012), (-0.030, -0.008)], 'olive', 1),
               p([(-0.018, -0.036), (0.012, -0.036), (0.006, -0.002), (-0.012, -0.002)], 'navy', 2), p([(-0.010, -0.007), (0.004, -0.007), (0.002, 0.0005), (-0.008, 0.0005)], 'white', 3),
               p(disc(0.0118, 12, (-0.003, 0.0100)), 'hair_brown', 2), p(disc(0.0092, 12, (-0.003, 0.0080)), 'skin_2', 3), p([(-0.0125, 0.0120), (0.0065, 0.0120), (0.0040, 0.0190), (-0.0100, 0.0190)], 'hair_brown', 4),
               *[p([(x - 0.0024, -0.014), (x + 0.0024, -0.014), (x + 0.0020, 0.008), (x - 0.0020, 0.008)], 'hair_brown', 4) for x in (-0.0145, 0.0085)], *[p(disc(0.0030, 6, (x, -0.0145)), 'tomato', 5) for x in (-0.0145, 0.0085)],
               *[p(disc(0.0011, 5, (x, 0.0085)), 'ink', 5) for x in (-0.0062, 0.0002)], p(stroke([(-0.0070, 0.0040), (-0.003, 0.0020), (0.0010, 0.0040)], 0.0013), 'lip', 5),
               p([(-0.013, -0.026), (0.006, -0.026), (0.006, -0.014), (-0.013, -0.014)], 'cream', 5), p([(-0.010, -0.0205), (0.003, -0.0205), (0.003, -0.0190), (-0.010, -0.0190)], 'ink', 6),
               p([(0.014, -0.036), (0.030, -0.036), (0.030, 0.016), (0.018, 0.012)], 'white', 3), p([(0.0195, 0.014), (0.030, 0.014), (0.030, 0.036), (0.023, 0.034), (0.0190, 0.026)], 'skin_3', 4),
               p([(0.0195, 0.027), (0.030, 0.030), (0.030, 0.040), (0.022, 0.037)], 'hair_black', 5), p(stroke([(0.0215, 0.0205), (0.026, 0.0185), (0.030, 0.0200)], 0.0022), 'hair_black', 5)]
    back = [flat(rect(w - 0.003, h - 0.003, 0.001), 'paper_yellow', 0.0006), ink('Havaalanı', 0.0085, 'brush', 0.4).material('paper', 'ink').wear(bare=0).move(0, 0.0010, -0.012), ink('350', 0.0190, 'brush', 0.4).material('paper', 'red').wear(bare=0).move(0, 0.0010, 0.012)]
    both = join(card, *picture, join(back).turn(z=180))
    edge = tube(Curve(np.column_stack([rect(w + 0.004, h + 0.004, 0.004) @ np.diag([1, 1]), np.zeros(len(rect(w + 0.004, h + 0.004, 0.004)))])[:, [0, 2, 1]], True), 0.0021, sides=4, step=0.1, angle=40).material('brass', 'brass')
    stand = peg((0, 0, 0.044), (0, 0, 0.062), 0.0022, 5).material('brass', 'brass')
    return join(both, edge, stand).aim((0, 0, 1), up='y').move(0, 0.074, 0)


def photo_foot() -> Shape:
    return join(lathe([(0.0200, 0), (0.0195, 0.0040), (0.0060, 0.0070), (0.0042, 0.0135), (0, 0.0135)], 0, 11, wobble=0).smooth(45).material('brass', 'brass'))


def crown() -> Shape:
    """It smells of something called Ocean. Gold, red velvet, five points and a cross-eyed lion."""
    n = 20
    a = np.arange(n) / n * 2 * np.pi
    tall = np.where(np.arange(n) % 4 == 0, 0.050, np.where(np.arange(n) % 2 == 0, 0.031, 0.026))
    ring_ = lambda r, y: np.column_stack([np.cos(a) * r, np.broadcast_to(y, n), np.sin(a) * r])
    band = skin(np.stack([ring_(0.0335, 0.0), ring_(0.0350, 0.004), ring_(0.0330, 0.014), ring_(0.0372, tall)]).transpose(1, 0, 2), away=(0, 0.02, 0), loop_a=True, angle=45).material('brass', 'brass')
    in_ = skin(np.stack([ring_(0.0325, 0.012), ring_(0.0364, tall)]).transpose(1, 0, 2), towards=(0, 0.03, 0), loop_a=True).material('brass', 'brass')
    velvet = lathe([(0.0315, 0.012), (0.0325, 0.022), (0.0260, 0.034), (0.0120, 0.038), (0, 0.0385)], 0, 10, wobble=0).smooth(70).material('felt', 'red')
    tips = [ball(0.0044, 5, wobble=0).centre().move(np.cos(q) * 0.0374, 0.0530, np.sin(q) * 0.0374).material('resin', c) for q, c in zip(a[::4], ('blue', 'green', 'tomato', 'blue', 'green'))]
    gems = [flat([(0, -0.0046), (0.0034, 0), (0, 0.0046), (-0.0034, 0)], c, 0, 'resin').aim((np.cos(q), 0.1, np.sin(q)), up='y').move(np.cos(q) * 0.0352, 0.0085, np.sin(q) * 0.0352) for q, c in zip(a[2::4], ('tomato', 'blue', 'tomato', 'green', 'blue'))]
    return join(band, in_, velvet, *tips, *gems)


def shells(places, count: int, seed: int, spread) -> Shape:
    """Halves of sunflower shells. `places` gives a point and the way up for each of them."""
    rng = chance('shells', count, seed=seed)
    p, n = places(rng.normal(0, 1, (count, 2)) * spread)
    side = unit(np.cross(n, [0.3, 0, 1.0]))
    ahead = np.cross(n, side)
    t = rng.uniform(0, 2 * np.pi, count)[:, None]
    u, w = side * np.cos(t) + ahead * np.sin(t), ahead * np.cos(t) - side * np.sin(t)
    long = rng.uniform(0.0085, 0.0120, count)[:, None]
    wide, up = long * 0.42, n * (long * rng.choice([0.32, 0.20], count)[:, None])
    foot = p + n * 0.0006
    v = np.stack([foot - u * long * 0.5, foot + w * wide * 0.5 + u * long * 0.12, foot + u * long * 0.62, foot - w * wide * 0.5 + u * long * 0.12, foot + up + u * long * 0.08], 1)
    base = np.arange(count) * 5
    faces = np.concatenate([np.stack([base + i, base + (i + 1) % 4, base + 4], 1) for i in range(4)])
    s = Shape.from_faces(v.reshape(-1, 3), faces)
    if (s.face_vectors() * np.tile(n, (4, 1))).sum() < 0:
        s._turn_inside_out()
    pale = np.tile(rng.uniform(0, 1, count) < 0.35, 4).astype(float)
    return s.smooth(30).project(seed=6).wear(bare=0).material('wood', 'charcoal').material('wood', 'wool_cream', where=lambda c, m: pale)


def cone_of_seeds() -> Shape:
    """A cornet turned out of an old exercise, half full. Its tip is pushed down between tunnel and seat."""
    a = np.linspace(0, 2 * np.pi, 13)[:-1]
    top = np.column_stack([np.cos(a) * 0.036, 0.098 + 0.012 * np.cos(a - 0.6), np.sin(a) * 0.036])
    foot = np.column_stack([np.cos(a) * 0.003, np.full(12, 0.0), np.sin(a) * 0.003])
    out = skin(np.stack([foot, foot * 0.35 + top * 0.65, top], 1), away=(0, 0.07, 0), loop_a=True).material('paper', 'paper')
    in_ = skin(np.stack([foot * 0.35 + top * 0.65, top], 1), towards=(0, 0.09, 0), loop_a=True).material('paper', 'paper')
    heap = lathe([(0.0250, 0.066), (0.0170, 0.074), (0, 0.079)], 0, 9, wobble=0).smooth(60).material('wood', 'charcoal')
    lines = [skin([[np.array([np.cos(q) * r * 1.012, y, np.sin(q) * r * 1.012]) for y, r in ((k, 0.003 + (k / 0.098) * 0.033), (k + 0.0012, 0.003 + ((k + 0.0012) / 0.098) * 0.033))] for q in np.linspace(0.6, 2.4, 6)], away=(0, k, 0)).material('paper', 'blue_pale') for k in (0.045, 0.057, 0.069, 0.081)]

    def on_heap(q):
        out_ = np.hypot(*q.T)[:, None]
        q = q * np.minimum(1, 0.021 / np.maximum(out_, 1e-6))
        r = np.hypot(*q.T)
        return np.column_stack([q[:, 0], np.interp(r, (0, 0.0170, 0.0250), (0.079, 0.074, 0.066)), q[:, 1]]), unit(np.column_stack([q[:, 0] * 24, np.ones(len(q)), q[:, 1] * 24]))
    some = shells(on_heap, 20, 9, 0.0125)
    return join(out, in_, heap, *lines, some)


TO_DRIVER = np.radians(120)         # on the bellows of the lever, from the right-hand side of the car


def _beads_on(points, r: float) -> list[Shape]:
    """Glass or amber on a string: the string runs through their middle and shows between them."""
    p = np.asarray(points, float)
    way = unit(np.gradient(p, axis=0))
    one = lathe([(0, -r), (r * 0.90, -r * 0.42), (r * 0.90, r * 0.42), (0, r)], 0, 7, wobble=0)
    one.hint = unit(one.v)
    return [one.copy().smooth(180).aim(w).move(q) for q, w in zip(p, way)]


def prayer_beads() -> Shape:
    """Thirty-three, of amber or something that would like to be amber, twice round the foot of the gear lever,
    where they have slid down to. On the side of the driver the long bead with its tassel lies on the bellows."""
    n = 33
    u = np.linspace(0, 4 * np.pi, 800)
    up = 0.5 - 0.5 * np.cos(u / 2)
    # On the far side one round crosses the other, and has to go over it.
    over = 0.0085 * np.exp(-((u - 3 * np.pi) / 0.55) ** 2)
    r, y = 0.0272 - 0.0030 * up + over, 0.0790 + 0.0082 * up
    turn = u + TO_DRIVER
    round_ = np.column_stack([np.cos(turn) * r, y, np.sin(turn) * r])
    line = Curve(round_)
    at = np.array([line.at(k) for k in np.linspace(0.016, 0.984, n)])
    string = tube(Curve(round_[::21]), 0.0011, sides=3, step=1, angle=30).material('rope', 'sour_cherry')
    small = join(_beads_on(at, 0.0045)).material('resin', 'orange', 0.4)
    low = round_[0] + [0, -0.004, 0]
    down = np.array([np.cos(TO_DRIVER) * 0.46, -0.89, np.sin(TO_DRIVER) * 0.46])
    long = lathe([(0.0020, 0.004), (0.0046, 0.0), (0.0036, -0.012), (0.0054, -0.017), (0.0022, -0.022)][::-1], 0, 8, wobble=0).smooth(60).material('resin', 'orange', 0.4)
    knot = lathe([(0.0022, -0.030), (0.0044, -0.027), (0.0022, -0.022)], 0, 7, wobble=0).smooth(80).material('rope', 'sour_cherry')
    rng = chance('tassel')
    threads = []
    for k in range(11):
        a, r = k * 2.4, 0.0080 * np.sqrt((k + 0.5) / 11)
        x, z = np.cos(a) * r, np.sin(a) * r
        line = [(x * 0.25, -0.0285, z * 0.25), (x * 0.85, -0.043, z * 0.85), (x * 1.05, -0.066 + rng.uniform(-0.002, 0.003), z * 1.05)]
        threads.append(loft([[np.array(q) + [np.cos(b) * 0.0016, 0, np.sin(b) * 0.0016] for b in (0, 2.1, 4.2)] for q in line], ends=False, angle=80).material('rope', 'sour_cherry'))
    return join(string, small, join(long, knot, *threads).aim(-down).move(low))


def receipts() -> Shape:
    """Under a bulldog clip on his visor, about four months of them."""
    rng, out = chance('receipts'), []
    for k in range(7):
        w, long = rng.uniform(0.046, 0.058), rng.uniform(0.085, 0.125)
        z = np.linspace(0, long, 3)
        y = -0.0010 * k - 0.0002 - 0.028 * (z / 0.12) ** 2 * (0.4 + 0.11 * k)
        rows = np.stack([np.column_stack([np.full(3, x), y, z]) for x in (-w / 2, w / 2)])
        one = skin(rows, towards=(0, -9, 0)).material('paper', ('white', 'paper_yellow', 'white', 'pink')[k % 4])
        out.append(one.turn(y=rng.normal(0, 7)).move(rng.normal(0, 0.004), 0, 0))
    clip = loft([[(-0.024, -0.016, -0.002), (0.024, -0.016, -0.002), (0.024, 0.004, -0.002), (-0.024, 0.004, -0.002)], [(-0.024, -0.0125, 0.022), (0.024, -0.0125, 0.022), (0.024, -0.0005, 0.022), (-0.024, -0.0005, 0.022)]]).material('steel', 'zinc')
    ears = [wire([(-0.010, y, 0.000), (-0.006, y * 1.5 - 0.004, -0.022), (0.006, y * 1.5 - 0.004, -0.022), (0.010, y, 0.000)], 0.0014, 4).material('steel', 'steel') for y in (-0.015, )]
    return join(*out, clip, *ears)


def loose_receipts() -> Shape:
    """And those that didn't find room there."""
    rng, out = chance('loose'), []
    for x, s, turn in ((0.420, 0.040, 34), (0.452, 0.060, -12), (0.385, 0.066, 71), (0.500, 0.034, 8)):
        q = skin([[(a, 0.0014 + 0.010 * (abs(b) / 0.05) ** 2 * (0.5 + rng.uniform(0, 1)), b) for a in (-0.024, 0.024)] for b in np.linspace(-0.045, 0.045, 5)], towards=(0, 9, 0)).material('paper', ('white', 'paper_yellow', 'pink', 'white')[len(out) % 4])
        text_ = [flat([(-0.017, k), (0.012, k), (0.012, k + 0.0016), (-0.017, k + 0.0016)], 'grey_cool', 0.0050) for k in (-0.012, -0.004, 0.004)]
        out.append(PAD.drape(join(q, *text_).turn(y=turn), x, s, 0.001))
    return join(out)


def pillow() -> Shape:
    """For the rank, between two and four. It has the shape of the window it leans on, and of one cheek."""
    c = Stuffed(0.36, 0.25, 0.062, r=0.058, field=0.7, pipes=0, rows=3, crown=0.030, corner=5, bend=lambda p: p - np.outer(np.exp(-((p[:, 0] - 0.03) / 0.08) ** 2 - ((p[:, 2]) / 0.07) ** 2) * 0.030 * (p[:, 1] > 0.05), [0, 1, 0]))
    top = c.cover(cord=0.0030, sewn=False).material('weave', 'white')
    under = Stuffed(0.36, 0.25, 0.062, r=0.058, field=0.7, pipes=0, rows=2, crown=0.030, corner=5).cover(cord=0.002, sewn=False).scale(1, -0.5, 1).material('weave', 'white')
    rng = chance('pillow')
    flowers = []
    for i, x in enumerate(np.linspace(-0.62, 0.62, 5)):
        for z in ((-0.55, 0.52) if i % 2 else (-0.68, -0.04, 0.60)):
            colour = ('pink', 'turquoise', 'mustard')[int(rng.integers(3))]
            flowers.append(c.drape(join(flat(star(0.024, 0.013, 5), colour, 0.0010, 'weave'), flat(disc(0.0075, 5), 'yellow', 0.0016, 'weave')).turn(y=rng.uniform(0, 60)), x, z, 0.0008))
    return join(top, under, *flowers)


def on_wheel() -> Shape:
    """Insulating tape over the crack at ten o'clock, and at two a knob clamped on, so that one hand is enough.
    There is a scorpion in the knob."""
    parts = []
    n, m = 7, 7
    for a0, a1, k, colour in ((-66, -34, 1.16, 'oil_black'), (-52, -47, 1.22, 'oil_black')):
        a, b = np.radians(np.linspace(a0, a1, n if a1 - a0 > 10 else 2)), np.arange(m) / m * 2 * np.pi
        aa, bb = np.meshgrid(a, b, indexing='ij')
        thick = THICK * k * (1 + 0.025 * (np.arange(len(a)) % 2)[:, None])
        r = RIM + np.cos(bb) * thick
        s = Shape.grid(np.stack([np.sin(aa) * r, np.sin(bb) * thick * 1.08, -np.cos(aa) * r], -1), False, True)
        core = np.column_stack([np.sin(np.arctan2(s.face_centres()[:, 0], -s.face_centres()[:, 2])) * RIM, 0 * s.face_centres()[:, 0], -np.cos(np.arctan2(s.face_centres()[:, 0], -s.face_centres()[:, 2])) * RIM])
        if (s.face_vectors() * (s.face_centres() - core)).sum() < 0:
            s._turn_inside_out()
        parts.append(s.smooth(25).project().material('vinyl', colour))
    t = np.radians(47)
    at = np.array([np.sin(t) * RIM, 0, -np.cos(t) * RIM])
    clamp = brick(0.030, 0.030, 0.018, 0.004, wobble=0).centre().turn(y=-47).move(at).material('steel', 'zinc')
    knob_ = lathe([(0.0090, 0.012), (0.0090, 0.020), (0.0205, 0.026), (0.0240, 0.036), (0.0215, 0.046), (0.0165, 0.050)], 0, 10, wobble=0).smooth(55).material('resin', 'sour_cherry')
    dome = lathe([(0.0165, 0.050), (0.0100, 0.0545), (0, 0.0560)], 0, 10, wobble=0).smooth(70).material('resin', 'orange', 0.4)
    ink_ = [flat(q, 'oil_black', 0.0566) for q in (disc(0.0042, 7), stroke([(0, -0.003), (0.0010, -0.0085), (0.0060, -0.0095), (0.0075, -0.0045)], 0.0024))] + [flat(stroke([(0, 0.002), (s * 0.0060, 0.0040), (s * 0.0062, 0.0085)], 0.0018), 'oil_black', 0.0564) for s in (-1, 1)]
    return join(*parts, clamp, join(knob_, dome, *ink_).turn(y=20).move(at))


def towel() -> Shape:
    """Over the edge of his door, for the arm that lives outside."""
    z = np.linspace(-0.285, -0.015, 9)
    rows = []
    for x, y, k in ((0.733, 0.748, 1.0), (0.728, 0.815, 0.6), (0.700, 0.900, 0.3), (0.682, 0.938, 0.1), (0.668, 0.9465, 0.0)):
        rows.append(np.column_stack([np.full(9, x) - 0.013 - 0.006 * k * np.sin(z * 62), y + 0.006 * np.sin(z * 25) * k, z + 0.012 * (k - 0.5) * np.sin(z * 9)]))
    s = skin(np.stack(rows), towards=(0, 1.1, 0.02), angle=70)
    return s.material('knit', 'white').material('knit', 'turquoise', where=lambda c, n: (c[:, 1] < 0.80).astype(float))


def no_smoking() -> Shape:
    """Enamel, screwed on by whoever had the car before."""
    sign = stack((0.058, 0.0400, 0.005, 0), (0.058, 0.0400, 0.005, 0.0016), steps=1).material('enamel', 'white')
    ring_ = cut_out(disc(0.0168, 18), 0.0006, 0, [disc(0.0132, 18)], back=False).move(0, 0.0014, 0).material('enamel', 'red')
    smoke = [flat([(-0.0105, -0.0020), (0.006, -0.0020), (0.006, 0.0020), (-0.0105, 0.0020)], 'grey_cool', 0.0018), flat([(0.006, -0.0020), (0.0105, -0.0020), (0.0105, 0.0020), (0.006, 0.0020)], 'orange', 0.0018)]
    screws = [flat(disc(0.0016, 6, (x, 0)), 'zinc', 0.0019, 'steel') for x in (-0.0245, 0.0245)]
    return join(sign, ring_, *smoke, *screws, flat(stroke([(-0.0104, 0.0104), (0.0104, -0.0104)], 0.0036), 'red', 0.0024))


def fikret(pack) -> None:
    say = lambda name, shape, parent, **more: pack.add(f'wear:taxi:{name}', shape, parent=parent, allow=('floating', 'double'), **more)
    for state, old in (('new', 0.12), ('worn', 1.0)):
        say(f'beads_{state}', seat_cover(old), f'is:{state}:seat_driver')
    say('meter', on_pad(meter(), 0.026, 0.058, -9), 'dash_pad', fills=('dash_1',))
    p, n = PAD.lift([[0.212, 0.062]])
    foot = p[0] + n[0] * 0.001
    say('photo_foot', on_pad(photo_foot(), 0.212, 0.062), 'dash_pad', fills=('dash_2',))
    # It looks at the driver. `turned` it looks at the seats behind.
    pack.add('wear:taxi:photo', photograph(), at=foot + [0, 0.010, 0], turn=(0, -46, 0), parent='wear:taxi:photo_foot', axis=(0, 1, 0), ends=(0, 180), allow=('floating', 'double', 'flipped'))
    pack.grip('photo', foot + [0, 0.105, 0], aim='y', parent='wear:taxi:photo')
    say('crown', on_pad(crown(), 0.330, 0.058, 20), 'dash_pad')
    say('receipts_loose', loose_receipts(), 'dash_pad', fills=('dash_3',))
    # Five eyes, from the largest to the smallest.
    hang = np.array([0, 1.345, -0.244])
    big = lambda r, sides: eye(r, sides, back=True)
    string = wire([hang, hang + [0.002, -0.050, 0.004], hang + [0, -0.112, 0.006]], 0.0016, 4).material('rope', 'blue')
    say('eye_1', join(string, big(0.029, 28).aim('z', up='y').move(hang + [0, -0.140, 0.006]), *[one.material('resin', c) for one, c in zip(_beads_on(hang + [[0.001, -0.070 - k * 0.014, 0.005] for k in range(3)], 0.0056), ('white', 'blue', 'white'))]), 'roof_irons', fills=('mirror_hang',))
    say('eye_2', on_face(eye(0.0185, 28), -0.606, 0.902, 0.0006), 'dash')
    fob = pack.find('dock:key_fob').at
    say('eye_3', join(wire([fob + [0, 0.002, 0], fob + [0.001, -0.012, 0]], 0.0013, 4).material('rope', 'blue'), big(0.0140, 20).aim((0.3, 0.2, 1), up='y').move(fob + [0, -0.025, 0])), 'key_ring', fills=('key_fob',))
    say('eye_4', on_face(eye(0.0105, 20), 0.112, 0.7905, 0.0010), 'dash')
    say('eye_5', on_face(eye(0.0075, 16), 0.1500, 0.9060, 0.0010), 'dash')
    say('no_smoking', on_face(no_smoking().turn(y=2), 0.528, 0.8205, 0.0042), 'glove_lid')
    say('wheel', on_wheel(), 'steering', at=WHEEL, aim=WAY, up='y')
    say('prayer_beads', prayer_beads().aim(LEAN).move(GEAR + [0, 0.004, 0]), 'gear_lever', pivot=GEAR)
    visor = pack.find('visor_driver')
    say('receipts', receipts().turn(y=0).transform(visor.turn).move(visor.at + visor.turn @ np.array([-0.055, -0.0105, 0.012])), 'visor_driver')
    say('towel', towel().flip('x'), 'card_fl')
    # The pillow lies in the corner behind him.
    say('pillow', pillow().aim((0.42, 0.42, -1), up=(-0.5, 1, 0)).move(-0.375, 0.655, 0.905), 'slot:seat_rear', fills=('seat_rear_1',))
    # Shells: round his feet, down between the seats, along the dashboard; most of all where he thinks nobody looks.
    floor = lambda x, z, y: (lambda q: (np.column_stack([x + q[:, 0], np.full(len(q), y), z + q[:, 1]]), np.tile([0, 1.0, 0], (len(q), 1))))
    say('shells', join(shells(floor(-0.360, -0.150, FLOOR + 0.0165), 34, 1, (0.075, 0.060)), shells(floor(-0.02, 0.36, 0.3870), 22, 2, (0.030, 0.075)), shells(floor(0.36, -0.20, FLOOR + 0.0050), 10, 3, (0.080, 0.080)),
                       shells(floor(-0.30, 0.50, FLOOR + 0.0050), 11, 4, (0.10, 0.035))), 'carpet')
    say('shells_up', shells(lambda q: PAD.lift(np.column_stack([-0.200 + q[:, 0], np.clip(0.085 + q[:, 1], 0.03, 0.105)])), 10, 5, (0.080, 0.012)), 'dash_pad')
    say('seeds', cone_of_seeds().turn(x=4, z=20).move(0.1065, 0.3700, 0.030), 'carpet')
