"""The tools on the board, each with the outline somebody once painted round it.

A tool lies on y = 0 with its top towards -Z and comes as (shape, outlines): the outline stays on the
board while the tool is out, so that one glance in the evening tells what hasn't come home.
"""
from shop.things_parts import *



def spanner(long: float, size: float) -> tuple[Shape, list]:
    """Open at one end, a ring at the other. `size` is half the width of its head."""
    h = long / 2
    jaw = [(-0.42, -0.86), (0.42, -0.86), (0.95, -0.3), (1.0, 0.35), (0.66, 0.98), (0.5, 0.9), (0.5, 0.05), (-0.5, 0.05), (-0.5, 0.9),
           (-0.66, 0.98), (-1.0, 0.35), (-0.95, -0.3)]
    q = np.array(jaw) * size
    c, s_ = np.cos(0.26), np.sin(0.26)
    q = np.stack([q[:, 0] * c - q[:, 1] * s_, q[:, 0] * s_ + q[:, 1] * c], 1) + [0, h - size * 0.9]
    top = cut_out(q, size * 0.42, size * 0.09, back=False)
    shaft = cut_out([(-size * 0.4, -h + size), (size * 0.4, -h + size), (size * 0.34, h - size * 1.6), (-size * 0.34, h - size * 1.6)],
                    size * 0.3, size * 0.1, back=False)
    eye = cut_out(disc(size * 0.84, 12, (0, -h + size * 0.84)), size * 0.5, size * 0.12, [disc(size * 0.5, 6, (0, -h + size * 0.84))],
                  back=False)
    shape = join(top, shaft, eye).material('steel', 'steel').wear(bare=0.6)
    return shape, [
        q,
        np.array([(-size * 0.4, -h + size * 0.5), (size * 0.4, -h + size * 0.5), (size * 0.36, h - size), (-size * 0.36, h - size)]),
        disc(size * 0.84, 12, (0, -h + size * 0.84))
    ]


def handle_(long, wide, colour, material='wood', at=0.0, sides=8) -> Shape:
    """Turned and then held for years: thicker where the palm sits."""
    y = np.linspace(at, at - long, 5)
    return limb([(0, wide * 0.42, -q) for q in y], [(wide * k, wide * k * 0.8) for k in (0.4, 0.5, 0.43, 0.56, 0.46)], sides,
                (material, colour))


def hammer(head=0.115, r=0.0165, long=0.31, club=False) -> tuple[Shape, list]:
    top = long / 2 - r
    parts = [handle_(long - 0.012, 0.036 if not club else 0.042, 'pine', at=long / 2)]
    if club:
        parts.append(brick(head, 0.055, 0.075, 0.01, (1, 0, 0)).move(0, -0.005, -top + 0.012).material('wood', 'oak').wear(bare=0.4))
        outline = [np.array([(-head / 2, top - 0.05), (head / 2, top - 0.05), (head / 2, top + 0.026), (-head / 2, top + 0.026)])]
    else:
        k = spun([(0, 0), (r * 0.9, 0), (r * 1.06, 0.004), (r * 1.06, 0.022), (r * 0.72, 0.032), (r * 0.95, 0.045), (r * 0.95, 0.066),
                     (r * 0.6, 0.078), (r * 0.86, 0.088), (r * 0.8, head - 0.012), (r * 0.4, head - 0.003), (0, head)], 10)
        parts.append(
            k.turn(z=-90).move(-head / 2, r * 0.95,
                               -top).material('steel', 'iron').paint('bare',
                                                                     near((-head / 2, r, -top), 0.03) + near((head / 2, r, -top), 0.03)))
        outline = [np.array([(-head / 2, top - r), (head / 2, top - r * 0.9), (head / 2, top + r * 0.9), (-head / 2, top + r)])]
    w = 0.019 if not club else 0.022
    return join(parts), outline + [np.array([(-w, -long / 2), (w, -long / 2), (w * 0.75, top), (-w * 0.75, top)])]


