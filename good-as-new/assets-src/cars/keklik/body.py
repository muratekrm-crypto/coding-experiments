"""The Keklik from outside: the family saloon everybody's father had.

`form.py` holds its shape, `skin.py` cuts sheet metal from it, `bright.py` makes what is screwed to
it, `lamps.py` what shines, `inner.py` what shows when something is open, `wheel.py` the wheels,
`worn.py` what twenty years have done, `dress.py` what two owners have, `coarse.py` the copies for the
distance. Here the panels are drawn and everything is put together. Side views are drawn as (z, y), the top as (x, z).

The bonnet stands open on its stay. Pose `closed` shuts it; pose `open` opens everything. Names:
`glow:` lies over a lamp and is only shown while it burns. `is:broken:<slot>` takes the place of
`is:new:<slot>`. `wear:<who>` is one owner's dress. `swings`, `swing` say about which axis of its own
a node turns and between which degrees, `slide`, `open` which way it goes and how far. A `dock:` with
`reach` 0 is not for leaning in: something of an owner's goes there.
"""
import numpy as np

from cars.keklik import bright, coarse, dress, form, inner, lamps, wheel, worn
from cars.keklik.form import (BELT, BONNET, BONNET_SIDE, BOOT, BOOT_FRONT, BOOT_SIDE, DOOR, FRONT, FRONT_AXLE, HOUSE, REAR_AXLE, REAR_SCREEN,
                              ROOF, SCREEN, SCUTTLE, SILL, TRACK)
from cars.keklik.skin import feather, mirrored, outline
from lib import *
from lib.shape import about, aiming

PACK = 'keklik_body'
LIMIT = 75_000          # with both dresses and every state; of the bare car 60,000 are there at once

FOOT = 0.245            # lowest edge of the painted body
BONNET_EDGE = 0.797     # height of the gap between bonnet and face
VALANCE = 0.275
BOOT_EDGE = 0.530
LEDGE = 0.026           # how deep the edges round the bonnet go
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

def lower_panels(flap=False) -> Shape:
    """Wings and sills of the right side; `flap` leaves the round hole for the fuel flap."""
    x0, x2 = DOOR[0], DOOR[2]
    seam = wing_seam()
    front = BELT.panel([line([x0, FOOT], seam[0]), (seam, LEDGE), line(seam[-1], FRONT_ARCH[0]), (FRONT_ARCH, LIP), line(FRONT_ARCH[-1], [x0, FOOT])], angle=13)
    edge = back_door_edge()
    seam = boot_seam()
    base = np.concatenate([waist(x2, 1.09, -0.02), onto(BELT, np.array([[0.655, 0.944, 1.165]])), seam[:1]])
    heel = np.array([edge[0, 0], FOOT])
    back = BELT.panel([np.concatenate([edge[::-1], [heel]]), line(heel, REAR_ARCH[0]), (REAR_ARCH, LIP), line(REAR_ARCH[-1], seam[-1]),
                       seam[::-1], (base[::-1], 'weld')], [0.0085, 0.0085, 0.0085, 0.0085, 0.0, 0.0],
                      holes=[(bright.flap_line(), 0.0, 0.012)] if flap else [], angle=13)
    sill = BELT.panel(frame(x0, FOOT, heel[0], SILL))
    return join(front, back, sill)


