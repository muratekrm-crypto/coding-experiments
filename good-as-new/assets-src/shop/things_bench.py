"""The bench and what lies on it, hangs over it and is kept under it.

Fifty years of one man standing in one place. The planks are hollow before the vice and black where
his arms rest; every handle was replaced in another year; and one drawer stays shut.
"""
from shop.things_parts import *
from shop.things_tins import crate, hedgehog, jar, mug_of_tools, distilled_water, oil_can, oil_tin, round_tin
from shop import things_tools as tools
from shop.building_plan import RIGHT_WALL



# Built with its back to the wall at z = 0 and its front towards +Z, 3 m long. Left is the back of the shop.
LONG, DEEP, HIGH = 3.0, 0.65, 0.86
AT = Spot((2.889, 0, -2.1), -90)


def bench_top() -> Shape:
    """Three thick planks. The front one is hollow where the vice has been hammered at, notched by
    saws, and has a burnt ring from a hot pot."""
    parts = []
    for i, (deep, z, colour, more) in enumerate(((0.21, 0.11, 'oak', 0.0), (0.19, 0.315, 'walnut', 0.004), (0.235, 0.53, 'oak', -0.002))):
        p = brick(LONG + (0, -0.02, 0.03)[i], 0.075, deep, 0.011, (13, 0, 2), wobble=0.006, seed=20 + i, open_=('-y', ) if i < 2 else
                  ())
        p.move((0, 0.004, -0.006)[i], HIGH - 0.075 + more, z).material('wood', colour)
        parts.append(p)
    top = join(parts)
    hollow = lambda p: p - np.outer(
        0.012 * np.exp(-((p[:, 0] - 0.55) / 0.34)**2) * np.clip((p[:, 2] - 0.3) / 0.3, 0, 1) * (p[:, 1] > HIGH - 0.02), [0, 1, 0])
    top.warp(hollow)
    top.paint('dirt', patchy(0.35, 0.55, 2) * 0.75).paint('wet', patchy(0.3, 0.32, 5) * 0.6)
    top.paint('bare', near((0.55, HIGH, 0.6), 0.42) * 0.9)
    # Two dark places in front, as far apart as the arms of a tall man.
    arms = near((-0.42, HIGH, 0.6), 0.2) + near((0.12, HIGH, 0.6), 0.2)
    top.paint('dirt', arms).paint('wet', arms)
    front = DEEP - 0.002
    cuts = [
        face([(x, -front - 0.001), (x + 0.007, -front - 0.001), (x + 0.005 + lean, -front + deep), (x + lean, -front + deep)],
             HIGH - 0.0005)
        for x, deep, lean in ((-0.9, 0.03, 0.004), (-0.86, 0.018, 0.0), (0.05, 0.045, -0.006), (0.11, 0.02, 0.002), (0.93, 0.035, 0.0))
    ]
    ring_ = cut_out(disc(0.075, 14), 0.0012, 0, [disc(0.062, 14)], back=False).move(-0.52, HIGH + 0.0015, 0.2)
    return join(top, join(*cuts, ring_).material('wood', 'soot').wear(bare=0))


def bench_frame() -> Shape:
    long, high = LONG, HIGH - 0.075
    parts = []
    for i, x in enumerate((-1.42, -0.42, 0.5, 1.42)):
        for z in (0.06, 0.57):
            parts.append(brick(0.1, high, 0.1, 0.012, (0, 2, 0), seed=i, open_=('-y', 'y')).move(x, 0, z))
        parts.append(brick(0.07, 0.09, 0.44, 0.01, seed=i).move(x, 0.16, 0.315))
    parts.append(brick(long - 0.1, 0.13, 0.045, 0.01, (6, 0, 0)).move(0, high - 0.13, 0.085))
    parts.append(brick(0.44, 0.13, 0.045, 0.01, (1, 0, 0)).move(1.2, high - 0.13, 0.585))
    boards = [
        brick(long - 0.06, 0.026, 0.135, 0.006, (3, 0, 0), wobble=0.005, seed=40 + i).move(0.01 * i, 0.25, 0.1 + i * 0.147)
        for i in range(4)
    ]
    # A split leg, held together for thirty years by six turns of wire.
    band = [
        spun([(0.077, 0), (0.077, 0.006), (0.07, 0.006), (0.07, 0)], 4,
                closed=True).turn(y=45 + k, x=k).move(0.5, 0.42 + 0.011 * i, 0.57) for i, k in enumerate((1, -1.5, 0.5))
    ]
    split = face([(0.478, 0.3), (0.488, 0.42), (0.482, 0.56), (0.474, 0.43)], 0).aim('z').move(0, 0, 0.6205)
    wood = join(*parts, *boards).material('wood', 'walnut')
    return join(wood.paint('dirt',
                           between('y', -1, 0.25, 0.3) * 0.7),
                join(band).material('steel', 'zinc'), split.material('wood', 'soot'))


