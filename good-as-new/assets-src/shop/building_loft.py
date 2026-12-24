"""The loft, the way up to it and the way out behind it."""
import numpy as np

from lib import *
from lib.lean import bar, brick, face, ink, peg, showing, wire
from lib.ops import trim

from shop.building_hand import drawn, write
from shop.building_parts import nut, pipe_joint, pipe_run, stud, tile
from shop.building_plan import BACK, BACK_DOOR, LEFT, LOFT, LOFT_EDGE, RIGHT, STAIRS, THICK

TREADS = 9
IRON = ('sheet', 'zinc')


def stairs(pack: Pack) -> None:
    """Steep as a ladder. Everybody holds on to the left and steps to the right, and the wood remembers."""
    x0, x1, z0, z1 = STAIRS
    rise, run = LOFT / (TREADS + 1), (z0 - z1) / TREADS
    long = float(np.hypot(LOFT, z0 - z1))
    angle = float(np.degrees(np.arctan2(LOFT, z0 - z1)))
    parts = []
    for x, seed in ((x0 + 0.022, 1), (x1 - 0.022, 2)):
        side = brick(0.042, 0.235, long + 0.34, 0.006, (0, 0, 5), wobble=0.006, seed=seed).move(0, -0.13, 0)
        side.turn(x=angle).move(x, LOFT / 2 - 0.04, (z0 + z1) / 2 + 0.02)
        side = trim(trim(side, (0, 0.0, 0), (0, -1, 0)), (0, LOFT - 0.004, 0), (0, 1, 0))
        side = trim(side, (0, 0, LOFT_EDGE + 0.075), (0, 0, -1))      # it leans against the edge of the loft
        parts.append(side.project(grain='z', seed=seed).material('wood', 'walnut', -0.2))
    wide = x1 - x0 - 0.075
    rng = chance('treads')
    for i in range(1, TREADS + 1):
        new, thick, deep = i == 6, 0.036, run + 0.05
        t = brick(wide, thick, deep, 0.005, (5, 0, 1), wobble=0.0015, seed=i, open_=('x', '-x'))
        if not new:
            worn = 0.019 * (1.15 - 0.07 * i)        # the lower ones more: some only go up to look
            def hollow(p, k=worn, s=rng.normal(0, 0.02)):
                d = np.exp(-((p[:, 0] - 0.1 - s) / 0.13) ** 2) * k
                front_ = np.clip((p[:, 2] + deep * 0.1) / (deep * 0.6), 0, 1)
                top = np.clip(p[:, 1] / thick, 0, 1)
                return p - np.column_stack([0 * d, d * (0.35 + 0.75 * front_) * top, d * front_ ** 2 * 0.7 * top])
            t.warp(hollow)
            t.paint('bare', near((0.1, thick, deep / 2), 0.2) * 0.6)
        t.material('wood', 'pine' if new else ('brown', 'walnut')[i % 2], 0.0 if new else -0.1)
        bits = [t]
        if i == 4:      # a strip of tin over an edge that splintered
            bits.append(join(brick(wide * 0.94, 0.0025, 0.05, 0.0005, (4, 0, 0), wobble=0).move(0, thick - 0.004, deep / 2 - 0.022), brick(wide * 0.94, 0.036, 0.0025, 0.0005, (4, 0, 0), wobble=0).move(0, 0.0, deep / 2 + 0.002)).material('sheet', 'zinc').wear(bare=2))
            bits += [stud(0.007).move(x, thick, deep / 2 - 0.03) for x in (-0.25, -0.08, 0.1, 0.24)]
        if i == 8:      # split, and laced up with a perforated strip
            bits.append(face(np.array([(-0.3, 0.012), (-0.1, 0.004), (0.06, 0.012), (0.24, 0.004), (0.3, 0.012), (0.24, 0.0), (0.06, 0.006), (-0.1, -0.003), (-0.3, 0.007)]), thick + 0.0008).material('wood', 'soot'))
            bits += [brick(0.024, 0.003, 0.13, 0.0005).turn(y=12).move(x, thick, -0.01).material('sheet', 'zinc') for x in (-0.16, 0.17)]
        parts.append(join(bits).turn(x=rng.normal(0, 0.5), z=rng.normal(0, 0.5)).move((x0 + x1) / 2, rise * i - thick, z0 - run * (i - 0.5) - 0.012))
        if i % 3 == 1:
            parts += [nut(0.02, 'iron').aim('x').move(x1 - 0.001, rise * i - 0.03, z0 - run * (i - 0.5) + 0.02)]
    # The rail: water pipe, like everything here that is long and round.
    up = np.array([0, LOFT, z1 - z0]) / long
    foot, top = np.array([x1 + 0.024, 0.92, z0 - 0.1]), np.array([x1 + 0.024, 0.92 + LOFT * 0.93, z0 - 0.1 + (z1 - z0) * 0.93])
    rail = pipe_run([foot + [0, -0.2, 0.02], foot, top, (x1 + 0.024, LOFT + 0.9, z1 + 0.03)], 0.0175, IRON, 8, True)
    posts = []
    for t in (0.06, 0.52):
        p = foot + (top - foot) * t
        posts += [bar(p - [0, 0.92, 0], p, 0.015, 8).material(*IRON), pipe_joint(p, up, 0.0175, IRON), brick(0.012, 0.1, 0.06, 0.002).move(x1 + 0.006, p[1] - 0.93, p[2]).material('steel', 'iron')]
    tape = tube(Curve(np.array([foot + (top - foot) * t for t in (0.2, 0.25, 0.3)])), 0.0215, sides=8, step=1).material('rope', 'rag_red')
    pack.add('stairs', join(*parts, rail.paint('bare', 0.35), *posts, tape), solid=True)


