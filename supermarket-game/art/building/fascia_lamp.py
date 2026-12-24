"""The lamp over the name of the shop: a small enamel bowl on a swan's neck, turned back to the wall so that it lights the letters."""
from furniture.common import *
from kit import *

SHADE = 1                                      # colour slot


@piece("fascia_lamp", group="building", size=(0.236, 0.441, 0.587), tris=(1300, 380), stands="hung", loops=0.3)
def fascia_lamp(p):
    f, back = p.near, p.d.wall
    r = 0.118
    # a plate on the wall, and the neck: up, out and down again
    p.add(shell([(0.0, 0.030), (0.020, 0.030), (0.034, 0.020), (0.044, 0.006), (0.044, 0.0)], 14, "iron_old", far_segs=6, name="plate").turn("x", 90).at(0, back, 0.250))
    line = [(0, back - 0.012, 0.250), (0, back - 0.080, 0.258), (0, back - 0.180, 0.330), (0, back - 0.300, 0.430), (0, back - 0.420, 0.460), (0, back - 0.500, 0.415), (0, back - 0.515, 0.310), (0, back - 0.494, 0.180)]
    line, _ = spline(line, [1] * len(line), 2 if f else 1)
    p.add(tube(line, 0.0095, 8 if f else 5, "iron_old", caps=False, name="neck"))
    # the bowl leans back a little; the bulb looks out below its rim, so that one sees from the street that it burns
    bowl = [(r - 0.004, 0.0), (r, 0.004), (r - 0.004, 0.010), (r * 0.90, 0.034), (r * 0.66, 0.066), (r * 0.36, 0.088), (0.030, 0.098), (0.027, 0.128), (0.016, 0.134), (0.0, 0.134)] if f else [(r, 0.0), (r * 0.90, 0.034), (r * 0.66, 0.066), (0.030, 0.098), (0.027, 0.130), (0.0, 0.134)]
    parts = [shell(bowl, 20, "enamel_milk", SHADE, far_segs=10, name="shade"),
             shell([(0.026, 0.094), (r * 0.64, 0.062), (r * 0.88, 0.032), (r - 0.004, 0.0)] if f else [(0.026, 0.094), (r, 0.0)], 20, "enamel_paper", far_segs=10, name="inside").paint(flags=LAMP),
             shell([(0, -0.056), (0.026, -0.047), (0.038, -0.022), (0.034, 0.012), (0.018, 0.050), (0.014, 0.092)] if f else [(0, -0.056), (0.038, -0.018), (0.014, 0.090)], 12, "lamp_glass", far_segs=6, name="bulb").paint(flags=LAMP)]
    p.add([q.turn("x", 14).at(0, back - 0.468, 0.080) for q in parts])
    p.socket("light", (0, back - 0.470, 0.090), 180, -40)
    p.colours({"shade": "bottle"})
    p.closeup(at=(0, back - 0.46, 0.16), distance=0.8, yaw=-40, pitch=-14)