def drawer(wide: float, handle: str, seed: int, colour='green_dark') -> Shape:
    """Its front at z = 0, its box behind. Every handle has been replaced at another time."""
    high, deep = 0.19, 0.42
    front = brick(wide, high, 0.026, 0.005, (2, 1, 0), seed=seed).move(0, 0, -0.013).material('wood_painted', colour)
    front.paint('bare',
                near((0, high / 2, 0.01), 0.13) * patchy(0.03, 0.55, seed) * 0.6).paint('dirt',
                                                                                        near((0.05, high * 0.6, 0.01), 0.2) * 0.6)
    sides = [brick(0.014, high - 0.05, deep, 0.002, open_=('-y', )).move(s * (wide / 2 - 0.02), 0.012, -deep / 2 - 0.02) for s in (-1, 1)]
    sides += [
        brick(wide - 0.05, high - 0.06, 0.014, 0.002, open_=('-y', )).move(0, 0.012, -deep - 0.01),
        face(rect(wide - 0.05, deep, 0), 0.026).move(0, 0, -deep / 2 - 0.02)
    ]
    parts = [front, join(sides).material('wood', 'pine')]
    y = high * 0.52
    if handle == 'cup':
        a = np.linspace(0, np.pi, 7)
        rows = np.stack([
            np.stack([np.cos(a) * 0.056 * k, np.sin(a) * 0.034 * k, np.full(7, d)], 1)
            for k, d in ((1.0, 0.0), (0.92, 0.018), (0.6, 0.032), (0.05, 0.036))
        ])
        shell = Shape.grid(rows)
        showing(shell, (0, 1, 1))
        parts.append(shell.smooth(80).thicken(0.0025).move(0, y - 0.012, 0).material('cast', 'brass'))
        parts += [screw(0.007).aim('z').move(x, y + 0.012, 0.001) for x in (-0.068, 0.068)]
        parts.append(brick(0.16, 0.02, 0.003, 0.001).move(0, y + 0.0, 0.0005).material('brass', 'brass'))
    elif handle == 'knob':
        parts.append(
            spun([(0.012, 0), (0.01, 0.014), (0.022, 0.024), (0.024, 0.034), (0.014, 0.042), (0, 0.043)],
                    10).aim('z').move(0.02, y, -0.001).material('porcelain', 'cream'))
    elif handle == 'loop':
        parts.append(
            wire([(-0.05, y + 0.02, -0.005), (-0.05, y + 0.015, 0.02), (-0.03, y - 0.03, 0.034), (0.03, y - 0.034, 0.034),
                  (0.052, y + 0.012, 0.02), (0.052, y + 0.02, -0.005)], 0.0045, 5, 'soft').material('steel', 'zinc'))
    elif handle == 'strap':
        strap = sweep(rect(0.03, 0.006, 0.0),
                      spline([(-0.07, y, 0.002), (-0.045, y, 0.012), (0, y - 0.004, 0.034), (0.045, y, 0.012), (0.07, y, 0.002)]), up='y',
                      step=0.05, caps=False)
        parts += [strap.material('vinyl', 'brown'), *[screw(0.009).aim('z').move(x, y, 0.004) for x in (-0.066, 0.066)]]
    label = face(rect(0.07, 0.036, 0.0), 0).aim('z').turn(z=(-1.5, 2.5, 0.8, -3)[seed % 4]).move(-wide * 0.3, high * 0.7,
                                                                                                 0.0012).material('paper', 'paper')
    return join(*parts, label)


def vice() -> Thing:
    """The heart of the bench: cast body on a turning foot, jaws towards +Z. Older than the shop."""
    v = lump(0.012, ('cast', 'sanayi_blue'))
    v.add(slab(0.115, 0.05, 0.16, 0.012).move(0, 0.045, -0.055), r=0.016)
    v.add(rod((0, 0.09, -0.13), (0, 0.09, 0.03), 0.048, 0.05), r=0.02)
    v.add(slab(0.17, 0.062, 0.05, 0.01).move(0, 0.118, 0.0), r=0.02)
    v.add(slab(0.075, 0.03, 0.075, 0.006).move(0, 0.135, -0.115), r=0.014)     # the little anvil at the back
    v.cut(slab(0.5, 0.06, 0.028, 0.002).move(0, 0.142, 0.036), r=0.003)
    body = v.shape(620)
    s = lump(0.012, ('cast', 'sanayi_blue'))
    s.add(slab(0.17, 0.066, 0.045, 0.01).move(0, 0.115, 0.095))
    s.add(slab(0.075, 0.085, 0.06, 0.012).move(0, 0.05, 0.115), r=0.02).add(rod((0, 0.09, 0.09), (0, 0.082, 0.15), 0.045, 0.03), r=0.02)
    slide = s.shape(460)
    foot = spun([(0.0, 0), (0.105, 0), (0.105, 0.016), (0.07, 0.024), (0.062, 0.05), (0, 0.05)],
                   14).move(0, 0, -0.055).material('cast', 'sanayi_blue')
    bolts = [hex_head(0.015).move(np.cos(a) * 0.087, 0.0165, -0.055 + np.sin(a) * 0.087) for a in (0.6, 2.4, 3.9, 5.6)]
    jaws = [brick(0.158, 0.034, 0.012, 0.002).move(0, 0.148, 0.031).material('steel', 'steel')]
    # The other jaw wears a piece of water pipe, beaten flat and bent over it: soft things get held too.
    jaws.append(join(brick(0.164, 0.044, 0.008, 0.002, (2, 0, 0), wobble=0.002).move(0, 0.141, 0.066),
                     brick(0.164, 0.006, 0.03, 0.002, (2, 0, 0), wobble=0.002).turn(x=5).move(0, 0.182, 0.08)).material('brass', 'copper'))
    bar = brick(0.05, 0.044, 0.17, 0.004).move(0, 0.062, 0.03).material('steel', 'steel')
    neck = spun([(0.017, 0), (0.017, 0.05), (0.027, 0.055), (0.027, 0.09), (0.019, 0.096), (0, 0.097)],
                   10).aim('z').move(0, 0.084, 0.142).material('steel', 'steel')
    handle = join(tube(Curve(np.array([(-0.1, 0, 0), (0.13, 0, 0)])), 0.0085, sides=7, step=1),
                  ball(0.0145, 8, wobble=0).move(-0.1, -0.0145, 0),
                  ball(0.0145, 8, wobble=0).move(0.13, -0.0145, 0))
    handle.material('steel', 'steel').turn(z=62).move(0, 0.084, 0.213).wear(bare=0.4)
    for part in (body, slide):
        part.paint('bare', (near((0, 0.17, 0.03), 0.1) + near((0, 0.17, -0.115), 0.06)) * patchy(0.03, 0.8, 2)).wear(bare=1.8)
    return Thing(join(foot, body, *bolts, jaws[0]), jaw=join(slide, jaws[1], bar, neck, handle))


