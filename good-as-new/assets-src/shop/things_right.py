"""The right wall by the door: what goes into cars, and what looks on while it is done."""
from shop.things_parts import *
from shop.things_tins import bucket, extinguisher, funnel, gazoz_crate, jerry_can, measuring_jug, oil_drum, oil_tin, quince, bolt_of_light, round_tin
from shop.building_plan import RIGHT_WALL



def shelf(long=1.85, deep=0.27) -> tuple[Shape, Shape]:
    """Two boards on forged brackets. The upper one bends under forty years of 'could be useful'."""
    boards = [
        brick(long, 0.032, deep, 0.006, (8, 0, 1), wobble=0.004, seed=3).move(0, 0, deep / 2 + 0.004).sag(0.006,
                                                                                                          'x').material('wood', 'pine'),
        brick(long - 0.24, 0.032, deep - 0.05, 0.006, (8, 0, 1), wobble=0.004,
              seed=8).move(-0.1, 0.42, deep / 2 - 0.018).sag(0.02, 'x').material('wood', 'oak')
    ]
    irons = []
    for x, y, d in ((-0.8, 0, deep), (0.0, 0, deep), (0.8, 0, deep), (-0.82, 0.42, deep - 0.05), (0.62, 0.42, deep - 0.05)):
        s = 0.009 if y and x < 0 else 0.013 if y else 0
        irons.append(
            sweep(rect(0.03, 0.007, 0.0), path([(x, y - 0.2, 0.004), (x, y - 0.004 - s, 0.004), (x, y - 0.004 - s, d - 0.015)], 0.012),
                  up=(1, 0, 0), step=1, angle=40, edge=0))
        irons.append(wire([(x, y - 0.17, 0.006), (x, y - 0.1, 0.075), (x, y - 0.012 - s, d - 0.05)], 0.007, 5, 'soft'))
        irons += [screw(0.011).aim('z').move(x, y - q, 0.007) for q in (0.06, 0.18)]
    return join(boards).paint('dirt', patchy(0.2, 0.5, 5) * 0.6), join(irons).material('steel', 'iron')


def headlamp(r=0.09, kind='ribbed', seed=0) -> Thing:
    """An eye without a car. It lies back on its bowl and looks into the room."""
    bowl = [(0, 0), (r * 0.22, 0.0), (r * 0.3, r * 0.12), (r * 0.72, r * 0.42), (r * 0.94, r * 0.78), (r * 0.97, r * 0.9)]
    tail = spun([(0, 0), (r * 0.2, 0), (r * 0.2, r * 0.25), (0, r * 0.25)], 8).move(0, -r * 0.2, 0).material('bakelite', 'bakelite_black')
    back = spun(bowl, 16, seed=seed).smooth(60).material('sheet', ('iron', 'zinc', 'rust', 'zinc', 'iron')[seed % 5])
    rim = lathe([(r * 0.86, r * 0.86), (r * 1.0, r * 0.84), (r * 1.06, r * 0.94), (r * 1.0, r * 1.06), (r * 0.86, r * 1.02)], 0, 18,
                closed=True, wobble=0).smooth(70).material('chrome', 'chrome')
    if seed % 3 == 1:
        rim.material('rust', 'rust', where=lambda p, n: noise(p, 0.05, seed) > 0.12)
    if kind == 'empty':
        inner = spun([(r * 0.92, r * 0.92), (r * 0.7, r * 0.45), (r * 0.25, r * 0.16), (0, r * 0.14)], 16)
        showing(inner, (0, 1, 0)).smooth(80).material('chrome', 'steel', -0.3)
        bulb = join(
            spun([(r * 0.12, r * 0.1), (r * 0.12, r * 0.3), (0, r * 0.3)], 7).material('brass', 'brass'),
            ball(r * 0.17, 8, wobble=0).move(0, r * 0.3, 0).material('lens', 'white'))
        return Thing(join(back, tail, rim, inner, bulb))
    glass = [
        spun([(r * 0.9, r * 0.93), (r * 0.72, r * 1.1), (r * 0.4, r * 1.2), (0, r * 1.24)],
                16).smooth(80).material('lens', 'paper_yellow' if kind == 'yellow' else 'chalk')
    ]
    if kind == 'ribbed':
        for x in np.linspace(-0.6, 0.6, 7) * r:
            z = np.sqrt((r * 0.86)**2 - x * x)
            q = np.linspace(-z, z, 5)
            line = np.stack([np.full(5, x), r * (1.245 - 0.31 * ((x * x + q * q) / (r * r * 0.81))**1.0), q], 1)
            w = r * 0.035
            g = Shape.grid(np.stack([line + [-w, -r * 0.02, 0], line + [0, r * 0.012, 0], line + [w, -r * 0.02, 0]]))
            showing(g, (0, 1, 0))
            glass.append(g.material('lens', 'white'))
    if kind == 'cracked':
        for q in ([(0.0, 0.05), (0.3, 0.3), (0.42, 0.72)], [(0.0, 0.05), (-0.35, 0.2), (-0.8, 0.12)], [(0, 0.05), (0.15, -0.35),
                                                                                                       (0.05, -0.8)], [(0.3, 0.3),
                                                                                                                       (0.7, 0.22)]):
            s = face(stroke(np.array(q) * r, 0.0035, 0.4), 0)
            s.warp(lambda p: np.column_stack([p[:, 0], r * (1.25 - 0.31 * ((p[:, 0]**2 + p[:, 2]**2) / (r * r * 0.81))), p[:, 2]]))
            glass.append(s.material('lens', 'white', 0.3))
    return Thing(join(back, tail, rim, *glass))


