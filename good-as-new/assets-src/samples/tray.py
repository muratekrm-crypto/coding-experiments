"""The sample tray: one of everything the library is for, as a picture to want to reach into.

It is also what the tests and the bench read, so it uses skins, poses, LODs, copies and `uv1`.
"""
import numpy as np

from lib import (Pack, Skeleton, along, belt, blob, bolt, Cloth, Curve, disc, dish, hose, hose_clip, join, lump,
                 near, nut, patchy, plate, rect, rod, rounded, slab, slice_of, spline, text, tube, washer_of)

PACK = 'samples'
LIMIT = 25_000


def build(pack: Pack) -> None:
    pack.slots(paint_a='sanayi_blue', skin='skin_2')
    pan = tray()
    pack.add('tray', pan)
    pack.add('sign', sign().turn(x=-24).move(0.075, 0, -0.118).rest(pan), pivot=(0.075, 0, -0.118))
    lay(pack, pan, 'slot:bracket', bracket(), -0.052, -0.022, 24, lods=(0.4, 0.12))
    pack.grip('bracket', (-0.05, 0.05, -0.02), 'z', parent='slot:bracket')
    water_hose(pack, pan)
    pack.add('belt', loose_belt().rest(pan, 0.001), lods=(0.35,))
    pack.add('rag', greasy_rag(pan))
    fasteners(pack, pan)
    finger(pack, pan)
    pack.dock('tray', eye=(0.12, 0.42, 0.5), target=(0, 0.02, 0.0), fov=38)
    pack.finish(ground=0, grime=1.2)


def lay(pack: Pack, pan, name: str, shape, x: float, z: float, turn=0.0, **options):
    """Puts something down in the tray, whatever the tray looks like there."""
    height = shape.copy().turn(y=turn).move(x, 0, z).rest(pan).low[1] - shape.low[1]
    return pack.add(name, shape, at=(x, height, z), turn=(0, turn, 0), **options)


def tray():
    outline = rounded(rect(0.47, 0.345, 0.0), 0.05, 5)
    shape = dish(outline, [(0.0, 0.0265), (0.004, 0.0295), (0.011, 0.028), (0.021, 0.0036), (0.03, 0.0036)],
                 thick=0.0026, r=0.004, step=0.024, wobble=0.001)
    shape.material('enamel', 'cream')
    shape.material('enamel', 'paint_a', where=lambda p, n: p[:, 1] > 0.0262)
    shape.dent((0.115, 0.002, -0.005), 0.042, 0.0035, 'y').dent((0.23, 0.02, 0.13), 0.05, 0.005, '-x')
    shape.dent((-0.235, 0.02, 0.0), 0.05, 0.005, 'x').dent((0.05, 0.022, 0.172), 0.05, 0.0055, '-z')
    # Where it was dropped, the glass sprang off the iron.
    for at, r in (((0.225, 0.029, 0.16), 0.015), ((-0.235, 0.029, 0.0), 0.012), ((0.055, 0.029, 0.172), 0.011), ((-0.1, 0.029, -0.172), 0.007)):
        shape.paint('bare', near(at, r, 0.3))
    return shape.wear(bare=0.4).stand()


def bracket():
    b = lump(0.0045, ('cast', 'aluminium'))
    b.add(slab(0.112, 0.011, 0.056, 0.003), slab(0.012, 0.072, 0.056, 0.003).move(-0.05, 0, 0))
    for z in (-0.019, 0.019):
        b.add(slice_of([(-0.05, 0), (0.044, 0), (0.03, 0.012), (-0.05, 0.062)], 0.007, 0.002).turn(x=90).move(0, 0.006, z + 0.0035))
    b.add(rod((-0.064, 0.052, 0), (-0.034, 0.052, 0), 0.0185, flat=True))                    # the bearing eye
    b.add(rod((0.034, 0, 0), (0.034, 0.0145, 0), 0.0145, flat=True), r=0.003)                # a pad under the bolt
    b.cut(rod((-0.1, 0.052, 0), (0.1, 0.052, 0), 0.0105, flat=True), r=0.0012, material=('steel', 'steel'))
    b.cut(rod((0.034, -0.1, 0), (0.034, 0.1, 0), 0.0062, flat=True), r=0.0008, material=('steel', 'steel'))
    b.cut(slab(0.05, 0.02, 0.05).move(0.034, 0.0138, 0), r=0.0004, material=('steel', 'aluminium'))
    shape = b.shape(2500)
    number = text('128 · 4', 0.0095, 0.0009, 'plate', fine=0.5).material('cast', 'aluminium')
    return join(shape, number.aim('-x').move(-0.056, 0.0185, 0))


