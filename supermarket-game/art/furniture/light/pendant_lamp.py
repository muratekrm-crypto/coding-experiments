"""The lamp over the shop: a deep enamel dome on a cloth-covered cable. Its piece reaches from the ceiling down to the rim."""
from furniture.common import *
from furniture.light.family import light_socket, rose
from kit import *

SHADE = 1                                      # colour slot


@piece("pendant_lamp", group="furniture", spec="furniture/light:pendant_lamp", tris=(2100, 420), stands="ceiling", loops=0.5)
def pendant_lamp(p):
    r = p.w / 2
    p.add(rose(p.h))
    # the dome: a rolled rim, a deep bell, a step, a neck
    if p.near:
        out = [(r - 0.006, 0.0005), (r - 0.0008, 0.0020), (r, 0.0070), (r - 0.0045, 0.0120), (r - 0.0095, 0.0130), (0.226, 0.046), (0.196, 0.094), (0.150, 0.138), (0.100, 0.166), (0.074, 0.176),
               (0.072, 0.190), (0.062, 0.198), (0.046, 0.202), (0.043, 0.240), (0.036, 0.247), (0.017, 0.250)]
        ranks = [0, 0, 0, 1, 0, 0, 0, 0, 1, 1, 0, 1, 1, 0, 1]
    else:
        out, ranks = [(r, 0.0005), (r, 0.0120), (0.196, 0.094), (0.100, 0.166), (0.045, 0.202), (0.040, 0.246), (0.012, 0.250)], None
    p.add(shell(out, 28, "enamel_milk", SHADE, ranks=ranks, name="shade"))
    # inside: the bulb, a white mirror round it, and the skirt. All of it shines when the lamp is on, the further out the less
    p.add(shell([(0.022, 0.196), (0.085, 0.158), (0.128, 0.126)] if p.near else [(0.022, 0.196), (0.128, 0.126)], 28, "enamel_paper", name="mirror").paint(flags=LAMP))
    p.add(shell([(0.128, 0.1262), (0.128, 0.1235), (0.150, 0.1235), (0.187, 0.088), (0.217, 0.042), (r - 0.0125, 0.0100), (r - 0.006, 0.0005)] if p.near else [(0.128, 0.126), (0.187, 0.088), (r, 0.0005)], 28, "enamel_oat",
                ranks=[1, 1, 0, 0, 0, 0] if p.near else None, name="skirt").paint(flags=LAMP))
    p.add(shell([(0, 0.038), (0.022, 0.041), (0.043, 0.053), (0.054, 0.076), (0.052, 0.100), (0.038, 0.124), (0.024, 0.140), (0.021, 0.152)] if p.near else [(0, 0.038), (0.050, 0.062), (0.050, 0.104), (0.021, 0.152)],
                18, "lamp_glass", name="bulb").paint(flags=LAMP))
    if p.near:
        p.add(shell([(0.0285, 0.148), (0.0285, 0.180), (0.036, 0.188)], 16, "ceramic", ranks=[1, 0], name="holder"),
              shell([(0.0290, 0.1475), (0.0205, 0.1475)], 16, "ceramic", name="holder_lip").flip())
        p.add(shell([(0.020, 0.2485), (0.021, 0.2530), (0.0175, 0.2570), (0.0100, 0.2600), (0.0090, 0.2690), (0.0055, 0.2720), (0.0, 0.2720)], 14, "brass", ranks=[0, 0, 0, 1, 0, 1], name="cap"))
        for k in range(6):                     # slots for the heat
            q = decal([(-0.0045, -0.0451, 0.212), (0.0045, -0.0451, 0.212), (0.0045, -0.0436, 0.232), (-0.0045, -0.0436, 0.232)], "front", "enamel_ink", dim=0.3, name="vent")
            p.add(q.turn("z", 60 * k + 12))
        # where the ladder once swung against the rim, the enamel is off down to the iron
        # a line of milk white, drawn by a steady hand
        p.add(shell([(0.2349, 0.0318), (0.2309, 0.0392)], 28, "enamel_paper", name="line"))
        a = math.radians(38)
        for u, w, d in ((0.0, 0.017, 0.0085), (0.030, 0.007, 0.005)):
            b = a + u / r
            at = lambda s, h: ((r + 0.0006 - 0.0045 * h / 0.0085) * math.sin(b + s / r), -(r + 0.0006 - 0.0045 * h / 0.0085) * math.cos(b + s / r), 0.0055 + h)
            p.add(decal([at(-w * 0.5, 0.001), at(w * 0.1, -0.001), at(w * 0.5, d * 0.3), at(w * 0.25, d * 0.8), at(-w * 0.15, d), at(-w * 0.45, d * 0.6)], (math.sin(b), -math.cos(b), 0.45), "steel_dark", name="chip"))
    z0, z1 = 0.266, p.h - 0.040
    p.add(tube([(0, 0, z0), (0, 0, z1)], 0.0042, 8 if p.near else 4, "fabric_oat", caps=False, name="cable"))
    light_socket(p)
    p.colours({"shade": "tomato"})
    p.closeup(at=(0, 0, 0.13), distance=1.15, yaw=-25, pitch=-24)
