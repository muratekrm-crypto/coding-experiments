"""The Keklik from outside: the family saloon everybody's father had.

`form.py` holds its shape, `skin.py` cuts sheet metal from it, `bright.py` makes what is screwed to
it, `cabin.py` what shows through the windows, `wheel.py` the wheels. Here the panels are drawn and
everything is put together. Side views are drawn as (z, y), the top as (x, z).

The bonnet stands open on its stay. Pose `closed` shuts it; pose `open` opens everything.
"""
import numpy as np

from cars.keklik import bright, cabin, form, wheel
from cars.keklik.form import (BELT, BONNET, BONNET_SIDE, BOOT, BOOT_FRONT, BOOT_SIDE, DOOR, FRONT, FRONT_AXLE, HOUSE, REAR_AXLE, REAR_SCREEN,
                              ROOF, SCREEN, SCUTTLE, SILL, TRACK)
from cars.keklik.skin import feather, mirrored
from lib import *
from lib.shape import about

PACK = 'keklik_body'
LIMIT = 45_000

FOOT = 0.245            # lowest edge of the painted body
BONNET_EDGE = 0.797     # height of the gap between bonnet and face
VALANCE = 0.275
BOOT_EDGE = 0.530
JAMB = 0.046            # how deep the edges round the doors go
LOW = 0.915             # where window frames disappear behind the doors' lower half
BODY, TOP = ('enamel', 'paint_a'), ('enamel', 'paint_b')

# How an edge goes on that isn't simply folded in: the rolled lip of a wheel arch, the raised mouth of a vent.
LIP = ((0.005, 0.0010), (0.011, 0.0070), (0.019, 0.0085), (0.024, 0.0040), (0.024, -0.0200))
MOUTH = ((0.0020, 0.0005), (0.0042, 0.0038), (0.0064, 0.0046), (0.0082, 0.0022), (0.0082, -0.0110))


# --- drawing ------------------------------------------------------------------------------------------------

def line(*points) -> np.ndarray:
    return np.array(points, float)


def soft(points, r) -> np.ndarray:
    """A flat line with rounded corners."""
    way = path([(a, 0, b) for a, b in points], r)
    return way.at(np.linspace(0, 1, max(9, round(way.length / 0.006))))[:, [0, 2]]


def beside(line, d) -> np.ndarray:
    """The line moved to its left."""
    a = np.gradient(line, axis=0)
    a /= np.linalg.norm(a, axis=1)[:, None]
    return line + np.stack([-a[:, 1], a[:, 0]], 1) * d


def onto(skin, places) -> np.ndarray:
    """Places in space as points of a skin's drawing."""
    return skin.chart.back(places)


def frame(a0, b0, a1, b1) -> list:
    """Four straight runs round a rectangle."""
    c = np.array([[a0, b0], [a1, b0], [a1, b1], [a0, b1]], float)
    return [np.stack(pair) for pair in zip(c, np.roll(c, -1, 0))]


def arch(axle: float, a: float, b: float, foot=FOOT) -> np.ndarray:
    """The edge of a wheel arch from its front foot to its rear one."""
    t = np.linspace(np.pi, 0, 61)
    c, s = np.cos(t), np.sin(t)
    k = 2 / 2.2
    bow = np.stack([axle + a * np.sign(c) * np.abs(c) ** k, 0.30 + b * s ** k], 1)
    return np.concatenate([[[axle - a, foot]], bow, [[axle + a, foot]]])


def foot_up(line, end: int, by: float) -> np.ndarray:
    line = line.copy()
    line[end, 1] += by
    return line


FRONT_ARCH = foot_up(arch(FRONT_AXLE, 0.355, 0.352), 0, 0.012)
REAR_ARCH = foot_up(arch(REAR_AXLE, 0.350, 0.322), -1, 0.022)


def waist(a: float, b: float, out=0.004) -> np.ndarray:
    """Where the glasshouse stands on the lower box."""
    z = np.linspace(a, b, 40)
    x = form.glass_side(form.WAIST, z) + out
    return onto(BELT, np.stack([x, form.deck(x, z), z], 1))