def boards(pack: Pack) -> None:
    """Boards with gaps. Light falls through by day, and by night one can see from below who is up."""
    x0, x1, z0, z1 = LEFT, RIGHT, BACK, LOFT_EDGE
    rng = chance('boards', 2)
    low = LOFT - 0.032
    joists = np.linspace(x0 + 0.1, x1 - 0.1, 9)
    timber = []
    for i, x in enumerate(joists):
        h = 0.098
        timber.append(brick(0.052 + rng.uniform(0, 0.02), h, z1 - z0 + 0.1, 0.005, (0, 0, 2), wobble=0.004, seed=i, open_=('y', 'z', '-z')).turn(z=rng.normal(0, 2)).move(x + rng.normal(0, 0.015), low - h, (z0 + z1) / 2 - 0.03)
                      .material('wood', ('brown', 'walnut', 'oak', 'walnut')[i % 4], -0.2))
    # One long beam would have been better. These were two that somebody had.
    seam = 0.62
    for a, b, c, dy in ((x0 - 0.06, seam, 'walnut', 0.0), (seam, x1 + 0.06, 'brown', -0.006)):
        timber.append(brick(b - a, 0.165, 0.092, 0.008, (4, 0, 0), wobble=0.006).move((a + b) / 2, LOFT - 0.036 - 0.165 + dy, z1 + 0.035).material('wood', c, -0.1))
    plate_ = [brick(0.46, 0.09, 0.009, 0.001).move(seam, LOFT - 0.165, z1 + 0.035 + s * 0.052).material('rust', 'iron') for s in (-1, 1)]
    plate_ += [nut(0.026, 'iron').aim((0, 0, s)).move(seam + d, LOFT - 0.12, z1 + 0.035 + s * 0.057) for s in (-1, 1) for d in (-0.18, -0.07, 0.07, 0.18)]
    pack.add('loft-joists', join(*timber, *plate_))

    rows, parts = 14, []
    deep = (z1 + 0.075 - z0) / rows
    for r in range(rows):
        z = z0 + deep * (r + 0.5)
        ends = [x0 + 0.004, *sorted(rng.choice(joists[2:7], 1 if r % 3 else 2, replace=False)), x1 - 0.004]
        for k, (a, b) in enumerate(zip(ends, ends[1:])):
            if b - a < 0.3:
                continue
            w = deep - rng.uniform(0.007, 0.021)
            p = brick(b - a - 0.006, 0.03, w, 0.0035, (max(1, int((b - a) / 1.0)), 0, 0), wobble=0.0035, open_=('x', '-x'))
            p.warp(lambda q, s=rng.choice([-1, 1]): q + np.outer(0.0035 * s * (1 - (q[:, 2] / w * 2) ** 2), [0, 1, 0]))        # every board cups its own way
            look = ('wood', ('oak', 'brown', 'walnut', 'oak', 'brown', 'grey_warm')[int(rng.integers(6))], float(rng.uniform(-0.4, 0)))
            pieces = [p.material(*look)]
            if r == 9 and k == 1:       # half a shop: it sold buttons and ribbons
                pieces[0].material('paint', 'cream', -0.4).wear(bare=2)
                word = ink('TUHAFİYE', 0.1, 'slab', fine=0.35)
                word.scale(min(1.0, (b - a) * 0.86 / word.size[0]), 1, 1).turn(x=180).move(0, -0.0022, 0)
                pieces.append(word.material('paint', 'sour_cherry').paint('bare', patchy(0.1, 0.45, 3) * 0.8))
            pieces += [stud().move(x - (a + b) / 2, 0.0304, d) for x in joists[1::2] if a + 0.05 < x < b - 0.05 for d in (-w * 0.3, w * 0.3)]
            parts.append(join(pieces).turn(y=rng.normal(0, 0.12)).move((a + b) / 2, low, z))
    pack.add('loft', join(parts))


