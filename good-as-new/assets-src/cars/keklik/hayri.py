"""What Hayri Bey keeps in his Keklik. He taught geography for forty years. Everything lies parallel to
something, everything has its place, and the seat beside him has been kept as it was.

Nothing here explains itself: a box of parking tickets in order of date, one row with a tab for every
ten years; a cushion nobody has leaned on lately, and a scarf folded on it.
"""
import numpy as np

from lib import *
from lib.lean import bar, brick, cut_out, ink, stroke, wire
from lib.shape import unit
from cars.keklik import seats
from cars.keklik.board import PAD
from cars.keklik.helm import GEAR, KNOB, RIM, THICK, WAY, WHEEL
from cars.keklik.lining import SHELF
from cars.keklik.seats import Stuffed
from cars.keklik.sewn import Skin, flat, skin, stack, stitches


def on_pad(shape: Shape, x: float, s: float, turn=0.0) -> Shape:
    """Stands something on the padding, facing whoever sits behind it."""
    p, n = PAD.lift([[x, s]])
    return shape.turn(y=turn).aim(unit(n[0] + [0, 1.2, 0]), up='-z').move(p[0] + n[0] * 0.001)


def wheel_cover() -> Shape:
    """Dark green leather, laced by hand along the inside, without a spot. He puts a cloth over it in summer."""
    n, m = 40, 7
    a, b = np.arange(n) / n * 2 * np.pi, np.arange(m) / m * 2 * np.pi
    aa, bb = np.meshgrid(a, b, indexing='ij')
    thick = THICK * (1.30 + 0.018 * np.sin(aa * 11))
    r = RIM + np.cos(bb) * thick
    body = Shape.grid(np.stack([np.sin(aa) * r, np.sin(bb) * thick * 1.08, -np.cos(aa) * r], -1), True, True)
    middle = body.face_centres()
    k = np.hypot(middle[:, 0], middle[:, 2])
    if (body.face_vectors() * (middle - np.column_stack([middle[:, 0] / k * RIM, 0 * k, middle[:, 2] / k * RIM]))).sum() < 0:
        body._turn_inside_out()
    body.smooth(75).project(seed=8).material('vinyl', 'green_dark', 0.15, clean=True).wear(bare=0, dirt=0)
    t = np.linspace(0, 2 * np.pi, 90)
    q = 2.55                         # degrees round the rim's own section, turned to the driver, on the inner side
    rr, y = RIM + np.cos(q) * THICK * 1.34, np.sin(q) * THICK * 1.34 * 1.08
    line = np.column_stack([np.sin(t) * rr, np.full(90, y), -np.cos(t) * rr])
    out = np.column_stack([np.sin(t) * np.cos(q), np.full(90, np.sin(q)), -np.cos(t) * np.cos(q)])
    return join(body, stitches(line, out, 0.0190, 0.0042, 'wool_cream', 38, long=0.80))