def back_door_edge() -> np.ndarray:
    """Behind the back door: round the wheel, then straight up to the waist."""
    x = DOOR[2]
    bow = arch(REAR_AXLE, 0.398, 0.368, SILL)[1:32]
    k = int(np.argmax(bow[:, 0] > x))
    y = np.interp(x, bow[:, 0], bow[:, 1])
    top = waist(DOOR[1], x)[-1]
    return np.concatenate([bow[:k - 8], soft([bow[k - 8], (x, y), (x, 0.72), top], [0, 0.05, 0, 0])])


def wing_seam() -> np.ndarray:
    """One line from the scuttle along the bonnet, over the edge and down the face."""
    z = np.linspace(DOOR[0], BONNET.chart.down(VALANCE), 90)
    return onto(BELT, BONNET.lift(np.stack([0 * z + BONNET_SIDE, z], 1))[0])


def boot_seam() -> np.ndarray:
    z = np.linspace(1.19, BOOT.chart.down(0.285), 80)
    return onto(BELT, BOOT.lift(np.stack([0 * z + BOOT_SIDE, z], 1))[0])


def bonnet_edge() -> np.ndarray:
    x = np.linspace(-BONNET_SIDE, BONNET_SIDE, 41)
    return onto(BONNET, FRONT.lift(np.stack([x, 0 * x + BONNET_EDGE], 1))[0])


# Lines on the glasshouse.
GUTTER = soft([(-0.512, 0.925), (-0.196, 1.413), (0.25, 1.433), (0.885, 1.398), (1.122, 0.925)], [0, 0.075, 0.8, 0.10, 0])


def aperture() -> np.ndarray:
    """The hole for both doors' window frames, from the front foot over the top to the back foot."""
    line = beside(GUTTER, -0.021)
    line = line[:int(np.argmax(line[:, 0] > 0.60))]
    return np.concatenate([line[:-1], soft([line[-1], (0.812, line[-1, 1] - 0.003), (DOOR[2] - 0.012, LOW)], [0, 0.055, 0])])


def halves() -> tuple[np.ndarray, np.ndarray]:
    whole, x = aperture(), DOOR[1]
    k = int(np.argmax(whole[:, 0] > x))
    middle = [[x, np.interp(x, whole[:, 0], whole[:, 1])]]
    return np.concatenate([whole[:k], middle]), np.concatenate([middle, whole[k:]])


def window(back: bool) -> list:
    """The opening for the glass in a door."""
    line, low, x = halves()[back], 0.938, DOOR[1] + (0.029 if back else -0.029)
    q = beside(line, -0.035)
    q = q[(q[:, 1] > low) & ((q[:, 0] > x) if back else (q[:, 0] < x))]
    if back:
        q = np.concatenate([[[x, q[0, 1]]], q, [[q[-1, 0] + (q[-1, 0] - q[-6, 0]) / (q[-6, 1] - q[-1, 1]) * (q[-1, 1] - low), low]]])
        return [q, np.array([q[-1], [x, low]]), np.array([[x, low], q[0]])]
    q = np.concatenate([[[q[0, 0] - (q[5, 0] - q[0, 0]) / (q[5, 1] - q[0, 1]) * (q[0, 1] - low), low]], q, [[x, q[-1, 1]]]])
    return [q, np.array([q[-1], [x, low]]), np.array([[x, low], q[0]])]


WINDOW_R = ([0.03, 0.022, 0.022], [0.022, 0.022, 0.03])


