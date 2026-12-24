"""Up under the tin: what nobody needs and nobody throws away. One sees its edge from below and has to climb for the rest."""
from shop.things_parts import *
from shop.building_plan import LOFT, RIGHT


def trunk(w=0.86, h=0.42, d=0.48, colour='green_dark', open_by=0.0, seed=1) -> Shape:
    """Tin over wood, with corners of brass. This is how a family once arrived in this town."""
    low = h * 0.66
    body = brick(w, low, d, 0.008, (4, 2, 2), wobble=0.003, seed=seed).material('enamel', colour)
    lid = brick(w + 0.012, h - low, d + 0.012, 0.03, (4, 0, 2), wobble=0.003, seed=seed + 1).move(0, 0, d / 2).turn(x=-open_by).move(0, low + 0.002, -d / 2).material('enamel', colour)
    lid.dent((0.2, h, 0.1), 0.12, 0.012)
    parts = [body, lid]
    bands = []
    for x in (-w * 0.3, w * 0.3):
        bands.append(brick(0.045, low - 0.004, d + 0.012, 0.003, open_=('y', '-y')).move(x, 0.002, 0))
        bands.append(brick(0.045, h - low - 0.004, d + 0.024, 0.02, open_=('-y',)).move(x, 0, d / 2).turn(x=-open_by).move(0, low + 0.016, -d / 2))
    parts.append(join(bands).material('wood', 'oak'))
    metal = []
    for x in (-1, 1):
        for y in (0.004, low - 0.054):
            metal.append(brick(0.05, 0.05, 0.05, 0.012).move(x * (w / 2 - 0.02), y, d / 2 - 0.02))
    metal.append(cut_out(rounded(rect(0.07, 0.09, 0.0), 0.012, 1), 0.006, 0.002, [stadium(0.022, 0.008)]).aim('z').move(0, low - 0.05, d / 2))
    parts.append(join(metal).material('brass', 'brass'))
    parts += [wire([(s * w / 2, low * 0.62, -0.07), (s * (w / 2 + 0.03), low * 0.56, -0.05), (s * (w / 2 + 0.03), low * 0.56, 0.05), (s * w / 2, low * 0.62, 0.07)], 0.009, 5).material('vinyl', 'brown') for s in (-1, 1)]
    return join(parts).paint('dirt', facing('y', 0.7))


def suitcase() -> Shape:
    """Cardboard made to look like leather. It went to Germany and came back, and has the labels of neither town that Sabri talks about."""
    w, h, d = 0.62, 0.42, 0.17
    body = brick(w, h, d, 0.03, (3, 2, 0), wobble=0.004, seed=3).material('cardboard', 'brown')
    seam = [brick(w + 0.004, h + 0.004, 0.005, 0.03).move(0, -0.002, z) for z in (-0.012, 0.012)]
    corners = [brick(0.075, 0.075, d + 0.008, 0.028).move(x * (w / 2 - 0.034), y, 0) for x in (-1, 1) for y in (-0.003, h - 0.072)]
    grip_ = wire([(-0.07, h, 0), (-0.06, h + 0.035, 0), (0.06, h + 0.035, 0), (0.07, h, 0)], 0.0095, 6, 0.02)
    locks = [brick(0.045, 0.012, 0.05, 0.003).move(x, h - 0.002, 0) for x in (-0.18, 0.18)]
    belt = cut_out(rounded(rect(h + 0.012, d + 0.012, 0.0), 0.03, 1), 0.035, 0, [rounded(rect(h + 0.004, d + 0.004, 0.0), 0.028, 1)]).turn(z=90).move(0.1, h / 2, 0)
    front = body.copy().turn(x=-90)
    paper_ = lambda shape, colour, off: onto(shape, front, off).turn(x=90).material('paper', colour)
    labels = [paper_(face(disc(0.055, 14), 0).dense(0.05).move(-0.13, 0, -0.27), 'mustard', 0.0015), paper_(face(star(0.036, 0.021, 8), 0).move(-0.13, 0, -0.27), 'tomato', 0.0026),
              paper_(face(rounded(rect(0.16, 0.08, 0.0), 0.006, 1), 0).dense(0.05).turn(y=13).move(-0.15, 0, -0.12), 'blue_pale', 0.0015),
              paper_(write('GURBET', 0.025, 0.0042, 4).turn(y=13).move(-0.15, 0, -0.12), 'ink', 0.0028)]
    return join(body, join(*seam, *corners, grip_).material('vinyl', 'felt_brown'), join(locks).material('brass', 'brass'), belt.material('vinyl', 'oak'), *labels).paint('dirt', facing('y', 0.7))


