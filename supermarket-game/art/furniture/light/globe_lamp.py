"""The lamp for corners: a ball of milk glass on a brass rod. Softer than the dome, and it shines on the ceiling too."""
from furniture.common import *
from furniture.light.family import light_socket, rose
from kit import *

FITTING = 1                                    # colour slot


@piece("globe_lamp", group="furniture", spec="furniture/light:globe_lamp", size=(0.30, 0.90, 0.30), tris=(2300, 420), stands="ceiling", loops=0.5)
def globe_lamp(p):
    f, r = p.near, 0.150
    neck = 0.056
    p.add(rose(p.h, r=0.056, mat="enamel_milk"))
    # the glass: a ball, a little flat below, with a collar where three screws hold it
    n = 16 if f else 8
    top = math.degrees(math.asin(neck / r))
    ball_ = [(r * math.sin(math.radians(a)), r - r * math.cos(math.radians(a)) + 0.0025 * (1 + math.cos(math.radians(2 * a))) * (a < 90)) for a in [(180 - top) * k / n for k in range(n + 1)]]
    ball_[0] = (0.0, 0.0)
    collar = [(neck + 0.0015, 0.2935), (neck + 0.0035, 0.2985)] if f else []
    # the bulb sits in the middle: towards the collar the glass shines less
    mats = ["lamp_glass"] * (n - n // 4) + ["plastic_cream"] * (n // 4 - 1) + ["enamel_oat"] + ["enamel_oat"] * len(collar)
    p.add(shell(ball_ + collar, 32, "lamp_glass", mats=mats, far_segs=16, name="globe").paint(flags=LAMP))
    # what the lamp has collected in its years: a moth and two flies, seen as shadows
    if f:
        def shadow(points, a, b, turn, size, mat="card", up=0.0030):
            """A flat shape laid on the ball at a degrees from below, b round."""
            c, s = math.cos(math.radians(turn)), math.sin(math.radians(turn))
            out = []
            for u, v in points:
                u, v = (u * c - v * s) * size, (u * s + v * c) * size
                k = math.radians(a) + v / r
                w = math.radians(b) + u / (r * math.sin(max(0.1, k)))
                q = r + up
                out.append((q * math.sin(k) * math.cos(w), q * math.sin(k) * math.sin(w), r - q * math.cos(k) + 0.0036))
            k, w = math.radians(a), math.radians(b)
            return decal(out, (math.sin(k) * math.cos(w), math.sin(k) * math.sin(w), -math.cos(k)), mat, flags=LAMP, name="shadow")
        moth = [(0.05, -0.44), (0.12, -0.30), (0.55, -0.52), (0.86, -0.40), (0.80, -0.08), (0.50, 0.18), (0.42, 0.42), (0.18, 0.40), (0.05, 0.20), (0, 0.40)]
        moth += [(-u, v) for u, v in moth[-2::-1]]
        fly = [(0.5, 0), (0.3, 0.32), (-0.35, 0.30), (-0.5, 0), (-0.35, -0.30), (0.3, -0.32)]
        p.add(shadow(moth[::-1], 27, 262, 35, 0.0230, "enamel_oat", 0.0026), shadow(moth[::-1], 27, 262, 35, 0.0165), shadow(fly[::-1], 15, 320, 80, 0.0075), shadow(fly[::-1], 38, 292, 20, 0.0065))
    # the gallery: a painted cup over the collar, a brass nut, the rod with a bead in its middle
    if f:
        cup = [(neck + 0.0060, 0.2885), (neck + 0.0085, 0.2895), (neck + 0.0085, 0.3120), (neck + 0.0060, 0.3150), (0.046, 0.3230), (0.033, 0.3400), (0.0230, 0.3480), (0.0225, 0.3580), (0.016, 0.3620), (0, 0.3625)]
        p.add(shell(cup, 24, "enamel_milk", FITTING, ranks=[0, 1, 0, 1, 1, 0, 1, 0, 1], name="cup"),
              shell([(neck + 0.0085, 0.3010), (neck + 0.0098, 0.3035), (neck + 0.0085, 0.3060)], 24, "brass", ranks=[0, 0], name="band"),
              shell([(neck + 0.0060, 0.2885), (neck + 0.0028, 0.2990)], 24, "enamel_milk", FITTING, name="cup_inside").flip())
        for k in range(3):
            q = [screw((0, -neck - 0.0185, 0.2935), "front", 0.0062, "brass"), wire([(0, -neck - 0.0075, 0.2935), (0, -neck - 0.0190, 0.2935)], 0.0024, 5, "brass", name="thumb")]
            p.add([s.turn("z", 120 * k + 20) for s in q if s])
        p.add(shell([(0.0125, 0.3620), (0.0140, 0.3660), (0.0125, 0.3720), (0.0066, 0.3770), (0.0062, 0.386)], 12, "brass", ranks=[0, 0, 0, 0], name="nut"))
        z = 0.605
        p.add(shell([(0.0062, z - 0.022), (0.0088, z - 0.018), (0.0074, z - 0.013), (0.0128, z), (0.0074, z + 0.013), (0.0088, z + 0.018), (0.0062, z + 0.022)], 12, "brass", ranks=[0] * 6, name="bead"))
    else:
        p.add(shell([(neck + 0.0085, 0.2885), (neck + 0.0085, 0.3130), (0.033, 0.3400), (0.0140, 0.3620)], 24, "enamel_milk", FITTING, far_segs=8, name="cup"))
    p.add(wire([(0, 0, 0.350), (0, 0, p.h - 0.032)], 0.0062, 10, "brass", name="rod"))
    light_socket(p)
    p.colours({"fitting": "mustard"})
    p.closeup(at=(0, 0, 0.24), distance=0.9, yaw=-25, pitch=-18)
    p.view("moth", at=(0, -0.02, 0.02), distance=0.5, yaw=0, pitch=-52)
