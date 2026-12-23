"""A bench with cast ends, as they stand along every promenade, one size smaller. `seat_1` and `seat_2` are where two people sit."""
from furniture.common import *
from kit import *

SLATS, IRON = 1, 2                             # colour slots
CAST = "enamel_milk"


@piece("bench", group="furniture", spec="furniture/comfort:bench", tris=(4200, 600), loops=0.2)
def bench(p):
    """It came from the harbour when the promenade got new ones. One slat is from another bench, and somebody has screwed a plate to the back."""
    f = p.near
    half = p.w / 2
    at, t = half - 0.095, 0.015                # the cast ends: where, half as thick as this
    for s in (-1, 1):
        x = (s * at - t, s * at + t)
        parts = [
            casting([(-0.228, 0.012), (-0.205, 0.120), (-0.178, 0.260), (-0.196, 0.400), (-0.214, 0.520), (-0.196, 0.618), (-0.150, 0.640)], [0.040, 0.026, 0.030, 0.028, 0.026, 0.030, 0.034], x, "x", CAST, IRON, name="leg"),
            casting([(-0.166, 0.638), (-0.060, 0.632), (0.050, 0.640), (0.142, 0.655)], [0.034, 0.032, 0.026, 0.022], x, "x", CAST, IRON, name="arm"),
            casting([(0.226, 0.012), (0.176, 0.140), (0.118, 0.300), (0.110, 0.440), (0.142, 0.640), (0.203, 0.846)], [0.040, 0.026, 0.032, 0.030, 0.028, 0.022], x, "x", CAST, IRON, name="post"),
            casting([(-0.190, 0.402), (-0.090, 0.384), (0.020, 0.372), (0.112, 0.376)], [0.026, 0.024, 0.024, 0.028], (s * at - t * 0.7, s * at + t * 0.7), "x", CAST, IRON, name="rail"),
        ]
        # two scrolls between rail and arm, and a brace below
        for line, wide in (([(-0.170, 0.430), (-0.120, 0.520), (-0.050, 0.540), (-0.020, 0.490), (-0.060, 0.455), (-0.092, 0.482)], [0.014, 0.013, 0.013, 0.012, 0.011, 0.010]),
                           ([(0.110, 0.590), (0.055, 0.585), (0.012, 0.560), (0.020, 0.516), (0.058, 0.520), (0.052, 0.548)], [0.014, 0.013, 0.013, 0.012, 0.011, 0.010])):
            if f:
                parts.append(casting(line, wide, (s * at - 0.007, s * at + 0.007), "x", CAST, IRON, bevel=0, name="scroll"))
            else:
                parts += [strip([(s * at, y, z) for y, z in line], wide, (w, 0, 0), CAST, IRON, name="scroll") for w in (-1, 1)]
        parts.append(casting([(-0.180, 0.200), (-0.030, 0.262), (0.140, 0.225)], [0.018, 0.016, 0.018], (s * at - 0.008, s * at + 0.008), "x", CAST, IRON, bevel=0, name="brace"))
        p.add(parts)
        for y in (-0.228, 0.226):
            p.add(block((s * at - 0.024, s * at + 0.024), (y - 0.022, y + 0.022), (0, 0.012), CAST, IRON, 0.003 if f else 0, ["top"] if f else None, hide="bottom", name="shoe"))
    # slats: five to sit on, three to lean on
    seat = [(-0.192, 0.4245, 14), (-0.128, 0.4110, 7), (-0.064, 0.4015, 5), (0.000, 0.3955, 3), (0.064, 0.3935, -2)]
    back = [(0.1050, 0.500, 83), (0.1240, 0.625, 80.5), (0.1675, 0.768, 73.5)]
    wide, thick = 0.056, 0.022
    for k, (y, z, a) in enumerate(seat + back):
        b = wide if k < 5 else (0.062, 0.062, 0.100)[k - 5]
        other = k == 3
        m, slot = ("wood_pine", 0) if other else ("wood_oak", SLATS)
        q = block((-half, half), (-b / 2, b / 2), (0, thick), m, slot, 0.005 if f else 0, ["top-front", "top-back", "top-left", "top-right", "front-left", "front-right", "back-left", "back-right"] if f else None, grain="x", name=f"slat_{k}")
        parts = [q]
        if f:
            parts += screws([(s * at, u, thick) for s in (-1, 1) for u in ((0,) if b < 0.08 else (-0.025, 0.025))], "top", 0.0070, "brass" if k > 4 else "steel")
        # the angle: 0 lies flat, 90 stands and looks to the front
        p.add([e.turn("x", -a if k < 5 else a).at(0, y, z) for e in parts if e])
    p.add(casting([(-0.196, 0.4120), (-0.090, 0.3920), (0.020, 0.3825), (0.090, 0.3850)], [0.010] * 4, (-0.016, 0.016), "x", CAST, IRON, bevel=0, name="strap"))
    if f:
        plate_ = nameplate("FOR EVERYBODY WHO ONLY CAME FOR ONE THING", (0, 0, 0), 0.290, 0.030, "brass", "enamel_ink", screws_mat="steel", thick=0.0012, text_height=0.0080, text_width=0.250, face="grotesk", fine=0.09, border=False)
        a = 90 - 73.5
        p.add([q.turn("x", -a).at(0, 0.1675 - thick * math.cos(math.radians(a)) - 0.0002, 0.768 + thick * math.sin(math.radians(a))) for q in plate_ if q])
    for k, x in enumerate((-0.36, 0.36)):
        p.socket(f"seat_{k + 1}", (x, -0.060, 0.432))
    p.colours({"slats": "oak", "iron": "bottle"})
    p.closeup(at=(-half + 0.10, -0.10, 0.50), distance=1.15, yaw=-46, pitch=12)
    p.view("plate", at=(0, 0.14, 0.77), distance=0.55, yaw=-12, pitch=14)
