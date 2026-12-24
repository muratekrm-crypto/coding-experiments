"""Light to carry: a torch, and the lamp with cage and hook. And the lead that brings somebody else's electricity."""
import numpy as np

from lib import Shape, chance, join, near, patchy, spline, sweep, tube
from lib.curves import rect, rounded
from lib.lean import bar, cut_out, face, showing, wire
from tools.common import Grip, Part, Tool, bound, lying, rings


def torch() -> Tool:
    """Works if one hits it. The dent shows where."""
    ridges = [q for i in range(6) for q in ((0.0168, -0.078 + i * 0.0156), (0.0178, -0.076 + i * 0.0156), (0.0178, -0.0735 + i * 0.0156), (0.0168, -0.0715 + i * 0.0156))]
    tube_ = lying(rings([(0, -0.104), (0.0172, -0.103), (0.0186, -0.1), (0.0186, -0.084), (0.0168, -0.082), *ridges, (0.0172, 0.022), (0.0172, 0.03), (0, 0.03)], 14, ('chrome', 'steel'), 28))
    cap = lying(rings([(0.0188, -0.101), (0.0191, -0.0995), (0.0191, -0.0865), (0.0188, -0.085)], 18, ('enamel', 'turquoise'), 30))
    head = lying(rings([(0.0172, 0.024), (0.0186, 0.028), (0.0205, 0.041), (0.0288, 0.056), (0.0304, 0.0595), (0.0304, 0.0725), (0.0284, 0.0745), (0.0262, 0.0745)], 18, ('enamel', 'turquoise'), 34, 0.0006, 3)).dense(0.022)
    head.dent((0.055, 0.016, 0.022), 0.017, 0.005).simplify(0.7)
    bowl = lying(rings([(0.0265, 0.0742), (0.024, 0.066), (0.016, 0.0565), (0.005, 0.053), (0, 0.053)][::-1], 18, ('chrome', 'chrome'), 60))
    bowl = showing(bowl, (1, 0, 0))
    bulb = lying(rings([(0.0028, 0.052), (0.0028, 0.058), (0.0042, 0.0625), (0.0028, 0.067), (0, 0.0685)], 9, ('lens', 'cream'), 70))
    track = cut_out(rounded(rect(0.032, 0.0135, 0), 0.0055, 2), 0.0022, 0.0006).move(-0.012, 0.0165, 0).material('sheet', 'zinc')
    ring = tube(spline([(-0.104, 0.004, 0), (-0.112, 0.011, 0.001), (-0.121, 0.004, 0), (-0.12, -0.009, 0), (-0.109, -0.012, 0), (-0.103, -0.003, 0)], True), 0.0015, sides=4, step=0.02, angle=40).material('steel', 'zinc')
    slot = face(rounded(rect(0.021, 0.006, 0), 0.003, 1)).move(-0.012, 0.0189, 0).material('rubber', 'soot', clean=True)
    knob = join(cut_out(rounded(rect(0.009, 0.0095, 0), 0.002, 1), 0.0045, 0.0013), *[bar((x, 0.0046, -0.0035), (x, 0.0046, 0.0035), 0.0007, 4) for x in (-0.002, 0.0006, 0.0032)]).move(-0.017, 0.0186, 0).material('bakelite', 'cream')
    glass = lying(rings([(0.0268, 0.0725), (0.018, 0.0741), (0, 0.0746)], 18, ('lens', 'white'), 80))
    shine = lying(rings([(0.0205, 0.0676), (0, 0.0676)], 14).material('glow', 'glow_warm', glow=True))
    body = join(tube_, cap, head, bowl, bulb, track, slot, ring).wear(bare=1.2)
    body.paint('dirt', patchy(0.02, 0.45, 2) * 0.6)
    tilt = np.degrees(np.arcsin((0.0304 - 0.0191) / 0.155))
    for part in (body, knob, glass, shine):
        part.turn(z=tilt).move(0, 0.028, 0)
    at = lambda x, y: tuple(np.array([x * np.cos(np.radians(tilt)) - y * np.sin(np.radians(tilt)), x * np.sin(np.radians(tilt)) + y * np.cos(np.radians(tilt)) + 0.028, 0]))
    return Tool(body, 0.28, (Grip('lamp', at(-0.05, 0.0178)),), (
        Part('turn:torch.switch', knob, at(-0.017, 0.0186), (np.cos(np.radians(tilt)), np.sin(np.radians(tilt)), 0), None, (0, 0.0095)),
        Part('torch.glass', glass, at(0.0745, 0), draw='glass', props={'tint': 0.05, 'clean': 0.6}),
        Part('glow:torch', shine, at(0.0676, 0))), dict(lamp=at(0.0676, 0)), allow=('floating',), props={'way': [round(float(np.cos(np.radians(tilt))), 4), round(float(np.sin(np.radians(tilt))), 4), 0.0]})