def railing(pack: Pack) -> None:
    """Water pipe with a tap still on it. It gave out before the end, and the rest is rope."""
    z, top, middle = LOFT_EDGE + 0.055, LOFT + 0.92, LOFT + 0.47
    places = (-1.795, -0.2, 1.36, 2.82)
    r = 0.0205
    parts = []
    for i, x in enumerate(places):
        parts.append(peg((x, LOFT - 0.15, z), (x + 0.006 * (-1) ** i, top, z), r, 7))
        parts.append(brick(0.05, 0.09, 0.012, 0.002).move(x, LOFT - 0.19, z + 0.024))
        parts.append(nut(0.018).aim('z').move(x, LOFT - 0.145, z + 0.031))
    for a, b, y in ((0, 1, top), (1, 2, top), (0, 1, middle), (2, 3, middle), (2, 3, top)):
        if (a, b, y) == (1, 2, top):
            parts += [peg((places[1], top, z), (0.42, top - 0.006, z), r, 7), peg((0.42, top - 0.006, z), (places[2], top, z), r, 7), pipe_joint((0.42, top - 0.006, z), 'x', r * 1.1, IRON)]
            continue
        parts.append(peg((places[a], y, z), (places[b], y + 0.004, z), r * (1 if y == top else 0.85), 7))
    for i, x in enumerate(places):
        parts.append(pipe_joint((x, top, z), 'x', r * 1.05, IRON))
        if i != 1:
            parts.append(pipe_joint((x, middle, z), 'x', r, IRON))
    body = join(parts).project().material(*IRON).paint('dirt', 0.25)
    # The tap. It turns, too. Sabri has been heard to do so when nobody was looking.
    tap = join(bar((0, 0, 0), (0, 0, 0.07), 0.013, 8), lathe([(0.0, -0.006), (0.017, -0.006), (0.02, 0.012), (0.014, 0.03), (0.008, 0.034), (0.008, 0.05), (0, 0.05)], sides=10, wobble=0).move(0, 0, 0.058),
               wire([(0, 0, 0.06), (0, -0.004, 0.1), (0, -0.03, 0.115), (0, -0.05, 0.115)], 0.0105, 7, 'soft')).material('brass', 'brass')
    handle = join(bar((-0.032, 0.052, 0.058), (0.032, 0.052, 0.058), 0.006, 6), ball(0.009, 6, wobble=0).move(-0.033, 0.043, 0.058), ball(0.009, 6, wobble=0).move(0.033, 0.043, 0.058)).turn(y=20, at=(0, 0, 0.058)).material('paint', 'tomato').wear(bare=2)
    tap = join(tap, handle).move(0.42, top - 0.006, z + 0.012)
    line = hang((places[1], middle + 0.02, z), (places[2], middle + 0.05, z), 0.11)
    cord_ = [tube(line, 0.0105, sides=5, step=0.3)]
    for x, y in ((places[1], middle + 0.02), (places[2], middle + 0.05)):
        cord_ += [lathe([(r + 0.001, -0.016), (r + 0.013, -0.012), (r + 0.013, 0.012), (r + 0.001, 0.016)], sides=9, wobble=0).move(x, y, z), wire([(x + 0.02, y - 0.01, z + 0.02), (x + 0.03, y - 0.08, z + 0.024), (x + 0.02, y - 0.15, z + 0.022)], 0.0095, 5, 'soft')]
    knot = ball(0.024, 7, wobble=0).move(*(line.at(0.62) - [0, 0.024, 0]))
    pack.add('loft-railing', join(body, tap, join(*cord_, knot).material('rope', 'wool_cream')))


