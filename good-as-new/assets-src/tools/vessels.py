"""What holds something wet: funnel, water bottle, oil can, dish soap."""
import numpy as np

from lib import Shape, along, join, near, patchy, spline, sweep, tube
from lib.curves import disc, rect, rounded
from lib.lean import face
from tools.common import Grip, Part, Tool, flat, label, paper, printed, rings


def funnel() -> Tool:
    """Cut from a tin and soldered; one still reads half a word on the inside. Lies on its side, as they all do."""
    out = [(0.0082, 0.0), (0.0118, 0.058), (0.0128, 0.066), (0.0605, 0.119), (0.0628, 0.127), (0.0640, 0.1405), (0.0655, 0.1425)]
    inner = [(0.0638, 0.1427), (0.0618, 0.1405), (0.0608, 0.1275), (0.0588, 0.1205), (0.0112, 0.0665), (0.0102, 0.058), (0.0068, 0.0)]
    body = rings([*out, *inner, out[0]], 20, ('sheet', 'zinc'), 36, 0.0012, 3)
    body.v[:, 1] += np.where(body.v[:, 1] < 0.004, body.v[:, 0] * 0.75, 0)               # the spout is cut at a slant, so that air gets out
    body.dense(0.024).dent((0.045, 0.108, 0.025), 0.022, 0.006, (-0.7, 0.4, -0.5)).simplify(0.6)
    seam = tube(spline([(0.0124, 0.062, 0), (0.0365, 0.0915, 0), (0.0605, 0.1185, 0), (0.0636, 0.138, 0)]), 0.0016, sides=4, angle=30).material('steel', 'zinc')
    seam2 = tube(spline([(0.0086, 0.01, 0), (0.0106, 0.036, 0), (0.0122, 0.062, 0)]), 0.0014, sides=4, angle=30).material('steel', 'zinc')
    joint = rings([(0.0118, 0.0605), (0.0146, 0.064), (0.0166, 0.0705), (0.015, 0.0715)], 16, ('steel', 'aluminium'), 60, 0.0008, 6)
    ear = tube(spline([(-0.052, 0.112, 0.004), (-0.071, 0.104, 0.002), (-0.0765, 0.121, 0), (-0.063, 0.1345, 0)]), 0.0021, sides=5, step=0.02, angle=30).material('steel', 'zinc')
    drip = spline([(0.03, 0.088, 0.018), (0.0085, 0.062, 0.008), (0.006, 0.02, 0.006), (0.004, 0.004, 0.006)])
    whole = join(body, seam, seam2, joint, ear).turn(y=70)
    whole.paint('wet', along(drip, 0.012)).paint('dirt', along(drip, 0.017) * 0.8 + patchy(0.02, 0.35, 4) * 0.5)
    tilt = np.degrees(np.arctan2(0.0655 - 0.0118, 0.1425 - 0.012))
    whole = whole.turn(z=-90).turn(z=180).turn(z=-tilt)
    return Tool(whole, 0.14, (Grip('hose', _on(whole, 0.045), '-y', '-x'),), points=dict(mouth=_end(whole, 1), spout=_end(whole, -1)))


def _end(shape: Shape, s: int):
    """The middle of the opening at one end of something that lies along x."""
    x = shape.v[:, 0] * s
    return shape.v[x < x.min() + 0.012].mean(0) if s < 0 else shape.v[x < x.min() + 0.02].mean(0)


def _on(shape: Shape, x: float):
    rim = shape.v[np.abs(shape.v[:, 0] - (shape.high[0] - x)) < 0.012]
    return rim[rim[:, 1].argmax()]


def _bottle(rows):
    """Radius of a turned body at a height."""
    r, y = np.array([q[0] for q in rows]), np.array([q[1] for q in rows])
    return lambda h: np.interp(h, y, r)


