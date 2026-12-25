"""The tow truck. When it turns into the street everybody finds something to do outside, because whatever
hangs on its hook hangs there for something that somebody said.

A MANDA of 1953, a small lorry with horns on its nose and tyres for a tractor. One wing is from another car,
the eyelids have come down, and it has never yet not arrived. On its bonnet stands MÜJDE, "glad tidings",
on its sides ACELEN VARSA YÜRÜ, "if you're in a hurry, walk".

    truck.find('door:crane')     lifts and lowers the jib, about its foot
    truck.find('door:hook')      chain and hook, hanging from its end; let it swing about x and z
    truck.find('node:hook')      the bottom of the hook: what is towed hangs here by its front
    node:wheel_fl …              turn about x

It stands on the ground between its axles with its nose towards -z.
"""
import numpy as np

from lib import *
from lib.shape import rotation
from lib.lean import brick, ink, peg, showing, wire

from cars.tow_form import CREAM, DONOR, FLOOR, FRONT, ORANGE, R, REAR, TRACK, bumper, cab, grille, horns, lamp, name_on_bonnet, nose, rusty, wing
from cars.tow_under import axles, frame, inside, wheel
from cars.tow_work import FOOT, HOOK, TIP, beacon, bed, chain_and_hook, crane, sayings, tools

PACK = 'tow_truck'
LIMIT = 25_000


def painted(shape: Shape, look, seed: int, **how) -> Shape:
    """Gives a colour to whatever hasn't one yet, then the years."""
    plain = shape.surface < 0
    shape.material(*look, where=lambda *_: plain)
    return rusty(shape, seed, **how)


def door(pack: Pack, side: int, leaf: Shape, pane: Shape, body) -> None:
    name = 'l' if side < 0 else 'r'
    hinge = pack.door(f'cab_{name}', (side * 0.80, 1.0, -0.40), 'y', side * 62, parent=body)
    painted(leaf, ORANGE if side < 0 else ('enamel', 'mustard', -0.4), 31 + side)
    handle = join(peg((side * 0.815, 1.135, 0.30), (side * 0.845, 1.135, 0.30), 0.014, 6), wire([(side * 0.845, 1.135, 0.325), (side * 0.848, 1.135, 0.20)], 0.012, 6)).material('chrome', 'chrome')
    words = join(ink('OTO KURTARMA', 0.062, 'plate', fine=0.4), ink('7 GÜN 24 SAAT', 0.042, 'plate', fine=0.4).move(0, 0, 0.085))
    words.scale(0.60 / words.size[0], 1, 1).material('paint', 'cream' if side < 0 else 'oil_black', -0.3)
    words.aim('x' if side > 0 else '-x', 'y').move(side * 0.8335, 0.93, 0.0)
    pack.add(f'cab-door_{name}', join(leaf, handle, words), parent=hinge, allow=('floating',))
    pack.add(f'cab-door_pane_{name}', pane.material('lens', 'blue_pale'), parent=hinge, draw='glass', tint=0.08, clean=0.35, allow=('floating',))


def lean(pack: Pack, body) -> None:
    """The springs on the driver's side gave up first, and those behind have carried half the town."""
    turn, about = rotation(-0.7, 0, 1.5), np.array([0.0, R, 0.0])
    for node in pack.nodes:
        top = node
        while top.parent is not None:
            top = top.parent
        if top is body:
            node.turn, node.at = turn @ node.turn, turn @ (node.at - about) + about