def headlamp_square(w=0.2, h=0.135) -> Shape:
    outer = rounded(rect(w, h, 0.0), 0.028, 2)
    bowl = [cut_out(outer, 0.045, 0.014).aim('y').material('bakelite', 'bakelite_black')]
    rim = cut_out(outer * 1.05, 0.014, 0.004, [rounded(rect(w - 0.022, h - 0.022, 0.0), 0.02, 2)]).move(0, 0.038,
                                                                                                        0).material('chrome', 'chrome')
    lens = cut_out(rounded(rect(w - 0.012, h - 0.012, 0.0), 0.022, 2), 0.012, 0.004, back=False).move(0, 0.038, 0).material('lens', 'chalk')
    ribs = [face(rect(0.004, h - 0.045, 0.0), 0.0506).move(x, 0, 0) for x in np.linspace(-0.07, 0.07, 6)]
    return join(*bowl, rim, lens, join(ribs).material('lens', 'white')).wear(bare=0.4)


def tyre_worn(r=0.3, width=0.165, rim=0.185, seed=0, sides=18) -> Shape:
    """Bald, three grooves left. Lies on y = 0."""
    h, g = width, 0.007
    wall = r - rim
    line = [(rim, h * 0.12), (rim + wall * 0.3, 0.0), (r - wall * 0.2, h * 0.04), (r - 0.004, h * 0.16), (r, h * 0.36), (r - g, h * 0.38),
            (r - g, h * 0.42), (r + 0.001, h * 0.44), (r + 0.001, h * 0.56), (r - g, h * 0.58), (r - g, h * 0.62), (r, h * 0.64),
            (r - 0.004, h * 0.84), (r - wall * 0.2, h * 0.96), (rim + wall * 0.3, h), (rim, h * 0.88)]
    body = lathe(line, 0, sides, closed=True, wobble=0.004, seed=seed).smooth(48).material('rubber', 'rubber')
    return body.paint('dirt', patchy(0.12, 0.6, seed) * 0.5)


def hanging_belts() -> list[Shape]:
    """Fan belts on nails, each for a car that has long been scrap. Lying with their tops towards -Z."""
    out = []
    for i, (long, wide, th, colour) in enumerate(((0.4, 0.08, 0.012, 'belt'), (0.52, 0.1, 0.014, 'belt'), (0.33, 0.13, 0.011, 'charcoal'),
                                                  (0.46, 0.07, 0.016, 'belt'), (0.28, 0.1, 0.012, 'belt'))):
        p = [(0, 0, 0), (wide * 0.32, 0, 0.05), (wide * 0.5, 0, long * 0.55), (wide * 0.36, 0, long * 0.93), (0, 0, long),
             (-wide * 0.42, 0, long * 0.92), (-wide * 0.5, 0, long * 0.5), (-wide * 0.3, 0, 0.05)]
        c = spline(p, True).move(0, 0.014 + 0.004 * (i % 2), -0.004)
        out.append(join(v_belt(c, 0.014 + 0.002 * (i % 3), th, (0, 1, 0), 22).material('rubber', colour), nail(0.045)))
    return out