def screen_edge(skin, bottom: float, top: float, low_half: float, high_half: float, r=0.05) -> np.ndarray:
    """The edge of the front or rear screen, up one side, over and down the other: places in space.
    Its lower edge lies just above the sheet in front of it."""
    y = lambda x: bottom - 0.047 * x * x
    q = soft([(low_half, y(low_half)), (high_half, top), (-high_half, top), (-low_half, y(low_half))], [0, r, r, 0])
    x, y = q.T
    swell = 1 + 0.012 * np.sin(np.pi * np.clip((y - 0.95) / 0.46, 0, 1))
    lift = 0.010 * (1 - (x / high_half) ** 2) * np.clip((y - 1.2) / 0.2, 0, 1)
    return skin.lift(np.stack([x * swell, y + lift], 1))[0]


FRONT_SCREEN = screen_edge(SCREEN, 0.957, 1.412, 0.655, 0.548)
BACK_SCREEN = screen_edge(REAR_SCREEN, 0.977, 1.398, 0.615, 0.535)


# --- painted sheet metal ----------------------------------------------------------------------------------------

def lower_panels() -> Shape:
    """Wings and sills of the right side."""
    x0, x2 = DOOR[0], DOOR[2]
    seam = wing_seam()
    front = BELT.panel([line([x0, FOOT], seam[0]), seam, line(seam[-1], FRONT_ARCH[0]), (FRONT_ARCH, LIP), line(FRONT_ARCH[-1], [x0, FOOT])],
                       fold=JAMB, angle=13)
    edge = back_door_edge()
    seam = boot_seam()
    base = np.concatenate([waist(x2, 1.09, -0.02), onto(BELT, np.array([[0.655, 0.944, 1.165]])), seam[:1]])
    heel = np.array([edge[0, 0], FOOT])
    back = BELT.panel([np.concatenate([edge[::-1], [heel]]), line(heel, REAR_ARCH[0]), (REAR_ARCH, LIP), line(REAR_ARCH[-1], seam[-1]),
                       seam[::-1], (base[::-1], 'weld')], [0.0085, 0.0085, 0.0085, 0.0085, 0.0, 0.0], fold=JAMB)
    sill = BELT.panel(frame(x0, FOOT, heel[0], SILL), fold=0.070)
    return join(front, back, sill)


def centre_panels() -> Shape:
    """Face, scuttle, and the pieces round the boot lid."""
    side, edge, low = BONNET_SIDE, bonnet_edge(), BONNET.chart.down(VALANCE)
    hole = onto(BONNET, FRONT.lift(bright.face_outline())[0])
    face = BONNET.panel([edge, line(edge[-1], [side, low]), line([side, low], [-side, low]), line([-side, low], edge[0])],
                        holes=[(hole, 0.0, bright.PAN)])
    back = line([side, DOOR[0]], [side + 0.022, DOOR[0] + 0.004], [side + 0.018, -0.470])    # it goes on under the screen and the pillars' feet
    whole = np.concatenate([back, back[::-1] * [-1, 1]])
    scuttle = BONNET.panel([line([-side, SCUTTLE], [side, SCUTTLE]), line([side, SCUTTLE], whole[0]), (whole, 'weld'), line(whole[-1], [-side, SCUTTLE])],
                           [0.0085, 0, 0, 0.0085])
    side, down = BOOT_SIDE, BOOT.chart.down
    tail = BOOT.panel(frame(-side, down(BOOT_EDGE), side, down(0.285)))
    tulip = BOOT.panel(frame(-side, 1.19, side, BOOT_FRONT))
    return join(face, scuttle, tail, tulip)


def roof_edge() -> list:
    """Round the roof and the faces of all four pillars, down to their feet; its sides lie under the gutters."""
    g = HOUSE.lift(GUTTER)[0]
    left = g * [-1, 1, 1]
    back = np.stack([g[-1], REAR_SCREEN.at(0.600, 0.922)[0], BACK_SCREEN[0]])       # the feet reach below the deck
    front = np.stack([FRONT_SCREEN[0], SCREEN.at(0.640, 0.905)[0], g[0]])
    runs = [g, back, BACK_SCREEN, back[::-1] * [-1, 1, 1], left[::-1], front[::-1] * [-1, 1, 1], FRONT_SCREEN[::-1], front]
    return [onto(ROOF, x) for x in runs]


