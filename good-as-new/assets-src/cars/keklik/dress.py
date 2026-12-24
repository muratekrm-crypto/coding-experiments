"""What the first two owners have made of their Keklik: a taxi, and a car in which nothing is crooked.

Colours come from the game (`paint_a`, `paint_b`); here is only what was stuck, screwed and painted on.
What sits on a door moves with it, so a dress has several nodes: `wear:taxi` on the car itself, and
`wear:taxi:door_fl` and so on under each door.
"""
import numpy as np

from cars.keklik import form
from cars.keklik.form import BELT, REAR_SCREEN, ROOF
from cars.keklik.skin import _known
from cars.keklik.worn import Rest, patch
from lib import *
from lib.shape import unit

CHECK = 0.026           # side of a square


def lifted(sheet: Shape, skin, out: float) -> Shape:
    """The outside of a panel once more, `out` metres higher, point for point: another coat of paint."""
    q = skin.chart.back(sheet.v)
    p, n = np.zeros_like(sheet.v), np.zeros_like(sheet.v)
    near = np.zeros(len(q), bool)
    middle, way = sheet.face_centres(), sheet.face_normals()
    faces = np.split(sheet.corners, sheet.starts[1:])
    c, m = skin.lift(skin.chart.back(middle))
    on = ((m * way).sum(1) > 0.93) & (np.abs(((middle - c) * m).sum(1)) < 0.008)
    used = np.unique(np.concatenate([f for f, k in zip(faces, on) if k]))
    p[used], n[used] = skin.lift(q[used])
    number = np.zeros(len(q), int)
    number[used] = np.arange(len(used))
    return _known(Shape.from_faces(sheet.v[used] + n[used] * out, [number[f].tolist() for f, k in zip(faces, on) if k]), n[used]).project(seed=9)


# --- the taxi ---------------------------------------------------------------------------------------------------

def checks(sheet: Shape, z0: float, z1: float, seed: str, arch, round_=None) -> Shape:
    """Two rows of black squares under the crease, stencilled by hand from `z0` to `z1` of one panel.
    They stop short of a wheel `arch` and leave out a circle: `round_` is its (z, y, radius)."""
    skin, rng = Rest(BELT, sheet), chance('checks', seed)
    count = int(round((z1 - z0) / CHECK))
    z = np.linspace(z0, z1, count + 1)
    first = int(round(z0 / CHECK))
    quads = []
    for i in range(count):
        row = (i + first) % 2
        a, b = z[i] + 0.0004, z[i + 1] - 0.0004
        low = [form.crease(x) - 0.066 + row * CHECK for x in (a, b)]
        if round_ and np.hypot((a + b) / 2 - round_[0], low[0] + CHECK / 2 - round_[1]) < round_[2] + 0.019:
            continue
        foot = [max(y, np.interp(x, *arch.T, left=0, right=0) + 0.026) for x, y in zip((a, b), low)]
        if min(low[0] - foot[0], low[1] - foot[1]) < 0.006 - CHECK:
            continue
        quads.append([(a, foot[0]), (b, foot[1]), (b, low[1] + CHECK), (a, low[0] + CHECK)])
    q = np.array(quads).reshape(-1, 2) + rng.normal(0, 0.0005, (len(quads) * 4, 2))         # nobody's hand is a ruler
    p, n = skin.lift(q)
    s = _known(Shape.from_faces(p + n * 0.0008, np.arange(len(q)).reshape(-1, 4)), n)
    if (s.face_normals() * n[::4]).sum() < 0:
        s = _known(Shape.from_faces(p + n * 0.0008, np.arange(len(q)).reshape(-1, 4)[:, ::-1]), n)
    return s.project(seed=4).material('paint', 'oil_black').wear(bare=0, dirt=0.6)