# --- the way out behind ---------------------------------------------------------------------------------------------

def back_door(pack: Pack) -> None:
    """Hung the other way round after somebody had walked into it once too often; the old hinges' places
    are still in the frame. The frame leans, the door was planed until it did, too."""
    x0, x1, high = BACK_DOOR
    z = BACK - 0.05
    parts = []
    for x in (x0 - 0.025, x1 + 0.025):
        parts.append(brick(0.055, high + 0.05, 0.13, 0.006, (0, 6, 0), wobble=0.004).move(x, -0.01, BACK - 0.045))
    parts.append(brick(x1 - x0 + 0.1, 0.055, 0.13, 0.006, (5, 0, 0), wobble=0.004).move((x0 + x1) / 2, high, BACK - 0.045))
    frame = join(parts).project(grain='y').material('paint', 'green_dark', -0.2).wear(bare=1.8)
    marks = [face(rect(0.034, 0.1, 0.003), 0.0).aim('x').move(x0 + 0.0035, y, BACK - 0.03).material('wood', 'oak') for y in (0.36, 1.66)]
    marks += [face(disc(0.004, 5), 0.0006).aim('x').move(x0 + 0.0036, y + d, BACK - 0.03 + e).material('wood', 'soot') for y in (0.36, 1.66) for d, e in ((-0.03, 0.006), (0.03, -0.006))]
    sill = brick(x1 - x0 + 0.02, 0.022, 0.27, 0.006, (5, 0, 0)).move((x0 + x1) / 2, -0.012, BACK - 0.14)
    sill.warp(lambda p: p - np.outer(0.012 * np.exp(-((p[:, 0] - 0.6) / 0.22) ** 2), [0, 1, 0])).material('concrete', 'chalk')
    deep = []
    for q, way in ((((x0 - 0.05, -0.01), (x0 - 0.05, high + 0.05)), (1, 0, 0)), (((x1 + 0.05, -0.01), (x1 + 0.05, high + 0.05)), (-1, 0, 0)), (((x0 - 0.05, high + 0.05), (x1 + 0.05, high + 0.05)), (0, -1, 0))):
        deep.append(showing(Shape.grid(np.stack([[(*p, zz) for p in q] for zz in (BACK - 0.05, BACK - THICK)])), way))
    pack.add('office-door_frame', join(frame, *marks, sill, join(deep).project().material('plaster', 'grey_warm')))

    w, h, t = x1 - x0 - 0.014, high - 0.026, 0.04
    leaf = []
    stile, low, mid = 0.105, 0.2, 0.86
    for x in (stile / 2, w - stile / 2):
        leaf.append(brick(stile, h, t, 0.004, (0, 5, 0), wobble=0.002).move(-x, 0, 0))
    for y, tall in ((0, low), (mid, 0.13), (h - 0.11, 0.11)):
        leaf.append(brick(w - 2 * stile, tall, t * 0.96, 0.004, (3, 0, 0), wobble=0.002).move(-w / 2, y, 0))
    leaf.append(brick(0.028, h - 0.11 - mid - 0.13, t * 0.8, 0.003, wobble=0).move(-w / 2 - 0.012, mid + 0.13, 0))
    rng = chance('leaf')
    slats = [brick((w - 2 * stile) / 5 - 0.003, mid - low + 0.01, 0.016, 0.002, wobble=0.001).move(-stile - (w - 2 * stile) * (k + 0.5) / 5, low - 0.005, -0.004 + rng.normal(0, 0.001)) for k in range(5)]
    kick = tile(np.array([(-w + 0.03, 0.03), (-0.04, 0.026), (-0.036, 0.19), (-w + 0.034, 0.2)]), (0, 0), 0, 0.003, 0.001).aim('z').move(0, 0, t / 2).material('sheet', 'zinc').wear(bare=2)
    body = join(*leaf, *slats).project(grain='y').material('paint', 'turquoise', -0.3).wear(bare=1.8).paint('bare', near((-w + 0.05, 1.02, 0.02), 0.2) * 0.8)
    grip_y = 1.02
    knob = join(bar((-w + 0.055, grip_y, t / 2), (-w + 0.055, grip_y, t / 2 + 0.05), 0.007, 7).material('steel', 'steel'), ball(0.0265, 10, wobble=0).move(-w + 0.055, grip_y - 0.0265, t / 2 + 0.066).material('bakelite', 'bakelite_black', 0.2),
                brick(0.05, 0.14, 0.004, 0.001).move(-w + 0.055, grip_y - 0.07, t / 2).material('steel', 'iron'))
    pattern = [((-0.009, -0.009), (-0.009, 0.009)), ((0.0, -0.009), (0.0, 0.009)), ((0.009, -0.009), (0.009, 0.009)), ((-0.009, 0.0), (0.009, 0.0))]
    gate = join(*[drawn(np.array(q), 0.0018, i, soft=False) for i, q in enumerate(pattern)]).aim('z').move(-w + 0.055, grip_y, t / 2 + 0.0935).material('paint', 'white')
    hinges = [join(lathe([(0.009, 0), (0.009, 0.09), (0, 0.09)], sides=7, wobble=0).move(0.002, y, t / 2 + 0.004), brick(0.05, 0.08, 0.003, 0.0005).move(-0.03, y + 0.005, t / 2 + 0.0005)).material('steel', 'iron') for y in (0.22, 1.72)]
    door = pack.door('back', (x1 - 0.007, 0.018, z), 'y', -105)
    pack.add('office-door', join(body, kick, knob, gate, *hinges, notice().aim('z').move(-w * 0.29, 1.55, 0.006)), parent=door, at=(x1 - 0.007, 0.018, z))

    panes = []
    y0, y1 = mid + 0.125, h - 0.105
    for a, b, sy in ((-w + stile - 0.006, -w / 2 - 0.02, 5), (-w / 2 - 0.004, -stile + 0.006, 5)):
        g = np.stack([np.stack([np.full(sy, x), np.linspace(y0, y1, sy), np.zeros(sy)], 1) for x in np.linspace(a, b, 4)])
        panes.append(showing(Shape.grid(g), (0, 0, 1)))
    panes = join(panes).project().material('lens', 'chalk', -0.6).paint('dirt', between('y', y0 - 1, y0 + 0.08, 0.2) * 0.6)
    pack.add('office-door_glass', panes, parent=door, at=(x1 - 0.007, 0.018, z), draw='glass')


