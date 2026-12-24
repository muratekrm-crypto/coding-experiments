"""The drawn mouths: four in a row, twelve so far. Red is the dark line and the hollow of the mouth, green the teeth,
blue the lips (and, inside the hollow, the tongue). The renderer chooses the inks, so one drawing fits every skin.
`python art/textures/build.py mouth` makes the layer of the game from them."""
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

#: Their places are numbers in the game: only add at the end.
CELLS = ['rest', 'smile', 'grin', 'open_1', 'open_2', 'open_3', 'oh', 'doubt', 'sour', 'sad', 'whistle', 'chew']
ACROSS = 4
CELL = (128, 128)           # pixels
WIDE, HIGH = 33.0, 31.0     # half size of a cell in millimetres on an average face
TOP = 16.5                  # what is drawn lies below this: above comes the nose


def bez(*p, n=40):
    """A smooth line through the given control points (quadratic or cubic Bezier)."""
    p = np.array(p, float)
    t = np.linspace(0, 1, n)[:, None]
    while len(p) > 1 and p.ndim == 2:
        q = [np.repeat(x[None], n, 0) for x in p]
        while len(q) > 1:
            q = [q[i] * (1 - t) + q[i + 1] * t for i in range(len(q) - 1)]
        return q[0]


class Cell:
    def __init__(self, scale=4):
        self.k = scale
        self.size = (CELL[0] * scale, CELL[1] * scale)
        self.layer = {c: Image.new('L', self.size, 0) for c in 'rgbt'}

    def px(self, p):
        p = np.asarray(p, float)
        return [((x / WIDE + 1) / 2 * self.size[0], (1 - y / HIGH) / 2 * self.size[1]) for x, y in p]

    def fill(self, c, p, v=255, clip=None):
        im = Image.new('L', self.size, 0)
        ImageDraw.Draw(im).polygon(self.px(p), fill=255)
        if clip is not None:
            im = Image.composite(im, Image.new('L', self.size, 0), clip)
        self.layer[c].paste(v, (0, 0), im)
        return im

    def stroke(self, c, p, a, b=None, v=255, power=0.6, heavy=1.3):
        """A line that swells from b at the ends to a in the middle (millimetres)."""
        b = a * 0.45 if b is None else b
        d = ImageDraw.Draw(self.layer[c])
        q = self.px(p)
        fx, fy = self.size[0] / (2 * WIDE), self.size[1] / (2 * HIGH)
        u = np.linspace(0, 1, len(q))
        w = (b + (a - b) * np.sin(np.pi * u) ** power) / 2 * heavy
        for (x0, y0), (x1, y1), r0, r1 in zip(q[:-1], q[1:], w[:-1], w[1:]):
            for t in np.linspace(0, 1, 5):
                x, y, r = x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, r0 + (r1 - r0) * t
                d.ellipse([x - r * fx, y - r * fy, x + r * fx, y + r * fy], fill=v)

    def lips(self, top, bottom, up=5.2, low=6.4):
        """Soft red around the line: a bow above, a cushion below."""
        t, b = np.array(top, float), np.array(bottom, float)
        u = np.linspace(-1, 1, len(t))
        bow = up * (1 - np.abs(u) ** 2.4) * (0.86 + 0.20 * np.exp(-((np.abs(u) - 0.30) / 0.18) ** 2) - 0.14 * np.exp(-(u / 0.10) ** 2))
        cushion = low * (1 - np.abs(u) ** 2.6)
        self.fill('b', np.concatenate([t + np.stack([u * 0, bow], 1), (b - np.stack([u * 0, cushion], 1))[::-1]]))

    def done(self):
        self.layer['b'] = self.layer['b'].filter(ImageFilter.GaussianBlur(1.1 * self.k))
        r, g, b, t = (np.asarray(self.layer[c].resize(CELL, Image.BOX)).astype(float) / 255 for c in 'rgbt')
        return np.round(np.stack([r, g, b * (1 - r) + t * r], -1) * 255).astype(np.uint8)


