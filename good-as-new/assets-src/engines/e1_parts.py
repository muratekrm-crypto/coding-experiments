"""What can be bought for E1 and what surrounds it, out of the car: each part once, clean, and beside it the
two boxes it comes in.

`part:<slot>` has the middle and the directions of `slot:<slot>` in `keklik_bay`, so it goes where the old one
was. `box:<slot>` is what the maker of the engine puts it in, `copy:<slot>` what everybody buys. Both stand on
their middle. The belt has its bad days here, loose, since on the car the view lays it round the pulleys.
"""
import numpy as np

from cars.keklik import bay
from engines import e1
from lib import *
from lib.lean import coarser, showing
from lib.shape import unit, vec

PACK = 'e1_parts'
LIMIT = 170_000

# Slot: (what is printed on the box, its number, how big the box is if the part can be folded or rolled up)
SOLD = {
    'dist_cap': ('DİSTRİBÜTÖR KAPAĞI', '13.0212', None), 'rotor': ('TEVZİ MAKARASI', '13.0214', None), 'points': ('PLATİN', '13.0220', None),
    'coil': ('BOBİN', '13.0231', (0.075, 0.150, 0.075)), 'plug_1': ('BUJİ  4 ADET', '13.0240', (0.098, 0.085, 0.028)), 'lead_2': ('BUJİ KABLOSU', '13.0252', (0.20, 0.045, 0.06)),
    'air_filter': ('HAVA FİLTRESİ', '13.0310', None), 'carb': ('KARBÜRATÖR', '13.0320', (0.150, 0.130, 0.150)), 'fuel_pump': ('BENZİN OTOMATİĞİ', '13.0331', (0.14, 0.12, 0.13)),
    'fuel_filter': ('BENZİN FİLTRESİ', '13.0335', (0.045, 0.095, 0.045)), 'fuel_hose': ('BENZİN HORTUMU', '13.0337', (0.13, 0.035, 0.13)),
    'vac_pipe': ('AVANS HORTUMU', '13.0226', (0.13, 0.030, 0.11)), 'rocker_gasket': ('KÜLBÜTÖR CONTASI', '13.0112', (0.15, 0.010, 0.43)),
    'head_gasket': ('SİLİNDİR KAPAK CONTASI', '13.0110', (0.19, 0.010, 0.50)), 'manifold_gasket': ('MANİFOLD CONTASI', '13.0114', (0.10, 0.010, 0.42)),
    'valve_1': ('SUBAP', '13.0130', (0.045, 0.120, 0.045)), 'oil_cap': ('YAĞ KAPAĞI', '13.0141', None), 'oil_filter': ('YAĞ FİLTRESİ', '13.0150', None),
    'mount_l': ('MOTOR TAKOZU SOL', '13.0161', None), 'mount_r': ('MOTOR TAKOZU SAĞ', '13.0162', None), 'water_pump': ('DEVİRDAİM', '13.0410', None),
    'thermostat': ('TERMOSTAT 82°', '13.0420', None), 'thermostat_housing': ('TERMOSTAT YUVASI', '13.0422', None), 'fan': ('VANTİLATÖR', '13.0416', None),
    'hose_top': ('RADYATÖR ÜST HORTUMU', '13.0431', (0.36, 0.06, 0.12)), 'hose_bottom': ('RADYATÖR ALT HORTUMU', '13.0432', (0.36, 0.06, 0.14)),
    'hose_heater': ('KALORİFER HORTUMU', '13.0435', (0.24, 0.045, 0.16)), 'rad_cap': ('RADYATÖR KAPAĞI', '13.0440', None), 'alternator': ('ALTERNATÖR', '13.0510', None),
    'starter': ('MARŞ MOTORU', '13.0520', None), 'clamp_pos': ('KUTUP BAŞI', '13.0531', None), 'earth_strap': ('ŞASİ KABLOSU', '13.0533', (0.13, 0.030, 0.10)),
    'heat_shield': ('ISI SACI', '13.0610', None), 'drain_plug': ('KARTER TAPASI', '13.0170', (0.04, 0.04, 0.04)),
}
BELT = ('V KAYIŞI 13 x 950', '13.0405', (0.115, 0.260, 0.022))