def gaskets() -> Shape:
    """Head gaskets as templates: hang them on the wall and you can always cut another."""
    holes = [disc(0.034, 9, (x, 0))
             for x in (-0.12, -0.04, 0.04, 0.12)] + [disc(0.006, 5, (x, y))
                                                     for x in (-0.08, 0.0, 0.08)
                                                     for y in (-0.042, 0.042)] + [disc(0.006, 5, (0.168, 0))]
    big = cut_out(rounded([(-0.18, -0.055), (0.18, -0.055), (0.185, 0.055), (-0.18, 0.055)], 0.012), 0.0025, 0, holes,
                  back=False).turn(y=84).move(0.0, 0.008, 0.165).material('gasket', 'pine')
    ring_ = cut_out(
        lug((0, 0, 0.05), (0.058, 0.03, 0.016), (-0.058, 0.03, 0.016), (0, -0.064, 0.016))[::2], 0.002, 0,
        [disc(0.034, 9)] + [disc(0.006, 5, q) for q in ((0.058, 0.03), (-0.058, 0.03), (0, -0.064))],
        back=False).turn(y=180).move(0.012, 0.014, 0.075).material('gasket', 'grey_warm')
    return join(big, ring_, nail(0.045))


def broom() -> Shape:
    """Grass broom, worn slanted, because he always sweeps towards the drain."""
    parts = [wire([(0, 0.24, 0), (0.012, 0.8, 0.008), (0, 1.36, 0)], 0.0125, 6, 'soft').material('wood', 'pine').wear(bare=1.4)]
    rng = chance('broom')
    for i in range(19):
        u, v = rng.uniform(-1, 1), rng.uniform(-1, 1)
        foot = np.array([u * 0.15, max(0.0, 0.035 + u * 0.034 + rng.uniform(-0.012, 0.012)), v * 0.034 + 0.02 * u])
        neck, head = np.array([u * 0.062, 0.2, v * 0.022]), np.array([u * 0.024, 0.335, v * 0.018])
        parts.append(
            limb([foot, neck, head], [(0.017, 0.01), (0.016, 0.011), (0.006, 0.006)],
                 4).material('rope', ('paper_yellow', 'mustard', 'beige')[i % 3]))
    for y, w, d in ((0.2, 0.083, 0.036), (0.245, 0.064, 0.032), (0.3, 0.045, 0.029)):
        parts.append(lathe([(1, -0.0055), (1.06, 0), (1, 0.0055)], 0, 12, wobble=0).scale(w, 1, d).move(0, y, 0).material('rope', 'tomato'))
    return join(parts)


def filter_box(w: float, h: float, d: float, colour: str, words: str, seed=1, open_=False) -> Shape:
    """A carton with a filter in it. Cardboard bulges, and somebody has always pushed in a corner."""
    parts = [brick(w, h, d, 0.004, (2, 2, 1), wobble=0.003, seed=seed).dent((w * 0.42, h * 0.9, d * 0.45), 0.03, 0.007).material('cardboard', colour)]
    band = face(rect(w - 0.004, h * 0.34, 0.0), 0).dense(0.04).aim('z').move(0, h * 0.42, d / 2 + 0.0028).material('paper', 'cream')
    parts += [band, fitted(ink(words, min(h * 0.17, 0.026), 'plate', fine=0.3), w * 0.86).aim('z').move(0, h * 0.42, d / 2 + 0.0036).material('paint', 'ink')]
    if open_:
        parts[0].material('cardboard', 'soot', where=lambda p, n: (n[:, 1] > 0.9) & (p[:, 1] > h * 0.9))
        parts += [cut_out([(-w / 2, 0), (w / 2, 0), (w / 2 - 0.012, d * 0.5), (-w / 2 + 0.012, d * 0.48)], 0.0022, 0).turn(x=k).move(0, h - 0.001, s * d / 2).material('cardboard', 'card')
                  for s, k in ((-1, 72),)]
        parts.append(spun([(0, h - 0.03), (w * 0.4, h - 0.03), (w * 0.4, h + 0.026), (w * 0.36, h + 0.03), (w * 0.17, h + 0.03), (w * 0.17, h + 0.018), (0, h + 0.018)], 14).material('paint', 'orange'))
    return join(parts)


