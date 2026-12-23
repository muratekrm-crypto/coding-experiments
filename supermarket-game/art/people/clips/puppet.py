"""A drawn puppet for judging movement in milliseconds: thick lines sorted by depth, no 3D engine."""
import numpy as np
from PIL import Image, ImageDraw

LIMBS = [('pelvis', 'spine_01', .135), ('spine_01', 'spine_02', .14), ('spine_02', 'spine_03', .145), ('spine_03', 'neck', .13),
         ('neck', 'head', .06), ('upperarm', 'lowerarm', .052), ('lowerarm', 'hand', .042), ('hand', 'fingers_01', .045),
         ('fingers_01', 'fingers_02', .035), ('fingers_02', None, .03), ('thumb', None, .022), ('thigh', 'calf', .078),
         ('calf', 'foot', .056), ('foot', 'ball', .05), ('ball', None, .04)]
END = {'fingers_02': (0, -.05, 0), 'thumb': (0, -.05, .02), 'ball': (0, 0, .06)}
INK = {'l': (216, 98, 66), 'r': (45, 108, 159), '': (140, 106, 80)}


def segments(rig, build, world, pos):
    s = build.scale
    out = []
    for a, b, r in LIMBS:
        for side in ('l', 'r') if a + '_l' in rig.index else ('',):
            n = f'{a}_{side}' if side else a
            i = rig[n]
            p = pos[i]
            if b:
                q = pos[rig[f'{b}_{side}' if side else b]]
            else:
                q = p + world[i] @ (np.array(END[a]) * s[i])
            out.append((p, q, r * (s[i, 0] + s[i, 2]) / 2, INK[side]))
    h = rig['head']
    for d, r, c in (((0, .14, .0), .125, (201, 174, 134)), ((0, .125, .135), .024, (166, 58, 91)),
                    ((.05, .15, .11), .014, (37, 33, 29)), ((-.05, .15, .11), .014, (37, 33, 29))):
        q = pos[h] + world[h] @ (np.array(d) * s[h])
        out.append((q, q + 1e-4, r * s[h, 0], c))
    heel = np.array([0, -.05, -.05])
    for side in 'lr':
        i = rig[f'foot_{side}']
        out.append((pos[i] + world[i] @ (heel * s[i]), pos[i] + world[i] @ (np.array([0, -.05, .06]) * s[i]), .038, INK[side]))
    return out


def draw(d, segs, x, ground, scale, yaw):
    c, s = np.cos(np.radians(yaw)), np.sin(np.radians(yaw))

    def to(p):
        return x + (p[0] * c - p[2] * s) * scale, ground - p[1] * scale, p[0] * s + p[2] * c

    for a, b, r, col in sorted(segs, key=lambda q: to(q[0])[2] + to(q[1])[2]):
        a, b, r = to(a), to(b), r * scale
        for rr, ink in ((r + 1.3, (37, 33, 29)), (r, col)):
            d.line([a[:2], b[:2]], fill=ink, width=max(1, int(round(2 * rr))))
            for q in (a, b):
                d.ellipse([q[0] - rr, q[1] - rr, q[0] + rr, q[1] + rr], fill=ink)


def strip(rig, build, world, pelvis, frames, yaw=-90, title='', cell=(104, 214), scale=102, props=None, travel=0.0):
    """One row. yaw -90 looks at the right side of the person (who walks to the right), 0 at the front."""
    pos = build.pose(world, pelvis)
    im = Image.new('RGB', (cell[0] * len(frames), cell[1]), (243, 233, 214))
    d = ImageDraw.Draw(im)
    g = cell[1] - 12
    d.line([(0, g), (im.width, g)], fill=(140, 106, 80))
    for k, f in enumerate(frames):
        x = cell[0] * (k + .5) + (travel * f / 30 * scale if yaw else 0)
        segs = segments(rig, build, world[f], pos[f])
        if props:
            segs += props(f, world[f], pos[f])
        draw(d, segs, x, g, scale, yaw)
        d.text((cell[0] * k + 3, 2), str(f), fill=(90, 63, 48))
    d.text((24, 2), title, fill=(216, 67, 46))
    return im


def stack(rows, path):
    im = Image.new('RGB', (max(r.width for r in rows), sum(r.height for r in rows)), (243, 233, 214))
    y = 0
    for r in rows:
        im.paste(r, (0, y))
        y += r.height
    im.save(path)
