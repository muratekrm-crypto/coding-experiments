import math

from kit import *

PAINT = "wood_paint_teal"
SUNK = 0.002        # metres a word of the sign goes under the enamel; src/render/building/doors.ts slides it that far


@piece("shop_door", group="building", size=(1.2, 2.3, 0.14), tris=(3500, 860), overhang=0.16, stands="opening")
def shop_door(p):
    """The door of Quill's: one large pane with three small coloured ones above, a brass kick plate polished by boots,
    a letter flap, a bell on a spring, and the sign that is turned by hand every morning.

    The street is in front (-y). The door opens into the shop. Slot 1 is the paint, slot 2 the sun.
    """
    w, h, d = p.w, p.h, p.deep
    jamb, head = 0.066, 0.066
    p.add(_frame(w, h, d, jamb, head))
    # the leaf, 5 cm thick, its street side at y0
    x0, x1, z0, z1 = -w / 2 + jamb + 0.003, w / 2 - jamb - 0.003, 0.014, h - head - 0.003
    y0, y1 = -0.012, 0.038
    door = p.moving("door", (x0 + 0.004, y1 + 0.004, 0), (0, 0, 1), (0, 100))
    stile, top_rail, lock, low = 0.112, 0.105, (0.80, 0.93), 0.27
    a, b = x0 + stile, x1 - stile
    bar = 1.86                                          # glazing bar under the small panes
    ceil = z1 - top_rail
    for s in ((x0, a), (b, x1)):
        door.add(block(s, (y0, y1), (z0, z1), PAINT, 1, 0.004, name="stile"))
    for r in ((z0, low), lock, (ceil, z1)):
        door.add(block((a, b), (y0, y1), r, PAINT, 1, 0.003, ["bottom", "top"], hide="left right", name="rail"))
    mid = (y0 + y1) / 2
    door.add(block((a, b), (mid - 0.016, mid + 0.016), (bar - 0.013, bar + 0.013), PAINT, 1, 0.006, hide="left right", name="bar"))
    third = (b - a) / 3
    for k in (1, 2):
        x = a + third * k
        door.add(block((x - 0.011, x + 0.011), (mid - 0.014, mid + 0.014), (bar + 0.013, ceil), PAINT, 1, 0.005, hide="top bottom", name="upright"))

    # glass, with putty beads towards both sides
    def pane(x, z, mat):
        q = [(x[0], z[0]), (x[1], z[0]), (x[1], z[1]), (x[0], z[1])]
        return [decal([(u, mid + s * 0.0025, v) for u, v in q], "front" if s < 0 else "back", mat, flags=GLASS, name="glass") for s in (-1, 1)]
    door.add(pane((a, b), (lock[1], bar), "glass_clear"))
    for k in range(3):
        door.add(pane((a + third * k, a + third * (k + 1)), (bar, ceil), "glass_clear" if k == 1 else "glass_green"))
    if p.near:
        t = 0.013
        bead = [(-t, 0), (0, 0), (0, t, t * 0.8, 1), (-t, t)]
        for s in (-1, 1):
            f = frame((a + t, b - t), (lock[1] + t, bar - 0.013 - t), [(0, 0), (t, 0), (t, t), (t * 0.35, t), (0, t * 0.5)], mat=PAINT, slot=1,
                      hide=("s0", "s1"), name="bead")
            door.add(f.at(0, mid - 0.0025, 0) if s < 0 else f.turn("z", 180).at(0, mid + 0.0025, 0))

    # below the lock rail: a panel with a rising sun, the one piece of vanity in the street
    z = (low, lock[0])
    door.add(block((a, b), (mid - 0.008, mid + 0.008), z, PAINT, 1, hide="left right top bottom", name="panel"))
    for s in (-1, 1):
        for q in _sun((a, b), z):
            door.add(q.at(0, mid - 0.008, 0) if s < 0 else q.turn("z", 180).at(a + b, mid + 0.008, 0))

    _brass(p, door, x0, x1, a, b, y0, y1, z0, low, lock)
    _bell(p, d, h, head)
    _sign(p, (a + b) / 2, mid + 0.0025, bar)
    p.socket("handle_out", (x1 - stile / 2, y0 - 0.05, 1.12))
    p.socket("handle_in", (x1 - stile / 2, y1 + 0.05, 1.12), 180)
    p.socket("glass", ((a + b) / 2, mid, 1.2))
    p.colours({"paint": "teal", "sun": "mint"})
    p.closeup(at=(0.20, -0.05, 0.98), distance=1.55, yaw=-26, pitch=13)
    open_ = {"door": 62, "sign": 0}
    p.view("sign", at=(0, 0, 1.55), distance=1.05, yaw=-22, pitch=6)
    p.view("from inside", at=(0, 0, h / 2), distance=5.0, yaw=155, pitch=9)
    p.view("bell", at=(0.32, 0.08, 2.12), distance=0.95, yaw=150, pitch=-6)
    p.view("open", at=(0, 0.2, h / 2), distance=5.2, yaw=28, pitch=12, pose=dict(open_, sign=140))
    p.view("closed", at=(0, 0, 1.55), distance=1.05, yaw=-22, pitch=6, pose=dict(sign=180, words=SUNK, words_behind=SUNK))


