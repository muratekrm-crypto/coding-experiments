"""Tins, jars and bottles. Whoever sells oil on this estate paints a fruit or an animal on it."""
from shop.things_parts import *
from shop.things_tools import driver



def bolt_of_light(size: float, y=0.0) -> list[Shape]:
    return [
        face(np.array([(0.1, 0.55), (-0.3, -0.05), (-0.04, -0.05), (-0.14, -0.55), (0.3, 0.1), (0.04, 0.1)]) * size,
             y).material('paint', 'yellow')
    ]


def oil_tin(w=0.17, d=0.075, h=0.235, colour='mustard', band='tomato', words=('AYVA', 'MOTOR YAĞI'), logo=None, dent=None, cap='tomato',
            seed=0) -> Shape:
    """A flat can with a folded rim, a wire handle and a cap in one corner."""
    body = brick(w, h, d, 0.011, (2, 2, 0), seed=seed).move(0, 0, 0).material('enamel', colour)
    z = d / 2
    on_it = 'oil_black' if band == 'cream' else 'navy' if band == 'mustard' else 'cream'
    stripe = face(rect(w - 0.022, h * 0.24, 0.0), 0).dense(0.03).aim('z').move(0, h * 0.27, z + 0.0012).material('paint', band)
    parts = [
        body, stripe,
        fitted(ink(words[0], h * 0.125, 'slab', y=0.0014), w - 0.035).aim('z').move(0, h * 0.27, z).material('paint', on_it, clean=True)
    ]
    if len(words) > 1:
        parts.append(
            fitted(ink(words[1], h * 0.055, 'plate', fine=0.3),
                    w - 0.035).aim('z').move(0, h * 0.1, z + 0.001).material('paint', 'oil_black', clean=True))
    if logo:
        parts += [p.aim('z').move(0, h * 0.62, z + 0.001) for p in logo(h * 0.33)]
    whole = join(parts)
    whole.warp(lambda p: p + np.outer(0.0035 * (1 - (p[:, 0] / w * 2)**2) * np.sin(np.clip(p[:, 1] / h, 0, 1) * np.pi) * np.sign(p[:, 2]),
                                      [0, 0, 1]))
    if dent:
        whole.dent(*dent)
    rims = [
        cut_out(rounded(rect(w + 0.004, d + 0.004, 0.0), 0.012, 1), 0.007, 0.002, [rounded(rect(w - 0.008, d - 0.008, 0.0), 0.008, 1)],
                back=False).move(0, y, 0) for y in (h - 0.004, )
    ]
    rims.append(cut_out(rounded(rect(w + 0.004, d + 0.004, 0.0), 0.012, 1), 0.006, 0.002, back=False))
    lid = spun([(0.017, 0), (0.017, 0.013), (0.013, 0.017), (0, 0.017)], 9).move(w * 0.29, h, 0).material('sheet', cap)
    grip = wire([(-w * 0.34, h, 0), (-w * 0.32, h + 0.024, 0), (w * 0.02, h + 0.024, 0), (w * 0.05, h, 0)], 0.0045, 5,
                0.01).material('steel', 'steel')
    return join(whole, join(rims).material('sheet', 'zinc'), lid, grip)


def round_tin(r=0.055, h=0.12, colour='sanayi_blue', words='GRES', size=0.024, band='cream', text_colour='oil_black', lid=True, ribs=False,
              seed=0, sides=14) -> Shape:
    line = [(0, 0.002), (r - 0.003, 0.002), (r + 0.002, 0.0), (r + 0.002, 0.005), (r, 0.007), *([(r, h * 0.45), (r + 0.003, h * 0.48),
                                                                                                 (r, h * 0.51)] if ribs else []),
            (r, h - 0.007), (r + 0.002, h - 0.005), (r + 0.002, h)]
    line += [(r - 0.004, h), (r - 0.005, h - 0.005), (0, h - 0.005)] if lid else [(r - 0.002, h), (r - 0.003, h * 0.35), (0, h * 0.35)]
    body = spun(line, sides, wobble=0.0012, seed=seed).material('enamel', colour)
    body.material('sheet', 'zinc', where=lambda p, n: (p[:, 1] > h - 0.0075) | (p[:, 1] < 0.0065))
    parts = [body]
    if words:
        parts.append(paper_round(r + 0.0009, 1.15, h * 0.3, h * 0.72).material('paper', band))
        parts.append(wrap(ink(words, size, 'slab', fine=0.3), r * 1.012 + 0.0022).move(0, h * 0.51, 0).material('paint', text_colour, clean=True))
    return join(parts)