def tied_ledgers(seed=0, books=6) -> Shape:
    """Thirty years of other people's debts, tied up and forgiven one bundle at a time."""
    rng = chance('ledgers', seed=seed)
    parts, y = [], 0.0
    for i, colour in enumerate(('navy', 'felt_brown', 'green_dark', 'navy', 'purple', 'felt_brown')[:books]):
        w, h, d = 0.21 + rng.uniform(-0.01, 0.012), rng.uniform(0.028, 0.05), 0.3 + rng.uniform(-0.012, 0.01)
        k, dx = rng.uniform(-3, 3), rng.uniform(-0.008, 0.008)
        book = [brick(w, 0.004, d, 0.0015).move(0, q, 0).material('vinyl', colour) for q in (0, h - 0.004)]
        book.append(brick(w - 0.014, h - 0.007, d - 0.012, 0.001, open_=('y', '-y')).move(0.003, 0.0035, 0).material('paper', 'paper_yellow'))
        book.append(brick(0.006, h, d, 0.002).move(-w / 2 + 0.001, 0, 0).material('vinyl', colour))
        book.append(face(rect(0.02, 0.07, 0.0), 0).turn(y=90).aim('-x').move(-w / 2 - 0.0026, h / 2, 0.02).material('paper', 'paper'))
        parts.append(join(book).turn(y=k).move(dx, y, 0))
        y += h
    for along, half, other in (('x', 0.118, 0.0), ('z', 0.158, 0.01)):
        q = [(-half, 0.004), (-half, y * 0.5), (-half, y), (half, y + 0.001), (half, y * 0.5), (half, 0.004)]
        parts.append(wire([(a, b, other) if along == 'x' else (other, b, a) for a, b in q], 0.0028, 4, 0.01).material('rope', 'beige'))
    parts.append(join(wire([(0, y + 0.003, 0), (0.03, y + 0.012, 0.02), (0.055, y + 0.004, 0.01), (0, y + 0.004, 0.0), (-0.04, y + 0.012, 0.025), (-0.05, y + 0.003, 0.0), (0, y + 0.003, 0)], 0.0026, 4, 'soft')).material('rope', 'beige'))
    return join(parts).wear(bare=0).paint('dirt', facing('y', 0.6))


def standing_lamp() -> Shape:
    """The lamp of their first flat. The shade is Melek's work, like everything with a fringe."""
    foot = spun([(0, 0), (0.15, 0), (0.155, 0.012), (0.12, 0.03), (0.04, 0.045), (0.02, 0.07), (0.017, 0.4), (0.03, 0.42), (0.03, 0.45), (0.016, 0.47), (0.014, 1.22), (0, 1.22)], 14).material('wood', 'walnut')
    r0, r1, h, n = 0.12, 0.23, 0.24, 16
    a = np.arange(n + 1) / n * 2 * np.pi
    rows = []
    for t in np.linspace(0, 1, 5):
        r = r0 + (r1 - r0) * t**1.4
        rows.append([(np.cos(q) * r * (1 + 0.035 * (i % 2)), 1.36 - h * t, np.sin(q) * r * (1 + 0.035 * (i % 2))) for i, q in enumerate(a)])
    shade = Shape.grid(np.array(rows))
    if (shade.face_vectors() * (shade.face_centres() - [0, 1.2, 0])).sum() < 0:
        shade._turn_inside_out()
    shade = shade.project().thicken(0.004).material('weave', 'mustard')
    fringe = [limb([(np.cos(q) * r1 * 1.015, 1.125, np.sin(q) * r1 * 1.015), (np.cos(q) * r1 * 1.03, 1.07, np.sin(q) * r1 * 1.03)], [0.006, 0.0075], 3, ('knit', 'tomato')) for i, q in enumerate(np.arange(32) / 32 * 2 * np.pi) if i not in (5, 6, 14)]
    trim = tube(Curve(circle(r1 * 1.018).p, True), 0.006, sides=4, step=1, angle=24).move(0, 1.126, 0).material('knit', 'tomato')
    frame_ = join(wire([(-0.12, 1.352, 0), (0.12, 1.352, 0)], 0.003, 4), wire([(0, 1.2, 0), (0, 1.37, 0)], 0.008, 5)).material('brass', 'brass')
    return join(foot, shade, *fringe, trim, frame_).wear(bare=0.6).paint('dirt', facing('y', 0.6))