def water_bottle() -> Tool:
    """The lid has a hole from a hot nail. It has been squeezed so often that it breathes in by itself."""
    rows = [(0.0, 0.004), (0.028, 0.0015), (0.0335, 0.003), (0.0362, 0.009), (0.0362, 0.048), (0.0335, 0.053), (0.0362, 0.058), (0.0355, 0.112), (0.0325, 0.117), (0.0352, 0.122), (0.034, 0.146), (0.026, 0.166), (0.0148, 0.18), (0.0138, 0.19)]
    r = _bottle(rows[2:])
    glass = rings(rows, 16, ('lens', 'blue_pale'), 60, 0.0016, 4).dense(0.024)
    glass.dent((0.034, 0.09, -0.012), 0.032, 0.0095, '-x').dent((-0.02, 0.03, -0.031), 0.022, 0.005).simplify(0.65)
    full = 0.118
    water = rings([(0.0, 0.0055), (0.031, 0.0045), (0.0345, 0.01), (0.0345, 0.048), (0.032, 0.053), (0.0345, 0.058), (0.0312, full), (0.0, full)], 18, ('lens', 'blue_pale'), 60)
    water.warp(lambda p: p - np.outer(np.clip(1 - np.linalg.norm(p - [0.034, 0.09, -0.012], axis=1) / 0.034, 0, 1) * 0.011, [1, 0, 0]))
    cap = rings([(0.0166, 0.178), (0.0182, 0.1795), (0.0182, 0.193), (0.0166, 0.1955), (0.0, 0.1962)], 18, ('bakelite', 'mustard'), 40)
    ribs = [face(rect(0.0012, 0.011, 0)).aim('z', 'y').move(0, 0.1862, 0.0184).turn(y=a).material('bakelite', 'mustard') for a in range(0, 360, 24)]
    hole = rings([(0.0046, 0.1961), (0.0041, 0.1978), (0.0028, 0.1972), (0.0022, 0.1945), (0, 0.1945)], 9, ('rubber', 'soot'), 70, 0.0005, 2).move(0.003, 0, 0.002)
    tape = label(join(paper(0.066, 0.03, 'wool_cream', 0.085, 'weave', 9, 0.003, 3), printed('SU', 0.019, 'ink', 0.0, 0.0765, 'brush', 0.009, turn=4)), r, lift=0.0008)
    waves = [label(printed('~', 0.012, 'ink', x, 0.069, 'brush', 0.006), r, lift=0.0009) for x in (-0.024, 0.026)]
    solid = join(cap, *ribs, hole, tape, *waves)
    solid.paint('dirt', patchy(0.012, 0.45, 3) * 0.6)
    return Tool(solid, 0.52, (Grip('bottle', (0.0, 0.088, -0.0362), 'z', 'y'),),
                (Part('water_bottle.water', water, (0, 0.0055, 0), draw='liquid', props={'murk': 0.4, 'stir': 0.05, 'full': round(full - 0.0055, 4)}),
                 Part('water_bottle.glass', glass, (0, 0, 0), draw='glass', props={'tint': 0.3, 'clean': 0.45})), dict(spout=(0.003, 0.198, 0.002)))


def oil_can() -> Tool:
    """Copper, with a beak that has been soldered twice. Click with the thumb below, clack when it comes back."""
    out = [(0.0, 0.0045), (0.043, 0.0045), (0.046, 0.0005), (0.0492, 0.002), (0.0486, 0.007), (0.0472, 0.0095), (0.0475, 0.026), (0.0425, 0.043), (0.0285, 0.06), (0.0168, 0.071), (0.0152, 0.078), (0.0, 0.078)]
    body = rings(out, 20, ('brass', 'copper'), 42, 0.0008, 5).dense(0.022)
    body.dent((-0.03, 0.045, 0.028), 0.018, 0.0045).simplify(0.6)
    skirt = rings([(0.0474, 0.0265), (0.0484, 0.0275), (0.0474, 0.029)], 20, ('brass', 'copper'), 30)
    screw = rings([(0.0148, 0.077), (0.0178, 0.0785), (0.0178, 0.0862), (0.0125, 0.0905), (0.0068, 0.096), (0.0, 0.097)], 14, ('brass', 'brass'), 38)
    grips = [face(rect(0.0014, 0.0072, 0)).aim('z', 'y').move(0, 0.0823, 0.0180).turn(y=a).material('brass', 'brass') for a in range(0, 360, 30)]
    line = spline([(0, 0.094, 0), (0.0015, 0.122, 0), (0.012, 0.155, 0.001), (0.045, 0.186, -0.001), (0.09, 0.205, 0.0), (0.128, 0.212, 0.0)])
    beak = sweep(disc(0.0066, 8), line, size=lambda t: 1 - 0.62 * t, step=0.03, edge=0.0002).smooth(60).material('brass', 'copper')
    scars = [line.place(rings([(0.0066 * k, -0.007), (0.0066 * k + 0.0022, -0.003), (0.0066 * k + 0.0026, 0.002), (0.0066 * k, 0.0075)], 8, ('steel', 'aluminium'), 80, 0.0009, i), t) for i, (t, k) in enumerate(((0.3, 0.83), (0.47, 0.72)))]
    mouth = face(disc(0.0014, 6)).aim(line.tangent([1])[0]).move(line.at([1])[0] + line.tangent([1])[0] * 0.0003).material('rubber', 'soot', clean=True)
    hook = sweep(rect(0.0024, 0.0125, 0.0008), spline([(-0.0435, 0.037, 0), (-0.066, 0.049, 0), (-0.071, 0.032, 0), (-0.062, 0.014, 0), (-0.047, 0.0125, 0)]), up='z', step=0.012, edge=0).smooth(50).material('brass', 'copper')
    hook.paint('bare', near((-0.066, 0.045, 0), 0.02))
    name = label(printed('YAĞ', 0.0125, 'soot', 0, 0.0175, 'slab', 0.008, 'paint'), 0.0474, lift=0.0006)
    whole = join(body, skirt, screw, *grips, beak, *scars, hook, name)
    run = spline([(0.0165, 0.08, 0.004), (0.035, 0.055, 0.012), (0.046, 0.032, 0.012), (0.0475, 0.006, 0.013)])
    whole.paint('wet', along(run, 0.009) * 0.95).paint('dirt', along(run, 0.014) * 0.75 + patchy(0.02, 0.42, 8) * 0.55 + near((0.12, 0.21, 0), 0.02) * 0.8)
    push = rings([(0.0, 0.0001), (0.02, 0.0004), (0.036, 0.0022), (0.0425, 0.0044)], 18, ('brass', 'copper'), 60)
    push.paint('bare', near((0, 0, 0), 0.02))
    whole = join(whole, mouth)
    return Tool(whole.wear(bare=1.0), 0.34, (Grip('bottle', (-0.0476, 0.02, 0.0), 'x', 'y'),), (Part('turn:oil_can.base', push, (0, 0.0002, 0), 'y', None, (0, 0.003)),), dict(tip=line.at([1])[0]))