def water_hose(pack: Pack, pan) -> None:
    r = 0.0165
    line = spline([(-0.186, 0.0205, 0.052), (-0.189, 0.0205, 0.0), (-0.176, 0.021, -0.062), (-0.125, 0.022, -0.103), (-0.052, 0.0215, -0.112)])
    body = hose(line, r, wall=0.0042, flatten=1.3, ends=0.02)
    body.paint('dirt', along(line.copy().move(0, r, 0), 0.02) * patchy(0.02, 0.4) * 0.6)
    clips = [line.place(hose_clip(r * 1.03, 0.0085), t, roll) for t, roll in ((0.075, 65), (0.925, 100))]
    height = join(body, *clips).rest(pan).low[1] - join(body, *clips).low[1]
    where = pack.add('slot:hose', body, at=(0, height, 0), lods=(0.35,))
    for i, clip in enumerate(clips):
        where.add(f'bolt:hose.{i + 1}', clip)
    pack.patch('hose', 'tube', line.at(0.5), line.tangent(0.5), parent=where, r=r, length=0.09)


def loose_belt():
    line = spline([(0.03, 0.0, 0.0), (0.075, 0.0, 0.052), (0.125, 0.0, 0.05), (0.178, 0.0, 0.06), (0.191, 0.0, -0.01),
                   (0.150, 0.005, -0.075), (0.095, 0.002, -0.058), (0.05, 0.0, -0.05)], closed=True)
    shape = belt(line, 0.0135, 0.0095, step=0.024)
    # The flanks are polished where they ran in the pulley.
    return shape.material('rubber', 'charcoal', 0.45, where=lambda p, n: np.abs(n[:, 1]) > 0.8).wear(bare=0.4)


def greasy_rag(tray):
    """Folded once and thrown over the rim, where it hangs down to the table."""
    cloth = Cloth(0.23, 0.26, points=26, seed=9).fold('x', 0.44).turn(y=24).move(-0.102, 0.05, 0.131)
    for at, to in (((-0.06, 0.05, 0.088), (-0.1, 0.085, 0.103)), ((-0.135, 0.05, 0.113), (-0.105, 0.075, 0.118)), ((-0.115, 0.05, 0.203), (-0.09, 0.07, 0.193))):
        cloth.pinch(at, to, 0.03)
    shape = cloth.crumple(0.2, 0.07).drop(on=tray, steps=170, stiff=0.12).shape(hem=0.004, fray=0.001)
    shape.material('weave', 'rag_red')
    grease = near((-0.1, 0.02, 0.1), 0.05) * patchy(0.05, 0.75, 4)
    return shape.paint('wet', grease).paint('dirt', grease * 0.8 + patchy(0.02, 0.3, 8) * 0.4)


def fasteners(pack: Pack, pan) -> None:
    lay(pack, pan, 'bolt:hex', bolt(0.009, 0.032).turn(x=84), 0.024, 0.075, 38)
    lay(pack, pan, 'bolt:slot', bolt(0.008, 0.026, 'slot').turn(x=80).material('brass', 'brass'), 0.082, 0.098, -64)
    lay(pack, pan, 'bolt:dome', bolt(0.0085, 0.018, 'dome', colour='zinc').turn(x=180), 0.118, 0.078)
    lay(pack, pan, 'bolt:allen', bolt(0.008, 0.024, 'allen', colour='oil_black').turn(x=83), 0.05, 0.128, 100)
    lay(pack, pan, 'nut', nut(0.009).material('brass', 'brass'), 0.056, 0.092)
    lay(pack, pan, 'washer.1', washer_of(0.009), 0.152, 0.128)
    pack.again('washer.2', 'washer.1', at=pack.find('washer.1').at + [0.012, 0.0022, -0.006], turn=(7, 40, -8))


def sign():
    wide, tall = 0.212, 0.05
    outline = rounded(rect(wide, tall, 0.0), 0.007, 3)
    holes = [disc(0.0021, 10, (s * wide * 0.462, 0)) for s in (-1, 1)]
    panel = plate(outline, 0.0022, holes, edge=0.0009, step=0.011, wobble=0.0004).material('enamel', 'paint_a')
    border = plate(rounded(rect(wide - 0.008, tall - 0.008, 0.0), 0.004, 3), 0.0008, [rounded(rect(wide - 0.0112, tall - 0.0112, 0.0), 0.0028, 3)],
                   edge=0.0003, back=False, wobble=0).move(0, 0.0022, 0)
    words = text('YAĞ • FİLTRE • ŞİMDİ', 0.0178, 0.0016, 'plate', fine=0.5).move(0, 0.0021, 0.0005)
    face = join(border, words).material('enamel', 'cream')
    # Bulged a little, as enamelled signs are, so the light runs across it.
    shape = join(panel, face).warp(lambda p: p + np.outer(0.0035 * (1 - (p[:, 0] / wide * 2) ** 2), [0, 1, 0]))
    for x, z, r in ((-0.098, 0, 0.007), (0.098, 0.001, 0.0065), (0.104, 0.023, 0.007), (-0.03, -0.024, 0.006)):
        shape.paint('bare', near((x, 0.002, z), r, 0.35))
    return shape.wear(bare=0.45, dirt=0.35).aim('z').stand().unwrap()