def tyre_rack(long=1.05) -> Shape:
    """Two water pipes on irons, for tyres that would do for a poor man."""
    irons = []
    for x in (-long / 2 + 0.05, long / 2 - 0.05):
        irons.append(sweep(rect(0.03, 0.008, 0.0), path([(x, -0.2, 0.006), (x, 0.0, 0.006), (x, 0.03, 0.6)], 0.015), up=(1, 0, 0), step=1, angle=40, edge=0))
        irons.append(wire([(x, -0.17, 0.008), (x, -0.06, 0.2), (x, 0.008, 0.42)], 0.009, 5, 'soft'))
        irons += [screw(0.011).aim('z').move(x, q, 0.01) for q in (-0.17, -0.05)]
    rails = [wire([(-long / 2 - 0.02, y, z), (0, y - 0.004, z), (long / 2 + 0.03, y, z)], 0.0165, 7).material('steel', 'zinc') for y, z in ((0.036, 0.23), (0.052, 0.54))]
    return join(join(irons).material('steel', 'iron'), *rails)


def shovel() -> Shape:
    """For coal, and for what the winter leaves in front of the door. Its edge has gone round."""
    u, v = np.meshgrid(np.linspace(-1, 1, 7), np.linspace(0, 1, 6), indexing='ij')
    wide = 0.115 * (1 - 0.22 * v**4)
    y = 0.02 + v * 0.29 - 0.03 * u**2 * v
    z = 0.03 * u**2 + 0.05 * v**2 - 0.02 * v
    blade = Shape.grid(np.stack([u * wide, 0.33 - y, z], -1))
    showing(blade, (0, 0, 1))
    blade = blade.smooth(60).project().thicken(0.004).material('steel', 'iron').paint('bare', between('y', -1, 0.08, 0.04) * 0.9).paint('dirt', patchy(0.05, 0.5, 2) * 0.5)
    neck = limb([(0, 0.27, 0.004), (0, 0.36, 0.002), (0, 0.47, 0.0)], [0.012, 0.02, 0.018], 7, ('steel', 'iron'))
    stick = tube(spline([(0, 0.44, 0), (0.008, 0.8, 0.004), (0, 1.16, 0)]), 0.0145, sides=7, step=0.3).material('wood', 'oak')
    stick.paint('bare', between('y', 0.6, 0.95, 0.1) * 0.7)
    grip = join(wire([(-0.05, 1.23, 0), (-0.04, 1.17, 0), (0, 1.15, 0), (0.04, 1.17, 0), (0.05, 1.23, 0)], 0.011, 6, 'soft'), wire([(-0.058, 1.23, 0), (0.058, 1.233, 0)], 0.0145, 7)).material('wood', 'oak')
    return join(blade, neck, stick, grip)


def hook_rail(long=0.95, places=(-0.4, -0.27, -0.05, 0.12, 0.36)) -> Shape:
    """A strip of floorboard with nails, screws and half a door handle in it: whatever would hold."""
    parts = [brick(long, 0.02, 0.07, 0.005, (5, 0, 0), wobble=0.003, seed=17, open_=('-y',)).material('wood_painted', 'cream').wear(bare=1.8)]
    for i, x in enumerate(places):
        if i % 2:
            parts.append(wire([(x, 0.012, 0), (x, 0.05, 0.004), (x, 0.066, -0.012), (x, 0.064, -0.028)], 0.0045, 5, 0.01).material('steel', 'zinc'))
        else:
            parts.append(nail(0.055).move(x, 0.015, 0))
    return join(*parts, *[screw(0.008).move(x, 0.0195, 0.012) for x in (-long / 2 + 0.03, long / 2 - 0.03)])


def job_hooks() -> Shape:
    """Where the cards of the jobs hang. There is one hook, and beside it the place for a second: his jobs came one at a time."""
    board = brick(0.5, 0.018, 0.085, 0.006, (3, 0, 0), wobble=0.002, seed=23, open_=('-y',)).material('wood', 'oak')
    pale = face(rounded(rect(0.05, 0.055, 0.0), 0.012, 2), 0.0188).move(-0.13, 0, 0.0).material('wood', 'pine').wear(bare=0)
    hooks = []
    for x in (-0.13, 0.13):
        hooks.append(cut_out(stadium(0.06, 0.02), 0.004, 0.001).turn(y=90).move(x, 0.0175, 0).material('brass', 'brass'))
        hooks.append(wire([(x, 0.02, 0.012), (x, 0.045, 0.016), (x, 0.056, 0.002), (x, 0.055, -0.014)], 0.0045, 5, 0.01).material('brass', 'brass'))
    one, two = write('1', 0.03, 0.0035, 2).move(-0.195, 0.0195, 0.002), write('2', 0.03, 0.0035, 5).move(0.065, 0.0195, 0.002)
    return join(board, pale, *hooks, one.material('paint', 'cream'), two.material('plaster', 'chalk'), *[screw(0.008).move(x, 0.0175, 0.028) for x in (-0.225, 0.225)])