def hand_lamp() -> Tool:
    """The real one, warm in the hand. The cage has been bent back round a new bulb three times."""
    r = 0.034
    grip = lying(rings([(0, -0.122), (0.0118, -0.1215), (0.0145, -0.116), (0.0162, -0.09), (0.0152, -0.055), (0.0162, -0.022), (0.0198, -0.012), (0.0198, -0.006), (0.0165, -0.002), (0, -0.002)], 13, ('rubber', 'hose', 0.1), 50, 0.0007, 3))
    knobs = [lying(rings([(0.0155, h), (0.0172, h + 0.0022), (0.0155, h + 0.0044)], 13, ('rubber', 'hose', 0.1), 40)) for h in (-0.108, -0.1, -0.092)]
    line = spline([(-0.12, 0, 0), (0, 0, 0)])
    tape = bound(line, 0.0152, 0.33, 0.68, 6, 0.0012, ('vinyl', 'wire_yellow'), 5)
    collar = lying(rings([(0.0168, -0.004), (0.0232, -0.002), (0.0238, 0.006), (0.0225, 0.0095), (0, 0.0095)], 14, ('brass', 'brass'), 38))
    screw = bar((0.002, 0.0225, 0), (0.002, 0.029, 0), 0.0028, 6).material('steel', 'zinc')
    socket = lying(rings([(0.0115, 0.009), (0.0115, 0.022), (0.009, 0.025), (0, 0.025)], 10, ('porcelain', 'white'), 45))
    ribs = []
    rng = chance('cage')
    for i in range(6):
        a = np.radians(30 + 60 * i) + rng.normal() * 0.04
        c, s = np.cos(a), np.sin(a)
        bow = 1.0 + (0.12 if i == 1 else 0) - (0.16 if i == 2 else 0)      # two ribs never came back quite right
        pts = [(0.004, 0.0232), (0.02, r * 0.95), (0.058, r * 1.03 * bow), (0.1, r * 0.93), (0.123, 0.016), (0.127, 0.004)]
        ribs.append(wire([(x, q * c, q * s) for x, q in pts], 0.0019, 4, 'soft'))
    hoops = [tube(spline([(x, np.cos(a) * q, np.sin(a) * q) for a in np.linspace(0, 2 * np.pi, 13)[:-1]], True), 0.0019, sides=4, step=0.03, angle=32) for x, q in ((0.036, r * 1.02), (0.084, r * 0.99))]
    nose = lying(rings([(0, 0.123), (0.0072, 0.124), (0.0072, 0.129), (0.0045, 0.1315), (0, 0.1315)], 10, smooth=45))
    cage = join(*ribs, *hoops, nose).material('steel', 'steel').wear(bare=0.8)
    a = np.radians(np.linspace(118, 242, 10))
    shield = np.stack([np.stack([np.full(10, x), np.cos(a) * q, np.sin(a) * q], 1) for x, q in ((0.012, r * 0.84), (0.024, r * 0.92), (0.06, r * 0.99), (0.098, r * 0.86), (0.112, r * 0.66))])
    shield = Shape.grid(shield).project()
    shield = shield.thicken(0.0011).smooth(50).material('sheet', 'zinc')
    shield.material('enamel', 'white', where=lambda p, n: (n * p * [0, 1, 1]).sum(1) < 0)
    bulb = lying(rings([(0.0075, 0.024), (0.0085, 0.034), (0.0172, 0.055), (0.0192, 0.067), (0.0165, 0.079), (0.0085, 0.0862), (0, 0.0876)], 12, ('lens', 'cream', 0.3), 80))
    shine = lying(rings([(0.0095, 0.036), (0.0184, 0.055), (0.0204, 0.067), (0.0176, 0.0797), (0.0092, 0.0874), (0, 0.0888)], 12).material('glow', 'glow_warm', glow=True))
    glass = lying(rings([(0.0198, 0.0095), (0.0242, 0.022), (0.0262, 0.05), (0.0255, 0.082), (0.019, 0.101), (0.0075, 0.1095), (0, 0.1105)], 14, ('lens', 'white'), 80))
    hook = join(wire([(0.1295, 0, 0), (0.142, 0.0, 0), (0.156, 0.004, 0), (0.1765, 0.021, 0), (0.171, 0.042, 0), (0.151, 0.046, 0), (0.142, 0.036, 0)], 0.0024, 6, 'soft'), lying(rings([(0.0034, 0.1315), (0.0048, 0.133), (0.0034, 0.1355)], 8))).material('steel', 'zinc').wear(bare=1.4)
    neck = lying(rings([(0.0045, -0.146), (0.0052, -0.144), (0.0095, -0.123), (0.0115, -0.1195)], 10, ('rubber', 'charcoal'), 60))
    body = join(grip, *knobs, tape, collar, screw, socket, cage, shield, bulb, neck)
    body.paint('dirt', near((-0.03, 0.012, 0), 0.03) * 0.6 + patchy(0.016, 0.45, 6) * 0.55)
    y = r * 1.04 + 0.0015
    tilt = np.degrees(np.arcsin((y - 0.0172) / 0.17))
    c, s = np.cos(np.radians(tilt)), np.sin(np.radians(tilt))
    at = lambda x, h: np.array([x * c - h * s, x * s + h * c + y - 0.058 * s, 0.0])
    for part in (body, hook, glass, shine):
        part.turn(z=tilt).move(0, y - 0.058 * s, 0)
    start = at(-0.143, 0)
    lead = spline([start, start + [-0.03, -0.006, 0.0], (-0.215, 0.0045, 0.01), (-0.262, 0.0045, 0.052), (-0.235, 0.0045, 0.098), (-0.165, 0.0045, 0.104), (-0.1, 0.0045, 0.092), (-0.03, 0.0045, 0.108), (0.03, 0.0045, 0.099)])
    cord = tube(lead, 0.0043, sides=6, step=0.05, angle=24).smooth(60).material('rubber', 'hose')
    plug = lying(rings([(0.0048, 0), (0.0085, 0.006), (0.0145, 0.021), (0.0152, 0.036), (0.013, 0.0395), (0, 0.0395)], 12, ('bakelite', 'cream'), 45))
    pins = [bar((0.039, 0, z), (0.0575, 0, z), 0.0024, 7).material('brass', 'brass') for z in (-0.0095, 0.0095)]
    way = lead.tangent([1])[0]
    plug = join(plug, *pins).turn(y=np.degrees(np.arctan2(-way[2], way[0]))).move(lead.at([1])[0] * [1, 0, 1] + [0, 0.0152, 0])
    mend = [lead.place(rings([(0.0046, -0.012), (0.0062, -0.009), (0.0062, 0.009), (0.0046, 0.012)], 8, ('vinyl', 'wire_blue'), 60), 0.55)]
    return Tool(body, 0.48, (Grip('lamp', at(-0.066, 0.0168)),), (
        Part('turn:hand_lamp.hook', hook, at(0.133, 0), (c, s, 0), (0, 360)),
        Part('hand_lamp.glass', glass, at(0.06, 0), draw='glass', props={'tint': 0.08, 'clean': 0.35}),
        Part('glow:hand_lamp', shine, at(0.06, 0)),
        Part('hand_lamp.cable', join(cord, plug, *mend).wear(bare=0.4), start)), dict(lamp=at(0.064, 0), cable=start), allow=('floating',))