def build(pack: Pack) -> None:
    body = pack.add('node:body')
    shape, left, right, panes, own = cab()
    painted(shape, ORANGE, 11).material(*CREAM, where=lambda p, n: (p[:, 1] > 1.84))
    dark = lambda p, n: ((p - [0, 1.25, 0.05]) * n).sum(1) < 0
    shape.material('paint', 'charcoal', -0.4, where=lambda p, n: dark(p, n) & (p[:, 1] < 1.86)).material('felt', 'wool_cream', -0.4, where=lambda p, n: dark(p, n) & (p[:, 1] >= 1.86))
    visor = showing(Shape.grid(np.stack([np.column_stack([np.linspace(-0.66, 0.66, 9), np.full(9, y) - 0.03 * np.linspace(-1, 1, 9) ** 2, np.full(9, z) + 0.05 * np.linspace(-1, 1, 9) ** 2]) for y, z in ((1.865, -0.43), (1.845, -0.60), (1.80, -0.67))])), (0, 1, 0)).smooth(60)
    visor = join(visor, showing(visor.copy(), (0, -1, 0)).move(0, -0.006, 0)).project(seed=3).material(*CREAM)
    wipers = [join(peg((s * 0.10 + 0.05, 1.285, -0.665), (s * 0.18 + 0.05, 1.53, -0.60), 0.006, 4), peg((s * 0.13 + 0.05, 1.38, -0.64), (s * 0.22 + 0.05, 1.64, -0.555), 0.010, 4)).material('steel', 'iron') for s in (-1, 1)]
    pillar = peg((0, 1.265, -0.655), (0, 1.75, -0.485), 0.016, 6).material(*ORANGE)
    pack.add('cab-body', join(shape, visor, *wipers, pillar), parent=body, allow=('floating',))
    pack.add('cab-panes', panes.material('lens', 'blue_pale'), parent=body, draw='glass', tint=0.08, clean=0.35, allow=('floating',))
    door(pack, -1, left, own[0], body)
    door(pack, 1, right, own[1], body)
    pack.add('cab-inside', inside(), parent=body, allow=('floating',))

    hood = painted(nose(), ORANGE, 14, low=0.62)
    slots = []                          # it breathes through its cheeks
    for s in (-1, 1):
        for k in range(5):
            slots.append(brick(0.012, 0.02, 0.10, 0.004, wobble=0).turn(z=s * 18).move(s * (0.545 - 0.012 * k), 0.775, -0.76 - 0.11 * k).material('rubber', 'soot'))
    strap = [wire([(s * 0.612, 0.80, -0.69), (s * 0.59, 1.00, -0.69), (s * 0.42, 1.225, -0.69), (0, 1.272, -0.69)], 0.012, 5, 'soft') for s in (-1, 1)]      # the catch broke in '71
    pack.add('nose', join(hood, *slots, join(*strap).material('rope', 'pine'), join(name_on_bonnet(-1), name_on_bonnet(1))), parent=body, allow=('floating',))
    for s, look in ((-1, ORANGE), (1, DONOR)):
        pack.add(f'wing_{"l" if s < 0 else "r"}', painted(wing(s), look, 20 + s, low=0.62, much=0.05), parent=body, allow=('floating',))
        shell_, lens = lamp(s)
        pack.add(f'headlamp_{"l" if s < 0 else "r"}', shell_, parent=body, allow=('floating',))
        pack.add(f'lamp:head_{"l" if s < 0 else "r"}', lens.material('glow', 'glow_warm', glow=True), parent=body, allow=('floating',))
    pack.add('face', join(grille(), horns(), bumper()), parent=body, allow=('floating',))

    pack.add('axles', axles(), allow=('floating',))
    pack.add('frame', frame(), parent=body, allow=('floating',))
    pack.add('bed', bed(), parent=body, allow=('floating',))
    pack.add('bed-words', sayings(), parent=body, allow=('floating',))
    pack.add('bed-tools', tools(), parent=body, allow=('floating',))
    foot, glass = beacon()
    pack.add('beacon-foot', foot, parent=body, allow=('floating',))
    pack.add('lamp:beacon', glass.material('glow', 'orange', glow=True), parent=body, spins=True, pivot=(-0.12, 2.035, 0.06), allow=('floating',))

    fixed, jib = crane()
    pack.add('crane-post', fixed, parent=body, allow=('floating',))
    lift = pack.door('crane', tuple(FOOT), 'x', -28, parent=body)
    pack.add('crane-jib', jib, parent=lift, allow=('floating',))
    swing = pack.door('hook', tuple(TIP), 'x', 24, parent=lift)
    pack.add('crane-chain', chain_and_hook().move(TIP), parent=swing, allow=('floating',))
    pack.add('node:hook', at=tuple(HOOK), parent=swing)

    one, two = wheel(), wheel(True, 'tomato')
    for name, x, z, turn in (('fl', -TRACK - 0.05, FRONT, 180), ('fr', TRACK + 0.05, FRONT, 0), ('rl', -TRACK - 0.12, REAR, 180), ('rr', TRACK + 0.12, REAR, 0)):
        shape = two if name[0] == 'r' else one
        # The front right one is from the car the wing is from.
        s = shape.copy() if name != 'fr' else wheel(hub='blue_pale')
        pack.add(f'node:wheel_{name}', s, at=(x, R, z), turn=(37 * len(name) * (1 if x < 0 else 2), turn, 0), spins=True, allow=('floating',))
    pack.add('sit:driver', at=(-0.36, FLOOR + 0.39, 0.16), parent=body)
    pack.add('sit:passenger', at=(0.36, FLOOR + 0.39, 0.16), parent=body)
    pack.sound('engine', (0, 0.9, -1.4), parent=body)
    lean(pack, body)
    pack.finish(ground=0.0, reach=0.45, rays=24, wear=1.3, dust=0.8, grime=1.2)