def side_edge() -> list:
    """Round what is left between gutter and doors."""
    inner = aperture()
    return [GUTTER, line(GUTTER[-1], inner[-1]), inner[::-1], line(inner[0], GUTTER[0])]


VENTS = [((0.972 - 0.0195 * k, 1.040 + 0.060 * k), 0.102 - 0.004 * k) for k in range(3)]


def side_panel() -> Shape:
    """The frame round the doors, with the three feathers in the back pillar."""
    holes = []
    for (z, y), long in VENTS:
        a = np.radians(28)
        q = feather(long, 0.032, 0.10, 6) - [0, long * 0.5]
        q = np.stack([q[:, 1] * np.cos(a) - q[:, 0] * np.sin(a), q[:, 1] * np.sin(a) + q[:, 0] * np.cos(a)], 1)
        holes.append(([(q + [z, y], MOUTH)], 0.0, 0.0))
    top, foot, inner, front = side_edge()
    return HOUSE.panel([(top, 'weld'), (foot, 'weld'), inner, (front, 'weld')], 0.0, holes=holes, step=0.15)


def linings() -> Shape:
    """The inner side of roof and pillars, and the posts between the doors."""
    roof = ROOF.under(0.014, -1).sheet(roof_edge(), step=0.7, angle=36)
    side = HOUSE.under(0.0135, -1).sheet(side_edge(), step=0.7, angle=36)
    x = DOOR[1]
    post = []
    for skin, low, high in ((BELT, SILL - 0.02, 0.91), (HOUSE, LOW - 0.02, 1.41)):
        edge = line([x - 0.042, low], [x + 0.042, low], [x + 0.042, high], [x - 0.042, high])
        post += [skin.under(depth, facing).sheet(edge, step=0.5, angle=30, inner=False) for depth, facing in ((0.050, 1), (0.054, -1))]
    return join(join(roof, mirrored(side)).material('felt', 'wool_cream'), mirrored(join(post)).material(*BODY))


def bonnet() -> Shape:
    """Outer skin, and the pressed frame that keeps it stiff: ribs that fan out from the lock."""
    side, edge = BONNET_SIDE, bonnet_edge()
    r = [0.011, 0.010, 0.010, 0.011]
    skin = BONNET.panel([line([-side, SCUTTLE], [side, SCUTTLE]), line([side, SCUTTLE], edge[-1]), edge[::-1], line(edge[0], [-side, SCUTTLE])], r)
    a, z0, z1 = side - 0.0075, SCUTTLE - 0.0075, edge[20, 1] + 0.012
    border = line((-a, z0), (a, z0), (a, z1), (-a, z1))
    under = BONNET.under(0.0025, -1).sheet(border, step=0.4, angle=24)
    inner = BONNET.under(0.0135, -1)
    holes = []
    for s in (-1, 1):
        near = [(0.028, -1.60), (0.045, z0 - 0.075), (0.245, z0 - 0.075)]
        far = [(0.125, -1.655), (0.325, z0 - 0.075), (0.575, z0 - 0.075), (0.585, -1.60), (0.50, -1.655)]
        for q in (near, far):
            holes.append((rounded([(x * s, z) for x, z in q], 0.030, 2), 0.0, 0.010))
    frame_ = inner.panel([(border, 'weld')], 0.0, holes=holes, step=0.4, angle=20)
    return join(skin, under, frame_)


def bonnet_places() -> dict:
    """Hinge and stay. The stay leans against the bonnet's frame when it is `OPEN`."""
    hinge = np.array([0, 0.908, SCUTTLE + 0.004])
    foot = np.array([0.628, 0.856, -1.60])
    on_bonnet = BONNET.under(0.026).lift([[0.628, -1.33]])[0][0]
    top = hinge + about((1, 0, 0), BONNET_OPEN) @ (on_bonnet - hinge)
    return {'hinge': hinge, 'foot': foot, 'top': top}