# --- the jump lead ----------------------------------------------------------------------------------------------

def _clamp(colour: str, sleeve: bool) -> tuple[Shape, Shape]:
    """A crocodile lying on its side, its hinge at the origin and its teeth towards +x. The half that stays, and the one that opens."""
    y = 0.0095
    halves = []
    for s in (-1, 1):
        line = spline([(0.063, y, s * 0.0015), (0.056, y, s * 0.0062), (0.034, y, s * 0.0135), (0.006, y, s * 0.0108), (-0.012, y, s * 0.0112), (-0.052, y, s * 0.0205)])
        jaw = sweep(rounded([(-0.0085, -0.0016), (0.0085, -0.0016), (0.0085, 0.0016), (-0.0085, 0.0016)], 0.0008, 1), line, up='z', step=0.04, edge=0, angle=60, size=lambda t: (0.72 + 0.4 * min(t / 0.35, 1), 1))
        teeth = [cut_out([(-0.0024, 0), (0.0024, 0), (0.0, s * 0.0052)], 0.0085, 0).move(x, y - 0.00425, s * (q - 0.001)) for x, q in ((0.058, 0.0052), (0.0515, 0.0082), (0.045, 0.0108), (0.0385, 0.0126))]
        cheeks = [cut_out(rounded([(-0.011, 0.002 * -s), (0.011, 0.002 * -s), (0.014, -s * 0.0125), (-0.014, -s * 0.0125)], 0.003, 1), 0.0014, 0).move(0, h, 0) for h in ((0.0018, 0.0158) if s < 0 else (0.0034, 0.0142))]
        half = join(jaw, *teeth, *cheeks).material('brass' if colour == 'red' else 'steel', 'copper' if colour == 'red' else 'zinc')
        if sleeve or s > 0:
            boot = sweep(rounded([(-0.0105, -0.0038), (0.0105, -0.0038), (0.0105, 0.0038), (-0.0105, 0.0038)], 0.0028, 1), line.part(0.62, 1.0), up='z', step=0.06, angle=40, edge=0).smooth(50).material('vinyl', colour)
        else:                                                               # lost its boot: friction tape instead
            boot = join(*[line.place(cut_out(rounded(rect(0.0225, 0.0082, 0), 0.003, 1), 0.0095, 0.0012), t, 0, 'z').smooth(50) for t in (0.66, 0.735, 0.81, 0.885)]).material('vinyl', 'wire_yellow')
        halves.append(join(half, boot))
    pin = join(bar((0, 0.0002, 0), (0, 0.0188, 0), 0.0034, 8), tube(spline([(np.cos(a) * 0.0062, 0.0055 + a * 0.00062, np.sin(a) * 0.0062) for a in np.linspace(0, 4 * np.pi, 11)]), 0.0011, sides=3, angle=60)).material('steel', 'zinc')
    return join(halves[0], pin), halves[1]