def newspaper() -> Shape:
    """Yesterday's, folded in half, serving as a tablecloth."""
    w, d = 0.34, 0.25
    x = np.linspace(-w / 2, w / 2, 9)
    parts = []
    for k, (dx, dz, y, turn) in enumerate(((0.004, -0.004, 0.0, 1.8), (0, 0, 0.0016, 0))):
        z = np.linspace(-d / 2, d / 2, 7)
        g = np.stack(np.meshgrid(x, [0.0], z, indexing='ij'), -1)[:, 0]
        lift = 0.0035 * np.abs(np.sin(g[..., 0] * 17 + 1)) * (np.abs(g[..., 2]) / d * 2)**2 + 0.018 * np.clip(
            (g[..., 0] + g[..., 2] * 0.7 - 0.17) / 0.09, 0, 1)**1.6
        g[..., 1] = lift
        s = Shape.grid(g)
        showing(s, (0, 1, 0))
        parts.append(s.turn(y=turn).move(dx, y, dz).material('paper', 'paper' if k else 'paper_yellow'))
    y = 0.0022
    print_ = [
        ink('AYVA BAYRAMI', 0.022, 'slab', fine=0.3).move(-0.03, y, -0.095),
        ink('BAŞLADI', 0.015, 'slab', fine=0.3).move(-0.083, y, -0.068)
    ]
    rng = chance('columns')
    for c in range(3):
        for r_ in range(7):
            if c == 1 and r_ < 4:
                continue
            long = 0.07 * rng.uniform(0.75, 1.0)
            left = -0.155 + c * 0.082
            print_.append(
                face([(left, 0.04 - r_ * 0.0165), (left + long, 0.04 - r_ * 0.0165), (left + long, 0.0455 - r_ * 0.0165),
                      (left, 0.0455 - r_ * 0.0165)], y))
    print_ = join(print_).warp(lambda p: p + np.outer(0.0035 * np.abs(np.sin(p[:, 0] * 17 + 1)) * (np.abs(p[:, 2]) / d * 2)**2, [0, 1, 0]))
    photo = face([(-0.07, -0.022), (0.003, -0.022), (0.003, 0.046), (-0.07, 0.046)], y + 0.0004).material('paper', 'grey_warm')
    fruit = [p.move(-0.034, y + 0.0008, -0.011).material('paper', 'grey_dark').wear(bare=0) for p in quince(0.05)]
    shape = join(*parts, print_.material('paper', 'ink').wear(bare=0), photo, *fruit)
    return shape.paint('wet', near((0.05, 0, 0.03), 0.07) * 0.6)


def simit() -> Shape:
    """A ring of bread with sesame, bitten in two places; he has stopped to listen to something."""
    r, th = 0.062, 0.0165
    t_ = np.linspace(np.radians(35), np.radians(268), 15)
    line = Curve(np.stack([np.cos(t_) * r, 0.0145 + 0 * t_, -np.sin(t_) * r], 1))
    a = np.arange(8) / 8 * 2 * np.pi
    rope_ = sweep(
        np.stack([np.cos(a), np.sin(a) * 0.88], 1) * th, line, size=lambda t: 1 + 0.09 * np.sin(t * 34), step=0.02, angle=15,
        edge=0.002).material('clay', 'oak', -0.3)
    rope_.material(
        'sponge', 'cream', where=lambda p, n:
        (np.abs(n[:, 1]) < 0.35) & ((np.hypot(p[:, 0] - line.p[0, 0], p[:, 2] - line.p[0, 2]) < 0.012) |
                                    (np.hypot(p[:, 0] - line.p[-1, 0], p[:, 2] - line.p[-1, 2]) < 0.012)))
    rng = chance('sesame')
    seeds = []
    for i in range(46):
        q, b = rng.uniform(0.03, 0.97), rng.uniform(0.2, np.pi - 0.2)
        p, side, up, _ = [v[0] for v in line.frames([q])]
        n = side * np.cos(b) + up * np.sin(b) * 0.88
        s = 0.0042
        seeds.append(
            Shape.from_faces(np.array([(0, 0.0011, 0), (s, 0, 0), (0, 0, -s * 0.55), (-s, 0, 0), (0, 0, s * 0.55)]),
                             [[0, 1, 2], [0, 2, 3], [0, 3, 4], [0, 4, 1]]).turn(y=rng.uniform(0, 180)).aim(n).move(p + n * th * 1.03))
    crumbs = [ball(rng.uniform(0.0018, 0.004), 5, wobble=0).move(rng.uniform(-0.02, 0.1), 0, rng.uniform(0.02, 0.085)) for _ in range(7)]
    return join(rope_.wear(bare=0, dirt=0.15), join(seeds).material('paper', 'paper_yellow'), join(crumbs).material('clay', 'beige'))


def bench_lamp() -> Thing:
    """Clamped to the bench, its elbow stiffened with a splint and wire."""
    a, b, c, d = (0, 0.03, 0), (0.05, 0.36, 0), (0.05, 0.36, 0.0), (-0.16, 0.6, 0.16)
    arm = [wire([a, b], 0.009, 6), wire([c, d], 0.008, 6)]
    joints = [spun([(0.017, 0), (0.017, 0.024), (0, 0.024)], 8).turn(x=90).move(p[0], p[1], p[2] - 0.012)
              for p in (b, )] + [ball(0.016, 7, wobble=0).move(d[0], d[1] - 0.016, d[2])]
    clamp = cut_out([(-0.03, -0.05), (0.03, -0.05), (0.03, 0.035), (-0.012, 0.035), (-0.012, 0.022), (0.017, 0.022), (0.017, -0.036),
                     (-0.03, -0.036)], 0.03, 0.003).aim('z').move(0, 0.0, -0.015)
    hood = spun([(0.018, 0.10), (0.03, 0.095), (0.036, 0.07), (0.085, 0.0), (0.0825, 0.0), (0.033, 0.066), (0.014, 0.08)][::-1],
                   14).smooth(40)
    splint = wire([(-0.045, 0.462, 0.066), (-0.125, 0.555, 0.128)], 0.006, 4).material('wood', 'pine')
    bands = [
        wire([(q[0] - 0.014, q[1], q[2]), (q[0] + 0.012, q[1] + 0.004, q[2] + 0.01)], 0.0125, 6).material('steel', 'copper')
        for q in ((-0.062, 0.486, 0.084), (-0.108, 0.538, 0.122))
    ]
    tilt = dict(x=24, z=-14)
    hood.turn(**tilt).move(-0.185, 0.5, 0.185)
    bulb = ball(0.028, 10, wobble=0).turn(**tilt).move(-0.18, 0.505, 0.178).material('glow', 'glow_warm', glow=True)
    lead = cord([(-0.178, 0.6, 0.158), (-0.1, 0.52, 0.09), (0.06, 0.34, -0.03), (0.02, 0.12, -0.05), (0.04, 0.012, -0.12)], 0.0045)
    return Thing(join(join(*arm, *joints, clamp, hood).material('paint', 'olive'), splint, *bands, lead).wear(bare=1.5), bulb=bulb)