def job_card() -> Shape:
    """A clipboard with a card and carbon paper under it, a stub of pencil on a string. Nothing is written on it yet."""
    board = cut_out(rounded(rect(0.17, 0.25, 0.0), 0.012, 1), 0.005, 0.001).move(0, 0, 0.125).material('wood', 'walnut')
    carbon = face(rect(0.142, 0.205, 0.0), 0.0056).turn(y=-2.5).move(0.003, 0, 0.142).material('paper', 'carbon_blue')
    card = sheet_of_paper(0.138, 0.198, 'paper').turn(y=1).move(-0.002, 0.0066, 0.139)
    rules = [face(rect(0.115, 0.0016, 0.0), 0.0074).move(0, 0, 0.095 + i * 0.0185) for i in range(7)]
    head = join(ink('İŞ EMRİ', 0.0165, 'slab', fine=0.3, y=0.0074).move(-0.02, 0, 0.066), *rules).material('paper', 'carbon_blue').wear(bare=0)
    clamp = join(brick(0.085, 0.009, 0.022, 0.003).move(0, 0.006, 0.026), cut_out(rounded(rect(0.036, 0.04, 0.0), 0.012, 2), 0.003, 0, [disc(0.0075, 8, (0, 0.007))]).move(0, 0.006, 0.0085)).material('steel', 'zinc')
    pencil = limb([(0.098, 0.006, 0.17), (0.0995, 0.006, 0.225)], [0.0045, 0.0045], 6, ('wood_painted', 'yellow'))
    tip = limb([(0.0995, 0.006, 0.225), (0.0998, 0.006, 0.238)], [0.0045, 0.0008], 6, ('wood', 'pine'))
    string = wire([(0.035, 0.012, 0.028), (0.09, 0.008, 0.07), (0.104, 0.007, 0.12), (0.098, 0.0105, 0.172)], 0.0014, 3, 'soft').material('rope', 'wool_cream')
    return join(board, carbon, card, head, clamp, pencil, tip, string)