def build(pack: Pack) -> None:
    car = Pack('car')
    bay.model(car)
    x, z, deep, i = 0.0, 0.0, 0.0, 0
    for slot, (name, number, size) in SOLD.items():
        shape = loose(car, slot)
        size = size or tuple(np.ceil(np.maximum(shape.size + 0.010, 0.030) * 500) / 500)
        w = max(shape.size[0], size[0]) * 2 + size[0] + 0.10
        if x + w > 2.4:
            x, z, deep = 0.0, z + deep + 0.06, 0.0
        across, d = max(shape.size[0], size[0]), max(shape.size[2], size[2])
        # Its own middle stays where it was; only the ground is brought up to it.
        pack.add(f'part:{slot}', shape.copy().move(x + across / 2 - shape.middle[0], -shape.low[1], z + d / 2 - shape.middle[2]),
                 pivot=(x + across / 2 - shape.middle[0], -shape.low[1], z + d / 2 - shape.middle[2]), allow=ALLOW)
        for k, (kind, make) in enumerate((('box', original), ('copy', cheap))):
            pack.add(f'{kind}:{slot}', make(size, name, number, i), at=(x + across + 0.03 + size[0] / 2 + k * (size[0] + 0.02), 0, z + d / 2), allow=ALLOW)
        x, deep, i = x + across + 2 * size[0] + 0.11, max(deep, d), i + 1
    belts(pack, z + deep + 0.25)
    pack.finish(ground=0, reach=0.10, wear=0.25, dust=0.15, grime=0.15)
    coarser(pack, off=(0.002, 0.006))


ALLOW = ('name', 'floating', 'hidden', 'smooth')


def loose(car: Pack, slot: str) -> Shape:
    """All that comes away with a part: its own mesh, what turns in it, and how it looks when it is new. Not
    its bolts, and not what is fitted to it."""
    root = car.find(f'slot:{slot}')
    parts = []
    for node in car.nodes:
        chain = [node]
        while chain[-1].parent is not None and chain[-1] is not root:
            chain.append(chain[-1].parent)
        if node.shape is None or chain[-1] is not root:
            continue
        others = [n.name for n in chain[:-1] if n.name.startswith(('slot:', 'bolt:', 'is:')) and not n.name.startswith('is:new:')]
        if not others:
            shape = node.shape.copy()
            m, at = root.turn.T @ node.turn, (node.at - root.at) @ root.turn
            parts.append(shape.transform(m, at))
    return join(parts)


# --- boxes ---------------------------------------------------------------------------------------------------

def original(size, name: str, number: str, seed: int) -> Shape:
    """Cream with a blue band, printed straight, and glued as it should be."""
    return carton(size, 'cream', 'sanayi_blue', 'LODOS', 'cream', name, number, 'ORİJİNAL PARÇA', seed, 0.0)


def cheap(size, name: str, number: str, seed: int) -> Shape:
    """"İdare eder": it will do. Thin yellow card, a corner already soft, and the band a little out of true."""
    return carton(size, 'mustard', 'tomato', 'İDARE EDER', 'cream', name, number.replace('13.', 'İE '), 'YAN SANAYİ', seed + 50, 1.0)