def turned_away() -> Shape:
    """A wedding photograph with its face to the wall. On its back is what the photographer wrote; the glass is whole.
    Stands leaning; made lying on its face, and it is the back one sees."""
    w, h = 0.36, 0.47
    frame_ = cut_out(rounded(rect(w, h, 0.0), 0.006, 1), 0.024, 0.004, [rect(w - 0.07, h - 0.07, 0.0)]).material('wood', 'walnut', 0.4)
    back = cut_out(rect(w - 0.06, h - 0.06, 0.0), 0.012, 0).dense(0.1).move(0, 0.002, 0).material('cardboard', 'card')
    paper_ = cut_out([(-0.14, -0.2), (0.146, -0.2), (0.146, 0.17), (0.09, 0.2), (-0.146, 0.2)], 0.0006, 0).move(0, 0.0142, 0).material('paper', 'brown', 0.6)
    pins = [limb([(x, 0.016, z), (x * 0.86, 0.017, z * 0.9)], [0.0016, 0.0012], 4, ('steel', 'zinc')) for x, z in ((0.145, 0.1), (0.145, -0.12), (-0.145, 0.02), (-0.145, -0.15), (0.03, 0.203))]
    words = [write('S + M', 0.05, 0.0065, 5).move(0, 0.0152, -0.06), write('FOTO KEKLİK', 0.019, 0.003, 3).move(0.02, 0.0152, 0.13)]
    string = wire([(-0.15, 0.024, -0.11), (0.0, 0.03, -0.15), (0.15, 0.024, -0.11)], 0.0022, 4, 'soft').material('steel', 'zinc')
    return join(frame_, back, paper_, *pins, join(words).material('paper', 'ink'), string).wear(bare=1.4)


def mattress() -> Shape:
    """Rolled up and strapped with a safety belt. For nights when a car had to be ready by morning, and for one other night."""
    n, r = 32, 0.17
    a = np.linspace(0, 2.5 * 2 * np.pi, n)
    k = np.linspace(0.22, 1.0, n)
    line = np.stack([np.sin(a) * r * k, np.cos(a) * r * k + r], 1)
    w = 0.72
    stripes = np.arange(-0.27, 0.3, 0.18)
    edges = np.sort(np.concatenate([[-w / 2, w / 2], stripes - 0.018, stripes + 0.018]))
    rows = np.array([[(x, max(q[1], 0.0) * (0.95 if abs(x) > 0.34 else 1.0), q[0]) for q in line] for x in edges])
    s = Shape.grid(rows)
    if (s.face_vectors() * (s.face_centres() - [0, r, 0]) * [0, 1, 1]).sum() < 0:
        s._turn_inside_out()
    s = s.smooth(75).project().thicken(0.045).material('weave', 'wool_cream')
    for x in stripes:
        s.material('weave', 'overall_blue', where=lambda p, n, x=x: np.abs(p[:, 0] - x) < 0.018)
    straps = [tube(Curve(circle(r + 0.015).p, True), 0.0095, sides=4, step=1, angle=24).turn(z=90).scale(2.0, 1, 1).move(x, r + 0.004, 0).material('weave', 'grey_dark') for x in (-0.2, 0.22)]
    buckle = brick(0.055, 0.07, 0.02, 0.005).move(0.22, r + 0.04, r + 0.012).material('chrome', 'chrome')
    return join(s, *straps, buckle).stand().wear(bare=0).paint('dirt', facing('y', 0.6))