def oil_can() -> Shape:
    """Pressed with the thumb: click-clack. The spout has been soldered twice."""
    body = spun([(0, 0.0), (0.052, 0.0), (0.056, 0.004), (0.054, 0.02), (0.02, 0.092), (0.014, 0.098), (0.014, 0.112), (0, 0.112)],
                   13).material('sheet', 'copper')
    beak = tube(spline([(0, 0.108, 0), (0.004, 0.15, 0), (0.05, 0.215, 0), (0.115, 0.25, 0)]), 0.0062, sides=6, step=1,
                angle=22).taper(0.6, 'x').material('brass', 'brass')
    blob_ = ball(0.0095, 7, wobble=0).move(0.016, 0.163, 0).material('steel', 'zinc')
    return join(body, beak, blob_).paint('wet', near((0.06, 0.03, 0), 0.06) * 0.8).wear(bare=1.5)


def funnel(r=0.07, colour='zinc') -> Shape:
    line = [(0.008, 0), (0.011, 0.055), (r * 0.94, 0.12), (r, 0.121), (r, 0.142), (r - 0.003, 0.142), (r - 0.004, 0.123), (0.009, 0.058),
            (0.0065, 0.0)]
    lug_ = wire([(r - 0.001, 0.136, 0), (r + 0.024, 0.138, 0.004), (r + 0.024, 0.112, 0.004), (r - 0.008, 0.108, 0)], 0.003,
                4).material('steel', 'zinc')
    return join(spun(line, 14, closed=True, wobble=0.002).material('sheet', colour).paint('wet', patchy(0.03, 0.4, 3) * 0.7), lug_)


def jar(kind='screws', r=0.036, h=0.085, seed=0) -> Thing:
    """A jam jar. Its lid is nailed under a board, so one hand is enough to take it down."""
    glass = spun([(0, 0.0), (r * 0.9, 0.0), (r, 0.007), (r, h * 0.8), (r * 0.8, h * 0.9), (r * 0.8, h)],
                    15).material('lens', 'blue_pale')
    lid = spun([(r * 0.88, 0), (r * 0.9, 0.013), (r * 0.84, 0.016), (0, 0.016)],
                  15).move(0, h - 0.011, 0).material('enamel', ('tomato', 'mustard', 'green', 'cream', 'sanayi_blue')[seed % 5])
    rng = chance('jar', r, seed=seed)
    fill_ = h * (0.62, 0.4, 0.55, 0.28, 0.5)[seed % 5]
    colour = {
        'screws': ('steel', 'zinc'), 'nuts': ('brass', 'brass'), 'washers': ('steel', 'steel'), 'fuses': ('porcelain', 'cream'),
        'springs': ('steel', 'iron')
    }[kind]
    heap = [
        spun([(0, 0.004), (r * 0.9, 0.006), (r * 0.91, fill_ * 0.8), (r * 0.5, fill_), (0, fill_ * 1.04)], 9, wobble=0.003,
                seed=seed).smooth(20).material(*colour).paint('dirt', 0.55)
    ]
    for i in range(9):
        a, q = rng.uniform(0, 6.28), rng.uniform(0.2, 0.66) * r
        if kind == 'screws':
            bit = spun([(0.0062, 0), (0.0045, 0.003), (0.002, 0.0035), (0.0012, 0.02)], 4)
        elif kind == 'fuses':
            bit = spun([(0.0035, 0), (0.0035, 0.018), (0, 0.018)], 5)
        else:
            bit = spun([(0.008, 0), (0.008, 0.005), (0, 0.005)], 6 if kind == 'nuts' else 5)
        heap.append(
            bit.turn(x=rng.uniform(20, 150), y=rng.uniform(0, 360)).move(np.cos(a) * q, fill_ * (0.98 - 0.14 * q / r),
                                                                         np.sin(a) * q).material(*colour))
    return Thing(join(heap), glass=(glass, {'draw': 'glass'}), lid=lid)