def pliers(colour='tomato', long=0.2) -> tuple[Shape, list]:
    k = long / 0.2
    half = np.array([(0.004, 0.0), (0.011, 0.012), (0.012, 0.03), (0.0075, 0.062), (0.0005, 0.064), (0.0005, 0.016), (-0.007, 0.006),
                     (-0.013, -0.008), (-0.02, -0.03), (-0.0245, -0.075), (-0.021, -0.13), (-0.0125, -0.13), (-0.0155, -0.075),
                     (-0.0105, -0.034), (-0.002, -0.012)]) * k + [0, 0.035 * k]
    one = cut_out(half, 0.011 * k, 0.002, back=False).material('steel', 'iron')
    grip = lambda s: limb([(s * q[0] * k, 0.006 * k, -(q[1] + 0.035) * k) for q in
                           ((-0.0155, -0.036), (-0.0205, -0.07), (-0.0175, -0.137))], [(0.0075 * k, 0.0085 * k)] * 3, 6, ('vinyl', colour))
    two = one.copy().flip('x').move(0, 0.0004, 0)
    pin = spun([(0.0085 * k, 0), (0.0075 * k, 0.0025), (0, 0.003)], 8).move(0, 0.011 * k, -0.035 * k).material('steel', 'steel')
    q = half.copy()
    return join(one, two, grip(1), grip(-1), pin), [q, q * [-1, 1]]


def pipe_wrench() -> tuple[Shape, list]:
    body = np.array([(-0.014, -0.15), (0.014, -0.15), (0.012, 0.03), (0.022, 0.05), (0.022, 0.085), (0.012, 0.095), (-0.02, 0.095),
                     (-0.024, 0.085), (-0.012, 0.05), (-0.013, 0.02)])
    hook = np.array([(0.004, 0.03), (0.016, 0.03), (0.017, 0.12), (0.008, 0.142), (-0.022, 0.15), (-0.04, 0.142), (-0.042, 0.13),
                     (-0.036, 0.121), (0.0, 0.117)])
    one = cut_out(body, 0.018, 0.004, back=False).material('paint', 'tomato')
    two = cut_out(hook, 0.024, 0.003, back=False).material('steel', 'iron')
    wheel = cut_out(star(0.0165, 0.0145, 7), 0.016, 0.002).turn(x=90).move(0.0, 0.017, -0.062).material('steel', 'steel')
    teeth = [
        brick(0.028, 0.02, 0.004, 0.001).turn(y=4).move(-0.026, 0.002, -0.1 - (0.0, 0.0165)[i]).material('steel', 'steel') for i in range(2)
    ]
    return join(one, two, wheel, *teeth), [body, hook]


def hacksaw() -> tuple[Shape, list]:
    frame = wire([(-0.15, 0.012, 0.055), (-0.15, 0.012, -0.045), (0.135, 0.012, -0.045), (0.135, 0.012, 0.055)], 0.0085, 6,
                 0.03).material('paint', 'mustard')
    blade = brick(0.29, 0.003, 0.014, 0.0008).move(-0.008, 0.0105, 0.049).material('steel', 'iron')
    grip = cut_out([(0.118, -0.062), (0.17, -0.09), (0.192, -0.075), (0.178, -0.035), (0.186, 0.012), (0.17, 0.028), (0.148, 0.02),
                    (0.148, -0.025), (0.136, -0.045)], 0.024, 0.006, back=False).material('wood', 'walnut')
    nut_ = spun([(0.009, 0), (0.007, 0.022), (0, 0.022)], 6).turn(z=90).move(-0.15, 0.012, 0.049).material('steel', 'steel')
    return join(frame, blade, grip, nut_), [
        np.array([(-0.165, -0.06), (0.19, -0.09), (0.2, 0.02), (0.15, 0.035), (0.13, 0.058), (-0.15, 0.058), (-0.165, 0.04)])
    ]


def hand_drill() -> tuple[Shape, list]:
    """Turned by a crank: the electric one came later, and broke sooner."""
    shaft = wire([(0, 0.022, -0.145), (0, 0.022, 0.09)], 0.0065, 6).material('steel', 'iron')
    knob = spun([(0, 0), (0.012, 0), (0.02, 0.014), (0.021, 0.032), (0.012, 0.044), (0, 0.045)],
                   9).turn(x=-90).move(0, 0.022, -0.115).material('wood', 'walnut')
    chuck = spun([(0, 0), (0.007, 0), (0.0155, 0.014), (0.0165, 0.045), (0.009, 0.05), (0, 0.05)],
                    9).turn(x=-90).move(0, 0.022, 0.14).material('steel', 'steel')
    bit = spun([(0, 0), (0.0035, 0.004), (0.0035, 0.06), (0, 0.06)], 5).turn(x=-90).move(0, 0.022, 0.19).material('steel', 'soot')
    wheel = cut_out(star(0.052, 0.046, 20), 0.007, 0).move(0, 0.032, 0.012).material('cast', 'tomato')
    hub = spun([(0.013, 0), (0.011, 0.012), (0, 0.013)], 7).move(0, 0.038, 0.012).material('steel', 'steel')
    crank = brick(0.012, 0.006, 0.085, 0.002).turn(y=-38).move(0.027, 0.046, -0.022).material('steel', 'iron')
    pin = spun([(0.006, 0), (0.0125, 0.008), (0.0125, 0.03), (0.007, 0.036), (0, 0.036)], 8).move(0.052, 0.049,
                                                                                                     -0.053).material('wood', 'pine')
    side = brick(0.014, 0.012, 0.07, 0.003).move(0, 0.016, 0.01).material('cast', 'iron')
    return join(shaft, knob, chuck, bit, wheel, hub, crank, pin, side), [
        np.array([(-0.012, -0.19), (0.012, -0.19), (0.019, -0.09), (0.019, 0.16), (-0.019, 0.16), (-0.019, -0.09)]),
        disc(0.054, 16, (0, -0.012))
    ]