def hollow(c, top, bottom, teeth=0.0, tongue=0.0, low=0.0, line=2.0):
    """An open mouth between two lines, with teeth above, below, and a tongue."""
    top, bottom = np.array(top), np.array(bottom)
    c.lips(top, bottom)
    shape = c.fill('r', np.concatenate([top, bottom[::-1]]))
    if tongue:
        m = bottom[len(bottom) // 2]
        w = (top[-1, 0] - top[0, 0]) * 0.33
        a = np.linspace(0, 2 * np.pi, 40)
        c.fill('t', np.stack([m[0] + w * np.cos(a), m[1] - 1 + tongue * np.sin(a)], 1), 255, shape)
    if teeth:
        drop = np.stack([top[:, 0] * 0, np.full(len(top), teeth)], 1)
        c.fill('g', np.concatenate([top, (top - drop)[::-1]]), 255, shape)
    if low:
        rise = np.stack([top[:, 0] * 0, np.full(len(top), low)], 1)
        c.fill('g', np.concatenate([bottom, (bottom + rise)[::-1]]), 255, shape)
    c.stroke('r', top, line, line * 0.8)
    c.stroke('r', bottom, line * 0.8, line * 0.8)


def draw(name):
    c = Cell()
    if name == 'rest':
        p = bez((-17, 3.6), (-7, -2.4), (7, -2.4), (17, 3.6))
        c.lips(p, p)
        c.stroke('r', p, 2.5, 1.5)
    elif name == 'smile':
        p = bez((-22, 6.4), (-9, -5.4), (9, -5.4), (22, 6.4))
        c.lips(p, p, 4.6, 5.8)
        c.stroke('r', p, 2.8, 1.7)
        for s in (-1, 1):
            c.stroke('r', bez((s * 21.2, 8.6), (s * 24.0, 7.2), (s * 23.4, 4.2), n=16), 1.7, 1.0)
    elif name == 'grin':
        top = bez((-25, 8.5), (-10, 0.8), (10, 0.8), (25, 8.5))
        low = bez((-25, 8.5), (-19, -19), (19, -19), (25, 8.5))
        hollow(c, top, low, teeth=6.2, tongue=6.5)
        for s in (-1, 1):
            c.stroke('r', bez((s * 24.0, 11.0), (s * 27.2, 9.4), (s * 26.4, 5.8), n=16), 1.8, 1.1)
    elif name == 'open_1':
        top = bez((-13, 1.5), (-5, 5.2), (5, 5.2), (13, 1.5))
        low = bez((-13, 1.5), (-7, -7.5), (7, -7.5), (13, 1.5))
        hollow(c, top, low, teeth=2.6)
    elif name == 'open_2':
        top = bez((-14, 2.0), (-6, 7.0), (6, 7.0), (14, 2.0))
        low = bez((-14, 2.0), (-10, -15.5), (10, -15.5), (14, 2.0))
        hollow(c, top, low, teeth=3.4, tongue=4.6)
    elif name == 'open_3':
        top = bez((-16, 3.0), (-8, 9.5), (8, 9.5), (16, 3.0))
        low = bez((-16, 3.0), (-15, -25.0), (15, -25.0), (16, 3.0))
        hollow(c, top, low, teeth=3.8, tongue=7.4)
    elif name == 'oh':
        a = np.linspace(np.pi, 0, 40)
        hollow(c, np.stack([8.2 * np.cos(a), 0.5 + 7.6 * np.sin(a)], 1), np.stack([8.2 * np.cos(a), 0.5 - 9.6 * np.sin(a)], 1), line=2.4)
    elif name == 'doubt':
        p = bez((-17, -3.2), (-8, 3.6), (5, -4.8), (17.5, 4.8))
        c.lips(p, p, 4.6, 5.6)
        c.stroke('r', p, 2.5, 1.6)
        c.stroke('r', bez((17.0, 7.4), (19.8, 6.0), (19.2, 3.2), n=16), 1.6, 1.0)
    elif name == 'sour':
        p = bez((-10.5, -1.6), (-4, 2.6), (4, 2.6), (10.5, -1.6))
        c.lips(p, p, 4.8, 5.6)
        c.stroke('r', p, 2.8, 2.0)
        for x, l in ((-6.2, 2.6), (0.0, 3.0), (6.2, 2.6)):
            c.stroke('r', bez((x * 1.12, 5.8 + l), (x, 4.6), n=8), 1.1, 0.7, 170)
            c.stroke('r', bez((x * 1.12, -4.4 - l * 0.7), (x, -3.4), n=8), 1.1, 0.7, 170)
    elif name == 'sad':
        p = bez((-16.5, -4.2), (-7, 4.2), (7, 4.2), (16.5, -4.2))
        c.lips(p, p, 4.4, 5.8)
        c.stroke('r', p, 2.5, 1.6)
        c.stroke('r', bez((-6.5, -8.2), (0, -10.2), (6.5, -8.2), n=20), 1.3, 0.7, 150)
    elif name == 'whistle':
        a = np.linspace(np.pi, 0, 30)
        hollow(c, np.stack([4.4 * np.cos(a), 0.6 + 4.2 * np.sin(a)], 1), np.stack([4.4 * np.cos(a), 0.6 - 4.8 * np.sin(a)], 1), line=2.6)
        for s in (-1, 1):
            c.stroke('r', bez((s * 8.6, 5.4), (s * 10.2, 0.4), (s * 8.6, -4.6), n=16), 1.2, 0.7, 150)
    elif name == 'chew':
        p = bez((-9.0, 0.6), (0, 3.4), (8, -4.2), (18.5, 1.8))
        c.lips(p, p, 4.6, 5.8)
        c.stroke('r', p, 2.6, 1.7)
        c.stroke('r', bez((19.4, 5.4), (22.0, 2.0), (19.8, -2.2), n=16), 1.6, 0.9)
    return c.done()


def layer(n):
    """All of them as four fields of n × n: line and hollow, teeth, lips and tongue, nothing. The first row is the lowest,
    as everywhere on these pictures: v runs upwards."""
    out = np.zeros((4, n, n))
    k = n // ACROSS
    for i, name in enumerate(CELLS):
        y, x = divmod(i, ACROSS)
        cell = Image.fromarray(draw(name)).resize((k, k), Image.LANCZOS)
        out[:3, y * k:(y + 1) * k, x * k:(x + 1) * k] = np.moveaxis(np.asarray(cell)[::-1] / 255.0, 2, 0)
    return list(out)


def painted(cell, skin, warm, strength=0.62, lipstick=None):
    """What the shader makes of a drawing (material/shaders/fragment.ts): colours in linear light, and how much of the
    skin they cover. warm is the second ink of skin."""
    m = cell.astype(float) / 255
    r, g, b = m[..., 0:1], m[..., 1:2], m[..., 2:3]
    red = warm * RED if lipstick is None else lipstick
    dark = np.minimum(red * 0.28, skin * 0.3)
    lips = b * (LIPS if lipstick is None else PAINTED)
    c = skin * (1 - lips) + red * lips
    c = c * (1 - r) + (dark * (1 - b) + red * b) * r
    return c * (1 - g) + TEETH * g, np.clip(np.maximum(np.maximum(r, g), lips), 0, 1)


RED = np.array([0.60, 0.30, 0.55])
LIPS, PAINTED = 0.22, 0.85
TEETH = np.array([0.82, 0.78, 0.70])


if __name__ == '__main__':
    import sys
    cells = [draw(name) for name in CELLS]
    Image.fromarray(np.concatenate([np.concatenate(cells[i:i + ACROSS], 1) for i in range(0, len(cells), ACROSS)])).save(sys.argv[1])