BONNET_OPEN = 57


def stay(foot, top) -> Shape:
    """A bent wire, hooked into the bonnet."""
    d = (top - foot) / np.linalg.norm(top - foot)
    line = path([foot - [0.022, 0, 0], foot, foot + d * 0.05, top - d * 0.004, top + [0, 0.012, 0.004]], [0, 0.010, 0, 0.004, 0])
    eye = pipe(0.011, 0.012, 0.005, 0, sides=8, wobble=0).turn(z=90).move(*(foot - [0.004, 0, 0]))
    return join(tube(line, 0.0042, sides=6, step=1, angle=45), eye).material('steel', 'zinc')


def door(back: bool) -> tuple[Shape, Shape]:
    """A right-hand door with everything on it, and its glass."""
    a, b = DOOR[back], DOOR[back + 1]
    top = waist(a, b)
    behind = back_door_edge() if back else line([b, SILL], top[-1])
    edge = [line([a, SILL], behind[0]), behind, (top[::-1], 'weld'), line(top[0], [a, SILL])]
    lower = BELT.panel(edge, [0.009, 0.0, 0.0, 0.009], fold=JAMB).material(*BODY)
    # The window frame; its foot disappears behind the lower half.
    over, post = halves()[back], line([DOOR[1], LOW])[0]
    if back:
        runs, r = [over, (line(over[-1], post), 'weld'), line(post, over[0])], [0, 0, 0.010]
    else:
        runs, r = [over, line(over[-1], post), (line(post, over[0]), 'weld')], [0.010, 0, 0]
    opening, corners = window(back), WINDOW_R[back]
    upper = HOUSE.panel(runs, r, holes=[(opening, corners, 0.018)], back=0.0015, angle=16).material(*TOP)
    parts = [lower, upper, bright.window_seal(opening, corners), bright.waist_trim(waist(a + 0.008, b - 0.008, 0.007)), cabin.door_card(edge, JAMB)]
    if back:
        parts.append(bright.handle(0.800, 0.838))
    else:
        parts += [bright.handle(0.118, 0.822), bright.mirror(), bright.quarter_light(opening)]
    return join(parts), HOUSE.under(0.010).sheet(opening, corners, step=0.3).material('lens', 'white', clean=True)


def boot_lid() -> Shape:
    side, down = BOOT_SIDE, BOOT.chart.down
    edge = frame(-side, BOOT_FRONT, side, down(BOOT_EDGE))
    lid = join(BOOT.panel(edge, 0.012), BOOT.under(0.0135, -1).sheet(edge, 0.012, inset=0.006, step=0.6, angle=24)).material(*BODY)
    return join(lid, *bright.boot_fittings())


def gaps() -> Shape:
    """Dark rubber at the bottom of every gap of the right side, and round the lids."""
    x0, x1, _ = DOOR
    straight = lambda a, b, c, d: np.linspace((a, b), (c, d), 9)
    back, over = back_door_edge(), halves()[0]
    right = [bright.behind(BELT, q) for q in (straight(x0, FOOT, x0, 0.90), straight(x1, SILL, x1, 0.915), back, straight(x0, SILL, back[0, 0], SILL),
                                              wing_seam()[45:], boot_seam())]
    right += [bright.behind(HOUSE, q) for q in (aperture(), straight(x1, LOW, x1, over[-1, 1]))]
    side, low = BOOT_SIDE, BOOT.chart.down(BOOT_EDGE)
    middle = [bright.behind(BOOT, straight(-side, z, side, z)) for z in (BOOT_FRONT, low)]
    return join(mirrored(join(right)), *middle)