def finger(pack: Pack, pan) -> None:
    """A finger for a puppet's hand, not yet wired to it."""
    lengths, half = (0.036, 0.0245, 0.021), (0.0094, 0.0082, 0.0072, 0.0060)
    # As made: a little curled, as a hand at rest. `x` runs along it, `y` is its back.
    way, joints = 0.0, [np.zeros(3)]
    for length, turn in zip(lengths, (0, 17, 15)):
        way += np.radians(turn)
        joints.append(joints[-1] + length * np.array([np.cos(way), -np.sin(way), 0]))

    def on(bone: int, x: float, y=0.0, z=0.0):
        """A place beside a bone: how far along it, towards the back of the finger and to its side."""
        d = (joints[bone + 1] - joints[bone]) / lengths[bone]
        return joints[bone] + d * x + np.array([-d[1], d[0], 0]) * y + np.array([0, 0, z])

    f = lump(0.004, ('clay', 'skin'))
    for i in range(3):
        f.add(rod(joints[i], on(i, lengths[i] - (0.006 if i == 2 else 0)), half[i], half[i + 1]))
    f.add(rod(on(0, 0.008, -0.0036), on(0, 0.026, -0.0032), 0.0072, 0.0066), rod(on(1, 0.007, -0.0030), on(1, 0.0175, -0.0026), 0.0062))
    f.add(blob(on(2, 0.0105, -0.0020), 0.0088, 0.0066, 0.0070))                             # the soft pads
    f.add(blob(on(1, 0.0, 0.0024), 0.0078, 0.0076, 0.0088), blob(on(2, 0.0, 0.0018), 0.0062, 0.0066, 0.0078), r=0.003)

    def crease(bone: int, x: float, r: float, start: float, end: float, deep: float):
        """A line drawn into the clay, round part of the finger; 90 degrees is the middle of its back."""
        turn = np.radians(np.linspace(start, end, 7))
        lean = x * 0.4 * np.cos(turn) ** 2  # further out they spread, as wrinkles do
        f.press(spline([on(bone, x + k, r * np.sin(a), r * np.cos(a)) for a, k in zip(turn, lean)]), deep=deep, width=0.0042)

    for x in (-0.0042, -0.0008, 0.0028):
        crease(1, x, 0.0092, 35, 145, 0.0010)
    for x in (-0.0022, 0.0010):
        crease(2, x, 0.0078, 38, 142, 0.0008)
    crease(1, 0, 0.0085, 200, 340, 0.0012)
    crease(2, 0, 0.0074, 200, 340, 0.0010)
    slant = -np.degrees(way)
    f.cut(blob((0, 0, 0), 0.0086, 0.0032, 0.0054).turn(z=slant).move(*on(2, 0.0140, 0.0077)), r=0.0008)  # the bed of the nail
    skin = f.shape(1900, uneven=0.00025, detail=0.0006)
    nail = lump(0.001, ('clay', 'pink')).add(blob((0, 0, 0), 0.0088, 0.0018, 0.0052).turn(z=slant - 4).move(*on(2, 0.0143, 0.0052))).shape(180)

    # It lies on its side, back and nail turned up to whoever looks into the tray.
    def put(thing, height=0.0):
        return thing.turn(x=38, y=8, z=11).move(0.1, height, 0.108)
    skin, nail = put(skin), put(nail)
    height = skin.copy().rest(pan).low[1] - skin.low[1]
    line, (middle, back) = put(Curve(np.array(joints)), height), put(Curve(np.array([(0, 0, 0), (0, 1.0, 0)]))).p
    bones = Skeleton('finger', up=back - middle).chain(['knuckle', 'middle', 'tip'], line.p)
    bones.pose('bent', knuckle=-14, middle=52, tip=38).pose('straight', knuckle=-6, middle=-17, tip=-15)
    skin = bones.bind(skin.move(0, height, 0))
    skin = join(skin, bones.follow(nail.move(0, height, 0), skin)).wear(dirt=0.4)
    # Two twisted wires: how it will be fixed to the hand. They follow the first bone only.
    t = np.linspace(0, 1, 40)
    wires = [tube(put(Curve(np.stack([-0.024 + 0.03 * t, 0.0016 * np.cos(t * 15 + k), 0.0016 * np.sin(t * 15 + k)], 1)), height), 0.0015, sides=7)
             for k in (0, np.pi)]
    pack.add('finger', join(skin, bones.fix(join(wires).material('steel', 'aluminium'), 'knuckle')), skin=bones)