def mug_of_tools() -> Shape:
    """A dented tea tin with what has no place of its own."""
    parts = [round_tin(0.043, 0.105, 'tomato', None, lid=False, ribs=True, sides=11, seed=3)]
    parts.append(driver(0.2, 'mustard', 0.012).turn(z=-9, x=6).move(-0.012, 0.115, 0.004))
    parts.append(
        spun([(0.0042, 0), (0.0042, 0.16), (0.001, 0.172), (0, 0.173)],
                6).smooth(30).material('wood_painted', 'yellow').turn(z=-14, x=-7).move(0.004, 0.012, 0.006))
    brush = join(
        spun([(0.003, 0), (0.0055, 0.09), (0.004, 0.125)], 6).material('wood_painted', 'green'),
        spun([(0.008, 0.125), (0.009, 0.145)], 6).material('sheet', 'zinc'),
        spun([(0.0085, 0.145), (0.012, 0.165), (0.006, 0.19), (0, 0.192)], 7).material('hair', 'hair_brown'))
    parts.append(brush.turn(z=10, x=-12).move(-0.012, 0.01, 0.008))
    parts.append(wire([(0.016, 0.02, 0.0), (0.028, 0.17, 0.0), (0.045, 0.18, 0.0)], 0.0028, 4).material('steel', 'iron'))
    return join(parts)


def distilled_water() -> Thing:
    """Battery water: a brown bottle with a rag for a cork."""
    glass = spun([(0, 0), (0.038, 0), (0.042, 0.005), (0.042, 0.115), (0.036, 0.138), (0.015, 0.165), (0.014, 0.195), (0.0175, 0.197),
                     (0.0175, 0.207), (0.012, 0.208)], 12).material('lens', 'bakelite_brown', 0.2)
    label = paper_round(0.043, 0.9, 0.03, 0.095).material('paper', 'paper_yellow')
    words = wrap(ink('SAF SU', 0.015, 'brush', fine=0.3), 0.0446).move(0, 0.066, 0).material('paper', 'ink')
    cork = limb([(0, 0.19, 0), (0.002, 0.215, 0), (0.014, 0.236, 0.006)], [0.0125, 0.017, 0.006], 6).material('weave', 'rag_grey')
    return Thing(join(glass, label, words, cork))


def oil_drum() -> Shape:
    """Two hundred litres, with a barrel pump and a puddle that has been spreading since spring."""
    r, h = 0.285, 0.86
    line = [(0, 0.012), (r - 0.012, 0.012), (r - 0.004, 0.0), (r + 0.004, 0.004), (r, 0.022), (r, h * 0.31), (r + 0.011, h * 0.33),
            (r, h * 0.35), (r, h * 0.64), (r + 0.011, h * 0.66), (r, h * 0.68), (r, h - 0.022), (r + 0.004, h - 0.004), (r - 0.004, h),
            (r - 0.012, h - 0.014), (0, h - 0.016)]
    body = lathe(line, 0, 20, wobble=0.003).smooth(50).material('paint', 'sanayi_blue')
    body.material('paint', 'mustard', where=lambda p, n:
                  (p[:, 1] > h * 0.35) & (p[:, 1] < h * 0.64) & (np.hypot(p[:, 0], p[:, 2]) > r * 0.9))
    body.dent((0.2, h * 0.5, 0.2), 0.16, 0.028).paint('dirt', patchy(0.2, 0.5, 4) * 0.6)
    words = wrap(join(ink('AYVA', 0.09, 'slab', fine=0.4),
                      ink('MOTOR YAĞI · 200 L', 0.03, 'plate', fine=0.3).move(0, 0, 0.085)),
                 r + 0.002).move(0, h * 0.51, 0).material('paint', 'oil_black', clean=True)
    drip = [
        face(stroke(q, w, 0.6), 0)
        for q, w in (([(0.02, 0), (0.024, -0.14), (0.018, -0.33)], 0.016), ([(0.05, 0), (0.05, -0.09), (0.055, -0.16)], 0.01))
    ]
    drip = wrap(join(drip), r + 0.0045).turn(y=78).move(0, h - 0.02, 0).material('resin', 'oil_old')
    top = h - 0.016
    pump = [
        spun([(0.03, 0), (0.03, 0.02), (0.019, 0.026), (0.019, 0.3), (0.028, 0.305), (0.028, 0.335), (0.008, 0.34), (0.008, 0.42),
                 (0, 0.42)], 10).move(0.1, top, 0.09).material('paint', 'tomato'),
        wire([(0.1, top + 0.25, 0.09), (0.16, top + 0.25, 0.15), (0.232, top + 0.24, 0.225), (0.236, top + 0.18, 0.23)], 0.0125, 7,
             0.03).material('steel', 'zinc'),
        wire([(0.06, top + 0.415, 0.05), (0.14, top + 0.415, 0.13)], 0.0095, 6).material('steel', 'iron')
    ]
    bung = hex_head(0.03).move(-0.14, top, -0.08)
    return join(body, words, drip, *pump, bung)