def channel() -> Shape:
    """The ledge round the engine bay that the bonnet closes on, with its rubber."""
    ledge = BONNET.under(0.021)
    side, edge = BONNET_SIDE, bonnet_edge()
    x, z = side + 0.012, edge[-1, 1] + 0.02
    right = ledge.sheet(line([0.600, SCUTTLE], [x, SCUTTLE], [x, z], [0.600, z]), step=0.3, angle=20)
    front = ledge.sheet(np.concatenate([edge[::4] - [0, 0.012], edge[::-4] + [0, 0.045]]), step=0.3, angle=20, inner=False)
    rear = ledge.sheet(line([-side, SCUTTLE - 0.030], [side, SCUTTLE - 0.030], [side, SCUTTLE + 0.012], [-side, SCUTTLE + 0.012]), step=0.3, angle=20)
    rubber = bright.behind(BONNET, np.linspace((0.655, SCUTTLE - 0.02), (0.655, edge[-1, 1] + 0.05), 9), 0.012, 0.016)
    return join(join(mirrored(right), front, rear).material(*BODY), mirrored(rubber))


# --- the car ---------------------------------------------------------------------------------------------------------

def swing(pack: Pack, node, degrees: float) -> None:
    """Stands a door open in the pack itself, with all that hangs on it."""
    r = about(node.props['axis'], degrees)
    at = node.at.copy()
    for other in pack.nodes:
        up = other
        while up is not None and up is not node:
            up = up.parent
        if up is node:
            other.turn, other.at = r @ other.turn, at + r @ (other.at - at)


def build(pack: Pack) -> None:
    pack.slots(paint_a='cream', paint_b='cream', trim='chrome')
    shell(pack)
    lids(pack)
    doors(pack)
    lamps_and_plates(pack)
    inside(pack)
    wheels(pack)
    pack.finish(ground=0, wear=0.35, dust=0.5, grime=0.8, reach=0.16, rays=20)


def shell(pack: Pack) -> None:
    painted = join(mirrored(lower_panels()), centre_panels()).material(*BODY)
    top = join(ROOF.panel([(x, 'weld') for x in roof_edge()], 0.0), mirrored(side_panel())).material(*TOP)
    vents = HOUSE.under(0.0105).sheet(line([0.90, 1.01], [1.05, 1.02], [0.97, 1.22], [0.87, 1.21]), inner=False).material('paint', 'oil_black', -0.6)
    pack.add('shell', join(painted, top, mirrored(vents), gaps(), channel(), linings()))
    trims = [bright.gutter(GUTTER), bright.waist_trim(waist(DOOR[2] + 0.008, 1.100, 0.007)), bright.repeater(), bright.blinker(1)]
    badge = FRONT.drape(bright.badge(), 0.0, bright.LAMP[1] + 0.004, out=-0.012)
    seals = [bright.screen_seal(ROOF, edge) for edge in (FRONT_SCREEN, BACK_SCREEN)]
    pack.add('trims', join(mirrored(join(trims)), bright.face(), bright.face_trim(), badge, *seals, bright.scuttle_slots(), bright.fuel_cap(), bright.aerial()))
    pack.add('bumper_front', bright.bumper(-1))
    pack.add('bumper_rear', bright.bumper(1))
    for name, skin, places in (('screen', ROOF, FRONT_SCREEN), ('screen_rear', ROOF, BACK_SCREEN)):
        pack.add(f'glass_{name}', skin.under(0.002).sheet([onto(skin, places)], 0.03, step=0.25).material('lens', 'white', clean=True), draw='glass')


def lids(pack: Pack) -> None:
    at = bonnet_places()
    hinge = pack.door('bonnet', at['hinge'], 'x', BONNET_OPEN)
    pack.add('slot:bonnet', bonnet().material(*BODY), parent=hinge, pivot=at['hinge'], touch=1.0)
    swing(pack, hinge, BONNET_OPEN)
    d = at['top'] - at['foot']
    up = float(np.degrees(np.arctan2(d[1], d[2])))
    rod = pack.door('stay', at['foot'], '-x', up)
    pack.add('stay', stay(at['foot'], at['top']), parent=rod, pivot=at['foot'])
    hinge = pack.door('boot', (0, 0.945, BOOT_FRONT + 0.006), '-x', 68)
    pack.add('slot:boot_lid', boot_lid(), parent=hinge, pivot=hinge.at, touch=1.0)
    pack.poses['closed'] = {pack.find('door:bonnet'): np.eye(3), rod: about((-1, 0, 0), -up)}
    pack.poses['open'] = {hinge: about((-1, 0, 0), 68)}


