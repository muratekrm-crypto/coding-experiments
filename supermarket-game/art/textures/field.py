"""Fields of numbers that repeat without a seam: noise, cells, bands. u runs along a row, v from row to row."""
from __future__ import annotations

import numpy as np
from scipy.spatial import cKDTree

N = 512
U, V = np.meshgrid((np.arange(N) + 0.5) / N, (np.arange(N) + 0.5) / N)


def noise(seed: int, lo: float, hi: float, falloff: float = 1.0, along: float = 1.0) -> np.ndarray:
    """Clouds with lumps between 1/lo and 1/hi of the picture, mean 0, spread 1. along > 1 draws them out along u, < 1 along v."""
    ku, kv = np.meshgrid(np.fft.fftfreq(N, 1 / N), np.fft.fftfreq(N, 1 / N))
    k = np.hypot(ku * max(along, 1), kv * max(1 / along, 1))
    with np.errstate(divide="ignore"):
        amount = np.where((k > 0) & (k >= lo * 0.7), np.maximum(k, 1e-9) ** -falloff, 0) * np.exp(-((k / hi) ** 4)) * (1 - np.exp(-((k / lo) ** 4)))
    amount[0, 0] = 0
    made = np.fft.ifft2(np.fft.fft2(np.random.default_rng(seed).standard_normal((N, N))) * amount).real
    return (made - made.mean()) / made.std()


def bend(a: np.ndarray, du: np.ndarray | float, dv: np.ndarray | float) -> np.ndarray:
    """The field read a little beside each place."""
    x, y = (U + du) * N - 0.5, (V + dv) * N - 0.5
    i, j = np.floor(x).astype(int), np.floor(y).astype(int)
    fx, fy = x - i, y - j
    at = lambda p, q: a[q % N, p % N]
    return (at(i, j) * (1 - fx) + at(i + 1, j) * fx) * (1 - fy) + (at(i, j + 1) * (1 - fx) + at(i + 1, j + 1) * fx) * fy


class Cells:
    """Uneven cells around points on a shaken grid. `own` numbers them, `near` and `next` are the distances to the
    closest two points, in widths of a cell; `edge` is 0 on the border between two cells and grows inwards."""

    def __init__(self, seed: int, across: int, up: int | None = None, shake: float = 0.8, du=0.0, dv=0.0):
        up = up or across
        rng = np.random.default_rng(seed)
        i, j = np.meshgrid(np.arange(across), np.arange(up))
        p = np.stack([(i + 0.5 + shake * (rng.random(i.shape) - 0.5)) / across, (j + 0.5 + shake * (rng.random(i.shape) - 0.5)) / up], -1).reshape(-1, 2)
        self.count = len(p)
        shifts = np.array([(a, b) for a in (-1, 0, 1) for b in (-1, 0, 1)])
        q = (p[None] + shifts[:, None]).reshape(-1, 2) * [across, up]
        place = np.stack([(U + du) * across, (V + dv) * up], -1).reshape(-1, 2)
        far, at = cKDTree(q).query(place, k=2)
        self.near, self.next = far[:, 0].reshape(N, N), far[:, 1].reshape(N, N)
        self.own = (at[:, 0] % self.count).reshape(N, N)
        between = np.linalg.norm(q[at[:, 0]] - q[at[:, 1]], axis=1).reshape(N, N)
        self.edge = (self.next**2 - self.near**2) / (2 * np.maximum(between, 1e-6))
        self.rng = rng

    def random(self) -> np.ndarray:
        """A number from 0 to 1 for every cell."""
        return self.rng.random(self.count)[self.own]


def step(x, start, end):
    """0 before start, 1 after end, smooth in between."""
    t = np.clip((x - start) / (end - start), 0, 1)
    return t * t * (3 - 2 * t)


def per(number: np.ndarray, seed: int) -> np.ndarray:
    """A number from 0 to 1 that depends on a whole number only."""
    table = np.random.default_rng(seed).random(4096)
    return table[number.astype(int) % 4096]


def around(x, period):
    """Distance to the nearest multiple of the period."""
    return np.abs((x / period + 0.5) % 1 - 0.5) * period


def slopes(height: np.ndarray, steepest: float) -> tuple[np.ndarray, np.ndarray]:
    """How the surface leans along u and v. Two of a hundred places lean more than `steepest` (tangent of the angle)."""
    du = (np.roll(height, -1, 1) - np.roll(height, 1, 1)) / 2
    dv = (np.roll(height, -1, 0) - np.roll(height, 1, 0)) / 2
    most = np.quantile(np.hypot(du, dv), 0.98)
    return (du * steepest / most, dv * steepest / most) if most > 0 else (du, dv)


def soften(a: np.ndarray, pixels: float) -> np.ndarray:
    ku, kv = np.meshgrid(np.fft.fftfreq(N), np.fft.fftfreq(N))
    return np.fft.ifft2(np.fft.fft2(a) * np.exp(-2 * (np.pi * pixels) ** 2 * (ku**2 + kv**2))).real