def centre_panels() -> Shape:
    """Face, scuttle, and the pieces round the boot lid."""
    side, edge, low = BONNET_SIDE, bonnet_edge(), BONNET.chart.down(VALANCE)
    hole = onto(BONNET, FRONT.lift(bright.face_outline())[0])
    face = BONNET.panel([(edge, LEDGE), line(edge[-1], [side, low]), line([side, low], [-side, low]), line([-side, low], edge[0])],
                        holes=[(hole, 0.0, lamps.PAN)])
    back = line([side, DOOR[0]], [side + 0.022, DOOR[0] + 0.004], [side + 0.018, -0.470])    # it goes on under the screen and the pillars' feet
    whole = np.concatenate([back, back[::-1] * [-1, 1]])
    scuttle = BONNET.panel([(line([-side, SCUTTLE], [side, SCUTTLE]), LEDGE), line([side, SCUTTLE], whole[0]), (whole, 'weld'), line(whole[-1], [-side, SCUTTLE])],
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


def vents() -> list:
    out, a = [], np.radians(28)
    for (z, y), long in VENTS:
        q = feather(long, 0.032, 0.10, 6) - [0, long * 0.5]
        out.append(np.stack([q[:, 1] * np.cos(a) - q[:, 0] * np.sin(a) + z, q[:, 1] * np.sin(a) + q[:, 0] * np.cos(a) + y], 1))
    return out


def side_panel(vented=True) -> Shape:
    """The frame round the doors, with the three feathers in the back pillar."""
    holes = [([(q, MOUTH)], 0.0, 0.0) for q in vents()] if vented else []
    top, foot, inner, front = side_edge()
    return HOUSE.panel([(top, 'weld'), (foot, 'weld'), inner, (front, 'weld')], 0.0, holes=holes, step=0.15)


def linings() -> Shape:
    """The inner side of roof and pillars."""
    roof = ROOF.under(0.014, -1).sheet(roof_edge(), step=0.7, angle=36)
    top, _, inner, _ = side_edge()
    inner = beside(inner, -0.012)
    side = HOUSE.under(0.0135, -1).sheet([top, line(top[-1], inner[0]), inner, line(inner[-1], top[0])], step=0.7, angle=36)
    return join(roof, mirrored(side)).material('felt', 'wool_cream')


def bonnet_runs() -> list:
    side, edge = BONNET_SIDE, bonnet_edge()
    return [line([-side, SCUTTLE], [side, SCUTTLE]), line([side, SCUTTLE], edge[-1]), edge[::-1], line(edge[0], [-side, SCUTTLE])]


def bonnet(bent=False) -> Shape:
    """Outer skin, a hem, and the pressed frame that keeps it stiff: ribs that fan out from the lock.
    The `bent` one has been closed on something, or has met somebody."""
    runs, r = bonnet_runs(), [0.011, 0.010, 0.010, 0.011]
    border, windows = inner.bonnet_windows(BONNET_SIDE, SCUTTLE)
    skin = BONNET.panel(runs, r, fold=0.010, calm=0.45 if bent else 1.45).material(*BODY)
    back = inner.lid_back(BONNET, runs, r, border, windows, 0.0220, 0.22 if bent else 1.0).material(*BODY)
    outside, inside_ = join(skin, worn.bonnet(skin)), join(back, inner.bonnet_lock(-1.672))
    return join(outside.warp(worn.buckled), inside_.warp(worn.buckled)) if bent else join(outside, inside_)


def bonnet_places() -> dict:
    """Hinge and stay. The stay leans against the bonnet's frame when it is `OPEN`."""
    hinge = np.array([0, 0.908, SCUTTLE + 0.004])
    foot = np.array([0.628, 0.856, -1.60])
    on_bonnet = BONNET.under(0.008).lift([[0.628, -1.33]])[0][0]
    top = hinge + about((1, 0, 0), BONNET_OPEN) @ (on_bonnet - hinge)
    return {'hinge': hinge, 'foot': foot, 'top': top}


BONNET_OPEN = 57


def stay(foot, top) -> Shape:
    """A bent wire, hooked into the bonnet."""
    d = (top - foot) / np.linalg.norm(top - foot)
    line = path([foot - [0.022, 0, 0], foot, foot + d * 0.05, top - d * 0.004, top + [0, 0.012, 0.004]], [0, 0.010, 0, 0.004, 0])
    eye = pipe(0.011, 0.012, 0.005, 0, sides=8, wobble=0).turn(z=90).move(*(foot - [0.004, 0, 0]))
    return join(tube(line, 0.0042, sides=6, step=1, angle=45), eye).material('steel', 'zinc')


def door_way(back: bool) -> np.ndarray:
    """Round a door below the waist: down in front, along the sill, up behind."""
    a, b = DOOR[back], DOOR[back + 1]
    top = waist(a, b)
    behind = back_door_edge() if back else line([b, SILL], top[-1])
    return np.concatenate([line(top[0], [a, SILL]), behind])


QUARTER = -0.185        # the bar between the front window and its little triangular one


GRIPS = ((0.112, 0.826), (0.795, 0.842))        # where the handles are


def door_skin(back: bool) -> tuple[Shape, Shape, tuple]:
    """The outer tin of a right-hand door, below and above the waist, and how its window is drawn."""
    a, b = DOOR[back], DOOR[back + 1]
    top = waist(a, b)
    behind = back_door_edge() if back else line([b, SILL], top[-1])
    edge = [line([a, SILL], behind[0]), behind, (top[::-1], 'weld'), line(top[0], [a, SILL])]
    lower = BELT.panel(edge, [0.009, 0.0, 0.0, 0.009]).material(*BODY)
    # The window frame; its foot disappears behind the lower half.
    over, post = halves()[back], line([DOOR[1], LOW])[0]
    if back:
        runs, r = [over, (line(over[-1], post), 'weld'), line(post, over[0])], [0, 0, 0.010]
    else:
        runs, r = [over, line(over[-1], post), (line(post, over[0]), 'weld')], [0.010, 0, 0]
    opening, corners = window(back), WINDOW_R[back]
    upper = HOUSE.panel(runs, r, holes=[(opening, corners, 0.012)], angle=16).material(*TOP)
    return lower, upper, (runs, r, opening, corners)


def door(back: bool) -> dict:
    """A right-hand door: metal, glass, handle, where its bolts go, and what only the driver does to it."""
    a, b = DOOR[back], DOOR[back + 1]
    lower, upper, (runs, r, opening, corners) = door_skin(back)
    frame_ = inner.window_frame(runs, r, opening, corners).material(*TOP)
    grip = GRIPS[back]
    handle = bright.handle(*grip)
    _, leaf, bolts = inner.door_hinges(a)
    shell_ = inner.door_shell(door_way(back), back)
    marks, keys = worn.door(lower, *grip), worn.driver(lower, *grip, b)
    parts = [worn.dusty(lower), upper, frame_, shell_, leaf, inner.latch(b)[0],
             bright.window_seal(opening, corners), bright.waist_trim(waist(a + 0.008, b - 0.008, 0.007)), handle['feet']]
    pane = HOUSE.under(0.010)
    clear = lambda shape: shape.material('lens', 'white', clean=True)
    if back:
        panes = {'': clear(pane.sheet(opening, corners, step=0.3))}
    else:
        parts += [bright.mirror(), bright.quarter_light(opening, QUARTER)]
        outer = outline(opening, corners)[0]
        cut = lambda keep: outer[keep(outer[:, 0])]
        panes = {'': clear(pane.sheet(cut(lambda z: z > QUARTER - 0.006), step=0.3)), 'quarter_': clear(pane.sheet(cut(lambda z: z < QUARTER), step=0.3))}
    return {'metal': join(parts), 'panes': panes, 'handle': handle, 'bolts': bolts, 'marks': marks, 'keys': keys, 'skin': lower, 'inside': shell_}


def boot_runs() -> list:
    return frame(-BOOT_SIDE, BOOT_FRONT, BOOT_SIDE, BOOT.chart.down(BOOT_EDGE))


def boot_lid(fittings) -> Shape:
    runs, low = boot_runs(), BOOT.chart.down(BOOT_EDGE)
    border, windows = inner.boot_windows(BOOT_SIDE, BOOT_FRONT, low)
    skin = BOOT.panel(runs, 0.012, fold=0.010).material(*BODY)
    lid = join(skin, inner.lid_back(BOOT, runs, 0.012, border, windows, 0.0200).material(*BODY), worn.boot(skin, BOOT.chart.down))
    return join(lid, inner.boot_catch(BOOT.chart.down(0.585)), fittings['bright'], fittings['pane'])


def gaps() -> Shape:
    """Dark rubber at the bottom of the gaps nobody can open: between wings, sills, face and tail."""
    x0 = DOOR[0]
    straight = lambda a, b, c, d: np.linspace((a, b), (c, d), 9)
    below = boot_seam()
    right = [bright.behind(BELT, q) for q in (
        straight(x0, FOOT, x0, SILL), straight(x0, SILL, back_door_edge()[0, 0], SILL), wing_seam()[60:],
        wing_seam()[:20], below[below[:, 1] < BOOT_EDGE - 0.02])]
    return mirrored(join(right))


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
    sheets = shell(pack)
    lids(pack)
    sheets |= doors(pack)
    lamps_and_plates(pack)
    inside(pack)
    wheels(pack)
    docks(pack)
    dresses(pack, sheets)
    dress.one_at_a_time(pack)
    # Two copies for across the shop, by millimetres (docs/rendering.md). What is read stays readable, and
    # what shows a fault stays as it is.
    read = ((0.5, 0.0005), (0.35, 0.0012))
    coarse.use(pack, {'*': ((0.36, 0.002), (0.10, 0.006)), 'slot:wheel_*': ((0.36, 0.002), (0.13, 0.008)), 'letters': read, 'slot:plate_*': read, 'marks*': ()})
    pack.finish(ground=0, wear=0.35, dust=0.5, grime=0.8, reach=0.16, rays=20)


def hung(pack: Pack, name: str, shape: Shape, at, axis, **options):
    """Adds something modelled in place whose node stands at `at` with its own Y along `axis`, to turn about."""
    m = aiming(axis)
    return pack.add(name, shape.copy().move(*(-np.asarray(at))).transform(m.T), at=at, aim=axis, **options)


def bolts(pack: Pack, id: str, shape: Shape, places, parent, side=1) -> None:
    """Numbered bolts, all from one mesh. `places` are (where it sits, which way its head looks)."""
    flip = np.array([side, 1, 1])
    for k, (at, way) in enumerate(places):
        name, spot = f'bolt:{id}_{k + 1}', dict(at=np.asarray(at) * flip, aim=np.asarray(way) * flip, parent=parent)
        like = BOLTS.get((pack, id.rstrip('_flr').split('_')[0], len(shape.v)))
        if like is None:
            BOLTS[pack, id.rstrip('_flr').split('_')[0], len(shape.v)] = pack.add(name, shape, touch=0.6, **spot)
        else:
            pack.again(name, like, **spot)


BOLTS = {}


def shell(pack: Pack) -> dict:
    right, left, middle = (x.material(*BODY) for x in (lower_panels(flap=True), lower_panels(), centre_panels()))
    painted = join(worn.dusty(right.copy()), worn.dusty(left.copy()).flip('x'), middle)
    pack.add('marks', join(worn.dusty(worn.wing(right, 1)), worn.dusty(worn.wing(left, -1)).flip('x'), worn.face(middle, BONNET.chart.down)))
    top = join(ROOF.panel([(x, 'weld') for x in roof_edge()], 0.0), mirrored(side_panel())).material(*TOP)
    vents = HOUSE.under(0.0105).sheet(line([0.90, 1.01], [1.05, 1.02], [0.97, 1.22], [0.87, 1.21]), inner=False).material('paint', 'oil_black', -0.6)
    hinges = [inner.door_hinges(z)[0] for z in DOOR[:2]] + [inner.latch(z)[1] for z in DOOR[1:]]
    frames = inner.posts((door_way(False), door_way(True)), aperture(), DOOR[1])
    axis = bonnet_places()['hinge']
    pack.add('shell', join(painted, top, mirrored(join(vents, frames, *hinges)), gaps(), channel(), linings(), inner.boot_frame(boot_runs()),
                           inner.bonnet_hinges(axis, SCUTTLE)[0], inner.boot_hinges(BOOT_AXIS)[0]))
    rails = [bright.gutter(GUTTER), bright.waist_trim(waist(DOOR[2] + 0.008, 1.100, 0.007))]
    badge = FRONT.drape(bright.badge(), 0.0, lamps.LAMP[1] + 0.004, out=-0.012)
    seals = [bright.screen_seal(ROOF, edge) for edge in (FRONT_SCREEN, BACK_SCREEN)]
    pack.add('rails', join(mirrored(join(rails)), bright.face_trim(), *seals))
    pack.add('trims', join(mirrored(lamps.blinkers()[0]), bright.face(), badge, bright.scuttle_slots(), bright.fuel_cap(),
                         *[bright.spindle(x) for x in bright.WIPERS.values()]))
    pack.add('aerial', bright.aerial())
    pack.add('bumper_front', bright.bumper(-1))
    pack.add('bumper_rear', bright.bumper(1))
    glass = {name: ROOF.under(0.002).sheet([onto(ROOF, places)], 0.03, step=0.25).material('lens', 'white', clean=True)
             for name, places in (('screen', FRONT_SCREEN), ('screen_rear', BACK_SCREEN))}
    for name, pane in glass.items():
        pack.add(f'glass_{name}', pane, draw='glass')
    lit = lamps.blinkers()[1]
    for side, hand in ((-1, 'l'), (1, 'r')):
        pack.add(f'glow:turn_f{hand}', lit if side > 0 else lit.copy().flip('x'))
    return {'right': right, 'left': left, 'glass': glass['screen_rear']}


BOOT_AXIS = np.array([0, 0.922, BOOT_FRONT - 0.006])


def lids(pack: Pack) -> None:
    at = bonnet_places()
    hinge = pack.door('bonnet', at['hinge'], 'x', BONNET_OPEN)
    _, arms, places = inner.bonnet_hinges(at['hinge'], SCUTTLE)
    node = pack.add('slot:bonnet', arms, parent=hinge, pivot=at['hinge'], touch=1.0)
    for state, bent in (('new', False), ('broken', True)):
        pack.add(f'is:{state}:bonnet', bonnet(bent), parent=node, pivot=at['hinge'], touch=1.0)
    bolts(pack, 'bonnet_bolt', bright.bolt(0.008), places, node)
    swing(pack, hinge, BONNET_OPEN)
    d = at['top'] - at['foot']
    up = float(np.degrees(np.arctan2(d[1], d[2])))
    rod = pack.door('stay', at['foot'], '-x', up)
    pack.add('stay', stay(at['foot'], at['top']), parent=rod, pivot=at['foot'])
    fittings = bright.boot_fittings()
    hinge = pack.door('boot', BOOT_AXIS, '-x', 68)
    _, necks, places = inner.boot_hinges(BOOT_AXIS)
    node = pack.add('slot:boot_lid', join(boot_lid(fittings), necks), parent=hinge, pivot=hinge.at, touch=1.0)
    pack.add('letters', fittings['letters'], parent=node, pivot=hinge.at)
    bolts(pack, 'boot_lid_bolt', bright.bolt(0.008), places, node)
    pack.add('glow:plate', fittings['lit'], parent=node, pivot=hinge.at)
    pack.poses['closed'] = {pack.find('door:bonnet'): np.eye(3), rod: about((-1, 0, 0), -up)}
    pack.poses['open'] = {hinge: about((-1, 0, 0), 68)}


WIND = ((0.060, -0.440), (0.028, -0.215))       # how far in or out and down the glass of front and back door goes


def doors(pack: Pack) -> dict:
    sheets = {}
    for back, letter in ((False, 'f'), (True, 'r')):
        made = door(back)
        sheets[f'door_{letter}'], sheets[f'inside_{letter}'] = made['skin'], made['inside']
        for side, hand in ((-1, 'l'), (1, 'r')):
            name, flip = letter + hand, np.array([side, 1, 1])
            turned = lambda shape: shape.copy() if side > 0 else shape.copy().flip('x')
            at = inner.door_pivot(DOOR[back]) * flip
            hinge = pack.door(name, at, (0, side, 0), 62)
            node = pack.add(f'slot:door_{name}', turned(made['metal']), parent=hinge, pivot=at, touch=1.0)
            pack.add(f'marks_{name}', turned(join(made['marks'], made['keys']) if name == 'fl' else made['marks']), parent=node, pivot=at)
            bolts(pack, f'door_{name}_bolt', bright.bolt(0.008), made['bolts'], node, side)
            way = np.array([WIND[back][0] * side, WIND[back][1], 0])
            far = float(np.linalg.norm(way))
            for what, pane in made['panes'].items():
                pack.add(f'glass_{what}{name}', turned(pane), parent=node, pivot=at, draw='glass', **({} if what else {'slide': way / far, 'open': far}))
            pack.add(f'handle_{name}', turned(made['handle']['bar']), parent=node, pivot=made['handle']['pivot'] * flip, swings='y', swing=(0, 14 * side))
            pack.poses['open'][hinge] = about((0, side, 0), 62)
    # Fuel goes in on the right, behind a round flap.
    z, y, r = bright.FLAP
    p, n = BELT.at(z - r, y)
    at = p - n * 0.004
    flap = pack.door('fuel', at, (0, 1, 0), 105)
    pack.add('fuel_flap', bright.fuel_flap().material(*BODY), parent=flap, pivot=at, touch=1.0)
    pack.poses['open'][flap] = about((0, 1, 0), 105)
    return sheets


def lamps_and_plates(pack: Pack) -> None:
    screw = bright.screw(0.0052)
    rear = lamps.rear()
    for side, hand in ((-1, 'l'), (1, 'r')):
        f = lamps.front(side)
        middle = (side * lamps.LAMP[0], lamps.LAMP[1], -1.84)
        node = pack.add(f'slot:lamp_f{hand}', f['lamp'], pivot=middle, touch=1.0)
        pack.add(f'is:new:lamp_f{hand}', f['glass'], pivot=middle, parent=node, draw='glass')
        pack.add(f'is:broken:lamp_f{hand}', f['broken'], pivot=middle, parent=node, draw='glass')
        pack.add(f'glow:head_{hand}', f['lit'], pivot=middle, parent=node)
        bolts(pack, f'lamp_f{hand}_screw', screw, f['screws'], node)
        middle, turned = (side * 0.665, 0.67, 1.93), lambda shape: shape.copy() if side > 0 else shape.copy().flip('x')
        node = pack.add(f'slot:lamp_r{hand}', turned(rear['lamp']), pivot=middle, touch=1.0)
        for what, lit in rear['lit'].items():
            pack.add(f"glow:{'turn_r' if what == 'turn' else what + '_'}{hand}", turned(lit), pivot=middle, parent=node)
        bolts(pack, f'lamp_r{hand}_screw', screw, rear['screws'], node, side)
        w = bright.wiper(bright.WIPERS[hand])
        node = hung(pack, f'slot:wiper_{hand}', w['arm'], w['foot'], w['axis'], swings='y', swing=(-98, 0))
        for state, rubber in (('new', w['rubber']), ('worn', w['torn'])):
            hung(pack, f'is:{state}:wiper_{hand}', rubber, w['foot'], w['axis'], parent=node)
        pack.add(f'bolt:wiper_{hand}_nut', wheel.nut(0.007), at=w['foot'] + w['up'] * 0.0125, aim=w['up'], parent=node)
    # Nothing is written on them: every car has a number of its own, from the press (`plates`).
    plate_ = bright.plate_sheet()
    front = pack.add('slot:plate_front', plate_, at=(0, 0.327, -1.905), aim='-z', up='y')
    spot, out = BOOT.at(0, BOOT.chart.down(0.632))
    back = pack.add('slot:plate_rear', plate_, at=spot + out * 0.0135, aim=out, up='y', parent='slot:boot_lid')
    for id, node in (('plate_front_screw', front), ('plate_rear_screw', back)):
        bolts(pack, id, bright.screw(0.0064), [(node.place(np.array([x, 0.0036, 0.0])), node.turn @ [0, 1, 0]) for x in bright.PLATE_SCREWS], node)


SEAT_BACK = 1.185       # the wall between cabin and boot


def inside(pack: Pack) -> None:
    houses = join(inner.wheel_house(FRONT_AXLE, FRONT_ARCH, 0.603), inner.wheel_house(REAR_AXLE, REAR_ARCH, 0.560))
    pack.add('boot', inner.boot_tub(boot_runs(), 0.300, 0.600, 1.870, SEAT_BACK))
    pack.add('sides', join(mirrored(houses), inner.cabin_sides((door_way(False), door_way(True)), REAR_ARCH, SEAT_BACK, 0.600)))
    pack.add('floor', inner.floor())


def wheels(pack: Pack) -> None:
    whole, cap, scratched, first = wheel.wheel(), wheel.trim_(), wheel.trim_(True), None
    for name, side, z in (('fr', 1, FRONT_AXLE), ('fl', -1, FRONT_AXLE), ('rr', 1, REAR_AXLE), ('rl', -1, REAR_AXLE)):
        at, turn = (side * TRACK / 2, wheel.AXLE, z), (0, 0 if side > 0 else 180, 0)
        spin = dict(at=at, turn=turn)
        if first is None:
            node = pack.add(f'slot:wheel_{name}', whole, touch=1.0, **spin)
            hub = pack.add(f'slot:trim_{name}', None, parent=node, **spin)
            pack.add(f'is:new:trim_{name}', cap, parent=hub, **spin)
            pack.add(f'is:worn:trim_{name}', scratched, parent=hub, **spin)
            first = name
        else:
            node = pack.again(f'slot:wheel_{name}', f'slot:wheel_{first}', **spin)
            hub = pack.add(f'slot:trim_{name}', None, parent=node, **spin)
            for state in ('new', 'worn'):
                pack.again(f'is:{state}:trim_{name}', f'is:{state}:trim_{first}', parent=hub, **spin)
        bolts(pack, f'wheel_{name}_nut', wheel.nut(), [(node.place(p), node.turn @ [1, 0, 0]) for p in wheel.nut_places()], node)


def docks(pack: Pack) -> None:
    """Where one leans in to undo something, and where owners stick, hang and tie what is theirs: those
    are empty, +Y out of the surface and -Z up, and nobody leans in there."""
    for side, hand in ((-1, 'l'), (1, 'r')):
        at = lambda x, y, z: (x * side, y, z)
        for back, end in ((False, 'f'), (True, 'r')):
            z, axle = DOOR[back], (FRONT_AXLE, REAR_AXLE)[back]
            pack.dock(f'hinge_{end}{hand}', eye=at(1.02, 0.86, z + 0.62), target=at(0.74, 0.57, z + 0.02), fov=44)
            pack.dock(f'wheel_{end}{hand}', eye=at(1.50, 0.62, axle + (0.28 if back else -0.28)), target=at(0.72, 0.31, axle), fov=44)
        pack.dock(f'lamp_f{hand}', eye=at(0.66, 0.80, -2.52), target=at(*lamps.LAMP, -1.84), fov=42)
        pack.dock(f'lamp_r{hand}', eye=at(0.86, 0.84, 2.56), target=at(0.665, 0.67, 1.93), fov=42)
        pack.dock(f'wiper_{hand}', eye=(bright.WIPERS[hand] + 0.10, 1.42, -1.22), target=(bright.WIPERS[hand] + 0.10, 0.96, -0.62), fov=42)
        pack.dock(f'bonnet_hinge_{hand}', eye=at(0.30, 1.16, -1.20), target=at(inner.BONNET_HINGE, 0.93, -0.74), fov=44)
    pack.dock('boot_hinges', eye=(0, 1.06, 2.00), target=(0, 0.93, 1.33), fov=60)
    pack.dock('plate_front_screws', eye=(0.10, 0.62, -2.62), target=(0, 0.327, -1.905), fov=42)
    pack.dock('plate_rear_screws', eye=(0.10, 0.94, 2.72), target=(0, 0.640, 1.97), fov=42)
    boot = BOOT.chart.down
    for name, (p, n), parent in (
            ('sticker_1', REAR_SCREEN.at(0, 1.060), None),              # the middle of the rear window
            ('sticker_2', BOOT.at(-0.40, boot(0.815)), 'slot:boot_lid'),
            ('sticker_3', SCREEN.at(0.44, 1.335), None),
            ('sticker_4', [x * [-1, 1, 1] for x in BELT.at(1.210, 0.752)], None),
            ('roof', ROOF.at(0, 0.180), None)):
        pack.add(f'dock:{name}', None, at=p + n * 0.0015, aim=n, up=(0, 0, -1) if name == 'roof' else 'y', parent=parent, reach=0)
    for end in ('front', 'rear'):
        plate_ = pack.find(f'slot:plate_{end}')
        pack.add(f'dock:plate_{end}', None, at=plate_.place(np.array([0, 0.0045, 0])), aim=plate_.turn[:, 1], up='y', parent=plate_, reach=0)
    p, n = SCREEN.under(0.055, -1).at(0, 1.350)
    pack.add('dock:mirror', None, at=p, aim=n, up='y', reach=0)


def dresses(pack: Pack, sheets: dict) -> None:
    """The first two owners. `sheets` are the panels as they are built, so that paint lies on them."""
    sign, lit = dress.roof_sign()
    wings = [dress.checks(sheets[hand], z0, z1, f'{hand} {z0}', way, bright.FLAP if hand == 'right' else None)
             for hand in ('right', 'left')
             for z0, z1, way in ((-1.640, DOOR[0] - 0.007, FRONT_ARCH), (DOOR[2] + 0.007, 1.800, REAR_ARCH))]
    pack.add('wear:taxi', join(sign, *wings[:2], *[x.flip('x') for x in wings[2:]]))
    pack.add('glow:taxi', lit, parent='wear:taxi')
    for name, side in (('fl', -1), ('fr', 1), ('rl', -1), ('rr', 1)):
        back = name[0] == 'r'
        sheet = sheets[f'door_{name[0]}']
        paint = dress.checks(sheet, DOOR[back] + 0.007, DOOR[back + 1] - 0.007, name, REAR_ARCH)
        if name == 'rr':
            paint = join(dress.second_hand(sheet, dress.lifted(sheets['inside_r'], inner.PAN, 0.0006)), paint.move(0.0008, 0, 0))
        pack.add(f'wear:taxi:door_{name}', paint if side > 0 else paint.flip('x'), parent=f'slot:door_{name}', pivot=pack.find(f'slot:door_{name}').at)
    y = BACK_SCREEN[:, 1]
    pack.add('wear:hayri', join(dress.lodge_sticker(sheets['glass'], y.min(), y.max()), dress.mud_flaps(REAR_AXLE)))
