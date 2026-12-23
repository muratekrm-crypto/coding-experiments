"""Light for work: two tubes under an enamelled trough, on two chains. For the storeroom and for shelves one must be able to read."""
from furniture.common import *
from furniture.light.family import chain, light_socket, rose
from kit import *

REFLECTOR = 1                                  # colour slot


@piece("tube_lamp", group="furniture", spec="furniture/light:tube_lamp", size=(1.40, 0.66, 0.26), tris=(2550, 420), stands="ceiling", loops=0.35)
def tube_lamp(p):
    f = p.near
    half, t = 0.700, 0.0016
    # the trough: bent sheet, painted outside, white inside
    rim, shoulder = 0.056, 0.118
    line = [(-0.130, rim), (-0.122, rim + 0.003), (-0.060, shoulder), (0.060, shoulder), (0.122, rim + 0.003), (0.130, rim)] if f else [(-0.130, rim), (-0.060, shoulder), (0.060, shoulder), (0.130, rim)]
    n = len(line)
    xs = [-half, -0.35, 0, 0.35, half] if f else [-half, half]
    p.add(surface([[(x, y, z) for x in xs] for y, z in line], "enamel_milk", REFLECTOR, name="trough"))
    inner = [(y * 0.985, z - t) for y, z in line]
    p.add(surface([[(x, y, z) for x in xs] for y, z in inner[::-1]], "enamel_oat", flags=LAMP, name="white"))
    for s in (-1, 1):                          # ends, a little inside the rim
        q = [(y * 0.985, z - t * 0.5) for y, z in (line if f else line)]
        p.add(prism(q[::-1] if _turns_left(q) else q, (s * (half - 0.010) - 0.0008, s * (half - 0.010) + 0.0008), "x", "enamel_milk", REFLECTOR, name="end"))
    if f:                                      # the rolled lip along both sides
        for s in (-1, 1):
            p.add(wire([(-half, s * 0.1275, rim + 0.0005), (half, s * 0.1275, rim + 0.0005)], 0.0026, 6, "enamel_milk", REFLECTOR, name="lip"))
    # the spine with the works in it
    p.add(block((-0.560, 0.560), (-0.034, 0.034), (shoulder - 0.0005, shoulder + 0.036), "enamel_milk", 0, 0.006, ["top-front", "top-back", "top-left", "top-right"], hide="bottom", name="spine"))
    # two tubes. One was bought later, from somebody else: its white is another white
    z = 0.080
    for y, mat in ((-0.050, "lamp_glass"), (0.050, "screen")):
        p.add(shell([(0.0155, -0.590), (0.0155, 0.590)], 12, mat, axis="x", at=(0, y, z), far_segs=5, name="tube").paint(flags=LAMP))
        for s in (-1, 1):
            if f:
                p.add(shell([(0.0155, 0.588), (0.0170, 0.590), (0.0170, 0.608), (0.0140, 0.611), (0, 0.611)], 10, "steel", ranks=[1, 1, 0, 1], name="cap").turn("y", 90 * s).at(0, y, z))
                p.add(block((-0.011, 0.011), (-0.017, 0.017), (z - 0.021, z + 0.026), "plastic_milk", 0, 0.004, ["front-bottom", "back-bottom"], name="holder").at(s * 0.622, y, 0))
            else:
                p.add(block((-0.022, 0.022), (-0.016, 0.016), (z - 0.018, z + 0.026), "plastic_milk", name="holder").at(s * 0.612, y, 0))
    if f:
        p.add(shell([(0, 0.0), (0.0095, 0.0), (0.0095, 0.024)], 8, "plastic_milk", ranks=[1, 1], name="starter").at(0.500, 0, shoulder - 0.026))
        p.add(screws([(x, -0.0345, shoulder + 0.018) for x in (-0.40, 0.40)], "front", 0.0042, "steel"))
        for x in (-0.18, -0.15, -0.12, -0.09):  # it hums, and gets warm
            p.add(decal([(x - 0.009, -0.0345, shoulder + 0.012), (x + 0.009, -0.0345, shoulder + 0.012), (x + 0.009, -0.0345, shoulder + 0.0165), (x - 0.009, -0.0345, shoulder + 0.0165)], "front", "enamel_ink", dim=0.3, name="vent"))
        p.add(nameplate("DOTTEREL", (0.17, -0.034, shoulder + 0.018), 0.085, 0.021, "enamel_teal", "enamel_milk", screws_mat=None, thick=0.001, text_height=0.0095, fine=0.05, border=False))
    # chains, roses, and the cable that climbs along one of them
    hang = 0.42
    for s in (-1, 1):
        p.add(rose(p.h, (s * hang, 0), 0.040), chain((s * hang, 0, shoulder + 0.058), (s * hang, 0, p.h - 0.050), 0.044, 0.0016))
        if f:
            p.add(wire([(s * hang - 0.012, 0, shoulder + 0.034), (s * hang - 0.010, 0, shoulder + 0.056), (s * hang, 0, shoulder + 0.064), (s * hang + 0.010, 0, shoulder + 0.056), (s * hang + 0.012, 0, shoulder + 0.034)], 0.0022, 5, "brass", name="eye"))
    a, b = shoulder + 0.034, p.h - 0.030
    m = 12 if f else 2
    p.add(wire([(hang + 0.045 * (1 - k / m) + (0.007 * math.sin(k * 1.1) if f else 0), 0.006, a + (b - a) * k / m) for k in range(m + 1)], 0.0033, 6, "fabric_oat", far_sides=3, name="cable"))
    # the cord. Its knob is lost; a cork does just as well
    x, y = -0.470, -0.060
    p.add(wire([(x, y, 0.028), (x, y, shoulder - 0.022)], 0.0011, 3, "wool", name="cord"))
    if f:
        p.add(shell([(0, 0), (0.0088, 0), (0.0100, 0.0015), (0.0108, 0.028), (0.0098, 0.030), (0, 0.030)], 10, "card", at=(x, y, 0), ranks=[1, 0, 1, 0, 1], name="cork"))
    else:
        p.add(shell([(0, 0), (0.0104, 0), (0.0104, 0.030)], 8, "card", at=(x, y, 0), far_segs=4, name="cork"))
    light_socket(p)
    p.colours({"reflector": "bottle"})
    p.closeup(at=(-0.45, 0, 0.08), distance=0.9, yaw=-30, pitch=-24)
    p.view("chain", at=(0.42, 0, 0.18), distance=0.8, yaw=28, pitch=14)


def _turns_left(q):
    return sum(q[k - 1][0] * q[k][1] - q[k][0] * q[k - 1][1] for k in range(len(q))) < 0
