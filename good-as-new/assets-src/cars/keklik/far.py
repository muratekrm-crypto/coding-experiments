"""The Keklik from ten metres and more, closed, in 4,000 triangles, with a copy in 1,200 for the end of
the street. It is cut out of the same skin with the same lines, only more roughly, so nobody sees it
take the near one's place: what were edges and hollows is a dark line here.

    python assets-src/build.py keklik_far
"""
import numpy as np

from cars.keklik import body, bright, coarse, form, lamps, wheel
from cars.keklik.body import BODY, FOOT, TOP
from cars.keklik.form import (BACK, BELT, BONNET, BOOT, DOOR, FRONT, FRONT_AXLE, HOUSE, REAR_AXLE, ROOF, SILL, TRACK)
from cars.keklik.skin import _known, feather, mirrored, pillow, roughly, spun, strip
from lib import *
from lib.shape import unit

PACK = 'keklik_far'
LIMIT = 4_000
DARK, CHROME, RUBBER = ('paint', 'oil_black', -0.6), ('chrome', 'trim'), ('rubber', 'rubber')
ROUND = 13              # corners of a wheel or a lamp


def dab(skin, q, out=0.0012) -> Shape:
    """One flat piece lying on a skin: a hole, a lens, a letter's shadow."""
    p, n = skin.lift(q)
    s = _known(Shape.from_faces(p + n * out, [np.arange(len(q))]), n)
    if s.face_normals()[0] @ n[0] < 0:
        s = _known(Shape.from_faces(p[::-1] + n[::-1] * out, [np.arange(len(q))]), n[::-1])
    return s.project()