def shoes() -> Shape:
    """His good ones, put away in the morning under the bench with a newspaper in them."""

    def one(s):
        rows = []
        for z, w, h in ((0.139, 0.006, 0.004), (0.135, 0.022, 0.028), (0.115, 0.044, 0.045), (0.05, 0.05, 0.06), (-0.02, 0.039, 0.078),
                        (-0.08, 0.04, 0.092), (-0.125, 0.034, 0.09), (-0.135, 0.02, 0.08)):
            a = np.linspace(0, np.pi, 7)
            top = np.stack([np.cos(a) * w + s * 0.012 * (z > 0), 0.012 + np.sin(a)**0.7 * h, np.full(7, z)], 1)
            rows.append(top)
        g = Shape.grid(np.stack(rows))
        showing(g, (0, 1, 0))
        sole = cut_out([(-0.03, -0.14), (0.03, -0.14), (0.042, -0.05), (0.052, 0.05), (0.045, 0.12), (0.0, 0.142), (-0.045, 0.12),
                        (-0.052, 0.05), (-0.042, -0.05)], 0.014, 0.003).turn(y=180).move(s * 0.004, 0, 0)
        paper = limb([(0, 0.08, -0.07), (0.004, 0.115, -0.075), (0, 0.125, -0.085)], [0.026, 0.03, 0.012], 6).material('paper', 'paper')
        laces = [brick(0.05, 0.004, 0.006, 0).move(0, 0.069 + 0.007 * i, 0.03 - 0.022 * i).material('rope', 'cream') for i in range(3)]
        return join(g.smooth(70).material('vinyl', 'bakelite_brown', 0.5), sole.material('rubber', 'rubber'), paper, *laces)

    return join(one(1).turn(y=8).move(-0.065, 0, 0), one(-1).turn(y=-5).move(0.06, 0, 0.018))


def gearbox() -> Shape:
    """Waiting on the lower shelf for a customer who emigrated."""
    g = lump(0.02, ('cast', 'aluminium'))
    g.add(turned([(0, 0), (0.13, 0), (0.135, 0.02), (0.085, 0.12), (0, 0.12)]).turn(z=-90).move(-0.24, 0.13, 0))
    g.add(slab(0.24, 0.17, 0.15, 0.03).move(0.0, 0.035, 0)).add(rod((0.1, 0.12, 0), (0.29, 0.115, 0), 0.055, 0.035), r=0.03)
    body = g.shape(380)
    ribs = [brick(0.012, 0.16, 0.012, 0.003).move(x, 0.045, 0.076).material('cast', 'aluminium') for x in (-0.07, -0.01, 0.05)]
    lever = join(
        wire([(0.03, 0.2, 0), (0.02, 0.33, 0.01), (0.05, 0.41, 0.01)], 0.008, 6, 'soft').material('steel', 'steel'),
        ball(0.021, 9, wobble=0).move(0.05, 0.4, 0.01).material('bakelite', 'bakelite_black'))
    bolts = [hex_head(0.0125).aim('-x').move(-0.239, 0.13 + np.sin(a) * 0.115, np.cos(a) * 0.115) for a in (0.5, 2.0, 3.6, 5.2)]
    return join(body, *ribs, lever, *bolts).paint('dirt', patchy(0.1, 0.65, 4) * 0.85).paint('wet', near((0, 0.05, 0.08), 0.13) * 0.7)


def lunch_tins() -> Shape:
    """Three enamel bowls in a frame. They come from home at noon and go back empty and washed."""
    parts = []
    for i, colour in enumerate(('tomato', 'cream', 'turquoise')):
        parts.append(
            spun([(0, 0.0), (0.05, 0.0), (0.058, 0.008), (0.06, 0.05), (0.064, 0.052), (0.064, 0.057), (0, 0.057)], 14, seed=i,
                    wobble=0.0008).move(0, i * 0.056, 0).material('enamel', colour))
    parts.append(
        spun([(0.063, 0), (0.062, 0.007), (0.04, 0.02), (0.012, 0.024), (0.009, 0.034), (0.0135, 0.041), (0, 0.045)],
                14).move(0, 0.168, 0).material('enamel', 'turquoise'))
    frame = [cut_out(rect(0.014, 0.226, 0.0), 0.003, 0).aim((s, 0, 0)).move(s * 0.066, 0.114, 0) for s in (-1, 1)]
    frame += [
        wire([(-0.0675, 0.222, 0), (-0.05, 0.25, 0), (0.05, 0.25, 0), (0.0675, 0.222, 0)], 0.0045, 5).material('steel', 'steel'),
        limb([(-0.034, 0.25, 0), (0, 0.251, 0), (0.034, 0.25, 0)], [0.008, 0.011, 0.008], 6).material('wood', 'pine')
    ]
    frame.append(brick(0.15, 0.004, 0.014, 0).move(0, -0.003, 0))
    return join(*parts, *[f if (f.surface >= 0).all() else f.material('steel', 'steel') for f in frame]).move(0, 0.003, 0)


def shut_drawer(wide=0.36, high=0.19) -> Shape:
    """The one that never opens. Its handle has been torn off, a chisel has bitten the edge in four places,
    and under the lock a child has scratched a letter that somebody else scratched out."""
    front = brick(wide, high, 0.026, 0.006, (4, 3, 0), seed=9).material('wood_painted', 'turquoise')
    front.paint('bare', near((0.02, high, 0.013), 0.11) * patchy(0.02, 0.8, 4)).paint('dirt', patchy(0.09, 0.5, 2) * 0.6)
    bites = [face([(x, high - 0.001), (x + w, high - 0.001), (x + w * 0.8, high - d), (x + w * 0.3, high - d * 1.2)], 0).aim('z').move(0, 0, 0.0136)
             for x, w, d in ((-0.05, 0.026, 0.011), (-0.004, 0.03, 0.02), (0.04, 0.024, 0.012), (0.085, 0.018, 0.007))]
    plate_ = cut_out([(-0.014, -0.028), (0.014, -0.028), (0.018, 0.0), (0.014, 0.026), (0, 0.034), (-0.014, 0.026), (-0.018, 0.0)], 0.003, 0.001,
                     back=False).aim('z').turn(z=3).move(0.0, high * 0.63, 0.013).material('brass', 'brass')
    hole = join(face(disc(0.0052, 8, (0, 0.004)), 0), face([(-0.0028, -0.013), (0.0028, -0.013), (0.002, 0.002), (-0.002, 0.002)], 0.0002))
    hole.aim('z').turn(z=3).move(0.0, high * 0.63, 0.0172).material('wood', 'soot')
    gone = [face(disc(0.005, 7), 0).aim('z').move(x, high * 0.36, 0.0137) for x in (-0.055, 0.055)]
    letter = write('C', 0.045, 0.0032, 3).aim('z').move(-0.108, 0.082, 0.0138).material('wood', 'pine')
    out = [face(stroke([(-0.135 + i * 0.006, 0.058 + i * 0.012), (-0.082 + i * 0.004, 0.09 + i * 0.012)], 0.003), 0).aim('z').move(0, 0, 0.0142 + i * 0.0002)
           for i in range(3)]
    return join(front, join(*bites, *gone).material('wood', 'pine').wear(bare=0), plate_, hole, letter, join(*out).material('wood', 'oak'),
                screw(0.0065).aim('z').move(-0.055, high * 0.36, 0.0138))