def sewing_machine() -> Shape:
    """Under its bentwood hood. She wants it back; it is a question of who carries it down."""
    base = brick(0.46, 0.05, 0.22, 0.008, (2, 0, 0), wobble=0.002, seed=3).material('wood', 'walnut')
    rows = []
    for x in np.linspace(-0.2, 0.2, 5):
        rows.append([(x, 0.05, -0.095), (x, 0.2, -0.092), (x, 0.262, -0.06), (x, 0.285, 0.0), (x, 0.262, 0.06), (x, 0.2, 0.092), (x, 0.05, 0.095)])
    g = np.array(rows)
    skin = Shape.grid(g)
    if (skin.face_vectors() * (skin.face_centres() - [0, 0.1, 0])).sum() < 0:
        skin._turn_inside_out()
    ends = [Shape.from_faces(g[0], [np.arange(7)]), Shape.from_faces(g[-1], [np.arange(7)[::-1]])]
    for e, way in zip(ends, ((-1, 0, 0), (1, 0, 0))):
        showing(e, way)
    hood = join(skin.smooth(50), *ends).material('wood', 'oak')
    grip_ = wire([(-0.055, 0.283, 0), (-0.05, 0.315, 0), (0.05, 0.315, 0), (0.055, 0.283, 0)], 0.007, 5, 0.014).material('brass', 'brass')
    word = fitted(ink('MELEK', 0.05, 'slab', fine=0.5, y=0.0), 0.2).aim('z').move(0, 0.13, 0.0952).material('paint', 'mustard').wear(bare=1.6)
    keyhole = join(cut_out(stadium(0.05, 0.026), 0.003, 0.001).turn(y=90).material('brass', 'brass')).aim('z').move(0.0, 0.075, 0.0935)
    return join(base, hood, grip_, word, keyhole).paint('dirt', facing('y', 0.6))


def bird_house() -> Shape:
    """Somebody's school work, with a star from the teacher. The hole is too small for any bird."""
    w, h, d = 0.17, 0.17, 0.15
    walls = cut_out([(-w / 2, 0), (w / 2, 0), (w / 2, h), (0, h + 0.075), (-w / 2, h)], d, 0.002, [disc(0.0145, 10, (0.008, 0.125))]).aim('z').move(0, 0, -d / 2).material('wood', 'pine')
    dark = brick(w - 0.03, h - 0.01, d - 0.03, 0.002).move(0, 0.006, 0).material('wood', 'soot')
    roof = [brick(0.145, 0.009, d + 0.05, 0.002, seed=i).turn(z=-s * 41).move(s * 0.047, h + 0.028 + 0.004 * i, 0.006).material('wood_painted', 'tomato') for i, s in enumerate((-1, 1))]
    perch = limb([(0.004, 0.08, d / 2 - 0.005), (0.006, 0.079, d / 2 + 0.05)], [0.005, 0.005], 5, ('wood', 'oak'))
    star_ = face(star(0.016, 0.007, 5), 0).aim('z').move(-0.05, 0.05, d / 2 + 0.001).material('paper', 'mustard')
    return join(walls, dark, *roof, perch, star_).paint('dirt', facing('y', 0.6))


def build(things: Pack, small: Pack) -> None:
    region = things.add('loft')
    y = LOFT + 0.002

    def up(name, thing, x, z, k=0.0, lift=0.0, pack=things, parent=region, **props):
        return put(pack, f'loft-{name}' if pack is things else name, thing, parent, at=(x, y + lift, z), turn=(0, k, 0), **props)

    up('trunk_1', trunk(), -1.0, -6.7, 6)
    up('trunk_2', trunk(0.7, 0.34, 0.42, 'sanayi_blue', 0, 5), -0.96, -6.72, -5, lift=0.424)
    up('suitcase', suitcase().turn(x=-7).stand(), -0.22, -6.92, 10, pack=small, parent=None)
    up('ledgers_1', tied_ledgers(), 0.92, -6.74, 34)
    up('ledgers_2', tied_ledgers(4, 3).turn(z=74).stand(), 1.24, -6.9, -21)
    up('lamp', standing_lamp(), 2.34, -5.72, 20)
    up('mattress', mattress(), 1.62, -5.36, 4)
    up('machine', sewing_machine(), 2.42, -6.9, -8)
    up('bird_house', bird_house(), -0.72, -5.24, -28)
    # It leans on the right wall, where the light of the window does not reach.
    p = turned_away().turn(x=90 - 11).stand()
    put(small, 'wedding_photo', p, None, at=(RIGHT - 0.05 + p.low[2] * 1.0, y, -6.28), turn=(0, -90, 0))