def _sun(x, z, rays=7):
    """Raised rays round a half disc, standing on the lower rail. Their ends follow the frame of the panel."""
    cx, z0 = (x[0] + x[1]) / 2, z[0]
    m, r = 0.030, 0.105                                 # distance to the frame, radius of the disc
    half, high = (x[1] - x[0]) / 2 - m, z[1] - z0 - m

    def edge(a):
        c, s = math.cos(a), math.sin(a)
        k = min(half / abs(c) if abs(c) > 1e-6 else 9, high / s if s > 1e-6 else 9)
        return (cx + c * k, z0 + s * k), (half / abs(c) if abs(c) > 1e-6 else 9) < (high / s if s > 1e-6 else 9)
    out = []
    step = math.pi / (2 * rays + 1)
    for k in range(rays):
        a0, a1 = step * (2 * k + 1), step * (2 * k + 2)
        (p0, side0), (p1, side1) = edge(a0), edge(a1)
        q0 = (cx + math.cos(a0) * (r + 0.022), z0 + math.sin(a0) * (r + 0.022))
        q1 = (cx + math.cos(a1) * (r + 0.022), z0 + math.sin(a1) * (r + 0.022))
        line = [q0, p0] + ([(cx + math.copysign(half, math.cos(a0)), z0 + high)] if side0 != side1 else []) + [p1, q1]
        out.append(plate(line, 0.007, "y", -0.007, "wood_paint_mint", 2, bevel=0.007, hide=("back",), name="ray"))
    n = 10 if near() else 5
    disc_ = [(cx + r * math.cos(math.pi * k / n), z0 + r * math.sin(math.pi * k / n)) for k in range(n + 1)]
    out.append(plate(disc_, 0.014, "y", -0.014, "wood_paint_mint", 2, bevel=0.006, hide=("back", "s%d" % n), name="sun"))
    return out


def _frame(w, h, d, jamb, head):
    """Jambs and head with a rebate the door closes against, and a worn brass sill."""
    y0, y1 = -d / 2, d / 2
    stop = 0.018                                        # the door rests against this step, on the street side
    ys = -0.014
    parts = []
    for s in (-1, 1):
        out = [(s * w / 2, y0), (s * (w / 2 - jamb - stop), y0, 0.008, 1), (s * (w / 2 - jamb - stop), ys), (s * (w / 2 - jamb), ys),
               (s * (w / 2 - jamb), y1, 0.008, 1), (s * w / 2, y1)]
        tags = ["street", "reveal", "stop", "rebate", "shop", "wall"]
        if s > 0:
            out = out[::-1]
            tags = [tags[(4 - k) % 6] for k in range(6)]
        parts.append(prism(out, (0, h - head), "z", PAINT, 1, tags=tags, hide=("wall", "end0", "end1"), name="jamb"))
    prof = [(y0, h), (y0, h - head - stop, 0.008, 1), (ys, h - head - stop), (ys, h - head), (y1, h - head, 0.008, 1), (y1, h)]
    parts.append(prism(prof, w, "x", PAINT, 1, tags=["street", "reveal", "stop", "rebate", "shop", "wall"], hide=("wall", "end0", "end1"), name="head"))
    parts.append(prism([(y0, 0), (y1, 0), (y1, 0.007, 0.004, 1), (0.03, 0.011), (-0.03, 0.011), (y0, 0.007, 0.004, 1)], (-w / 2 + jamb, w / 2 - jamb), "x",
                       "brass", hide=("s0", "end0", "end1"), name="sill"))
    return parts