def g_clamp() -> tuple[Shape, list]:
    frame = np.array([(-0.05, 0.075), (0.045, 0.075), (0.06, 0.06), (0.06, -0.055), (0.045, -0.07), (-0.05, -0.07), (-0.05, -0.045),
                      (0.028, -0.045), (0.034, -0.038), (0.034, 0.042), (0.028, 0.05), (-0.022, 0.05), (-0.05, 0.056)])
    body = cut_out(frame, 0.018, 0.004, back=False).material('cast', 'grey_cool')
    screw_ = wire([(-0.036, 0.009, 0.115), (-0.036, 0.009, -0.03)], 0.0075, 6).material('steel', 'steel')
    foot = spun([(0.014, 0), (0.011, 0.01), (0, 0.01)], 8).turn(x=-90).move(-0.036, 0.009, -0.026).material('steel', 'iron')
    tommy = wire([(-0.075, 0.009, 0.108), (0.0, 0.009, 0.103)], 0.0045, 5).material('steel', 'steel')
    return join(body, screw_, foot, tommy), [frame, np.array([(-0.046, -0.12), (-0.026, -0.12), (-0.026, 0.03), (-0.046, 0.03)])]


def snips() -> tuple[Shape, list]:
    blade = np.array([(0, 0.0), (0.012, 0.006), (0.013, 0.05), (0.002, 0.085), (-0.002, 0.03), (-0.008, -0.005), (-0.018, -0.06),
                      (-0.026, -0.105), (-0.02, -0.128), (-0.007, -0.128), (-0.006, -0.118), (-0.015, -0.112), (-0.01, -0.06)])
    one = cut_out(blade, 0.008, 0.002, back=False).material('steel', 'iron')
    pin = spun([(0.009, 0), (0.007, 0.004), (0, 0.004)], 6).move(0, 0.0155, -0.004).material('steel', 'steel')
    return join(one, one.copy().flip('x').move(0, 0.0075, 0), pin), [blade, blade * [-1, 1]]


def wheel_brace() -> tuple[Shape, list]:
    parts = [wire([(-0.19, 0.012, 0), (0.19, 0.012, 0)], 0.0095, 6), wire([(0, 0.02, -0.19), (0, 0.02, 0.19)], 0.0095, 6)]
    socket = spun([(0.011, 0), (0.0185, 0.012), (0.0185, 0.034), (0.013, 0.034), (0.012, 0.02), (0, 0.02)], 7)
    for way, y in (((1, 0, 0), 0.012), ((-1, 0, 0), 0.012), ((0, 0, 1), 0.02), ((0, 0, -1), 0.02)):
        parts.append(socket.copy().aim(way).move(way[0] * 0.17, y, way[2] * 0.17))
    a = 0.019
    return join(parts).material('chrome', 'chrome', -0.5).wear(bare=0.2).turn(y=38), [
        spin_flat(np.array([(-0.205, -a), (0.205, -a), (0.205, a), (-0.205, a)]), k) for k in (38, 128)
    ]