def broken_box() -> Shape:
    """Everything that came off a car and might still be needed. It says MAYBE on the side."""
    box_ = crate(0.38, 0.27, 0.17, 3, 'pine')
    word = write('BELKİ', 0.043, 0.0075, 5, cells=0).aim('z').turn(z=-2).move(0.0, 0.036, 0.1435).material('paint', 'sanayi_blue')
    bed = face(rect(0.35, 0.24, 0.0), 0.06).dense(0.05).crumple(0.022, 0.06, seed=3).material('cast', 'soot').paint('dirt', 0.8)
    bits = [hex_head(0.012).turn(x=40, z=20).move(-0.12, 0.07, -0.07), hex_head(0.01).turn(x=-30).move(0.12, 0.07, 0.08),
            wire([(-0.15, 0.06, 0.02), (-0.08, 0.1, 0.09), (0.02, 0.07, 0.1), (0.05, 0.05, 0.05)], 0.005, 5, 'soft').material('rubber', 'wire_yellow')]
    return join(box_, word, bed, *bits)


def broken_loose() -> list[tuple[str, Shape, tuple, tuple]]:
    """What lies on top and can be taken out: (name, shape, place in the box, turn)."""
    piston = join(
        spun([(0.0, 0.0), (0.036, 0), (0.036, 0.012), (0.033, 0.013), (0.033, 0.017), (0.036, 0.018), (0.036, 0.024), (0.033, 0.025),
              (0.033, 0.029), (0.036, 0.03), (0.036, 0.07), (0.03, 0.07), (0.027, 0.02), (0, 0.018)], 14).material('cast', 'aluminium').paint('dirt', 0.4),
        spun([(0.012, 0), (0.012, 0.072), (0.008, 0.072), (0.007, 0.01), (0, 0.01)], 9).turn(x=90).move(0, 0.045, -0.036).material('steel', 'steel'))
    rod_ = join(cut_out(lug((0, 0, 0.018), (0, 0.11, 0.013)), 0.012, 0.003, [disc(0.0065, 8, (0, 0.11))]),
                lathe([(0.02, 0), (0.031, 0), (0.031, 0.02), (0.02, 0.02)], 0, 14, closed=True, wobble=0).move(0, -0.003, 0.004)).material('cast', 'iron')
    cog = join(cut_out(star(0.055, 0.044, 14), 0.018, 0.001, [disc(0.014, 8)]), spun([(0.026, 0.0), (0.024, 0.028), (0.015, 0.028), (0.014, 0.0)], 12, closed=True))
    cog.material('steel', 'iron').wear(bare=1.6)
    # Three teeth are missing, and that's why it is here.
    cog.cut(box(0.05, 0.05, 0.03, 0).move(0.062, -0.01, 0.0))
    valve = spun([(0, 0), (0.019, 0), (0.019, 0.003), (0.0055, 0.014), (0.0042, 0.1), (0, 0.101)], 10).warp(
        lambda p: p + np.outer(1.6 * np.clip(p[:, 1] - 0.03, 0, 1)**2, [1, 0, 0])).material('steel', 'rust_light')
    spring_ = tube(helix(0.017, 0.07, 4.5), 0.0036, sides=4, step=1, angle=36).material('steel', 'iron')
    knob = join(spun([(0.006, 0), (0.006, 0.05), (0.018, 0.058), (0.021, 0.074), (0.012, 0.086), (0, 0.087)], 11).material('bakelite', 'cream'),
                face(stroke([(-0.004, 0.006), (-0.004, -0.006)], 0.0016), 0.0872).material('paint', 'oil_black'))
    lamp = join(spun([(0, 0), (0.0095, 0), (0.0095, 0.02), (0, 0.02)], 9).material('brass', 'brass'),
                spun([(0.008, 0.02), (0.013, 0.03), (0.013, 0.038), (0.006, 0.046), (0, 0.047)], 10).smooth(80).material('lens', 'grey_dark'))
    return [('piston', piston, (-0.105, 0.075, 0.02), (28, 0, -18)), ('rod', rod_, (0.02, 0.135, 0.03), (66, -24, 0)), ('cog', cog, (0.115, 0.09, 0.03), (62, 0, 8)),
            ('valve', valve, (-0.01, 0.105, 0.07), (0, 30, -68)), ('spring', spring_, (-0.03, 0.1, -0.06), (0, -20, -62)),
            ('knob', knob, (0.1, 0.075, -0.07), (-12, 0, 40)), ('bulb', lamp, (0.03, 0.095, -0.02), (70, 20, 0))]


