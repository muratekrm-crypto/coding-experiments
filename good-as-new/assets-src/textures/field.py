"""Pictures that repeat without a seam, as numpy arrays.

Rows run along V and columns along U. V is the direction of the grain: brush strokes, turning marks,
wood fibres and strands of hair all run along V, which is how the models lay their coordinates.
"""
import zlib

import numpy as np

SIZE = 1024  # Everything is worked out at twice the size it is stored in.


def dice(name: str) -> np.random.Generator:
    """A stream of its own for every picture, so changing one leaves the others as they are."""
    return np.random.default_rng(zlib.crc32(name.encode()))


def grid() -> tuple[np.ndarray, np.ndarray]:
    """U and V of every pixel, 0..1."""
    line = (np.arange(SIZE) + 0.5) / SIZE
    return np.meshgrid(line, line)


def smooth(low: float, high: float, x: np.ndarray) -> np.ndarray:
    t = np.clip((x - low) / (high - low), 0, 1)
    return t * t * (3 - 2 * t)


def level(x: np.ndarray, spread: float = 2.2) -> np.ndarray:
    """Anything to 0..1 around its middle; `spread` standard deviations reach the ends."""
    return np.clip(0.5 + (x - x.mean()) / (2 * spread * (x.std() + 1e-12)), 0, 1)


def _frequencies() -> tuple[np.ndarray, np.ndarray]:
    f = np.fft.fftfreq(SIZE, 1 / SIZE)
    return np.meshgrid(f, f)


def cloud(rng: np.random.Generator, low: float, high: float, fall: float = 1.0,
          across: float = 1.0, along: float = 1.0) -> np.ndarray:
    """Noise with waves of `low` to `high` per tile, mean 0 and deviation 1.

    `fall` is how much weaker short waves are. `along` above 1 stretches it along V.
    """
    fu, fv = _frequencies()
    f = np.hypot(fu * across, fv * along)
    with np.errstate(divide='ignore'):
        weight = np.where(f > 0, f ** -fall, 0)
    weight = weight * smooth(low * 0.6, low, f) * (1 - smooth(high, high * 1.5, f))
    spectrum = np.fft.fft2(rng.standard_normal((SIZE, SIZE))) * weight
    out = np.fft.ifft2(spectrum).real
    return (out - out.mean()) / (out.std() + 1e-12)


def blur(x: np.ndarray, radius: float, along: float = 1.0) -> np.ndarray:
    """Gaussian blur; the radius is a standard deviation in pixels of the stored picture."""
    fu, fv = _frequencies()
    s = radius * SIZE / 512 * 2 * np.pi / SIZE
    return np.fft.ifft2(np.fft.fft2(x) * np.exp(-0.5 * s * s * (fu ** 2 + (fv * along) ** 2))).real


def shifted(x: np.ndarray, du: np.ndarray, dv: np.ndarray) -> np.ndarray:
    """Reads `x` at places moved by du, dv (in tiles), smoothly and across the seam."""
    u, v = grid()
    a, b = (u + du) * SIZE - 0.5, (v + dv) * SIZE - 0.5
    i, j = np.floor(a).astype(int), np.floor(b).astype(int)
    p, q = a - i, b - j
    at = lambda jj, ii: x[jj % SIZE, ii % SIZE]
    return ((at(j, i) * (1 - p) + at(j, i + 1) * p) * (1 - q)
            + (at(j + 1, i) * (1 - p) + at(j + 1, i + 1) * p) * q)


def cells(rng: np.random.Generator, across: int, along: int | None = None, jitter: float = 0.9,
          warp: tuple[np.ndarray, np.ndarray] | None = None):
    """Voronoi cells: distance to the nearest and second nearest point (in cells), a number per
    cell, and the way from the nearest point."""
    along = along or across
    points = 0.5 + (rng.random((along, across, 2)) - 0.5) * jitter
    number = rng.permutation(along * across).reshape(along, across)
    u, v = grid()
    if warp is not None:
        u, v = u + warp[0], v + warp[1]
    x, y = u * across, v * along
    i, j = np.floor(x).astype(int), np.floor(y).astype(int)
    near = np.full(x.shape, 1e9)
    second = np.full(x.shape, 1e9)
    who = np.zeros(x.shape, int)
    way = np.zeros((*x.shape, 2))
    for dj in range(-2, 3):
        for di in range(-2, 3):
            ci, cj = i + di, j + dj
            p = points[cj % along, ci % across]
            dx, dy = x - ci - p[..., 0], y - cj - p[..., 1]
            d = np.hypot(dx, dy)
            closer = d < near
            second = np.where(closer, near, np.minimum(second, d))
            near = np.where(closer, d, near)
            who = np.where(closer, number[cj % along, ci % across], who)
            way[closer] = np.stack([dx, dy], -1)[closer]
    return near, second, who, way