def second_hand(sheet: Shape, inside: Shape) -> Shape:
    """A door off a blue car, brushed yellow one evening: on its edges and round the handle the blue
    is back, and nobody ever painted the inside."""
    over = lifted(sheet, BELT, 0.0005).material('paint', 'paint_a', -0.2)
    skin = Rest(BELT, sheet)
    flakes = [(0.262, 0.420, 0.022, 85), (0.258, 0.590, 0.016, 95), (0.272, 0.325, 0.026, 30), (0.560, 0.318, 0.017, 5), (0.430, 0.312, 0.012, 0), (0.690, 0.505, 0.014, -40),
              (0.868, 0.700, 0.013, 70), (0.712, 0.838, 0.017, 10), (0.330, 0.690, 0.010, 20)]
    blue = []
    for k, (z, y, r, turn) in enumerate(flakes):
        t = turn * np.pi / 180
        lobes = lambda a, k=k: 1 + 0.20 * np.sin(2 * (a - t)) + 0.13 * np.sin(5 * a + k) + 0.09 * np.sin(9 * a + 2 * k)
        blue.append(patch(skin, z, y, r * 1.35, r, (0, 1.0), 14, lambda x, _: 0.0011 + 0 * x, lobes))
    old = join(*blue).material('enamel', 'blue_pale').wear(bare=0, dirt=0.4)
    return join(over, old, inside.material('enamel', 'blue_pale'))


def roof_sign() -> tuple[Shape, Shape]:
    """TAKSİ, on a tin tray with four rubber feet, and its lamp's wire that goes in at the top of the door."""
    at, _ = ROOF.at(0, -0.050)
    shape = lambda q: q * np.column_stack([1 - 0.9 * np.clip(q[:, 1], 0, 1), np.ones(len(q)), 1 - 3.0 * np.clip(q[:, 1], 0, 1)])
    body = box(0.400, 0.118, 0.106, 0.016, wobble=0).move(0, 0.012, 0).warp(shape)
    lit = body.copy().warp(lambda q: q + unit(q - [0, 0.070, 0]) * 0.0012).material('glow', 'glow_warm', glow=True, clean=True)
    words = text('TAKSİ', 0.066, 0.0012, 'slab', style='flat', fine=0.35).material('paint', 'oil_black')
    lean = np.degrees(np.arctan(0.053 * 3.0))
    signs = [words.copy().aim('-z', up='y').turn(x=lean).move(0, 0.069, -0.0432), words.copy().aim('z', up='y').turn(x=-lean).move(0, 0.069, 0.0432)]
    tray = box(0.430, 0.016, 0.128, 0.004, wobble=0).material('sheet', 'zinc')
    feet = []
    for x in (-0.17, 0.17):
        for z in (-0.045, 0.045):
            floor = ROOF.at(x, at[2] + z)[0][1] - at[1] - 0.030
            feet.append(cylinder(0.016, 0.004 - floor, 0.003, 10, wobble=0).move(x, floor, z).material('rubber', 'rubber'))
    down = [ROOF.at(-x, at[2] + z)[0] - at - [0, 0.030, 0] + [0, 0.004, 0] for x, z in ((0.30, 0.03), (0.42, 0.05), (0.50, 0.04))]
    wire = tube(spline([(-0.21, 0.0, 0.02), *down]), 0.0035, sides=5, step=0.10).material('rubber', 'hose')
    lift = at + [0, 0.030, 0]
    return join(body.material('lens', 'white', clean=True), *signs, tray, *feet, wire).move(*lift), lit.move(*lift)


# --- the teacher ---------------------------------------------------------------------------------------------------------