def jump_lead() -> Tool:
    """Thrown down in a heap that somebody means to coil up properly one day. One clamp has seen a spark too many."""
    rng = chance('lead')
    parts, body = [], []
    ends = {'red': ((0.172, -0.085, 25), (0.19, 0.045, -18)), 'charcoal': ((-0.18, -0.06, 158), (0.055, 0.165, -72))}
    for k, colour in enumerate(('red', 'charcoal')):
        (x0, z0, a0), (x1, z1, a1) = ends[colour]
        tail = lambda x, z, a, d: np.array([x - np.cos(np.radians(a)) * d, 0.0095, z + np.sin(np.radians(a)) * d])
        a = np.linspace(0, 2 * np.pi * 2.25, 20) + (0.4 if k == 0 else 2.7)
        turn = 1 if k == 0 else -1
        coil = [((0.098 + 0.013 * np.sin(q * 1.7 + k)) * np.cos(q), 0.0055 + 0.0105 * (2 * (q - a[0]) / (2 * np.pi) + k) * 0.8, turn * (0.083 + 0.011 * np.cos(q * 2.3 + k)) * np.sin(q)) for q in a]
        line = spline([tail(x0, z0, a0, 0.006), tail(x0, z0, a0, 0.05), tail(x0, z0, a0, 0.08), *[np.array(q) + rng.normal(size=3) * [0.003, 0.0005, 0.003] for q in coil], tail(x1, z1, a1, 0.08), tail(x1, z1, a1, 0.05), tail(x1, z1, a1, 0.006)])
        body.append(tube(line, 0.0052, sides=5, step=0.08, angle=42).smooth(70).material('rubber', 'wire_red' if colour == 'red' else 'rubber', 0.15))
        for i, (x, z, angle) in enumerate(((x0, z0, a0), (x1, z1, a1))):
            still, moves = _clamp(colour, not (k == 0 and i == 1))
            if k == 1 and i == 0:
                still.paint('dirt', near((0.05, 0.01, 0), 0.03))
            for s in (still, moves):
                s.turn(y=angle).move(x, 0, z)
            body.append(still)
            parts.append(Part(f'turn:jump_lead.{"red" if k == 0 else "black"}_{i + 1}', moves, (x, 0.0095, z), 'y', (0, 32)))
    whole = join(*body).wear(bare=0.7)
    whole.paint('dirt', patchy(0.04, 0.45, 9) * 0.6)
    return Tool(whole, 1.3, (Grip('hose', (0.0, 0.034, 0.088), '-y', 'x'),), tuple(parts), allow=('floating',))