def tape(section, p, n, side, closed=False) -> Shape:
    """A `strip` that has only the sides one sees."""
    at = p[:, None] + side[:, None] * np.array(section)[None, :, :1] + n[:, None] * np.array(section)[None, :, 1:]
    s = Shape.grid(at, closed, False)
    if (s.face_normals() * np.repeat(n[:len(s.counts) // (len(section) - 1)], len(section) - 1, 0)).sum() < 0:
        s._turn_inside_out()
    return s.project()


def leaf(q, y: float) -> Shape:
    """One flat piece lying on y = 0, for `drape`."""
    s = Shape.from_faces([(a, y, -b) for a, b in q], [np.arange(len(q))])
    return s.project() if s.face_normals()[0, 1] > 0 else s.flip('y').move(0, 2 * y, 0).project()


def skins() -> Shape:
    """All outer tin, piece by piece as on the near one."""
    doors = [body.door_skin(back)[:2] for back in (False, True)]
    low = join(body.lower_panels(), *[x[0] for x in doors]).material(*BODY)
    high = join(body.side_panel(False), *[x[1] for x in doors]).material(*TOP)
    lids = join(body.centre_panels(), BONNET.panel(body.bonnet_runs(), [0.011, 0.010, 0.010, 0.011]), BOOT.panel(body.boot_runs(), 0.012))
    roof = ROOF.panel([(x, 'weld') for x in body.roof_edge()], 0.0)
    frames = join(*[x[1].copy() for x in doors]).move(-0.014, 0, 0).material(*TOP)       # and from inside, through the other windows
    frames._turn_inside_out()
    return join(mirrored(join(low, high, frames)), lids.material(*BODY), roof.material(*TOP))


def gaps() -> Shape:
    straight = lambda a, b, c, d: np.linspace((a, b), (c, d), 3)
    lines = [straight(DOOR[1], SILL, DOOR[1], 0.915), body.back_door_edge(), straight(DOOR[0], FOOT, DOOR[0], 0.90), straight(DOOR[0], SILL, body.back_door_edge()[0, 0], SILL),
             body.wing_seam(), body.boot_seam()]
    right = [bright.behind(BELT, q, 0.022, 0.006) for q in lines]
    over = [bright.behind(HOUSE, body.aperture(), 0.022, 0.006)]
    edge = body.bonnet_edge()
    across = [bright.behind(BONNET, q, 0.014, 0.007) for q in (edge, edge * [1, 0] + [0, form.SCUTTLE])]
    runs = body.boot_runs()
    across += [bright.behind(BOOT, q, 0.014, 0.007) for q in (runs[0], runs[2])]
    return join(mirrored(join(*right, *over)), *across).material(*DARK)


def glass() -> tuple[Shape, Shape]:
    """The panes, and the rubber and chrome round them."""
    panes, rims = [], []
    for back in (False, True):
        _, _, (_, _, opening, corners) = body.door_skin(back)
        panes.append(HOUSE.under(0.010).sheet(opening, corners, step=0.5, inner=False))
        p, n, side = HOUSE.under(0.008).line(opening, corners, closed=True, step=0.5, angle=30)
        rims.append(tape([(-0.013, 0.004), (0.005, 0.004)], p, n, side, closed=True).material(*RUBBER))
    panes, rims = [mirrored(join(panes))], [mirrored(join(rims))]
    for places in (body.FRONT_SCREEN, body.BACK_SCREEN):
        panes.append(ROOF.under(0.002).sheet([body.onto(ROOF, places)], 0.03, step=0.4))
        p, n, side = ROOF.line([ROOF.chart.back(places)], 0.03, closed=True, step=0.5, angle=30)
        rims.append(tape([(-0.016, 0.005), (0.013, 0.005)], p, n, side, closed=True).material(*RUBBER))
        rims.append(tape([(-0.004, 0.0085), (0.005, 0.0085)], p, n, side, closed=True).material(*CHROME))
    return join(panes).material('lens', 'white', clean=True), join(rims)


def trims() -> Shape:
    """Gutters, the line along the waist, handles, mirrors, wipers."""
    out = []
    p, n, side = HOUSE.line(body.GUTTER, step=0.4, angle=24)
    side = side if side[len(side) // 2] @ [0, 1, 0] > 0 else -side
    out.append(tape([(-0.007, -0.002), (-0.002, 0.013), (0.009, -0.002)], p, n, side))
    p, n, side = BELT.line(body.waist(DOOR[0], 1.100, 0.007), step=0.6, angle=30)
    out.append(tape([(-0.007, 0.000), (0.0, 0.0066), (0.007, 0.000)], p, n, side))
    for z, y in body.GRIPS:
        bar = pillow(rect(0.180, 0.026, 0.0), 0.034, ((1.0, 0.0), (0.92, 1.0)))
        out.append(BELT.drape(bar, z - 0.010, y, 1.5))
    p, _ = BELT.at(-0.440, 0.902)
    head = p + [0.072, 0.090, -0.020]
    ball_ = spun([(0, -0.032), (0.054, -0.004), (0, 0.006)], 9).turn(x=90).turn(y=-14).move(*head)
    stalk = box(0.012, 0.075, 0.012, 0, wobble=0).turn(z=-38).move(*(p + [0.012, 0.0, -0.006]))
    right = mirrored(join(*out, ball_, stalk)).material(*CHROME)
    wipers = []
    for x in bright.WIPERS.values():
        a = np.linspace(x + 0.045, x + 0.430, 4)
        p, n, side = form.SCREEN.line(np.stack([a, 0.997 - 0.045 * a * a], 1), step=0.5)
        wipers.append(tape([(-0.005, 0.004), (0.0, 0.014), (0.005, 0.004)], p, n, side).material('rubber', 'rubber'))
        foot, (knee, up) = BONNET.at(x, -0.640)[0], form.SCREEN.at(x + 0.24, 0.994)
        way = np.stack([foot, knee + up * 0.014])
        wipers.append(strip([(-0.006, 0), (0.006, 0), (0, 0.008)], way, np.stack([up, up]), unit(np.cross([up, up], way[1] - way[0]))).material('steel', 'steel'))
    return join(right, *wipers)


def marks() -> Shape:
    """What no simpler copy may lose: the feathers in its face, and the aerial."""
    feathers = [dab(FRONT.under(lamps.PAN * 0.4), q[::3], 0.003) for q, _, _ in bright.face_slots()]
    p, _ = BELT.at(-0.640, 0.925)
    rod = strip([(-0.003, -0.002), (0.003, -0.002), (0, 0.003)], np.stack([p, p + [0.006, 0.30, 0.06], p + [0.010, 0.62, 0.155]]),
                 np.tile([0, 0, 1.0], (3, 1)), np.tile([1.0, 0, 0], (3, 1))).material('steel', 'steel', 0.4)
    return join(rod, join(feathers).material(*DARK))


def bumper(way: int) -> Shape:
    p, n, up, k = bright.bumper_line(way, 2, 5)
    blade = strip_sized([(-0.045, -0.008), (-0.041, 0.029), (0.0, 0.0390), (0.043, 0.028), (0.044, -0.008)], p, n, up, k)
    horns = []
    for x in (-0.285, 0.285):
        at, out = bright._on(p, n, x)
        horns.append(box(0.044, 0.056, 0.126, 0, wobble=0).aim(out, up='y').move(at + out * 0.004))
    return join(blade.material(*CHROME), join(horns).material('chrome', 'trim', -0.3))


def strip_sized(section, p, n, side, k) -> Shape:
    return strip([np.asarray(section) * [s, 1] for s in k], p, n, side)


def face() -> Shape:
    """The pressed panel, the frame, both lamps and the badge."""
    outline_ = bright.face_outline(0.0, 9)
    pan = FRONT.under(lamps.PAN * 0.4).sheet([outline_], step=0.6, angle=40, inner=False).material('enamel', 'paint_a')
    p, n, side = FRONT.line([bright.face_outline(0.0, 15)], closed=True, step=0.7, angle=22)
    frame = tape([(-0.0135, -0.012), (0.0, 0.0125), (0.010, -0.002)], p, n, side, closed=True).material(*CHROME)
    badge = FRONT.drape(join(spun([(0.0600, -0.010), (0.0600, 0.008), (0.048, 0.010)], 10).material(*CHROME),
                             lathe([(0.049, 0.009), (0, 0.010)], 0, 10, wobble=0).material('enamel', 'sour_cherry', 0.3),
                             leaf([(-0.034, 0.018), (-0.020, 0.030), (-0.008, 0.014), (0.036, -0.002), (0.004, -0.022), (-0.024, -0.010)], 0.0125).material('enamel', 'cream')), 0.0, lamps.LAMP[1] + 0.004)
    heads = []
    for side_ in (-1, 1):
        r, pane = lamps.LAMP_R, lamps.PANE
        ring_ = spun([(r + 0.008, -0.012), (r + 0.004, 0.0125), (pane, 0.004)], ROUND).material(*CHROME)
        bowl = spun([(pane, 0.004), (pane * 0.62, -0.012), (0.0, -0.030)], ROUND // 2).material('chrome', 'white', 0.4, clean=True)
        bulb = lathe([(0.015, -0.010), (0, -0.008)], 0, 6, wobble=0).material('steel', 'steel')
        heads.append(lamps._stand(side_)(join(ring_, bowl, bulb)))
    return join(pan, frame, badge, *heads)


def signs() -> Shape:
    """Tail lamps, blinkers, plates, the name, vents, the fuel flap's round line, the hood over the plate."""
    def plume(skin, a, b, long, wide, turn, colour):
        q = feather(long, wide, 0.05, 4)
        lens = feather(long * 0.93, wide * 0.72, 0.05, 4)
        ring_ = pillow(q, 0.010, ((1.0, -0.1), (0.86, 1.0)))
        glass_ = leaf(lens + [0, long * 0.02], 0.0118)
        return skin.drape(join(ring_.material(*CHROME), glass_.material('lens', colour, clean=True)), a, b, turn)
    right = [plume(BACK, x, y, long, 0.050, -lean, colour) for _, x, y, long, lean, colour in lamps.TAIL]
    right += [plume(FRONT, 0.452, 0.326, 0.146, 0.054, 94, 'orange')]
    right.append(BELT.drape(pillow(feather(0.078, 0.026, 0.05, 4), 0.010, ((1.0, 0.0), (0.7, 1.0))), -0.705, 0.790, -84).material('lens', 'orange', clean=True))
    right.append(BACK.drape(pillow(rect(0.104, 0.024, 0.0), 0.014, ((1.0, 0.0), (0.9, 1.0))).material(*CHROME), 0.664, 0.580, -2))
    right += [dab(HOUSE, q[::2]).material(*DARK) for q in body.vents()]
    words = text('91 KL 407', 0.062, 0.0012, 'plate', style='flat', fine=0.03)
    up = words.face_vectors()[:, 1] > 1e-9
    sheet = box(0.430, 0.006, 0.104, 0, wobble=0).material('enamel', 'white')
    letters = _faces(words, up).move(0, 0.0058, 0.001).material('paint', 'oil_black', clean=True)
    plate_ = join(sheet, letters)
    spot, out = BOOT.at(0, BOOT.chart.down(0.632))
    plates = [plate_.copy().aim('-z', up='y').move(0, 0.327, -1.905), plate_.copy().aim(out, up='y').move(spot + out * 0.0135)]
    down = BOOT.chart.down
    name = text('Keklik', 0.060, 0.0040, 'brush', style='flat', fine=0.05)
    name = _faces(name, name.face_vectors()[:, 1] > 1e-9)
    hood = pillow(rect(0.230, 0.022, 0.0), 0.024, ((1.0, 0.0), (0.92, 1.0)))
    tail = [BOOT.drape(name.material(*CHROME), 0.395, down(0.715), 180, 0.001), BOOT.drape(hood.material(*CHROME), 0, down(0.7205))]
    return join(mirrored(join(right)), *plates, *tail)


def _faces(shape: Shape, keep) -> Shape:
    """Some of a shape's faces by themselves."""
    faces = [f for f, k in zip(np.split(shape.corners, shape.starts[1:]), keep) if k]
    used = np.unique(np.concatenate(faces))
    number = np.zeros(len(shape.v), int)
    number[used] = np.arange(len(used))
    return Shape.from_faces(shape.v[used], [number[f].tolist() for f in faces]).project()


def wheels() -> Shape:
    r, w, rim = wheel.RADIUS, wheel.WIDTH / 2, wheel.RIM
    tyre = spun([(r - 0.004, -w * 0.90), (r - 0.002, w * 0.75), (r - 0.016, w * 0.97), (rim, w * 0.9)], ROUND).material(*RUBBER)
    band = spun([(rim + 0.006, w * 0.80), (rim - 0.024, w * 0.40), (0.109, 0.064)], ROUND).material('paint', 'zinc', 0.3)
    cap = spun([(0.112, 0.060), (0.088, 0.079), (0.042, 0.099)], ROUND).material(*CHROME)
    eye = lathe([(0.042, 0.099), (0, 0.1015)], 0, 10, wobble=0).material('enamel', 'paint_a')
    depth = lambda q: np.interp(np.hypot(*q.T), [0.105, 0.150, 0.174], [0.066, 0.046, 0.036]) + 0.001
    holes = [Shape.from_faces(np.column_stack([q[:, 0], depth(q), -q[:, 1]]), [np.arange(4)])
             for q in (wheel.star_at(8, k)[[0, 2, 4, 6]] for k in range(8))]
    holes = join([h if h.face_normals()[0, 1] > 0 else h.flip('y').move(0, 2 * h.v[:, 1].mean(), 0) for h in holes]).project().material(*DARK)
    back = lathe([(0.0, 0.0), (r - 0.004, 0.0)], 0, ROUND, wobble=0)
    back = back if back.face_normals()[:, 1].sum() < 0 else back.flip('y')
    holes = join(holes, back.move(0, -w * 0.90, 0).material('cast', 'iron'))
    one = wheel.carry(wheel.stand(join(tyre, band, cap, eye, holes)))
    return join([(one.copy() if side > 0 else one.copy().turn(y=180)).move(side * TRACK / 2, wheel.AXLE, z) for side in (-1, 1) for z in (FRONT_AXLE, REAR_AXLE)])


def den(axle: float, arch) -> Shape:
    """The hollow over a wheel on the right: one bend of tin and a wall."""
    middle = np.array([axle, 0.30])
    z, y = (middle + (arch[::6] - middle) * 1.04).T
    y = np.maximum(y, FOOT)
    skin = BELT.lift(np.stack([z, y], 1))[0][:, 0] - 0.010
    barrel = Shape.grid(np.stack([np.column_stack([x, y, z]) for x in (skin, np.full(len(z), 0.56))], 1), False, False)
    if (barrel.face_vectors() * ([0, 0.30, axle] - barrel.face_centres()) * [0, 1, 1]).sum() < 0:
        barrel._turn_inside_out()
    wall = Shape.from_faces(np.column_stack([0 * z + 0.56, y, z]), [np.arange(len(z))])
    return join(barrel, wall if wall.face_normals()[0, 0] > 0 else wall.flip('x').move(1.12, 0, 0)).project()


def inside() -> Shape:
    """What one sees through the windows and under the arches: dark things of the right height."""
    with roughly(2.4):
        lining = ROOF.under(0.020, -1).sheet(body.roof_edge(), step=0.8, angle=17).material('felt', 'wool_cream')
    posts = [box(0.020, 0.50, 0.075, 0, wobble=0).turn(z=17 * s).move(s * 0.735, 0.915, DOOR[1]) for s in (-1, 1)]
    tub = box(1.36, 0.58, 1.95, 0, wobble=0)
    floor_ = box(1.40, 0.02, 3.45, 0, wobble=0).move(0, 0.255, 0.05)
    seats = [box(0.52, 0.42, 0.13, 0, wobble=0).move(x, 0.55, 0.16) for x in (-0.32, 0.32)] + [box(1.20, 0.40, 0.14, 0, wobble=0).move(0, 0.56, 1.02)]
    tub = _faces(tub, tub.face_normals()[:, 1] < 0.5).move(0, 0.27, 0.22)
    tub._turn_inside_out()
    houses = [den(FRONT_AXLE, body.FRONT_ARCH), den(REAR_AXLE, body.REAR_ARCH)]
    return join(lining, join(posts).material('paint', 'paint_b'), join(tub, floor_).material('paint', 'charcoal', -0.6),
                join(seats).material('vinyl', 'brown'), mirrored(join(houses)).material('paint', 'charcoal', -0.4))


def build(pack: Pack) -> None:
    pack.slots(paint_a='cream', paint_b='cream', trim='chrome')
    with roughly(2.2):
        panes, rims = glass()
    with roughly(4.0):
        whole = join(skins(), gaps(), rims, trims(), bumper(-1), bumper(1), face(), signs(), wheels(), inside())
    pack.add('car', whole)
    pack.add('marks', marks())
    pack.add('glass', panes, draw='glass')
    coarse.use(pack, {'car': ((0.285, np.inf),), 'glass': ((0.3, np.inf),)})
    pack.finish(ground=0, wear=0, dust=0.5, grime=0.8, reach=0.16, rays=20)