def lodge_sticker(glass: Shape, low: float, high: float) -> Shape:
    """From the teachers' lodge: an open book under a rising sun, in the exact middle of the rear window."""
    face = lambda q, y: _flat(np.asarray(q, float), y)
    ring_ = face(disc(0.052, 36), 0.0006).material('paint', 'navy', 0.6)
    ground = face(disc(0.0455, 32), 0.0009).material('paper', 'white')
    sun = face([(np.cos(a) * 0.017, 0.004 + np.sin(a) * 0.017) for a in np.linspace(0, np.pi, 11)], 0.0012).material('paper', 'mustard')
    ray = np.array([(-0.0014, 0.0205), (0.0014, 0.0205), (0.0008, 0.0330), (-0.0008, 0.0330)])
    rays = [face(ray @ [[np.cos(a), np.sin(a)], [-np.sin(a), np.cos(a)]] + [0, 0.004], 0.0012) for a in np.radians((-72, -36, 0, 36, 72))]
    book = [face([(s * 0.0012, -0.017), (s * 0.028, -0.012), (s * 0.028, 0.005), (s * 0.014, 0.0045), (s * 0.0012, -0.0005)], 0.0015).material('paint', 'navy', 0.2) for s in (-1, 1)]
    lines = [face([(s * 0.006, y - 0.0009), (s * 0.023, y + 0.0022), (s * 0.023, y + 0.0036), (s * 0.006, y + 0.0005)], 0.0018).material('paper', 'white')
             for s in (-1, 1) for y in (-0.0055, -0.0105)]
    words = text('ÖĞRETMENLER', 0.0088, 0.0003, 'plate', style='flat', fine=0.12).move(0, 0.0009, 0.0265).material('paint', 'navy', 0.2)
    sticker = join(ring_, ground, sun, join(rays).material('paper', 'mustard'), *book, *lines, words).wear(bare=0, dirt=0.3)
    return Rest(REAR_SCREEN, glass).drape(sticker, 0.0, (low + high) / 2)


def _flat(q, y: float) -> Shape:
    s = Shape.from_faces(np.column_stack([q[:, 0], np.full(len(q), y), -q[:, 1]]), [np.arange(len(q))])
    if s.face_normals()[0, 1] < 0:
        s._turn_inside_out()
    return s.project()


def mud_flaps(axle: float) -> Shape:
    """Rubber behind the rear wheels, hung with a spirit level, each with its round red eye."""
    out = []
    for x in (-0.668, 0.668):
        flap = box(0.168, 0.215, 0.006, 0.0015, wobble=0).move(x, 0.112, axle + 0.360).material('rubber', 'rubber')
        rail = box(0.176, 0.020, 0.012, 0.002, wobble=0).move(x, 0.308, axle + 0.360).material('sheet', 'zinc')
        rim = lathe([(0.0230, 0), (0.0230, 0.006), (0.0190, 0.0075)], 0, 20, wobble=0).aim('z').move(x, 0.190, axle + 0.363).material('chrome', 'chrome')
        eye = lathe([(0.0195, 0.0066), (0.012, 0.0092), (0, 0.0100)], 0, 20, wobble=0).aim('z').move(x, 0.190, axle + 0.363).material('lens', 'red')
        out += [flap, rail, rim, eye]
    return join(out)


# --- in the pack -------------------------------------------------------------------------------------------------------

def one_at_a_time(pack: Pack) -> None:
    """States and dresses are never there together, so they must not lie in each other's shade, and a mark
    must not lay its own on the panel beneath, where it would show all around. So the masks are made for the
    marks, for everything that may take a part's place, and for the car as it is, each with what is there then."""
    seen = [n for n in pack.nodes if n.draw == 'set' and (n.shape is not None or n.same_as)]
    called = lambda *names: [n for n in seen if n.name.startswith(names)]
    may, swapped, marks = called('is:worn', 'is:broken', 'wear:', 'glow:'), called('is:new'), called('marks')
    bake = pack.bake

    def in_place(node) -> Shape:
        shape = (node.same_as or node).shape.copy()
        shape.v = node.place(shape.v)
        return shape

    def each():
        done, others = {}, pack.neighbours
        for wanted, missing in ((marks, may), (may, swapped + marks), ([n for n in seen if n not in may + marks], may + marks)):
            for n in seen:
                n.draw = 'set' if n in wanted else 'aside'
            pack.neighbours = others + [in_place(n) for n in seen if n not in wanted + missing]
            bake()
            done.update({n: n.baked for n in wanted if n.shape is not None})
        for n in seen:
            n.draw, n.baked = 'set', done.get(n)
        pack.neighbours = others
    pack.bake = each
