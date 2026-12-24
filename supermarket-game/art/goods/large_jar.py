"""Jars of a pound. Jam wears a cloth over its lid, tied with string; `large_jar_lid` has a plain screw lid."""
import math

from kit import *


def _front(part, *tags):
    """Without these at the back: from afar nobody sees that side, and it pays for what one does see."""
    deep = max(y for _, y, _ in part.v) * 0.6
    part.f = [f for f in part.f if not (f.tag in tags and sum(part.v[i][1] for i in f.i) / len(f.i) > deep)]
    return part


def _jar(p, neck_top, is_open=True):
    """Everything below the lid. Slot 1 is what is inside: one closed surface with the gloss of glass on it, which lets light
    through. Real glass is only the empty bit at the neck, which a cloth covers (is_open). Returns height and radius where the lid sits."""
    R, H, lab = p.w / 2, p.h, p.spec["label"]
    g, a, b = R - 0.0007, lab["from"], lab["to"]
    full, lid = b + (0.0120 if is_open else 0.0165), neck_top
    if p.near:
        n = 12
        start = 90 + 180 / n                                       # one column at the back stays free of paper
        jar = lathe([(g * 0.84, 0, ((0.35, -0.94), (0.6, -0.8))), (g * 0.965, a * 0.36, (0.93, -0.36)), (g, a, (1, 0)), (g, b, (1, 0)), (g * 0.90, full, (0.62, 0.78))], n, "jam", slot=1,
                    start=start, ranks=[1, 1, 1, 1], tags=["edge", "foot", "wall", "shoulder"], name="filled")
        # Light gets through where there is little in its way: the foot glows, and what is behind the paper is deep.
        for f in jar.f:
            f.dim = {"edge": 1.0, "foot": 0.72, "shoulder": 0.84}.get(f.tag, 0.6)
        jar.f = [f for f in jar.f if not (f.tag == "wall" and sum(jar.v[i][1] for i in f.i) / 4 < g * 0.93)]
        paper = label_area(lathe([(R, a), (R, b)], n - 1, "label_paper", start=start, arc=360 * (n - 1) / n, name="paper"), p.spec)
        jar.sheet = True
        p.add(jar, paper)
        if not is_open:
            return lid, g * 0.86
        neck = lathe([(g * 0.90, full, (0.62, 0.78)), (g * 0.80, lid + 0.001, (0.8, 0.6))], n, "glass_clear", start=start, name="glass").paint(flags=GLASS)
        top = lathe([(g * 0.88, full - 0.0008), (0, full - 0.0008)], n, "jam", slot=1, start=start, name="surface")
        neck.sheet = top.sheet = True
        p.add(neck, top)
    else:                                                           # no underside: nobody sees it from afar
        jar = lathe([(g, 0), (g, a), (g, b), (g * 0.84, lid)], 14, "jam", slot=1, far_segs=7, ranks=[1, 1, 0], tags=["foot", "wall", "shoulder"], name="filled")
        jar.sheet = True
        p.add(label_area(jar if is_open else _front(jar, "foot", "shoulder"), p.spec, "wall"))
    return lid, g * 0.86


@piece("large_jar", group="goods", kind="goods", spec="packages:large_jar", scale=0.1)
def large_jar(p):
    """Slot 2 is the cloth, with a white hem."""
    H = p.h
    lid, r = _jar(p, p.h * 0.845, is_open=False)
    if p.near:
        n = 12
        tie = lid + 0.0060

        def ring(radius, z, wave, lift=0.0):
            pts = []
            for k in range(n):
                a = 2 * math.pi * (k + 0.5) / n
                s = 1 if k % 2 else -1
                pts.append(((radius + s * wave) * math.cos(a), (radius + s * wave) * math.sin(a), z + s * lift + 0.0012 * math.sin(a * 3 + 1)*(wave > 0.001)))
            return pts
        from goods.sheets import loft
        rings = [ring(r * 1.15, lid - 0.0052, 0.0028, 0.0012), ring(r * 1.13, lid - 0.0022, 0.0022, 0.0010), ring(r * 1.05, tie, 0.0002), ring(r * 1.07, H - 0.0042, 0.0),
                 ring(r * 0.93, H, 0.0)]
        cloth = loft(rings, "cotton", slots=[0, 2, 2, 2], tags=["hem", "skirt", "side", "edge"], ranks=[1, 1, 1, 0], sheet=True, name="cloth")
        lap = [[(x * 0.985, y * 0.985, z) for x, y, z in q] for q in (rings[2], rings[0])]
        inner = loft(lap, "cotton", slot=2, tags=["lining"], sheet=True, name="lining")
        top = decal(rings[-1], "top", "cotton", 2, name="top")
        string = lathe([(r * 1.085, tie - 0.0012, (1, -0.3)), (r * 1.085, tie + 0.0012, (1, 0.3))], n, "card", name="string")
        string.sheet = True
        bow = tube([(0.0010, -r * 1.10, tie), (0.0085, -r * 1.16, tie - 0.0130)], 0.0009, 3, "card", name="end")
        p.add(cloth, inner, top, string, bow)
    else:
        # The white hem is what one still sees of the folds from four metres. The top is one flat face, not a fan.
        cloth = lathe([(r * 1.15, lid - 0.0052), (r * 1.13, lid - 0.0022), (r * 1.02, H, "s")], 14, "cotton", slot=2, far_segs=6, tags=["hem", "skirt"], name="cloth")
        cloth = cloth.paint(slot=0, tag="hem")
        rim = sorted({v for v in cloth.v if v[2] > H - 1e-6}, key=lambda v: math.atan2(v[1], v[0]))
        top = decal(rim, "top", "cotton", 2, name="top")
        cloth.sheet = True
        p.add(_front(cloth, "hem"), top)
    p.colours({"content": "berry", "cloth": "mustard"}, "jam")
    p.closeup(at=(0, -p.w * 0.2, H * 0.84), distance=0.26, yaw=26, pitch=22)


@piece("large_jar_lid", group="goods", kind="goods", spec="packages:large_jar", scale=0.1)
def large_jar_lid(p):
    """Slot 2 is the lid."""
    H = p.h
    lid, r = _jar(p, p.h * 0.865)
    c = r * 1.05
    if p.near:
        cap = lathe([(c * 0.965, lid - 0.001, (0.5, -0.85)), (c, lid + 0.0024, ((1, 0.1), (1, 0))), (c * 0.985, H - 0.0040, ((1, 0), (0.95, 0.3))),
                     (c * 0.90, H, ((0.25, 0.97), (0, 1))), (0, H)], 14, "enamel_tomato", slot=2, ribs=(1,), ranks=[0, 1, 0, 1], tags=["bead", "grip", "edge", "top"], name="lid")
    else:
        cap = lathe([(c, lid), (c * 0.98, H, "s"), (0, H)], 14, "enamel_tomato", slot=2, far_segs=6, name="lid")
    cap.sheet = True
    p.add(cap)
    p.colours({"content": "apricot", "lid": "mustard"}, "marmalade")
    p.closeup(at=(0, -p.w * 0.2, H * 0.84), distance=0.26, yaw=26, pitch=22)