def cloth() -> Shape:
    """A yellow duster over the gear lever, its corners level. It is let fall onto the knob here and hangs as it
    likes: a net of threads that don't stretch, and what stands in their way. In the car's own place."""
    half, hem, n = 0.098, 0.0045, 15
    line = np.concatenate([[-half], np.linspace(-half + hem, half - hem, n - 2), [half]])
    a, b = (g.ravel() for g in np.meshgrid(line, line, indexing='ij'))
    way = unit(KNOB - GEAR)
    middle = KNOB + way * 0.011
    r2 = np.sqrt(0.5)
    p = np.column_stack([(a - b) * r2, np.full(n * n, 0.032), (a + b) * r2]) + middle
    flat_ = p.copy()
    idx = np.arange(n * n).reshape(n, n)
    ties = []                       # threads that share no knot can be pulled straight at once
    for di, dj, soft in ((0, 1, 1.0), (1, 0, 1.0), (1, 1, 0.15), (1, -1, 0.15), (0, 2, 0.02), (2, 0, 0.02)):
        for odd in range(2 * max(di, abs(dj))):
            i, j = np.meshgrid(np.arange(n - di), np.arange(max(0, -dj), n - max(0, dj)), indexing='ij')
            pick = ((i if di else j) % (2 * max(di, abs(dj)))) == odd
            one, two = idx[i[pick], j[pick]], idx[i[pick] + di, j[pick] + dj]
            ties.append((one, two, np.sqrt(((flat_[one] - flat_[two]) ** 2).sum(1)), soft))
    old, top = p.copy(), idx[n // 2, n // 2]
    for _ in range(900):
        speed = (p - old) * 0.965
        old = p.copy()
        p = p + speed - np.array([0, 9.8, 0]) * 0.006 ** 2
        for _ in range(14):
            for one, two, long, soft in ties:
                d = p[two] - p[one]
                far = np.sqrt((d * d).sum(1))
                move = d * ((far - long) / np.maximum(far, 1e-9) * 0.5 * soft)[:, None]
                p[one] += move
                p[two] -= move
            # The knob, an egg; below it the rod; at the foot its boot of rubber.
            d = p - middle
            up = d[:, 0] * way[0] + d[:, 1] * way[1] + d[:, 2] * way[2]
            side = d - up[:, None] * way
            egg = np.sqrt((side * side).sum(1) / 0.0290 ** 2 + up ** 2 / 0.0295 ** 2)
            p = np.where((egg < 1)[:, None], middle + d / np.maximum(egg, 1e-6)[:, None], p)
            far = np.sqrt((side * side).sum(1))
            room = np.where(up < -0.02, 0.0095, 0.0)
            p = np.where((far < room)[:, None], p + side * ((room - far) / np.maximum(far, 1e-6))[:, None], p)
            p[top] = middle + [0, 0.0296, 0]                # wool on bakelite: it doesn't slide
        held = egg < 1.06
        old = np.where(held[:, None], p - (p - old) * 0.2, old)
    rows = p.reshape(n, n, 3)
    s = skin(rows, towards=middle + [0, 0.2, 0], angle=75)
    ring_ = np.zeros((n - 1, n - 1), bool)
    ring_[[0, -1]] = ring_[:, [0, -1]] = True
    s.material('felt', 'yellow').material('felt', 'tomato', where=lambda c, m: ring_.ravel())
    s.v += s.point_normals() * 0.0010
    under = s.copy()
    under.v -= s.point_normals() * 0.0014
    under._turn_inside_out()
    return join(s, under)


def notebook() -> Shape:
    """Every noise with its date, its time and the weather. The fourth volume; a rubber band keeps it shut,
    a pencil lies beside it, sharp."""
    w, d, h = 0.074, 0.104, 0.0135
    cover = lambda y: brick(w, 0.0022, d, 0.0008, wobble=0).move(0, y, 0).material('cardboard', 'navy')
    pages = brick(w - 0.005, h - 0.0044, d - 0.005, 0.0006, wobble=0, open_=('-y', 'y')).move(0.0015, 0.0022, 0).material('paper', 'paper')
    spine = brick(0.0060, h, d, 0.0012, wobble=0).move(-w / 2, 0, 0).material('weave', 'tomato')
    label = flat(rect(0.050, 0.030, 0.002), 'paper_yellow', h + 0.0003).move(0.002, 0, -0.020)
    words = ink('Sesler', 0.0088, 'brush', 0.2).material('paper', 'ink').wear(bare=0).move(0.002, h + 0.0005, -0.0240)
    number = ink('4', 0.0088, 'brush', 0.2).material('paper', 'ink').wear(bare=0).move(0.002, h + 0.0005, -0.0110)
    band = stack((0.0070, d + 0.0020, 0.0008, -0.0004), (0.0070, d + 0.0020, 0.0008, h + 0.0012), steps=1).move(0.026, 0, 0).material('rubber', 'rag_red')
    pencil = join(bar((0.0520, 0.0036, -0.046), (0.0520, 0.0036, 0.036), 0.0036, 6).material('paint', 'yellow'), lathe([(0.0036, 0), (0.0009, 0.011), (0, 0.0118)], 0, 6, wobble=0).aim((0, 0, -1)).move(0.0520, 0.0036, -0.046).material('wood', 'pine'),
                  bar((0.0520, 0.0036, 0.036), (0.0520, 0.0036, 0.0425), 0.0037, 6).material('rubber', 'pink'))
    return join(cover(0), pages, cover(h - 0.0022), spine, label, words, number, band, pencil)


def tickets() -> Shape:
    """Forty years of parking, paid: a cigar box, the slips upright in it by date, the oldest brown and the
    last one still white. A tab for every ten years."""
    w, d, h, t = 0.186, 0.064, 0.040, 0.0040
    wood = ('wood', 'oak')
    walls = [brick(w, h, t, 0.0010, wobble=0).move(0, 0, z) for z in (-d / 2, d / 2)] + [brick(t, h, d - t, 0.0010, wobble=0).move(x, 0, 0) for x in (-w / 2 + t / 2, w / 2 - t / 2)]
    paper_ = flat([(-0.030, -0.011), (0.030, -0.011), (0.030, 0.011), (-0.030, 0.011)], 'paper_yellow').aim('z', up='y').move(0, h / 2, d / 2 + t / 2 + 0.0004)
    stamp = ink('Park', 0.0105, 'brush', 0.2).material('paper', 'ink').wear(bare=0).aim('z', up='y').move(0, h / 2, d / 2 + t / 2 + 0.0008)
    rng, slips = chance('tickets'), []
    tones = [('card', 0.0), ('paper_yellow', 0.25), ('paper', 0.55), ('white', 0.85)]
    for i in range(40):
        s = i / 39
        x = -w / 2 + 0.012 + s * (w - 0.024)
        colour = [c for c, k in tones if s >= k][-1]
        tall, deep = 0.050 + rng.normal(0, 0.0007), 0.047
        lean = 0.0030
        slips.append(skin([[(x, 0.004, z), (x + lean, tall, z)] for z in (-deep / 2, deep / 2)], towards=(-9, 9, 0)).material('paper', colour))
        slips.append(skin([[(x + 0.0010, 0.004, z), (x + lean + 0.0010, tall, z)] for z in (-deep / 2, deep / 2)], towards=(9, 0, 0)).material('paper', colour))
        slips.append(leaf_top(x + lean, tall, deep, colour))
        if i % 10 == 9 or i == 0:
            tab = -0.016 + 0.0085 * (i // 10 if i else -0.6)
            slips.append(skin([[(x + lean + 0.0003, tall - 0.002, z), (x + lean + 0.0014, tall + 0.0120, z)] for z in (tab - 0.0058, tab + 0.0058)], towards=(-9, 9, 0)).material('cardboard', 'tomato'))
            back = slips[-1].copy()
            back._turn_inside_out()
            slips.append(back)
    return join(join(walls).material(*wood), paper_, stamp, *slips)


def leaf_top(x, y, deep, colour) -> Shape:
    return skin([[(x, y, z), (x + 0.0010, y, z)] for z in (-deep / 2, deep / 2)], towards=(0, 99, 0)).material('paper', colour)


READS = (-20, 60)                                # degrees at the lowest and the highest stroke
LOW, STEP, BULB = 0.0205, 0.0068, 0.0130


def thermometer() -> Shape:
    """On a sucker, dead straight: enamel, with a red thread that he believes more than the radio."""
    board_ = cut_out(rounded([(-0.0150, 0), (0.0150, 0), (0.0150, 0.086), (0, 0.094), (-0.0150, 0.086)], 0.005, 2), 0.0040, 0.001).material('enamel', 'white')
    y = 0.0043
    tube_ = flat(stadium(0.068, 0.0052), 'grey_cool', y, 'lens').turn(y=90).move(0, 0, -0.0475)
    bulb = flat(disc(0.0042, 9, (0, BULB)), 'tomato', y + 0.0004, 'paint')
    marks = [flat([(s * 0.0040, LOW - 0.0005 + k * STEP), (s * (0.0098 if k % 2 == 0 else 0.0070), LOW - 0.0005 + k * STEP), (s * (0.0098 if k % 2 == 0 else 0.0070), LOW + 0.0005 + k * STEP), (s * 0.0040, LOW + 0.0005 + k * STEP)], 'ink', y) for k in range(9) for s in (1, -1)]
    foot = lathe([(0.0150, 0), (0.0142, 0.0030), (0.0060, 0.0085), (0.0050, 0.0140)], 0, 14, wobble=0).smooth(50).material('rubber', 'tomato')
    return join(_stood(join(board_, tube_, bulb, *marks)), foot)


def _stood(shape: Shape) -> Shape:
    return shape.aim((0, 0.30, 1), up='y').move(0, 0.0115, 0)


def thread(pack, parent, x: float, s: float) -> None:
    """What rises in it: drawn as long as it can get, from the bulb up, and shortened by the game."""
    corners = Shape.from_faces([(0, 0.0046, -BULB), (0, 1.0046, -BULB), (0, 0.0046, -BULB - 1)], [(0, 1, 2)])
    at, out, up = on_pad(_stood(corners), x, s).v
    top = LOW + 8 * STEP - BULB
    red = flat([(-0.0011, 0), (0.0011, 0), (0.0011, top), (-0.0011, top)], 'tomato', 0, 'paint')
    pack.add('thermometer_thread', red, at=at, aim=out - at, up=up - at, parent=parent, axis=(0, 0, 1), ends=((LOW - BULB) / top, 1), shows='ambient', reads=READS, allow=('floating', 'double'))


def globe() -> Shape:
    """A pencil sharpener from the staff room: seas, and as much land as fits."""
    r = 0.0235
    ball_ = ball(r, 16, wobble=0).material('enamel', 'blue')
    lands = [[(-60, 8), (-40, 2), (-38, -18), (-56, -40), (-68, -20)], [(-120, 60), (-70, 55), (-62, 36), (-86, 18), (-112, 32)], [(-12, 32), (28, 32), (46, 10), (28, -30), (12, -30), (6, 4), (-14, 8)],
             [(-6, 42), (30, 66), (90, 72), (150, 62), (122, 26), (78, 10), (50, 26), (24, 40)], [(116, -16), (146, -14), (150, -34), (120, -32)]]
    out = []
    for k, q in enumerate(lands):
        s = flat([(a, b) for a, b in q], ('green', 'olive', 'mustard', 'green', 'orange')[k], 0, 'paint').slice('x', list(range(-150, 180, 20))).slice('z', list(range(-80, 90, 20)))
        a, b = np.radians(s.v[:, 0]), np.radians(-s.v[:, 2])
        n = np.column_stack([np.cos(b) * np.sin(a), np.sin(b), np.cos(b) * np.cos(a)])
        s.v = n * r * 1.006
        s.hint = n
        if (s.face_vectors() * s.face_centres()).sum() < 0:
            s._turn_inside_out()
        out.append(s)
    world = join(ball_.centre(), *out).turn(z=-23, y=-24)
    arc = tube(Curve([(np.cos(t) * r * 1.17, np.sin(t) * r * 1.17, 0) for t in np.radians(np.linspace(-113, 67, 9))]), 0.0019, sides=5, step=1, angle=30).material('brass', 'brass')
    foot = lathe([(0.0185, 0), (0.0185, 0.0045), (0.0100, 0.0085), (0.0040, 0.0125)], 0, 14, wobble=0).smooth(40).material('bakelite', 'bakelite_brown')
    return join(join(world, arc).move(0, r * 1.17 + 0.0110, 0), foot)


def cushion_for_her() -> Shape:
    """Crocheted, with a rose, and a lace round it. There is no hollow in it."""
    c = Stuffed(0.30, 0.30, 0.058, r=0.048, field=0.72, pipes=0, rows=4, crown=0.022, corner=5)
    top = c.cover(cord=0.0050, sewn=False).material('knit', 'wool_cream')
    under = Stuffed(0.30, 0.30, 0.058, r=0.048, field=0.72, pipes=0, rows=2, crown=0.022, corner=5).cover(cord=0.002, sewn=False).scale(1, -0.55, 1).material('knit', 'wool_cream')
    petals = []
    for ring_, (count, r, size, colour) in enumerate(((7, 0.056, 0.034, 'sour_cherry'), (5, 0.030, 0.030, 'tomato'), (1, 0, 0.018, 'mustard'))):
        for k in range(count):
            a = k / count * 360 + ring_ * 20
            petals.append(c.drape(flat(disc(1, 8) * [size, size * 0.8], colour, 0.002 + ring_ * 0.0022, 'knit').move(r, 0, 0).turn(y=a), 0, 0, 0.0))
    leaves = [c.drape(flat([(0.070, -0.012), (0.105, 0), (0.070, 0.012), (0.058, 0)], 'green', 0.0012, 'knit').turn(y=a), 0, 0, 0.0) for a in (35, 155, 275)]
    # The lace is sewn to the seam all the way: it only swings out between two stitches.
    rim = c._rim(72)
    x, z = c._plan(*rim.T)
    y = c.h - c.r
    line = np.column_stack([x, np.full(len(x), y), z])
    out = unit(np.column_stack([x, 0 * x, z]))
    wave = np.array([0.0035, 0.0155, 0.0155])[np.arange(len(x)) % 3]
    lace = [skin(np.stack([line - out * 0.002 + [0, h, 0], line + out * wave[:, None] + [0, h * 0.3 - 0.002, 0]]), towards=way, loop_b=True, angle=60).material('knit', 'sour_cherry') for h, way in ((0.0050, (0, 9, 0)), (0.0044, (0, -9, 0)))]
    return join(top, under, *petals, *leaves, *lace)


def scarf() -> Shape:
    """Folded in four, white dots on dark red. It smells of cologne, but that is for the nose."""
    layers = [stack((0.150 - k * 0.003, 0.096 - k * 0.002, 0.010, k * 0.0075), (0.153 - k * 0.003, 0.099 - k * 0.002, 0.012, k * 0.0075 + 0.0036), (0.148 - k * 0.003, 0.094 - k * 0.002, 0.010, k * 0.0075 + 0.0074), angle=70).turn(y=k * 0.8) for k in range(2)]
    dots = [flat(disc(0.0042, 6), 'white', 0.0153, 'weave').move(x, 0, z) for i, x in enumerate(np.linspace(-0.058, 0.058, 6)) for z in np.linspace(-0.032, 0.032, 4) + (0.008 if i % 2 else -0.004)]
    return join(join(layers).material('weave', 'sour_cherry'), *dots)


PAGE = (0.360, 0.270)


def _paper(q):
    """The sheet as it lies: a fold down its middle that never goes flat, one across, and the corner by the tunnel up."""
    u, v = q.T
    y = 0.0100 + 0.0095 * np.exp(-np.abs(u - 0.004) / 0.022) + 0.0045 * np.exp(-np.abs(v + 0.020) / 0.016) + 0.0022 * np.sin(u * 31 + v * 17)
    lift = np.clip((-u / PAGE[0] - v / PAGE[1]) * 1.0 - 0.52, 0, 1)
    return np.column_stack([u + 0.10 * lift ** 2, y + 0.36 * lift ** 1.6, -v - 0.06 * lift ** 2])


U = np.array([-0.5, -0.40, -0.27, -0.13, -0.045, 0.011, 0.07, 0.17, 0.34, 0.5]) * PAGE[0]
V = np.array([-0.5, -0.38, -0.24, -0.13, -0.074, -0.02, 0.10, 0.30, 0.5]) * PAGE[1]


def _printed(q):
    """The same, but as flat between its corners as it is drawn: what is printed must not dive under it."""
    corners = _paper(np.stack(np.meshgrid(U, V, indexing='ij'), -1).reshape(-1, 2)).reshape(len(U), len(V), 3)
    i, j = np.clip(np.searchsorted(U, q[:, 0]) - 1, 0, len(U) - 2), np.clip(np.searchsorted(V, q[:, 1]) - 1, 0, len(V) - 2)
    s, t = ((q[:, 0] - U[i]) / (U[i + 1] - U[i]))[:, None], ((q[:, 1] - V[j]) / (V[j + 1] - V[j]))[:, None]
    return (corners[i, j] * (1 - s) + corners[i + 1, j] * s) * (1 - t) + (corners[i, j + 1] * (1 - s) + corners[i + 1, j + 1] * s) * t


def newspaper() -> Shape:
    """Yesterday's, folded once, dropped where her shoes would be. The one thing in this car that lies askew."""
    w, h = PAGE
    rows = _paper(np.stack(np.meshgrid(U, V, indexing='ij'), -1).reshape(-1, 2)).reshape(len(U), len(V), 3)
    top = skin(rows, towards=(0, 9, 0), angle=35).material('paper', 'paper')
    under = skin(rows, towards=(0, 9, 0), angle=35).material('paper', 'paper').move(0, -0.0006, 0)
    under._turn_inside_out()
    # The leaves inside have slipped a little.
    leaves = [skin([[(x, 0.0062 - 0.002 * k, z) for x in (-0.5 * w, 0.5 * w)] for z in (-0.46 * h, 0.5 * h)], towards=(0, 9, 0)).material('paper', c).turn(y=turn).move(0.008 + 0.005 * k, 0, 0.007 + 0.004 * k) for k, (turn, c) in enumerate(((-1.6, 'white'), (2.2, 'paper')))]
    on = Skin(_printed, (0, 1, 0))
    line = lambda a, b, y, tall, colour='grey_warm': flat([(a, y - tall / 2), (b, y - tall / 2), (b, y + tall / 2), (a, y + tall / 2)], colour)
    name = ink('HABER', 0.0230, 'slab', 0.35).material('paper', 'red').wear(bare=0).move(-0.100, 0, -0.112)
    head = [ink(words, 0.0360, 'slab', 0.35).material('paper', 'ink').wear(bare=0).move(x, 0, -0.066) for words, x in (('KIŞ', -0.110), ('BİTTİ', 0.062))]
    print_ = [name, *head, line(-0.170, 0.170, 0.0915, 0.0016, 'ink'), line(-0.02, 0.170, 0.106, 0.0030)]
    # A photograph: hills with the sun behind them.
    print_ += [flat([(-0.170, -0.118), (-0.020, -0.118), (-0.020, 0.030), (-0.170, 0.030)], 'rag_grey'), flat(disc(0.018, 12, (-0.074, -0.010)), 'white', 0.0004),
               flat([(-0.170, -0.118), (-0.020, -0.118), (-0.020, -0.036), (-0.055, -0.052), (-0.095, -0.022), (-0.130, -0.058), (-0.170, -0.040)], 'grey_dark', 0.0008)]
    rng = chance('newspaper')
    for a in (-0.006, 0.086):
        for k, y in enumerate(np.linspace(0.026, -0.114, 13)):
            print_.append(line(a, a + (0.082 if k % 5 != 4 else rng.uniform(0.03, 0.06)), y, 0.0042))
    within = lambda s, axis, lines: [k for k in lines if s.v[:, axis].min() + 1e-4 < k < s.v[:, axis].max() - 1e-4]
    for i, s in enumerate(print_):
        for axis, name, lines in ((0, 'x', U.tolist()), (2, 'z', sorted((-V).tolist()))):
            if cuts := within(s, axis, lines):
                s = s.slice(name, cuts)
        print_[i] = on.drape(s, 0, 0, 0.0009)
    return join(top, under, *leaves, *print_)


def blanket() -> Shape:
    """A travelling rug on the shelf, folded to the width of the shelf, its fringe to the front."""
    out = []
    for k, colour in enumerate(('navy', 'sour_cherry', 'navy')):
        out.append(stack((0.300, 0.108, 0.014, k * 0.021), (0.306, 0.112, 0.016, k * 0.021 + 0.010), (0.298, 0.106, 0.014, k * 0.021 + 0.0208), angle=75).material('knit', colour))
    lines = [flat([(x - 0.004, -0.052), (x + 0.004, -0.052), (x + 0.004, 0.052), (x - 0.004, 0.052)], 'wool_cream', 0.0633, 'knit') for x in (-0.09, 0.0, 0.09)] + [flat([(-0.146, y - 0.003), (0.146, y - 0.003), (0.146, y + 0.003), (-0.146, y + 0.003)], 'mustard', 0.0635, 'knit') for y in (-0.028, 0.028)]
    return join(*out, *lines)


def maps() -> Shape:
    """Three road maps in the pocket of his door, by height."""
    out = []
    for z, tall, colour in ((-0.420, 0.690, 'green'), (-0.345, 0.672, 'mustard'), (-0.270, 0.654, 'tile_blue')):
        x = 0.7225
        card = brick(0.0075, tall - 0.50, 0.066, 0.0012, wobble=0).move(x, 0.50, z).material('paper', colour)
        band = flat(rect(0.050, 0.020, 0.001), 'cream').aim((-1, 0, 0), up='y').move(x - 0.0042, tall - 0.028, z)
        out += [card, band]
        out.append(flat(stroke([(-0.018, -0.004), (-0.004, 0.004), (0.006, -0.003), (0.019, 0.004)], 0.0022), 'tomato').aim((-1, 0, 0), up='y').move(x - 0.0046, tall - 0.028, z))
    return join(out)


def compass() -> Shape:
    """On the key ring: brass, and it points to the starter motor."""
    case = lathe([(0, -0.0050), (0.0150, -0.0050), (0.0170, -0.0020), (0.0170, 0.0030), (0.0150, 0.0050), (0.0135, 0.0036)], 0, 18, wobble=0).smooth(45).material('brass', 'brass')
    card = flat(disc(0.0140, 14), 'wool_cream', 0.0037)
    pin = [flat([(-0.0021, 0), (0.0021, 0), (0, s * 0.0110)] if s > 0 else [(0.0021, 0), (-0.0021, 0), (0, s * 0.0110)], c, 0.0041, 'paint') for s, c in ((1, 'tomato'), (-1, 'ink'))]
    return join(join(case, card, *pin).turn(y=28).aim((0.35, 0.25, 1), up='y').move(0, -0.0230, 0), wire([(0, 0.001, 0), (0.0012, -0.0065, 0)], 0.0013, 4).material('steel', 'steel'))


def hayri(pack) -> None:
    say = lambda name, shape, parent, **more: pack.add(f'wear:hayri:{name}', shape, parent=parent, allow=('floating', 'double'), **more)
    say('wheel', wheel_cover(), 'steering', at=WHEEL, aim=WAY, up='y')
    say('duster', cloth(), 'gear_lever', pivot=KNOB)
    say('notebook', on_pad(notebook(), 0.186, 0.050, 0), 'dash_pad')
    say('globe', on_pad(globe(), -0.066, 0.058, 0), 'dash_pad')
    say('tickets', on_pad(tickets(), 0.440, 0.048, 0), 'dash_pad', fills=('dash_3',))
    say('thermometer', on_pad(thermometer(), 0.075, 0.062, 0), 'dash_pad')
    thread(pack, 'wear:hayri:thermometer', 0.075, 0.062)
    pack.add('wear:hayri:fob', compass(), at=pack.find('dock:key_fob').at, parent='key_ring', fills=('key_fob',), allow=('floating',))
    for state, old in (('new', 0.12), ('worn', 0.7)):
        top = Stuffed(seats.WIDE, seats.DEEP, seats.TALL, r=0.034, field=0.66, ends=(0.84, 0.90), pipes=0, bend=seats.base(1.0, old))
        # It stands on its whole edge, sunk into the seat, and leans against the back.
        p = top.on([[0, 0.50]])[0]
        hers = join(cushion_for_her().aim((0, 0.32, -1), up='y').move(p + [0, 0.118, 0.052]), scarf().turn(x=-3).move(top.on([[0.0, -0.36]])[0] + [0, 0.0015, 0]))
        say(f'hers_{state}', hers, f'is:{state}:seat_passenger')
    say('newspaper', newspaper(), 'carpet', at=(0.420, 0.2665, -0.335), turn=(0, 21, 0))
    say('rug', blanket(), 'shelf', at=(0, SHELF + 0.0046, 1.098), fills=('parcel_shelf',))
    say('maps', maps().flip('x'), 'card_fl')

