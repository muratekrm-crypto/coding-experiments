from kit import *


@piece("glass_bottle", group="goods", kind="goods", spec="packages:glass_bottle", scale=0.1)
def glass_bottle(p):
    """A bottle filled to the neck: slot 1 is what is inside, slot 2 the cap."""
    R, H, lab = p.w / 2, p.h, p.spec["label"]
    g, a, b = R - 0.0007, lab["from"], lab["to"]
    if p.near:
        n = 14                                         # two columns at the back stay free of paper
        level = H * 0.80
        body = lathe([(0, 0), (g * 0.84, 0, ((0, -1), (0.45, -0.89))), (g, 0.011, (1, 0)), (g, a, (1, 0)), (g, b, (1, 0.02)),
                      (g * 0.90, H * 0.585, (0.90, 0.43)), (g * 0.47, H * 0.71, (0.86, 0.51)), (g * 0.365, level, (1, 0.06))],
                     n, "glass_clear", slot=1, ranks=[1, 0, 1, 1, 1, 1, 1], tags=["base", "foot", "low", "wall", "shoulder", "shoulder", "neck"],
                     name="filled")
        body.sheet = True
        body.f = [f for f in body.f if f.tag != "wall" or sum(body.v[i][1] for i in f.i) / 4 > g * 0.8]
        paper = label_area(lathe([(R, a), (R, b)], n - 2, "label_paper", start=90 + 360 / n, arc=360 * (n - 2) / n, name="paper"), p.spec)
        neck = lathe([(g * 0.365, level, (1, 0.05)), (g * 0.33, H * 0.915, (1, 0))], n, "glass_clear", name="glass").paint(flags=GLASS)
        top = lathe([(g * 0.35, level - 0.0005), (0, level - 0.0005)], n // 2, "glass_clear", slot=1, name="surface")
        neck.sheet = top.sheet = True
        c = g * 0.44
        cap = lathe([(c, H * 0.900, (1, -0.3)), (c * 0.94, H, ((0.86, 0.5), (0.2, 0.98))), (0, H)], 14,
                    "enamel_tomato", slot=2, ribs=(0,), ranks=[1, 1], tags=["grip", "top"], name="cap")
        cap.sheet = True
        p.add(body, paper, neck, top, cap)
    else:
        body = lathe([(g, 0), (g, a), (g, b), (g * 0.50, H * 0.70), (g * 0.36, H * 0.90)], 14, "glass_clear", slot=1, far_segs=6,
                     ranks=[1, 1, 1, 1], tags=["foot", "wall", "shoulder", "neck"], name="filled")
        cap = lathe([(g * 0.42, H * 0.90), (g * 0.42, H, "s"), (0, H)], 14, "enamel_tomato", slot=2, far_segs=4, name="cap")
        body.sheet = cap.sheet = True                   # no underside: nobody sees it from afar
        p.add(label_area(body, p.spec, "wall"), cap)
    p.colours({"content": "moss", "cap": "ink"}, "oil")
    p.closeup(at=(0, -R * 0.4, H * 0.72), distance=0.42, yaw=26, pitch=20)