def soapy_water() -> Tool:
    """Was dish soap once. What is in it now stands on it, because Vahit put it into his tea."""
    rows = [(0.0, 0.003), (0.030, 0.001), (0.0345, 0.003), (0.0368, 0.01), (0.0355, 0.045), (0.0315, 0.078), (0.0318, 0.1), (0.0352, 0.128), (0.0335, 0.15), (0.0235, 0.168), (0.0125, 0.175), (0.0118, 0.184), (0.0, 0.184)]
    r, squash = _bottle(rows[2:]), 0.72
    body = rings(rows, 20, ('bakelite', 'yellow', 0.1), 60, 0.0009, 7).scale(1, 1, squash).dense(0.026)
    body.dent((0.02, 0.08, 0.02), 0.028, 0.005, (0, 0, -1)).simplify(0.45)
    cap = rings([(0.0142, 0.1755), (0.0156, 0.177), (0.0156, 0.1895), (0.0135, 0.193), (0.0072, 0.1945), (0.0058, 0.2075), (0.0, 0.208)], 14, ('bakelite', 'tomato'), 42)
    plug = rings([(0.0074, 0.2035), (0.0082, 0.205), (0.0082, 0.2115), (0.0062, 0.2135), (0.0, 0.2138)], 10, ('bakelite', 'cream'), 45).move(0.0012, 0.0012, 0)
    crust = rings([(0.0077, 0.1945), (0.009, 0.1955), (0.0068, 0.1982)], 10, ('plaster', 'white'), 80, 0.001, 3)
    star_ = np.array([(np.cos(a) * k, np.sin(a) * k) for i in range(8) for a, k in ((i * np.pi / 4, 0.0088), (i * np.pi / 4 + np.pi / 8, 0.0038))])
    front = join(paper(0.057, 0.058, 'turquoise', 0.082, cuts=8, torn=0.006, seed=4), flat(rounded(rect(0.05, 0.019, 0), 0.006, 2), 'white', 0, 0.086), flat(star_, 'white', 0.017, 0.1025),
                 printed('PIRPIR', 0.0098, 'red', 0, 0.0814, 'badge', 0.008), printed('BULAŞIK', 0.0048, 'white', -0.008, 0.1, 'plate'), printed('limonlu', 0.0052, 'white', 0.0, 0.0625, 'brush'))
    front = label(front.paint('dirt', patchy(0.016, 0.42, 3) * 0.6), r, squash, 0.0006)
    strip = label(join(paper(0.052, 0.024, 'wool_cream', 0.037, 'weave', 7, 0.003, 8), printed('SABUNLU SU', 0.0062, 'ink', 0, 0.0405, 'brush', 0.008, turn=-3), printed('İÇME!', 0.0072, 'red', 0.002, 0.0285, 'brush', 0.008, turn=2)), r, squash, 0.0012)
    whole = join(body, cap, plug, crust, front, strip)
    whole.paint('wet', near((0.0, 0.17, 0.02), 0.03) * 0.5)
    return Tool(whole, 0.41, (Grip('bottle', (-0.0322, 0.088, 0.0), 'x', 'y'),), points=dict(spout=(0.0012, 0.215, 0)))

