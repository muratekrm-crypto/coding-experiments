"""A station clock over the door to the back. It hangs on a wall: the model starts at its lower edge, its back lies on the wall."""
from furniture.common import *
from kit import *

CASE = 1                                       # colour slot
DEEP = 0.092


@piece("wall_clock", group="furniture", spec="furniture/comfort:wall_clock", size=(0.40, 0.40, DEEP), tris=(2600, 460), stands="hung", loops=0.2)
def wall_clock(p):
    """Moving parts `hour`, `minute` and `second` turn clockwise, seen from the front, by the angle given; at 0 they point to twelve.
    The maker is Sanderling, who is known for tills. It was always right, says Dot, except in the winter of the long ice."""
    f = p.near
    back, r = p.d.wall, 0.200
    y0, face, z = back - DEEP, back - DEEP + 0.034, r

    def turned(profile, segs, mat, slot=0, **kw):
        """A profile (radius, metres in front of the wall) turned about the middle of the clock."""
        return shell(profile, segs, mat, slot, **kw).turn("x", 90).at(0, back, z)
    segs = 40
    # the case: a deep drum with a rolled bezel
    case = [(0.150, 0.0), (0.158, 0.004), (0.172, 0.030), (0.186, 0.044), (0.196, 0.050), (r, 0.058), (r, 0.070), (0.196, 0.078), (0.186, 0.0815), (0.176, 0.079), (0.172, 0.072)] if f else \
        [(0.150, 0.0), (0.172, 0.030), (r, 0.056), (r, 0.074), (0.180, 0.082), (0.172, 0.072)]
    p.add(turned(case, segs, "enamel_milk", CASE, ranks=[0] * (len(case) - 1), far_segs=20, name="case"))
    p.add(turned([(0.1722, 0.0725), (0.1690, 0.0745), (0.1665, 0.0720), (0.1665, DEEP - 0.034 - 0.0004)] if f else [(0.1722, 0.0725), (0.166, DEEP - 0.034)], segs, "brass", far_segs=20, name="bezel"))
    p.add(turned([(0.0, DEEP - 0.034), (0.1670, DEEP - 0.034)], segs, "enamel_paper", far_segs=20, name="face").flip())
    # numbers and minutes, painted
    ink, e = "enamel_ink", face - 0.0005

    def at(a, d):
        return d * math.sin(math.radians(a)), z + d * math.cos(math.radians(a))
    if f:
        for k in range(12):
            u, v = at(30 * k, 0.118)
            p.add(letters(str(k or 12), u, v, face, 0.0275, ink, face="caprasimo", fine=0.03))
    for k in range(60 if f else 12):
        a, big = 6 * k if f else 30 * k, (k % 5 == 0) or not f
        long, wide = (0.0125, 0.0052) if big else (0.0070, 0.0016)
        q = [(-wide / 2, 0.1535 - long), (wide / 2, 0.1535 - long), (wide / 2, 0.1535), (-wide / 2, 0.1535)] if f else [(-0.008, 0.106), (0.008, 0.106), (0.008, 0.150), (-0.008, 0.150)]
        c, s = math.cos(math.radians(a)), math.sin(math.radians(a))
        p.add(decal([(u * c + v * s, e, z - u * s + v * c) for u, v in q], "front", ink, name="mark"))
    if f:
        p.add(letters("SANDERLING", 0, z + 0.052, face, 0.0078, ink, face="grotesk", fine=0.06), letters("Ternsea", 0, z - 0.056, face, 0.0062, "enamel_tomato", face="caprasimo", fine=0.08))
        # the hole for the key, with a worn rim: every Monday for thirty years
        p.add(turned([(0, DEEP - 0.0336), (0.0078, DEEP - 0.0336), (0.0062, DEEP - 0.0326), (0.0048, DEEP - 0.0333), (0, DEEP - 0.0332)], 10, "brass", mats=[None, None, None, None], name="keyhole").at(0.042, 0, -0.030),
              decal([(0.0385, face - 0.0012, z - 0.0325), (0.0455, face - 0.0012, z - 0.0325), (0.0455, face - 0.0012, z - 0.0275), (0.0385, face - 0.0012, z - 0.0275)], "front", ink, dim=0.3, name="keyhole"))

    # hands. Turned about the axis that looks into the wall, so that more is later
    def hand(name, points, y, mat, thick=0.0016):
        m = p.moving(name, pivot=(0, y, z), axis=(0, 1, 0), limits=(0, 360), shades=False)
        tail = [(-u, v) for u, v in reversed(points) if u > 0]
        m.add(prism([(u, z + v) for u, v in points] + [(u, z + v) for u, v in tail], (y - thick / 2, y + thick / 2), "y", mat, name=name))
        return m
    hand("hour", [(0.0050, -0.030), (0.0072, 0.0), (0.0085, 0.050), (0.0140, 0.062), (0.0, 0.090)] if f else [(0.0072, -0.030), (0.0110, 0.058), (0.0, 0.090)], face - 0.0065, ink)
    hand("minute", [(0.0038, -0.036), (0.0056, 0.0), (0.0052, 0.118), (0.0, 0.146)] if f else [(0.0056, -0.036), (0.0056, 0.118), (0.0, 0.146)], face - 0.0105, ink)
    s = hand("second", [(0.0060, -0.052), (0.0060, -0.030), (0.0011, -0.026), (0.0009, 0.140)] if f else [(0.0040, -0.050), (0.0010, 0.140)], face - 0.0140, "enamel_tomato", 0.0010)
    s.add(turned([(0.0085, DEEP - 0.021), (0.0085, DEEP - 0.0180), (0.0060, DEEP - 0.0165), (0, DEEP - 0.0160)] if f else [(0.0085, DEEP - 0.021), (0, DEEP - 0.0160)], 12, "brass", far_segs=6, name="cap"))
    p.add(turned([(0.0045, DEEP - 0.0345), (0.0045, DEEP - 0.0215)], 8, "brass", far_segs=4, name="axle"))
    # domed glass
    g = [(0.1675, 0.0735), (0.150, 0.0795), (0.110, 0.0870), (0.060, 0.0910), (0.0, DEEP)] if f else [(0.1675, 0.0735), (0.100, 0.0885), (0.0, DEEP)]
    p.add(turned(g, segs, "glass_clear", far_segs=14, name="glass").paint(flags=GLASS))
    p.extra["pose"] = {"hour": 305, "minute": 50, "second": 125}
    p.colours({"case": "bottle"})
    p.closeup(at=(-0.06, back - DEEP, z + 0.05), distance=0.55, yaw=-24, pitch=10)
    p.view("rim", at=(0.17, back - 0.05, z + 0.05), distance=0.42, yaw=48, pitch=14)