def measuring_jug() -> Shape:
    body = spun([(0, 0.002), (0.05, 0.0), (0.054, 0.004), (0.05, 0.1), (0.032, 0.14), (0.034, 0.165), (0.032, 0.165), (0.029, 0.14),
                    (0.0, 0.1)], 13, wobble=0.001).material('sheet', 'zinc')
    lip = tube(spline([(0.028, 0.15, 0), (0.06, 0.18, 0), (0.105, 0.2, 0)]), 0.013, sides=7, step=1,
               angle=30).taper(0.7, 'x').material('sheet', 'zinc')
    grip = sweep(rect(0.016, 0.004, 0.0), spline([(-0.031, 0.158, 0), (-0.075, 0.155, 0), (-0.09, 0.1, 0), (-0.05, 0.05, 0)]), up='z',
                 step=1, angle=30, edge=0).material('sheet', 'zinc')
    return join(body, lip, grip).paint('wet', patchy(0.04, 0.6, 2)).wear(bare=1.4)


def jerry_can() -> Shape:
    outline = rounded([(-0.17, 0), (0.17, 0), (0.17, 0.33), (0.11, 0.41), (-0.17, 0.41)], [0.03, 0.03, 0.03, 0.03, 0.03], 2)
    body = cut_out(outline, 0.14, 0.02).aim('z').move(0, 0, -0.07).material('paint', 'olive')
    press = [
        face(stroke(q, 0.018, 0.8), 0).aim('z').move(0, 0, 0.0706) for q in ([(-0.12, 0.05), (0.12, 0.34)], [(-0.12, 0.34), (0.12, 0.05)])
    ]
    grips = [
        limb([(-0.13, 0.41, z), (-0.1, 0.445, z), (0.02, 0.445, z), (0.05, 0.41, z)], [0.008, 0.01, 0.01, 0.008],
             6).material('paint', 'olive') for z in (-0.042, 0, 0.042)
    ]
    neck = join(
        spun([(0.027, 0), (0.027, 0.03), (0.033, 0.034), (0.033, 0.052), (0, 0.055)], 9).aim(
            (0.75, 1, 0)).move(0.135, 0.368, 0)).material('steel', 'zinc')
    return join(body, join(press).material('paint', 'green_dark'), *grips, neck).paint('dirt', patchy(0.12, 0.5, 4) * 0.7).wear(bare=1.8)