def carton(size, card: str, band: str, brand: str, letters: str, name: str, number: str, word: str, seed: int, cheap_: float) -> Shape:
    w, h, d = size
    rng = chance('carton', brand, seed=seed)
    if h < 0.02:
        return sleeve(size, card, band, brand, letters, name, number, seed, cheap_)
    t = 0.0009
    body = box(w, h, d, r=0.0012, wobble=0)
    # Bought and carried about: no edge stays straight, and one corner has been sat on.
    k = 0.0007 + 0.0009 * cheap_
    body.v += np.stack([noise(body.v + 3.1 * i + seed, 0.05, seed + i) for i in range(3)], 1) * k
    corner = vec(w / 2 * rng.choice([-1, 1]), h, d / 2)
    near = np.clip(1 - np.linalg.norm(body.v - corner, axis=1) / 0.02, 0, 1)
    body.v += near[:, None] * unit(vec(0, h / 2, 0) - corner) * (0.002 + 0.004 * cheap_)
    parts = [body.material('cardboard', card)]
    # The lid: one flap over the other, and its tongue goes in at the front.
    parts.append(box(w - 0.002, t, d * 0.985, r=0, wobble=0).turn(x=-0.35 - 0.7 * cheap_).move(0, h + 0.0006, 0).material('cardboard', card))
    parts.append(box(w * 0.30, t * 0.8, 0.0016, r=0, wobble=0).move(0, h - 0.0030, d / 2 + 0.0004).material('cardboard', 'brown'))
    high = min(h * 0.34, 0.05)
    tilt = 0.6 * cheap_
    foot = max(h * 0.52, h - high - 0.03)
    flat_ = h < 0.45 * min(w, d)
    for back in (False, True):
        side = [plate(rect(w + 0.0006, high, 0), 0.0003, edge=0, wobble=0).material('paper', band)]
        if flat_:                                                           # it lies on its back in the shelf, so its lid does the talking
            side.append(_fit(f'{number}   {name}', w * 0.80, high * 0.45, letters).move(0, 0.0005, 0))
        else:
            side.append(_fit(brand, w * 0.80, high * 0.62, letters).move(0, 0.0005, 0))
            side.append(_fit(name, w * 0.88, min(foot * 0.30, 0.016), 'ink').move(0, 0.0003, high / 2 + foot * 0.30))
            if foot > 0.024:
                side.append(_fit(f'{number}   {word}', w * 0.80, min(foot * 0.16, 0.007), band).move(0, 0.0003, high / 2 + foot * 0.62))
        panel = join(side).turn(y=tilt).aim('z', 'y').move(0, foot + high / 2, d / 2 + 0.0010)
        parts.append(panel.turn(y=180) if back else panel)
    if flat_:
        lid = join(plate(rect(w * 0.94, d * 0.36, 0), 0.0003, edge=0, wobble=0).material('paper', band), _fit(brand, w * 0.72, d * 0.24, letters).move(0, 0.0005, 0),
                   _fit(name, w * 0.80, d * 0.10, 'ink').move(0, 0.0003, d * 0.27), _fit(word, w * 0.5, d * 0.06, band).move(0, 0.0003, d * 0.38))
        parts.append(lid.turn(x=-0.35 - 0.7 * cheap_, y=tilt * 1.5).move(0, h + 0.0018, -d * 0.04))
    for s in (-1, 1):                                                       # the ends say what is in it, for whoever looks along a shelf
        end = join(plate(rect(d + 0.0006, high, 0), 0.0003, edge=0, wobble=0).material('paper', band), _fit(number, d * 0.7, high * 0.42, letters).move(0, 0.0005, 0))
        parts.append(end.turn(y=tilt * s).aim((s, 0, 0), 'y').move(s * (w / 2 + 0.0010), foot + high / 2, 0))
    return join(parts).project()


def sleeve(size, card: str, band: str, brand: str, letters: str, name: str, number: str, seed: int, cheap_: float) -> Shape:
    """Something flat goes between two sheets of card, open at one end."""
    w, h, d = size
    top = box(w, h, d, r=0.002, wobble=0)
    top.v[:, 1] += noise(top.v + seed, 0.09, seed) * (0.0015 + 0.002 * cheap_) * (top.v[:, 1] > h / 2)
    mouth = box(w - 0.006, h * 0.4, 0.002, r=0, wobble=0).move(0, h * 0.3, -d / 2 - 0.0004).material('cardboard', 'oil_old', clean=True)
    long = d > w
    a, b = (d, w) if long else (w, d)
    side = join(plate(rect(a * 0.92, b * 0.34, 0), 0.0003, edge=0, wobble=0).material('paper', band), _fit(brand, a * 0.62, b * 0.24, letters).move(0, 0.0005, 0),
                _fit(name, a * 0.72, b * 0.10, 'ink').move(0, 0.0003, b * 0.26), _fit(number, a * 0.4, b * 0.08, band).move(0, 0.0003, b * 0.38))
    side.turn(y=(90 if long else 0) + cheap_ * 0.7)
    return join(top.material('cardboard', card), mouth, side.move(0, h + 0.0014 + 0.001 * cheap_, 0)).project()


def _fit(words: str, wide: float, high: float, colour: str) -> Shape:
    """Printed words as big as the space allows."""
    probe = e1.printed(words, 0.01, colour=colour, fine=0.3)
    k = min(wide / probe.size[0], high / probe.size[2])
    return probe.scale(k, 1, k).move(*(-probe.middle * [1, 0, 1]))


# --- belts ---------------------------------------------------------------------------------------------------

def belts(pack: Pack, z: float) -> None:
    """The belt as it lies on the counter: hung up, it falls into a long loop. New, and in three bad ways."""
    name, number, size = BELT
    pack.add('part:belt', v_belt(loop()).move(0.16, 0.0074, z), pivot=(0.16, 0.0074, z), allow=ALLOW)
    pack.add('is:glazed:belt', glazed().move(0.55, 0.0074, z), pivot=(0.55, 0.0074, z), allow=ALLOW)
    pack.add('is:frayed:belt', frayed().move(0.94, 0.0074, z), pivot=(0.94, 0.0074, z), allow=ALLOW)
    pack.add('is:snapped:belt', snapped().move(1.40, 0.0074, z), pivot=(1.40, 0.0074, z), allow=ALLOW)
    for k, (kind, make) in enumerate((('box', original), ('copy', cheap))):
        pack.add(f'{kind}:belt', make(size, name, number, 60), at=(1.85 + k * 0.15, 0, z), allow=ALLOW)