def fibres(rng: np.random.Generator, count: int, length: float, bend: float, lean: float | None = None,
           spread: float = np.pi) -> np.ndarray:
    """Hair-thin curved lines strewn over the tile. With `lean` they keep to that angle, more or
    less by `spread`; the angle is measured from V."""
    steps = max(8, int(length * SIZE * 1.3))
    start = rng.random((count, 2)) * SIZE
    angle = rng.uniform(-np.pi, np.pi, count) if lean is None else lean + rng.normal(0, spread, count)
    turn = rng.normal(0, bend, count) / steps
    wave, phase = rng.normal(0, bend * 0.6, count), rng.uniform(0, 6.28, count)
    weight = rng.uniform(0.45, 1, count)
    t = np.arange(steps)
    a = angle[:, None] + turn[:, None] * t + wave[:, None] * np.sin(phase[:, None] + t * 5 / steps)
    pace = length * SIZE / steps * rng.uniform(0.5, 1.3, count)[:, None]
    x = start[:, :1] + np.cumsum(np.sin(a) * pace, 1)
    y = start[:, 1:] + np.cumsum(np.cos(a) * pace, 1)
    ends = np.minimum(1, np.minimum(t, steps - 1 - t) / (steps * 0.15))
    ink = (weight[:, None] * ends).ravel()
    x, y = x.ravel(), y.ravel()
    i, j = np.floor(x).astype(int), np.floor(y).astype(int)
    p, q = x - i, y - j
    out = np.zeros(SIZE * SIZE)
    for dj, di, w in ((0, 0, (1 - p) * (1 - q)), (0, 1, p * (1 - q)), (1, 0, (1 - p) * q), (1, 1, p * q)):
        out += np.bincount(((j + dj) % SIZE) * SIZE + (i + di) % SIZE, ink * w, SIZE * SIZE)
    return out.reshape(SIZE, SIZE)


def strokes(rng: np.random.Generator, count: int, width: tuple[float, float], length: tuple[float, float],
            lean: float, bristles: float, edge: float) -> tuple[np.ndarray, np.ndarray]:
    """Strokes of a brush along V, one over the other. Returns the relief and a number per stroke.

    Each stroke has its own bristle marks, a slightly raised edge, and gets thinner at its end.
    """
    relief = np.zeros((SIZE, SIZE))
    tone = np.zeros((SIZE, SIZE))
    line = np.arange(SIZE)
    for _ in range(count):
        w = rng.uniform(*width) * SIZE
        l = rng.uniform(*length) * SIZE
        cx, cy = rng.random(2) * SIZE
        slope = rng.normal(0, lean)
        dy = (line - cy + SIZE / 2) % SIZE - SIZE / 2
        dx = (line - cx + SIZE / 2) % SIZE - SIZE / 2
        rows = np.nonzero(np.abs(dy) < l / 2)[0]
        bow = rng.normal(0, w * 0.08)
        t = dy[rows] / (l / 2)
        middle = slope * dy[rows] + bow * t * t
        a = (dx[None, :] - middle[:, None]) / (w / 2)
        # Bristle marks are one line of noise, dragged along the stroke.
        n = 256
        marks = np.convolve(rng.standard_normal(n + 16), np.hanning(5) / 2, 'same')[8:-8]
        marks += 0.7 * np.convolve(rng.standard_normal(n + 16), np.hanning(15) / 7, 'same')[8:-8]
        drag = np.interp(np.clip(a, -1, 1), np.linspace(-1, 1, n), marks)
        fray = rng.normal(0, 0.05, SIZE)[None, :]
        # The brush runs dry bristle by bristle, so an end is never a line across.
        ends = (1 - np.abs(t[:, None])) * 2.2 + drag * 0.42 + fray
        cover = smooth(0, 0.16, 1 - np.abs(a)) * smooth(0.0, 0.9, ends)
        lip = np.exp(-((np.abs(a) - 0.93) / 0.05) ** 2)
        body = drag * bristles * (0.6 + 0.4 * t[:, None]) + lip * edge
        relief[rows] = relief[rows] * (1 - cover) + body * cover
        tone[rows] = tone[rows] * (1 - cover) + rng.uniform(-1, 1) * cover
    return relief, tone


def facets(rng: np.random.Generator, count: int) -> np.ndarray:
    """A sheet crumpled into flat faces that meet in sharp folds, without a step anywhere."""
    points = rng.random((count * count, 2)).reshape(count, count, 2)
    turns = (np.arange(7) + rng.uniform(-0.25, 0.25, 7)) * 2 * np.pi / 7
    sides = np.stack([np.cos(turns), np.sin(turns)], 1) * rng.uniform(0.85, 1.15, (7, 1))
    u, v = grid()
    x, y = u * count, v * count
    i, j = np.floor(x).astype(int), np.floor(y).astype(int)
    low = np.full(x.shape, 1e9)
    for dj in range(-2, 3):
        for di in range(-2, 3):
            p = points[(j + dj) % count, (i + di) % count]
            dx, dy = x - i - di - p[..., 0], y - j - dj - p[..., 1]
            low = np.minimum(low, np.max([dx * a + dy * b for a, b in sides], 0))
    return low / count


def slopes(relief: np.ndarray, tile: float) -> tuple[np.ndarray, np.ndarray]:
    """How steep the relief (metres) is along U and V on a tile of `tile` metres."""
    step = 2 * tile / SIZE
    return ((np.roll(relief, -1, 1) - np.roll(relief, 1, 1)) / step,
            (np.roll(relief, -1, 0) - np.roll(relief, 1, 0)) / step)


def halved(x: np.ndarray) -> np.ndarray:
    return x.reshape(SIZE // 2, 2, SIZE // 2, 2).mean((1, 3))