def build(things: Pack, small: Pack) -> None:
    region = things.add('right_wall')
    y, z = 1.32, 2.53
    board = Spot((2.889, y, z), -90)
    boards, irons = shelf(1.85)
    board.put(things, 'right_wall-shelf', join(boards, irons), region)
    high = Top(boards)

    def lay(name, thing, x, d, k=0.0, upper=False, lift=0.0, pack=small, parent=None, r=0.05):
        h = high.at(x, d, r) if upper else high.at(x, d, r, below=0.2)
        return board.put(pack, name, thing, parent, x, h - 0.0005 + lift, d, k)

    # The eyes. They have watched him work since the cars they belong to went to the scrapyard.
    for i, (x, r, kind, k, lean, seed) in enumerate(((-0.8, 0.092, 'ribbed', 6, -7, 0), (-0.605, 0.078, 'yellow', -10, -12, 1), (-0.4, 0.098, 'empty', 3, -5, 2),
                                                     (-0.02, 0.07, 'cracked', -14, -16, 4), (0.145, 0.086, 'ribbed', 9, -4, 7))):
        lamp = headlamp(r, kind, seed)
        lamp.shape.turn(x=90 + lean)
        lamp.shape.stand()
        lay(f'take:headlamp_{i + 1}', lamp, x, 0.12 + 0.012 * (i % 2), k, upper=True)
    lay('take:headlamp_square', headlamp_square().turn(x=82).stand(), -0.2, 0.115, 5, upper=True)
    lay('take:tin_thinner', oil_tin(0.1, 0.062, 0.17, 'blue_pale', 'navy', ('TİNER',), None, None, 'cream', 9), 0.5, 0.12, 26, upper=True)

    # They stand as they came, because the man from the oil company sets them up himself. The third is on the
    # trolley, and its place is kept.
    ayva = small.add('take:tin_ayva_1', oil_tin(logo=quince), at=board.at(-0.79, high.at(-0.79, 0.13, 0.05, 0.2) - 0.0005, 0.13), turn=(0, -90, 0))
    for i in (1, 3, 4):
        x = -0.79 + i * 0.18
        small.again(f'take:tin_ayva_{i + 1}', ayva, at=board.at(x, high.at(x, 0.13, 0.05, 0.2) - 0.0005, 0.13 + (0, 0.002, -0.001, 0.003, 0.0)[i]), turn=(0, -90 + (0, 0.8, -0.6, 0.4, -1)[i], 0))
    # And his own row.
    lay('take:tin_brake', oil_tin(0.15, 0.07, 0.2, 'tomato', 'cream', ('TOSUN', 'FREN YAĞI'), bolt_of_light, ((0.06, 0.15, 0.03), 0.05, 0.016), 'bakelite_black', 3), 0.175, 0.15, 14)
    lay('take:tin_gear', oil_tin(0.16, 0.075, 0.24, 'green', 'mustard', ('TOSUN', 'DİŞLİ YAĞI'), None, None, 'zinc', 5), 0.345, 0.1, -38)
    lay('take:jug', measuring_jug(), 0.47, 0.17, 150)
    lay('right_wall-filter_1', filter_box(0.125, 0.115, 0.12, 'orange', 'YAĞ FİLTRESİ', 1), 0.63, 0.1, 3, pack=things, parent=region)
    lay('right_wall-filter_2', filter_box(0.105, 0.09, 0.1, 'blue_pale', 'MAZOT', 2), 0.62, 0.1, -9, lift=0.1155, pack=things, parent=region)
    lay('take:filter', filter_box(0.12, 0.1, 0.12, 'orange', 'YAĞ FİLTRESİ', 3, True), 0.8, 0.13, -14)

    rack = Spot((2.889, 2.07, 2.36), -90)
    rack.put(things, 'right_wall-tyre_rack', tyre_rack(), region)
    for i, (x, r, w, lean, seed) in enumerate(((-0.36, 0.295, 0.16, 3, 1), (-0.17, 0.3, 0.17, 6, 2), (0.27, 0.285, 0.15, -17, 5))):
        t = tyre_worn(r, w, 0.18, seed).turn(z=90 + lean, x=seed * 40).move(0, 0, 0)
        t.move(x - (t.low[0] + t.high[0]) / 2, 0.052 - t.low[1] + 0.0, 0.385)
        t.move(0, -0.025, 0)
        rack.put(things, f'right_wall-tyre_{i + 1}', t, region)

    stood(things, 'right_wall-drum', oil_drum(), region, 2.54, 1.98, -112, solid='round')
    fy = float(ground(2.54, 1.98)[0]) + 0.844
    small.add('take:funnel', funnel().turn(z=180).move(0, 0.142, 0), at=(2.62, fy, 2.1), turn=(0, 30, 0))
    stood(small, 'gazoz_crate', gazoz_crate(), None, 2.66, 2.56, -86, solid=True)
    stood(things, 'right_wall-jerry_can', jerry_can(), region, 2.7, 3.0, -62)
    stood(things, 'right_wall-bucket', bucket(), region, 2.6, 3.36, 30)
    rail = hook_rail()
    hung(things, 'right_wall-hooks', rail, region, RIGHT_WALL, 2.85, 1.04, 0.009, 0.8)
    for i, (belt_, x) in enumerate(zip(hanging_belts(), (-0.4, -0.27, -0.24, 0.12, 0.15))):
        hung(things, f'right_wall-belt_{i + 1}', belt_, region, RIGHT_WALL, 2.85 + x, 1.04, 0.029 + 0.014 * (i % 2), (3, -4, 7, -2, 6)[i])
    hung(things, 'right_wall-gaskets', gaskets(), region, RIGHT_WALL, 2.85 + 0.36, 1.04, 0.03, -3)
    for name, thing, z_, lean, k in (('broom', broom(), 3.66, 9, -84), ('shovel', shovel(), 3.92, 11, -96)):
        t = thing.turn(x=-lean).stand()
        t.move(0, 0, -t.low[2] + 0.004)
        put(small, f'take:{name}', t, None, at=(2.878, float(ground(2.6, z_)[0]), z_), turn=(0, k, 0))
    ext = extinguisher()
    ext.move(0, 0, -ext.low[2])
    put(things, 'right_wall-extinguisher', ext, region, at=RIGHT_WALL.world(4.16, 0.72, 0.01), turn=(0, -90, 0))
    hung(things, 'right_wall-job_hooks', job_hooks(), region, RIGHT_WALL, 3.88, 1.62, 0.002, 0.6)
    hung(small, 'take:job_card', job_card(), None, RIGHT_WALL, 3.75, 1.613, 0.05, 1.5)