def notice() -> Shape:
    """PUSH, it says. No: PULL. No."""
    s = Shape.grid(np.stack([np.stack([np.full(5, x), 0.003 * np.sin(np.linspace(0, 3, 5) + x * 20) + 0.001, np.linspace(0.105, -0.105, 5)], 1) for x in np.linspace(-0.12, 0.12, 4)]))
    s = showing(s, (0, 1, 0)).project().material('paper', 'paper').wear(bare=0)
    words = [write('ÇEKİNİZ', 0.034, 0.0055, 4).move(-0.004, 0, -0.066), write('İTİNİZ', 0.036, 0.0055, 5).move(0.0, 0, -0.006), write('ÇEKİNİZ', 0.04, 0.0065, 6).move(0.004, 0, 0.06)]
    lines = [drawn(np.array([(-0.095, 0.07), (0.0, 0.062), (0.092, 0.072)]), 0.0075, 1), drawn(np.array([(-0.09, 0.0), (0.0, 0.012), (0.088, 0.002)]), 0.0075, 2), drawn(np.array([(-0.088, 0.012), (0.09, -0.004)]), 0.0065, 3)]
    tape = [face(np.array(q), 0.0052).material('paper', 'paper_yellow', 0.3) for q in (((-0.135, 0.09), (-0.09, 0.112), (-0.1, 0.13), (-0.147, 0.108)), ((0.1, 0.13), (0.142, 0.1), (0.13, 0.082), (0.087, 0.112)))]
    return join(s, join(*words, *lines).move(0, 0.0052, 0).material('paper', 'ink'), *tape).turn(y=-2.5)


def build(pack: Pack) -> None:
    stairs(pack)
    boards(pack)
    railing(pack)
    back_door(pack)