def _brass(p, door, x0, x1, a, b, y0, y1, z0, low, lock):
    m = 0.02
    for s in (-1, 1):
        kick = [plate(rect((x0 + m, x1 - m), (z0 + 0.012, low - 0.05), 0.006, 1), 0.0022, "y", -0.0022, "brass", bevel=0.0015, hide=("back",), name="kick")]
        if p.near:
            kick += screws([(x, -0.0022, z) for x in (x0 + m + 0.014, x1 - m - 0.014) for z in (z0 + 0.026, low - 0.064)], r=0.0042)
        door.add([q.at(0, y0, 0) if s < 0 else q.turn("z", 180).at(x0 + x1, y1, 0) for q in kick])
    # push plate and bar on the street side, bar alone inside
    cx = (b + x1) / 2
    door.add(plate(rect((cx - 0.032, cx + 0.032), (0.965, 1.335), 0.010, 2), 0.0024, "y", y0 - 0.0024, "brass", bevel=0.0015, hide=("back",), name="push_plate"))
    if p.near:
        door.add(letters("PUSH", cx, 1.352 - 0.035, y0 - 0.0024, 0.0115, "enamel_ink", fine=0.03))
        door.add(letters("PULL", -cx, 1.385, -y1, 0.0125, "enamel_paper", fine=0.03).turn("z", 180))
    door.add(bar_handle((cx, y0 - 0.0024, 1.005), (cx, y0 - 0.0024, 1.275), 0.052, 0.0095, sides=7, rosette=p.near))
    door.add(bar_handle((cx, y1, 1.005), (cx, y1, 1.345), 0.052, 0.0095, way="back", sides=7, rosette=p.near))
    # letter plate: a frame, a sprung flap, lettering
    x, z = (a + b) / 2, (lock[0] + lock[1]) / 2
    f = y0 - 0.0028
    door.add(plate(rect((x - 0.135, x + 0.135), (z - 0.042, z + 0.042), 0.010, 2), 0.0028, "y", f, "brass", bevel=0.002, hide=("back",), name="letter_plate"))
    door.add(plate(rect((x - 0.115, x + 0.115), (z - 0.042, z + 0.042), 0.010, 2), 0.0028, "y", -y1 - 0.0028, "brass", bevel=0.002, hide=("back",),
                   name="letter_plate_in").turn("z", 180).at(2 * x, 0, 0))
    flap = p.moving("flap", (x, f - 0.004, z + 0.026), (1, 0, 0), (-70, 0), parent="door")
    flap.add(plate(rect((x - 0.108, x + 0.108), (z - 0.026, z + 0.026), 0.004, 1), 0.004, "y", f - 0.004, "brass", bevel=0.0025, hide=("back",), name="flap"))
    if p.near:
        flap.add(letters("LETTERS", x, z - 0.002, f - 0.004, 0.017, "enamel_ink", fine=0.035, width=0.13))
        flap.add(tube([(x - 0.108, f - 0.004, z + 0.027), (x + 0.108, f - 0.004, z + 0.027)], 0.0035, 6, "brass", name="flap_pin"))
    # hinges, seen from inside because the door opens inwards
    if p.near:
        for z in (0.28, 1.12, 1.98):
            door.add([lathe([(0, z - 0.054), (0.0072, z - 0.050), (0.0072, z - 0.002, "s"), (0.0062, z - 0.002, "s"), (0.0062, z + 0.002, "s"), (0.0072, z + 0.002, "s"),
                             (0.0072, z + 0.050), (0, z + 0.054)], 8, "brass", at=(x0 - 0.0015, y1 + 0.004, 0), name="hinge"),
                      block((x0, x0 + 0.030), (y1 - 0.001, y1 + 0.0022), (z - 0.05, z + 0.05), "brass", bevel=0.001, edges="back", hide="front", name="leaf")])


