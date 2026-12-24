from kit import *


@piece("small_jar", group="goods", kind="goods", spec="packages:small_jar", scale=0.1)
def small_jar(p):
    """Jam behind glass: slot 1 is what is inside, slot 2 the lid.

    The filled part is one closed surface with the gloss of glass; real glass is only the empty bit under the lid.
    """
    R, H, lab = p.w / 2, p.h, p.spec["label"]
    g, a, b = R - 0.0006, lab["from"], lab["to"]
    lid, full = H * 0.825, b + (H * 0.84 - b) * 0.55
    if p.near:
        n = 14                                         # one column at the back stays free of paper
        start = 90 + 180 / n
        jar = lathe([(0, 0), (g * 0.80, 0, ((0, -1), (0.35, -0.94))), (g, a, ((1, 0), (1, 0))), (g, b, (1, 0)),
                     (g * 0.965, full, (0.80, 0.60)), ], n, "glass_clear", slot=1, start=start, ranks=[1, 0, 1, 1],
                    tags=["base", "foot", "wall", "shoulder"], name="filled")
        jar.sheet = True
        paper = label_area(lathe([(R, a), (R, b)], n - 1, "label_paper", start=start, arc=360 * (n - 1) / n, name="paper"), p.spec)
        jam = lathe([(g * 0.95, full - 0.0008), (0, full - 0.0008)], n, "glass_clear", slot=1, start=start, name="surface")
        jam.sheet = True
        neck = lathe([(g * 0.965, full, (0.80, 0.60)), (g * 0.83, lid + 0.002, (0.45, 0.9))], n, "glass_clear", start=start, name="glass")
        neck = neck.paint(flags=GLASS)
        neck.sheet = True
        r = R * 0.925
        cap = lathe([(r * 0.965, lid - 0.001, (0.5, -0.85)), (r, lid + 0.0022, ((1, 0.1), (1, 0))), (r * 0.985, H - 0.0038, ((1, 0), (0.95, 0.3))),
                     (r * 0.90, H, ((0.25, 0.97), (0, 1))), (0, H)], 16, "enamel_tomato", slot=2, ribs=(1,),
                    ranks=[0, 1, 0, 1], tags=["bead", "grip", "edge", "top"], name="lid")
        cap.sheet = True
        # the free column shows what is inside
        jar.f = [f for f in jar.f if not (f.tag == "wall" and sum(jar.v[i][1] for i in f.i) / 4 < g * 0.93)]
        p.add(jar, paper, jam, neck, cap)
    else:
        jar = lathe([(g, 0), (g, a), (g, b), (g * 0.86, lid)], 14, "glass_clear", slot=1, far_segs=7, ranks=[1, 1, 0],
                    tags=["foot", "wall", "shoulder"], name="filled")
        jar.sheet = True                               # no underside: nobody sees it from afar
        cap = lathe([(R * 0.92, lid), (R * 0.90, H, "s"), (0, H)], 14, "enamel_tomato", slot=2, far_segs=8, tags=["side", "top"], name="lid")
        cap.sheet = True
        # Eight corners, and paid for by its side at the back, which nobody sees from afar either
        cap.f = [q for q in cap.f if not (q.tag == "side" and sum(cap.v[i][1] for i in q.i) / len(q.i) > R * 0.6)]
        p.add(label_area(jar, p.spec, "wall"), cap)
    p.colours({"content": "plum", "lid": "mustard"}, "jam")
    p.closeup(at=(0, -R * 0.4, H * 0.80), distance=0.24, yaw=26, pitch=24)