def loop() -> Curve:
    """950 millimetres round, lying on its side."""
    a = np.linspace(0, 2 * np.pi, 40, endpoint=False)
    return Curve(np.stack([np.cos(a) * 0.105 * (1 + 0.10 * np.cos(2 * a + 0.6)), 0 * a, np.sin(a) * 0.186 * (1 + 0.05 * np.sin(3 * a))], 1), True)


WIDE, DEEP, INNER = 0.0142, 0.0105, 0.56           # as in the car; its inside is so much narrower than its back


def v_belt(line: Curve, colour='belt', turn=None, step=0.0065, closed=True, edges=None) -> Shape:
    """A V-belt along a line that lies flat: its back outwards. `edges` gives, for each ring,
    how much of its width is left on each side."""
    n = int(round(line.length / step))
    t = np.linspace(0, 1, n, endpoint=not closed)
    pos, ahead = line.at(t), line.tangent(t)
    out = unit(np.cross(ahead, [0, 1.0, 0]))
    if (out * (pos - pos.mean(0))).sum() < 0:
        out = -out
    up = np.cross(out, ahead) * np.sign(np.cross(out, ahead)[:, 1:2])
    if turn is not None:                                                    # a belt that has let go twists as it falls
        c, s = np.cos(np.radians(turn))[:, None], np.sin(np.radians(turn))[:, None]
        out, up = out * c + up * s, up * c - out * s
    w, d = WIDE / 2, DEEP / 2
    section = [(-d, -w * INNER), (-d, w * INNER), (d * 0.61, w), (d, w * 0.96), (d, -w * 0.96), (d * 0.61, -w)]
    left = np.ones((n, 2)) if edges is None else edges
    rings = np.stack([pos + out * a + up * b * np.where(b < 0, left[:, 0], left[:, 1])[:, None] for a, b in section], 1)
    shape = Shape.grid(rings, closed, True)
    if (shape.face_normals() * (shape.face_centres() - np.repeat((pos + np.roll(pos, -1, 0))[: len(shape.counts) // 6] / 2, 6, 0))).sum() < 0:
        shape._turn_inside_out()
    which = np.tile(np.arange(6), len(shape.counts) // 6)
    shape.project(grain='z').smooth(30).material('rubber', colour, -0.3)
    return shape.material('rubber', 'belt', -0.6, where=lambda *_: which == 3)


def glazed() -> Shape:
    """It has slipped for a year: its flanks are like glass, and its inside is cracked through at every finger's width."""
    line = loop()
    belt = v_belt(line, step=0.0055)
    which = np.tile(np.arange(6), len(belt.counts) // 6)
    belt.material('bakelite', 'black', 0.7, where=lambda *_: (which == 1) | (which == 5))
    rng = chance('glazed')
    cracks = []
    for t in np.arange(0, 1, 1 / 62) + rng.uniform(-0.004, 0.004, 62):
        p, ahead = line.at(t % 1), line.tangent(t % 1)
        inward = unit(np.cross([0, 1.0, 0], ahead))
        inward = inward if inward @ -(p - vec(0, 0, 0)) > 0 else -inward
        up = vec(0, 1, 0)
        deep = rng.uniform(0.0018, 0.0046)
        half = rng.uniform(0.0005, 0.0011)
        for s in (-1, 1):                                                   # seen on the flank as a wedge, and on the inside as a slit
            q = [p + inward * (DEEP / 2 + 0.0003) + ahead * half, p + inward * (DEEP / 2 + 0.0003) - ahead * half, p + inward * (DEEP / 2 - deep)]
            shift = [up * s * (WIDE / 2 * INNER + 0.0004), up * s * (WIDE / 2 * INNER + 0.0004), up * s * (WIDE / 2 * (INNER + (1 - INNER) * deep / DEEP / 0.805) + 0.0006)]
            tri = Shape.from_faces(np.array([a + b for a, b in zip(q, shift)]), [[0, 1, 2]])
            cracks.append(showing(tri, up * s))
        w = WIDE / 2 * INNER
        a, b = p + inward * (DEEP / 2 + 0.0004) + ahead * half, p + inward * (DEEP / 2 + 0.0004) - ahead * half
        slit = Shape.from_faces(np.array([a - up * w, a + up * w, b + up * w, b - up * w]), [[0, 1, 2, 3]])
        cracks.append(showing(slit, inward))
    return join(belt, join(cracks).project().material('rubber', 'black', -0.8, clean=True).wear(bare=0, dirt=0))


def frayed() -> Shape:
    """One edge is coming off in strings; in one place only half of it is left."""
    line = loop()
    n = int(round(line.length / 0.0045))
    t = np.linspace(0, 1, n, endpoint=False)
    gone = np.clip(1.15 - np.abs(((t - 0.12 + 0.5) % 1 - 0.5)) / 0.16, 0, 1)
    rng = chance('frayed belt')
    edges = np.stack([np.ones(n), 1 - gone * 0.95 * (0.8 + 0.2 * rng.uniform(0, 1, n))], 1)
    belt = v_belt(line, step=0.0045, edges=edges)
    strings = []
    for i in range(46):
        at = rng.uniform(-0.05, 0.29) % 1
        p, ahead = line.at(at), line.tangent(at)
        out = unit(np.cross(ahead, [0, 1.0, 0]))
        long = rng.uniform(0.010, 0.050) if i % 5 else rng.uniform(0.06, 0.10)
        s = rng.choice([-1, 1])
        start = p + (0, 0.0012, 0) + out * rng.uniform(-0.003, 0.004)
        way = unit(ahead * s + out * rng.uniform(-0.9, 0.9) + vec(0, rng.uniform(0.1, 0.8), 0))
        end = start + way * long
        end[1] = max(end[1] - long * 0.35, -0.0062)
        strings.append(tube(spline([start - ahead * s * 0.006, start + way * long * 0.4 + (0, 0.003, 0), end]), 0.00042 if i % 3 else 0.0007, sides=4, step=0.3, angle=24).material(
            'knit', 'cream' if i % 3 else 'beige'))
    return join(belt, *strings)


def snapped() -> Shape:
    """Gone with a bang: it lies in an S, and its cords stand out of both ends like a broom."""
    line = spline([(-0.17, 0, 0.10), (-0.20, 0, -0.02), (-0.12, 0, -0.15), (0.02, 0, -0.12), (0.03, 0, 0.02), (0.05, 0, 0.14), (0.16, 0, 0.15), (0.21, 0.0, 0.03), (0.17, 0.0, -0.13)])
    n = int(round(line.length / 0.0065))
    belt = v_belt(line, turn=np.interp(np.linspace(0, 1, n), [0, 0.4, 0.7, 1], [0, 6, -10, 18]), closed=False)
    rng, parts = chance('snapped'), [belt]
    for t, s in ((0.0, -1), (1.0, 1)):
        p, ahead = line.at(t), line.tangent(t) * s
        side = unit(np.cross(ahead, [0, 1.0, 0]))
        parts.append(fill_end(p + ahead * 0.0002, side, ahead))
        for i in range(22):
            a = p + side * rng.uniform(-0.0032, 0.0032) + vec(0, rng.uniform(-0.0035, 0.0035), 0)
            long = rng.uniform(0.012, 0.042)
            way = unit(ahead + side * rng.uniform(-0.7, 0.7) + vec(0, rng.uniform(-0.1, 0.5), 0))
            end = a + way * long
            end[1] = max(end[1], -0.0062)
            parts.append(tube(spline([a - ahead * 0.004, a + ahead * long * 0.35, end]), 0.0006, sides=4, step=0.3, angle=24).material('knit', 'cream' if i % 4 else 'charcoal'))
        for i in range(3):                                                  # rags of the cloth that was round it
            a = p + side * (0.003 - 0.003 * i) + vec(0, 0.002 * (i - 1), 0)
            rag = plate(rounded([(-0.003, 0), (0.003, 0.001), (0.0015, 0.014 + 0.003 * i), (-0.0022, 0.010)], 0.0008, 1), 0.0008, edge=0, wobble=0)
            parts.append(rag.aim(side + vec(0, 0.4 * i, 0), -ahead).move(a).material('weave', 'charcoal'))
    return join(parts)


def fill_end(at, side, ahead) -> Shape:
    """The torn face at the end of a belt."""
    w, d = WIDE / 2, DEEP / 2
    p = np.array([at - side * d + vec(0, -w * INNER, 0), at - side * d + vec(0, w * INNER, 0), at + side * d * 0.8 + vec(0, w, 0), at + side * d * 0.8 + vec(0, -w, 0)])
    face_ = Shape.from_faces(np.concatenate([p, [at + ahead * 0.0022]]), [[0, 1, 4], [1, 2, 4], [2, 3, 4], [3, 0, 4]])
    if (face_.face_normals() @ ahead).sum() < 0:
        face_._turn_inside_out()
    return face_.project().material('rubber', 'black', -0.7, clean=True)