def _bell(p, d, h, head):
    """The bell sits on a leaf of spring steel; the top of the door strikes it."""
    x, y = 0.32, d / 2
    p.add(block((x - 0.022, x + 0.022), (y, y + 0.007), (h - 0.060, h - 0.006), "brass", bevel=0.002, edges="back", hide="front", name="bell_foot"))
    if p.near:
        p.add(screws([(x - 0.012, y + 0.007, h - 0.016), (x + 0.012, y + 0.007, h - 0.016)], "back", 0.004, "steel"))
    m = p.moving("bell", (x, y + 0.007, h - 0.036), (1, 0, 0), (-14, 14))
    path = [(y + 0.006, h - 0.048), (y + 0.030, h - 0.040), (y + 0.062, h - 0.034), (y + 0.088, h - 0.046), (y + 0.098, h - 0.070)]
    path = path if p.near else [path[0], path[2], path[4]]
    line = [(x, a, b) for a, b in path]
    strip = surface([[(x - 0.009, a, b) for a, b in path], [(x + 0.009, a, b) for a, b in path]], "steel", back="same", thick=0.0022, name="spring")
    m.add(strip)
    m.add(bell((x, line[-1][1], line[-1][2] - 0.005), 0.030))
    p.socket("bell", (x, line[-1][1], line[-1][2] - 0.03), 180)


def _sign(p, x, y, bar):
    """The same word to the street and to the shop. OPEN at rest; the parts `words` and `words_behind` at SUNK say CLOSED.

    Each of them has a word on one side of the board, and the other word under the enamel of the other side: sliding through
    the board swaps them, in the middle of the half turn, when nobody sees a face.
    """
    top = bar - 0.013
    hang = (x, y + 0.028, top + 0.004)
    door = p.moving("door")
    if p.near:
        door.add(tube(bend([(x, y + 0.008, top + 0.012), (x, y + 0.028, top + 0.012), (x, y + 0.030, top - 0.004), (x, y + 0.020, top - 0.002)], 0.006, 2), 0.0018, 5,
                      "brass", name="hook"))
    s = p.moving("sign", hang, (0, 0, 1), (0, 180), parent="door")
    w, h, t = 0.30, 0.145, 0.008
    zc = top - 0.075 - h / 2
    y0, y1 = hang[1] - t / 2, hang[1] + t / 2
    s.add(prism(rect((x - w / 2, x + w / 2), (zc - h / 2, zc + h / 2), 0.022, 3), (y0, y1), "y", "enamel_milk", bevel=0.0022, grain="x",
                end_tags=("back", "front"), name="sign"))
    word = lambda text, ink, height: [letters(text, 0, zc, -t / 2, height, ink, fine=0.018)] + (
        [line_frame((-w / 2 + 0.009, w / 2 - 0.009), (zc - h / 2 + 0.009, zc + h / 2 - 0.009), -t / 2, 0.0026, ink, 0.015)] if p.near else [])
    for name, way in (("words", 1), ("words_behind", -1)):
        m = p.moving(name, (x, hang[1], zc), (0, way, 0), (0, SUNK), kind="slide", parent="sign", shades=False)
        m.add([q.turn("z", 0 if way == 1 else 180).at(x, hang[1], 0) for q in word("OPEN", "enamel_bottle", 0.062)])
        m.add([q.turn("z", 180 if way == 1 else 0).at(x, hang[1] - way * SUNK, 0) for q in word("CLOSED", "enamel_tomato", 0.045)])
    if p.near:
        for q in (-1, 1):
            s.add(tube([(x + q * w * 0.36, hang[1], zc + h / 2 - 0.004), (x, hang[1], hang[2])], 0.0016, 4, "wool", caps=False, name="cord"))
    p.socket("sign", (x, hang[1], zc), 180)