def doors(pack: Pack) -> None:
    for back, letter in ((False, 'f'), (True, 'r')):
        shape, glass = door(back)
        for side, hand in ((-1, 'l'), (1, 'r')):
            name = letter + hand
            at = np.array([side * 0.785, 0.62, DOOR[back] + 0.006])
            hinge = pack.door(name, at, (0, side, 0), 62)
            turned = (shape, glass) if side > 0 else (shape.copy().flip('x'), glass.copy().flip('x'))
            node = pack.add(f'slot:door_{name}', turned[0], parent=hinge, pivot=at, touch=1.0)
            pack.add(f'glass_{name}', turned[1], parent=node, pivot=at, draw='glass')
            pack.poses['open'][hinge] = about((0, side, 0), 62)


def lamps_and_plates(pack: Pack) -> None:
    for side, hand in ((-1, 'l'), (1, 'r')):
        lamp, glass = bright.headlamp(side)
        middle = (side * bright.LAMP[0], bright.LAMP[1], -1.84)
        node = pack.add(f'slot:lamp_f{hand}', lamp, pivot=middle, touch=1.0)
        pack.add(f'glass_lamp_f{hand}', glass, pivot=middle, parent=node, draw='glass')
        tail = bright.tail_lamp()
        pack.add(f'slot:lamp_r{hand}', tail if side > 0 else tail.flip('x'), pivot=(side * 0.665, 0.67, 1.93), touch=1.0)
        pack.add(f'slot:wiper_{hand}', bright.wiper(-0.40 if side < 0 else 0.10), pivot=form.BONNET.at(-0.40 if side < 0 else 0.10, -0.640)[0])
    words = '91 KL 407'
    plate_ = bright.number_plate(words)
    pack.add('slot:plate_front', plate_, at=(0, 0.327, -1.905), aim='-z', up='y')
    spot, out = BOOT.at(0, BOOT.chart.down(0.640))
    pack.add('slot:plate_rear', plate_, at=spot + out * 0.006, aim=out, up='y', parent='slot:boot_lid')


def inside(pack: Pack) -> None:
    pack.add('slot:seat_driver', cabin.front_seat(), at=(-0.34, 0, 0))
    pack.again('slot:seat_passenger', 'slot:seat_driver', at=(0.34, 0, 0))
    pack.add('slot:seat_rear', cabin.rear_seat())
    pack.add('cabin', join(cabin.dashboard(), cabin.steering(), cabin.beads(), cabin.shelf()))
    houses = join(cabin.wheel_house(FRONT_AXLE, FRONT_ARCH, 0.603), cabin.wheel_house(REAR_AXLE, REAR_ARCH, 0.560))
    pack.add('floor', join(cabin.floor(), mirrored(houses)))


def wheels(pack: Pack) -> None:
    whole, cap = wheel.wheel(), wheel.trim_()
    for i, (name, side, z) in enumerate((('fr', 1, FRONT_AXLE), ('fl', -1, FRONT_AXLE), ('rr', 1, REAR_AXLE), ('rl', -1, REAR_AXLE))):
        at, turn = (side * TRACK / 2, wheel.AXLE, z), (0, 0 if side > 0 else 180, 0)
        if i == 0:
            node = pack.add(f'slot:wheel_{name}', whole, at=at, turn=turn, touch=1.0)
            pack.add(f'slot:trim_{name}', cap, at=at, turn=turn, parent=node)
        else:
            node = pack.again(f'slot:wheel_{name}', 'slot:wheel_fr', at=at, turn=turn)
            pack.again(f'slot:trim_{name}', 'slot:trim_fr', at=at, turn=turn, parent=node)
