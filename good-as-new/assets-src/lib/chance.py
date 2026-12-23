"""Seeded chance and smooth noise.

Every helper that varies takes `seed=`. Left out, the seed comes from what is being made and how
often the same thing was made before in this build: two equal bolts differ, and adding a third
somewhere else changes neither of them.
"""
import zlib

import numpy as np

_seen: dict[int, int] = {}


def _key(value) -> str:
    if isinstance(value, np.ndarray):
        return np.round(value, 6).tobytes().hex()
    if isinstance(value, float):
        return f'{value:.6g}'
    if isinstance(value, (list, tuple)):
        return ','.join(map(_key, value))
    return str(value)


def chance(kind: str, *made_of, seed=None) -> np.random.Generator:
    base = zlib.crc32(f'{kind}|{_key(made_of)}'.encode())
    if seed is None:
        seed = _seen[base] = _seen.get(base, 0) + 1
    return np.random.default_rng([base, zlib.crc32(str(seed).encode())])


def _hash(cell: np.ndarray, salt: int) -> np.ndarray:
    """Three even random numbers in -1..1 per whole-numbered cell."""
    h = (cell[:, 0].astype(np.uint64) * 0x9E3779B97F4A7C15
         ^ cell[:, 1].astype(np.uint64) * 0xC2B2AE3D27D4EB4F
         ^ cell[:, 2].astype(np.uint64) * 0x165667B19E3779F9) + np.uint64(salt)
    h = (h ^ (h >> np.uint64(30))) * np.uint64(0xBF58476D1CE4E5B9)
    h = (h ^ (h >> np.uint64(27))) * np.uint64(0x94D049BB133111EB)
    h ^= h >> np.uint64(31)
    parts = np.stack([h & np.uint64(0x1FFFFF), (h >> np.uint64(21)) & np.uint64(0x1FFFFF),
                      (h >> np.uint64(42)) & np.uint64(0x1FFFFF)], 1)
    return parts.astype(np.float64) / 0x1FFFFF * 2 - 1


def noise3(p: np.ndarray, size: float, seed: int = 0) -> np.ndarray:
    """A smooth random vector per point, about -1..1 each way. `size` is the length of a bump."""
    q = np.asarray(p, float) / size + 0.37 * (seed % 97) + 0.113
    cell = np.floor(q).astype(np.int64)
    f = q - cell
    f = f * f * f * (f * (f * 6 - 15) + 10)
    total = np.zeros((len(q), 3))
    for dx in (0, 1):
        wx = f[:, 0] if dx else 1 - f[:, 0]
        for dy in (0, 1):
            wy = wx * (f[:, 1] if dy else 1 - f[:, 1])
            for dz in (0, 1):
                w = wy * (f[:, 2] if dz else 1 - f[:, 2])
                total += w[:, None] * _hash(cell + (dx, dy, dz), seed)
    return total * 1.35


def noise(p: np.ndarray, size: float, seed: int = 0, octaves: int = 1) -> np.ndarray:
    """A smooth random number per point, about -1..1."""
    total, weight = np.zeros(len(p)), 0.0
    for i in range(octaves):
        total += noise3(p, size / 2 ** i, seed + 101 * i)[:, 0] * 0.5 ** i
        weight += 0.5 ** i
    return total / weight
