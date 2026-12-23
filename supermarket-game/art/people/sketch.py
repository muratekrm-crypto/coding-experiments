"""A stage that draws in NumPy, in a second and without a render slot: for judging shapes, folds and holes while one works.
It takes what look.Stage takes. A warm sun from the left front, a cool sky, no shadows; the inside of cloth is dark."""
import numpy as np
from PIL import Image

from look import TABLE, grain, linear

SUN = np.array([-0.55, 0.62, 0.62]) / np.linalg.norm([-0.55, 0.62, 0.62])
MOST = 3_000_000            # points looked at in one go


class Sketch:
    def __init__(self, size=(480, 640), back='mint', fine=2):
        """fine: points per pixel in each direction."""
        self.size, self.fine, self.back = size, fine, linear(back)
        self.mats, self.things = {}, []

    def clear(self):
        self.things = []

    def camera(self, at, to, fov=30, ortho=None):
        """ortho: metres from the left edge of the picture to the right one, for a view without vanishing lines."""
        z = np.subtract(at, to, dtype=float)
        z /= np.linalg.norm(z)
        x = np.cross([0, 1.0, 0], z)
        x /= np.linalg.norm(x)
        self.eye, self.axes, self.ortho = np.array(at, float), np.stack([x, np.cross(z, x), z]), ortho
        self.tan = np.tan(np.radians(fov / 2))

    # --- what a surface is made of: its ink, a drawing on it, and whether it shines -----------------------------

    def gloss(self, name, ink, rough=0.08, dim=1.0):
        self.mats[name] = dict(ink=linear(ink) * dim, shine=1 - rough)
        return self.mats[name]

    def glass(self):
        return dict(clear=True)

    def decal(self, name, colour, cover, rough=0.58):
        self.mats[name] = dict(drawing=np.concatenate([colour, cover], -1)[::-1], size=1.0, over=True)
        return self.mats[name]

    def fabric(self, material, a, b):
        """Patterns and the strands of hair are drawn. Threads are not, they would be finer than the pixels."""
        name = f'{material}-{a}-{b}'
        if name not in self.mats:
            spec = TABLE[material]
            self.mats[name] = dict(ink=linear(a))
            if 'second' in spec or spec['grain'] == TABLE['hair_walnut']['grain']:
                one = grain(spec['grain'])[0][..., None]
                drawing = linear(a) * (1 - one) + linear(b) * one if 'second' in spec else linear(a) * (1 + (one - 0.5) * 2 * spec['grainStrength'])
                self.mats[name] = dict(drawing=drawing, size=spec['grainSize'])
        return self.mats[name]

    def add(self, name, v, t, n=None, paint=None, colour=None, material=None, uv=None, rough=None):
        material = material or {}
        if material.get('clear') or not len(t):
            return
        ink = material.get('ink', linear(paint) if paint else np.ones(3))
        colour = np.ones((len(v), 3)) if colour is None else np.asarray(colour, float)
        self.things.append((np.asarray(v, float), np.asarray(t, int), np.asarray(n, float), colour * ink, np.zeros((len(v), 2)) if uv is None else np.asarray(uv, float), material))

    # --- drawing --------------------------------------------------------------------------------------------------

    def shot(self, path, black=False):
        """black: outlines only, dark on light."""
        self.wide, self.high = (k * self.fine for k in self.size)
        self.light = np.tile(linear('milk') if black else self.back, (self.wide * self.high, 1))
        self.near = np.full(self.wide * self.high, -np.inf)
        for thing in sorted(self.things, key=lambda x: bool(x[-1].get('over'))):
            self.draw(*thing, black)
        px = self.light.reshape(self.size[1], self.fine, self.size[0], self.fine, 3).mean((1, 3))
        px = np.clip(px, 0, 1)
        px = np.where(px <= 0.0031308, px * 12.92, 1.055 * px ** (1 / 2.4) - 0.055)
        Image.fromarray((px * 255 + 0.5).astype(np.uint8)).save(path)
        return path

    def draw(self, v, t, n, colour, uv, material, black):
        q = (v - self.eye) @ self.axes.T
        k = self.wide / self.ortho if self.ortho else self.high / (2 * self.tan * -q[:, 2])
        p = np.stack([self.wide / 2 + q[:, 0] * k, self.high / 2 - q[:, 1] * k], 1)[t]          # triangle, corner, x and y
        area = (p[:, 1, 0] - p[:, 0, 0]) * (p[:, 2, 1] - p[:, 0, 1]) - (p[:, 2, 0] - p[:, 0, 0]) * (p[:, 1, 1] - p[:, 0, 1])
        low = np.maximum(np.floor(p.min(1)), 0).astype(int)
        box = np.minimum(np.ceil(p.max(1)), [self.wide - 1, self.high - 1]).astype(int) - low + 1
        many = np.where((np.abs(area) > 1e-9) & (box > 0).all(1), box.prod(1), 0)
        over = 0.002 if material.get('over') else 0
        for part in np.array_split(np.arange(len(t)), many.sum() // MOST + 1):
            i = np.repeat(part, many[part])
            if not len(i):
                continue
            step = np.arange(len(i)) - np.repeat(np.cumsum(many[part]) - many[part], many[part])
            x, y = low[i, 0] + step % box[i, 0], low[i, 1] + step // box[i, 0]
            to = p[i] - np.stack([x + 0.5, y + 0.5], 1)[:, None]
            share = np.stack([to[:, a, 0] * to[:, b, 1] - to[:, b, 0] * to[:, a, 1] for a, b in ((1, 2), (2, 0), (0, 1))], 1) / area[i, None]
            depth = np.sum(share * q[t[i], 2], 1)
            at = y * self.wide + x
            seen = np.flatnonzero((share >= -1e-6).all(1) & (depth > self.near[at] - over))
            seen = seen[np.lexsort((depth[seen], at[seen]))]            # the nearest at each point comes last
            if not len(seen):
                continue
            seen = seen[np.append(at[seen][1:] != at[seen][:-1], True)]
            corners, share = t[i[seen]], share[seen]
            mixed = lambda x: np.einsum('pk,pk...->p...', share, x[corners])
            self.fill(at[seen], area[i[seen]] > 0, mixed(n), mixed(colour), mixed(uv), material, black)
            self.near[at[seen]] = np.maximum(depth[seen], self.near[at[seen]])

    def fill(self, at, inside, n, c, uv, material, black):
        cover = 1.0
        if 'drawing' in material:
            d = material['drawing']
            u, v = (np.floor(uv / material['size'] % 1 * len(d)).astype(int) % len(d)).T
            c = c * d[v, u, :3]
            cover = d[v, u, 3:] if material.get('over') else 1.0
        n = n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)
        half = SUN + self.axes[2]
        c = c * (1.55 * np.clip(n @ SUN, 0, 1)[:, None] * [1, 0.93, 0.80] + (0.39 + 0.21 * n[:, 1:2]) * [0.82, 0.95, 1.1])
        c = c + material.get('shine', 0) * 0.5 * np.clip(n @ half / np.linalg.norm(half), 0, 1)[:, None] ** 90
        c[inside] *= 0.4
        self.light[at] = linear('ink') if black else self.light[at] * (1 - cover) + c * cover