def bucket() -> Shape:
    """Cut from an inner tube and a rim, as they are sold on the market; mended round the handle."""
    body = spun([(0, 0.0), (0.085, 0.0), (0.094, 0.01), (0.122, 0.2), (0.128, 0.202), (0.128, 0.214), (0.118, 0.214), (0.09, 0.02),
                    (0, 0.016)], 15, wobble=0.004).smooth(45).material('rubber', 'rubber')
    water = face(disc(0.108, 15), 0.13).material('resin', 'oil_old')
    handle = wire([(-0.125, 0.2, 0), (-0.13, 0.25, 0.05), (0, 0.27, 0.115), (0.13, 0.25, 0.05), (0.125, 0.2, 0)], 0.005, 5,
                  'soft').material('steel', 'zinc')
    rag_ = limb([(0.075, 0.13, 0.03), (0.108, 0.215, 0.04), (0.128, 0.216, 0.047), (0.142, 0.1, 0.05), (0.135, 0.035, 0.055)],
                [(0.03, 0.012), (0.034, 0.009), (0.036, 0.009), (0.045, 0.01), (0.05, 0.007)], 7).material('weave', 'rag_grey')
    return join(body, water, handle, rag_)


def gazoz_crate() -> Thing:
    """Two full, four empty, one missing: the boy from the tea house keeps count."""
    box_ = crate(0.33, 0.23, 0.15, 4, 'pine', 'KIPIR')
    bottle = spun([(0, 0.0), (0.03, 0.0), (0.032, 0.006), (0.032, 0.1), (0.026, 0.13), (0.0125, 0.175), (0.0115, 0.21), (0.0145, 0.212),
                      (0.0145, 0.222), (0, 0.222)], 7).smooth(60)
    glass, caps = [], []
    for i, (x, z) in enumerate(((-0.11, -0.055), (-0.035, -0.055), (0.04, -0.055), (0.115, -0.055), (-0.11, 0.045), (0.04, 0.045))):
        k = dict(x=(2, -3, 1, 4, -2, 3)[i], z=(-3, 2, 4, -2, 1, -4)[i])
        glass.append(bottle.copy().turn(**k).move(x, 0.012, z).material('lens', 'green' if i != 3 else 'brown', 0.3))
        if i in (0, 4):
            caps.append(spun([(0.0155, 0.212), (0.016, 0.224), (0, 0.226)], 9).turn(**k).move(x, 0.012, z).material('sheet', 'mustard'))
    return Thing(join(box_, *caps), bottles=(join(glass), {'draw': 'glass'}))


def extinguisher() -> Shape:
    """Repainted every year by the man at number six. Nobody knows whether there is anything in it."""
    body = spun([(0, 0), (0.07, 0), (0.076, 0.008), (0.076, 0.36), (0.06, 0.41), (0.024, 0.43), (0.022, 0.455), (0, 0.455)],
                   12).smooth(50).material('enamel', 'tomato')
    label = paper_round(0.077, 0.8, 0.17, 0.29).material('paper', 'cream')
    words = wrap(ink('YANGIN', 0.0215, 'slab', fine=0.3), 0.0798).move(0, 0.235, 0).material('paint', 'tomato')
    head = join(
        brick(0.034, 0.036, 0.034, 0.004).move(0, 0.45, 0),
        brick(0.022, 0.009, 0.12, 0.002).turn(x=-12).move(0, 0.487, 0.04),
        brick(0.022, 0.008, 0.1, 0.002).turn(x=14).move(0, 0.455, 0.045)).material('steel', 'zinc')
    tube_ = wire([(0.014, 0.468, 0), (0.09, 0.46, 0.01), (0.1, 0.3, 0.02), (0.086, 0.16, 0.02)], 0.0095, 6,
                 'soft').material('rubber', 'rubber')
    horn = spun([(0.01, 0), (0.024, -0.075), (0.0, -0.07)][::-1], 8).move(0.086, 0.165, 0.02).material('bakelite', 'bakelite_black')
    strap = [
        lathe([(0.0765, y), (0.0795, y), (0.0795, y + 0.02), (0.0765, y + 0.02)], 0, 12, closed=True, wobble=0).material('steel', 'zinc')
        for y in (0.12, 0.33)
    ]
    back = [brick(0.05, 0.02, 0.03, 0.002).move(0, y, -0.088).material('steel', 'zinc') for y in (0.12, 0.33)]
    return join(body, label, words, head, tube_, horn, *strap, *back)