def wire_brush() -> tuple[Shape, list]:
    back = np.array([(-0.014, -0.13), (0.014, -0.13), (0.013, -0.02), (0.021, 0.01), (0.021, 0.12), (-0.021, 0.12), (-0.021, 0.01),
                     (-0.013, -0.02)])
    wood = cut_out(back, 0.02, 0.005, back=False).material('wood', 'pine')
    rng = chance('bristles')
    tufts = [
        spun([(0.0032, 0), (0.0042, 0.026), (0, 0.027)], 4).turn(y=45, x=rng.uniform(-9, 9), z=rng.uniform(-9, 9)).move(x, 0.019, -z)
        for x in (-0.0125, -0.0042, 0.0042, 0.0125)
        for z in np.arange(0.014, 0.116, 0.0112)
    ]
    return join(wood, join(tufts).material('hair', 'brass')), [back]


def file_tool(long=0.27, colour='pine', wide=0.022) -> tuple[Shape, list]:
    blade = cut_out([(-wide / 2, -long * 0.1), (wide / 2, -long * 0.1), (wide * 0.4, long * 0.6), (-wide * 0.4, long * 0.6)], 0.007, 0.001,
                    back=False).move(0, 0.008, 0).material('steel', 'iron')
    return join(blade, handle_(long * 0.38, 0.032, colour, at=-long * 0.06, sides=7)), [
        np.array([(-wide * 0.6, -long * 0.42), (wide * 0.6, -long * 0.42), (wide * 0.5, long * 0.6), (-wide * 0.5, long * 0.6)])
    ]


def driver(long=0.22, colour='tomato', grip=0.014) -> Shape:
    """A screwdriver, point down, standing in its rack: 0 is where the grip sits."""
    handle = spun([(grip * 0.5, 0), (grip, 0.008), (grip * 0.82, 0.03), (grip * 1.05, 0.055), (grip * 1.0, long * 0.42),
                      (grip * 0.6, long * 0.46), (0, long * 0.462)], 7).smooth(38).material('bakelite', colour)
    return join(handle, spun([(0, -long * 0.52), (0.0045, -long * 0.5), (0.0035, 0.002)], 5).material('steel', 'steel'))


def tool_board(wide=2.5, high=0.92) -> Shape:
    """Hardboard full of holes on battens, painted cream before the shop had a telephone."""
    board = cut_out(rounded([(-wide / 2, 0), (wide / 2, 0), (wide / 2, high - 0.05), (wide / 2 - 0.09, high), (-wide / 2, high)], 0), 0.012,
                    0.002, back=False)
    parts = [board.move(0, 0.022, 0).dense(0.32).material('cardboard', 'cream')]
    parts[0].paint('dirt', (patchy(0.3, 0.5, 4) * 0.55)).paint(
        'bare',
        near((wide / 2 - 0.1, 0.03, -0.05), 0.2) * patchy(0.05, 0.6, 3)).warp(lambda p: p + np.outer(0.006 * noise(p, 0.8, 4), [0, 1, 0])).wear(bare=0.2)
    rng = chance('pegholes')
    dots = [
        disc(0.0058, 5, (x + rng.uniform(-0.001, 0.001), y))
        for x in np.arange(-wide / 2 + 0.05, wide / 2 - 0.03, 0.1)
        for y in np.arange(0.06, high - 0.04, 0.1)
        if not (x > wide / 2 - 0.12 and y > high - 0.08)
    ]
    parts.append(
        join([face(d, 0) for d in dots
              ]).warp(lambda p: p + np.outer(0.0352 + 0.006 * noise(p + [0, 0.034, 0], 0.8, 4), [0, 1, 0])).material('wood',
                                                                                                                     'black').wear(bare=0))
    battens = [
        brick(0.05, 0.026, high - 0.02, 0.003, open_=('-y', )).move(x, -0.002, -high / 2) for x in (-wide / 2 + 0.03, wide / 2 - 0.03)
    ]
    battens += [brick(wide, 0.026, 0.04, 0.003, (3, 0, 0), open_=('-y', )).move(0, -0.002, -z) for z in (0.02, )]
    screws = [screw(0.011).move(x, 0.034, -y) for x in (-wide / 2 + 0.03, -0.38, 0.45, wide / 2 - 0.03) for y in (0.03, high * 0.5)]
    return join(*parts, join(battens).material('wood', 'pine'), *screws)


def shadow(outlines_, y: float, grow=0.007) -> Shape:
    """The painted outline of a tool, so that at night one glance tells what hasn't come home."""
    parts = []
    for i, q in enumerate(outlines_):
        q = np.asarray(q, float)
        q = q if area(q) > 0 else q[::-1]
        parts.append(face(inset(q, -grow), y + 0.0006 * i))
    return join(parts).material('paint', 'sanayi_blue').wear(bare=0.0, dirt=0.4)