def change_plate() -> Shape:
    """An enamel plate for coins, chipped where they land. Under the glass ashtray: the first money of the shop, never spent."""
    dish_ = spun([(0, 0.003), (0.06, 0.003), (0.064, 0.0), (0.07, 0.002), (0.094, 0.016), (0.098, 0.017), (0.097, 0.02), (0.09, 0.019), (0.066, 0.008), (0, 0.0075)],
                 20).smooth(55).material('enamel', 'white')
    dish_.material('enamel', 'sanayi_blue', where=lambda p, n: np.hypot(p[:, 0], p[:, 2]) > 0.0905)
    dish_.paint('bare', near((0.05, 0.008, 0.03), 0.03) * patchy(0.012, 0.7, 5) + near((-0.092, 0.018, 0.0), 0.022))
    rng = chance('change')
    coins = []
    for i in range(9):
        a, q, r = rng.uniform(0, 6.28), 0.052 * rng.uniform(0.1, 1)**0.6, (0.0135, 0.0115, 0.0155)[i % 3]
        coin = spun([(0, 0), (r, 0), (r, 0.0022), (r * 0.86, 0.0024), (r * 0.84, 0.0018), (0, 0.0018)], 12).material(*(('brass', 'brass'), ('steel', 'steel'), ('steel', 'zinc'))[i % 3])
        coins.append(coin.turn(x=rng.uniform(-9, 9), z=rng.uniform(-9, 9)).move(np.cos(a) * q, 0.0085 + 0.0021 * (i // 3), np.sin(a) * q))
    return join(dish_, *coins)


def ear_box() -> Shape:
    """A hearing aid, three years old, with a card from his wife: LISTEN TO ME. The ribbon has never been undone."""
    case = join(brick(0.1, 0.03, 0.07, 0.006, seed=1).material('vinyl', 'navy'), brick(0.103, 0.013, 0.073, 0.005, seed=2).move(0, 0.029, 0).material('vinyl', 'navy'))
    band = [brick(0.013, 0.0455, 0.0765, 0.001).move(0.012, -0.0006, 0), brick(0.1065, 0.0455, 0.013, 0.001).move(0, -0.0006, -0.006)]
    bow = []
    for s in (-1, 1):
        bow.append(sweep(rect(0.0012, 0.013, 0.0), spline([(0, 0.044, 0), (s * 0.018, 0.058, 0.004), (s * 0.033, 0.054, 0.006), (s * 0.02, 0.046, 0.003), (0, 0.045, 0)]),
                         up='z', step=0.1, edge=0, caps=False))
        bow.append(sweep(rect(0.0012, 0.012, 0.0), spline([(0, 0.045, 0), (s * 0.016, 0.047, 0.018), (s * 0.02, 0.0455, 0.032)]), up='z', step=0.1, edge=0))
    knot = brick(0.012, 0.009, 0.013, 0.003).move(0, 0.041, 0)
    card = join(brick(0.05, 0.0012, 0.03, 0).material('paper', 'cream'), write('BENİ DİNLE', 0.0068, 0.001, 4).move(0, 0.0013, 0.0).material('paper', 'ink'))
    return join(case, join(*band).material('vinyl', 'pink'), join(*bow, knot).move(0.012, 0, -0.006).material('vinyl', 'pink'),
                card.turn(x=62, y=8).move(-0.022, 0.0145, 0.0445)).paint('dirt', facing('y', 0.8) * 0.75)


def jar_board() -> Shape:
    """Jam jars hang under it by their lids: a turn of the wrist, and the other hand stays free."""
    parts = [brick(0.7, 0.03, 0.17, 0.006, (4, 0, 0), wobble=0.004, seed=5).move(0, 0, 0.09).sag(0.006, 'x').material('wood', 'oak')]
    for x in (-0.27, 0.27):
        parts.append(sweep(rect(0.026, 0.006, 0.0), path([(x, 0.13, 0.004), (x, 0.034, 0.004), (x, 0.034, 0.15)], 0.012), up=(1, 0, 0), step=1, angle=40,
                           edge=0).material('steel', 'iron'))
        parts.append(screw(0.009).aim('z').move(x, 0.1, 0.006))
    # One lid still waits for its jar.
    parts.append(spun([(0.031, -0.014), (0.031, 0.0), (0.028, 0.002), (0.0, 0.002)], 12).move(0.055, -0.0045, 0.095).material('enamel', 'green'))
    return join(parts)


def gift_shelf() -> Shape:
    """Put up for something, and nothing has come yet. Melek laid a cloth on it so that it shouldn't look empty."""
    board = brick(0.46, 0.026, 0.17, 0.007, (3, 0, 0), wobble=0.003, seed=12).move(0, 0, 0.087).material('wood_painted', 'cream').wear(bare=1.6)
    sides = [cut_out([(0.0, 0.0), (0.13, 0.0), (0.125, -0.02), (0.07, -0.045), (0.03, -0.11), (0.0, -0.125)], 0.02, 0.003).aim((1, 0, 0), up='y').turn(y=180).move(x, 0.0, 0.002)
             for x in (-0.16, 0.18)]
    for s in sides:
        if s.low[2] < -0.02:
            s.flip('z').move(0, 0, 0.004)
    # Crocheted, with a point hanging over the edge.
    lace, holes_ = [], []
    top = cut_out([(-0.15, 0.0), (0.15, 0.0), (0.15, 0.13), (-0.15, 0.13)], 0.0025, 0, back=False).move(0.01, 0.0265, 0.155).material('knit', 'wool_cream')
    teeth = [(-0.15, 0.0)]
    for i in range(5):
        x = -0.15 + 0.06 * i
        long = (0.036, 0.055, 0.075, 0.053, 0.038)[i]
        teeth += [(x + 0.01, -long * 0.6), (x + 0.03, -long), (x + 0.05, -long * 0.6), (x + 0.06, -0.012 if i < 4 else 0.0)]
        for y, r in ((-long * 0.32, 0.007), (-long * 0.68, 0.0055)):
            holes_.append(face(disc(r, 6, (x + 0.03, y)), 0.0))
    hanging = cut_out(teeth[::-1], 0.0025, 0, back=False).aim('z').move(0.01, 0.028, 0.1735).material('knit', 'wool_cream')
    dark = join(holes_).aim('z').move(0.01, 0.028, 0.1763).material('knit', 'grey_warm').wear(bare=0)
    return join(board, *[s.material('wood_painted', 'cream') for s in sides], top, hanging, dark)


def cage_hook() -> Shape:
    """A forged arm with a ring worn into it. The bird has gone; the hook stays, in case."""
    arm = sweep(rect(0.014, 0.008, 0.0), spline([(0, -0.09, 0.004), (0, 0.0, 0.006), (0, 0.045, 0.06), (0, 0.045, 0.16), (0, 0.02, 0.215), (0, 0.035, 0.24)]), up='x',
                step=0.12, angle=14)
    stay = sweep(rect(0.01, 0.006, 0.0), spline([(0, -0.07, 0.008), (0, -0.02, 0.05), (0, 0.036, 0.09)]), up='x', step=0.15, angle=14)
    plate_ = cut_out(stadium(0.15, 0.03), 0.005, 0.001).turn(y=90).aim('z').move(0, -0.045, 0)
    return join(join(arm, stay, plate_).material('steel', 'iron').paint('bare', near((0, 0.02, 0.21), 0.02)), *[screw(0.009).aim('z').move(0, y, 0.005) for y in (-0.105, 0.01)])


def step_box() -> Shape:
    """A gazoz crate turned over, two hollows worn into it by feet that were too small for them to be his."""
    body = brick(0.36, 0.17, 0.25, 0.008, (6, 0, 4), wobble=0.004, seed=31, open_=('-y',)).material('wood', 'oak')
    body.warp(lambda p: p - np.outer((p[:, 1] > 0.1) * 0.012 * (np.exp(-((p[:, 0] + 0.07)**2 + p[:, 2]**2) / 0.004) + np.exp(-((p[:, 0] - 0.07)**2 + p[:, 2]**2) / 0.004)), [0, 1, 0]))
    body.paint('bare', near((-0.07, 0.17, 0), 0.07) + near((0.07, 0.17, 0), 0.07)).paint('dirt', between('y', -1, 0.06, 0.06) * 0.6)
    gaps = [face(rect(0.352, 0.004, 0.0), 0).aim('z').move(0, y, 0.1262) for y in (0.057, 0.115)]
    word = ink('KIPIR', 0.055, 'slab', fine=0.3).turn(y=180).aim('z').move(0, 0.086, 0.1258).material('paint', 'tomato').wear(bare=1.5, dirt=0.6)
    grip = face(stadium(0.09, 0.028), 0).aim('x').move(0.1812, 0.12, 0).material('wood', 'soot')
    return join(body, join(gaps).material('wood', 'soot').wear(bare=0), word, grip)


def tag(words: list[str], size=0.0135, w=0.1, h=0.052) -> Shape:
    """A cardboard label on a string, hanging from the origin."""
    card = join(cut_out([(-w / 2, -h), (w / 2, -h), (w / 2, -0.012), (w / 2 - 0.014, 0), (-w / 2 + 0.014, 0), (-w / 2, -0.012)], 0.0018, 0).material('cardboard', 'card'),
                *[write(s, size, size * 0.12, i + 3).move(0, 0.0021, h * 0.42 + i * size * 1.5).material('paper', 'ink') for i, s in enumerate(words)])
    card.aim('z').turn(z=4).move(0.004, -0.05, 0.002)
    return join(card, wire([(0, 0, 0), (0.001, -0.03, 0.003), (0.004, -0.056, 0.0035)], 0.0016, 3).material('rope', 'wool_cream'))


# --- where it all is -------------------------------------------------------------------------------------------


def build(things: Pack, small: Pack) -> None:
    region = things.add('bench')
    top = bench_top()
    high = Top(top)
    AT.put(things, 'bench-top', top, region)
    AT.put(things, 'bench-frame', bench_frame(), region, solid=True)
    for i, (x, wide, handle, out, lean, colour) in enumerate(((-1.145, 0.44, 'cup', 0.008, 0.4, 'green_dark'), (-0.692, 0.43, 'knob', 0.052, -1.6, 'green_dark'),
                                                              (0.04, 0.8, 'loop', 0.024, 0.9, 'olive'))):
        AT.put(things, f'bench-drawer_{i + 1}', drawer(wide, handle, i + 1, colour), region, x, 0.585 - 0.004 * i, 0.632 + out, lean, slide=[0, 0, 1], open=0.3)
    AT.put(things, 'bench-drawer_shut', shut_drawer(), region, 0.735, 0.583, 0.617)
    AT.put(things, 'bench-vice', vice(), region, 0.55, high.at(0.55, 0.535, 0.09) - 0.0005, 0.535)

    def lay(name, thing, x, z, turn=0.0, r=0.04, lift=0.0, pack=small, parent=None):
        return AT.put(pack, name, thing, parent, x, high.at(x, z, r) - 0.0005 + lift, z, turn)

    lay('bench-newspaper', newspaper(), -0.93, 0.4, 9, 0.12, 0.001, things, region)
    lay('take:simit', simit(), -0.88, 0.42, 35, 0.1, 0.0055)
    lay('take:lunch_tins', lunch_tins(), -1.31, 0.17, 28)
    lay('take:jar', jar('screws', 0.036, 0.088, 7), -1.2, 0.47, 10)
    lay('take:battery_water', distilled_water(), -0.66, 0.1, 14)
    lay('take:mug', mug_of_tools(), -0.55, 0.15, 50)
    lay('bench-lamp', bench_lamp(), 0.17, 0.06, 0, lift=-0.02, pack=things, parent=region)
    lay('take:oil_can', oil_can(), 0.86, 0.3, 205)
    lay('bench-grease', round_tin(0.062, 0.1, 'olive', 'KİRPİ GRES', 0.015, 'paper_yellow', 'green_dark', seed=2), 0.95, 0.12, -22, pack=things, parent=region)
    lay('take:change', change_plate(), 1.22, 0.44, 20, 0.05)
    lay('take:ear_box', ear_box(), 1.36, 0.12, -17)
    AT.put(things, 'bench-rag', rag_over_edge(), region, 0.98, HIGH - 0.0005, 0.652, 3)

    # Under it.
    AT.put(things, 'bench-gearbox', gearbox(), region, -0.95, 0.2755, 0.3, 6)
    AT.put(things, 'bench-gearbox_tag', tag(['ALMANYA', 'GELİNCE']), region, -0.9, 0.62, 0.35, 12)
    box_ = AT.put(small, 'broken_parts', broken_box(), None, 0.02, 0.2755, 0.42, -4)
    for name, shape, at, turn in broken_loose():
        box_.add(f'take:broken_{name}', shape, at=at, turn=turn)
    AT.put(things, 'bench-step', step_box(), region, 1.13, 0.0, 0.33, -8)
    AT.put(small, 'take:good_shoes', shoes(), None, 0.72, 0.2755, 0.42, 168)
    for i, (dx, dz, r, h, colour) in enumerate(((-0.09, 0.02, 0.07, 0.15, 'cream'), (0.075, -0.05, 0.06, 0.19, 'sanayi_blue'))):
        AT.put(things, f'bench-paint_{i + 1}', round_tin(r, h, colour, None, seed=i), region, 1.2 + dx, 0.2755, 0.3 + dz)

    tool_board(things, small, region)
    jars(things, small, region)
    RIGHT = RIGHT_WALL
    put(things, 'bench-gift_shelf', gift_shelf(), region, at=RIGHT.world(-0.04, 1.6, 0.0), turn=(0, -90, 0))
    put(things, 'bench-cage_hook', cage_hook(), region, at=RIGHT.world(0.3, 2.17, 0.001), turn=(0, -90, 0))


def jars(things: Pack, small: Pack, region) -> None:
    z, y = -3.23, 1.62
    board = Spot((2.889, y, z), -90)
    board.put(things, 'bench-jar_board', jar_board(), region)
    for i, (x, kind, r, h) in enumerate(((-0.285, 'screws', 0.036, 0.09), (-0.195, 'nuts', 0.04, 0.095), (-0.075, 'fuses', 0.033, 0.085), (0.165, 'washers', 0.038, 0.1),
                                         (0.27, 'springs', 0.034, 0.085))):
        board.put(small, f'take:jar_{kind}', jar(kind, r, h, i), None, x, -h - 0.0045 - 0.006 * (1 - (x / 0.35)**2), 0.095, 40 * i)
    board.put(things, 'bench-tin_bolts', oil_tin(0.12, 0.08, 0.13, 'cream', 'green', ('KİRPİ', 'CIVATA'), hedgehog, seed=4), region, -0.2, 0.026, 0.085, 8)
    board.put(things, 'bench-tin_plugs', round_tin(0.05, 0.105, 'navy', 'BUJİ', 0.026, 'mustard', 'navy', seed=6), region, 0.02, 0.0245, 0.08, 18)
    board.put(things, 'bench-tin_rust', round_tin(0.038, 0.16, 'tomato', 'PAS SİL', 0.016, 'cream', 'tomato', seed=8, sides=12), region, 0.135, 0.025, 0.1, 25)


def tool_board(things: Pack, small: Pack, region) -> None:
    """The board, its painted outlines, and what hangs on them tonight. Three are out."""
    middle, low, wide = -1.86, 1.1, 1.94
    out = 0.0355
    hung(things, 'bench-board', tools.tool_board(wide), region, RIGHT_WALL, middle, low, 0.009)
    outlines_, pegs = [], []

    def hang_(name, made, a, h, turn=0.0, there=True, colour='sanayi_blue'):
        shape, outline = made
        outlines_.append(tools.shadow(outline, 0.0).material('paint', colour).turn(y=turn).move(a, out + 0.0008, -h))
        up = max(q[:, 1].max() for q in (np.asarray(o) for o in outline)) if turn == 0 else 0.0
        if name not in ('hacksaw', 'wheel_brace'):
            pegs.append(wire([(a, out - 0.004, -(h + up) + 0.012), (a, out + 0.03, -(h + up) + 0.012), (a, out + 0.034, -(h + up) - 0.004)], 0.0036, 3, 0, 80))
        if there:
            hung(small, f'take:{name}', shape, None, RIGHT_WALL, middle + a, low + h, 0.009 + out + 0.0065, turn)

    a = -0.915
    for i in range(8):
        long, size = 0.14 + i * 0.022, 0.0125 + i * 0.0017
        a += size * 1.15
        hang_(f'spanner_{8 + i * 2}', tools.spanner(long, size), a, 0.84 - long / 2 + (0.004 if i % 3 else -0.004), (0.8, -1.5, 0, 2.2, -0.6, 0, 1.2, -2.0)[i], there=i != 2)
        a += size * 1.15 + 0.017
    hang_('hammer', tools.hammer(), -0.12, 0.68)
    hang_('mallet', tools.hammer(0.125, club=True), 0.2, 0.68)
    hang_('hacksaw', tools.hacksaw(), 0.48, 0.76, -4)
    hang_('wheel_brace', tools.wheel_brace(), 0.78, 0.56)
    hang_('pliers', tools.pliers(), -0.87, 0.36)
    hang_('long_pliers', tools.pliers('mustard', 0.23), -0.74, 0.355, there=False)
    hang_('small_pliers', tools.pliers('blue', 0.18), -0.615, 0.37)
    hang_('snips', tools.snips(), -0.5, 0.35)
    hang_('pipe_wrench', tools.pipe_wrench(), -0.37, 0.31)
    hang_('clamp', tools.g_clamp(), -0.16, 0.31)
    hang_('hand_drill', tools.hand_drill(), 0.1, 0.28)
    hang_('wire_brush', tools.wire_brush(), 0.26, 0.29)
    hang_('half_round_file', tools.file_tool(0.27, 'pine', 0.022), 0.36, 0.25)
    hang_('flat_file', tools.file_tool(0.23, 'oak', 0.027), 0.43, 0.27, 3)
    # A boy's hammer, its outline drawn round by the boy himself. Nobody has painted it over.
    hang_('boys_hammer', tools.hammer(0.075, 0.0115, 0.22), 0.045, 0.7, -3, there=False, colour='mustard')
    pencil = [write("KİMDE?", 0.017, 0.0022, 4).turn(y=-78).move(-0.795, out + 0.002, -0.745), write('CENGİZ', 0.02, 0.0026, 8, loose=2.2).turn(y=6).move(0.05, out + 0.002, -0.555)]
    on_board = join(join(outlines_), join(pegs).material('steel', 'zinc'), join(pencil).material('paper', 'ink'))
    hung(things, 'bench-outlines', on_board, region, RIGHT_WALL, middle, low, 0.009)
    hung(things, 'bench-lent', note(["VAHİT", "ALDI"], 0.075, 0.062, 0.016, 2), region, RIGHT_WALL, middle - 0.735, low + 0.36, 0.009 + out + 0.003, 5)
    rack = join(brick(0.36, 0.05, 0.03, 0.005).move(0.62, out, -0.17), *[screw(0.0075).move(0.62 + s * 0.165, out + 0.05, -0.185) for s in (-1, 1)]).material('wood', 'oak')
    hung(things, 'bench-rack', rack, region, RIGHT_WALL, middle, low, 0.009)
    for i, (x, long, colour, grip) in enumerate(((0.475, 0.19, 'tomato', 0.0125), (0.53, 0.22, 'mustard', 0.014), (0.59, 0.17, 'bakelite_black', 0.011),
                                                 (0.71, 0.24, 'tomato', 0.016), (0.77, 0.2, 'green', 0.013))):
        hung(small, f'take:driver_{i + 1}', tools.driver(long, colour, grip).turn(x=-90), None, RIGHT_WALL, middle + x, low + 0.187, 0.009 + out + 0.03, (2, -3, 4, 0, -2)[i])
