"""What a layer is, and the list of all of them.

A layer is four fields: `tone` (1 lets the ink as it is, 0.9 takes a tenth away), `rough` (added to the roughness),
and how the surface leans along u and v (tangents). A pattern has `mask` too: 0 is the first ink, 1 the second.
All of it counts fully at grainStrength 1 in materials.json; most materials use a part of it.
"""
from __future__ import annotations

from dataclasses import dataclass, field
from typing import Callable

import numpy as np

from field import N, slopes


@dataclass
class Layer:
    tone: np.ndarray = field(default_factory=lambda: np.ones((N, N)))
    rough: np.ndarray = field(default_factory=lambda: np.zeros((N, N)))
    lean: tuple[np.ndarray, np.ndarray] = field(default_factory=lambda: (np.zeros((N, N)), np.zeros((N, N))))
    mask: np.ndarray | None = None
    #: Four fields from 0 to 1 that are no grain but a drawing: they go into the picture as they are.
    drawn: list[np.ndarray] | None = None


#: Largest tangent a layer can hold, as in shaders/fragment.ts.
STEEPEST = 0.8

LAYERS: dict[str, Callable[[], Layer]] = {}
#: Metres one repeat covers in most materials: only for the sheet of pictures.
SIZES: dict[str, float] = {}


def layer(name: str, metres: float):
    def add(make):
        LAYERS[name] = make
        SIZES[name] = metres
        return make
    return add


def relief(height: np.ndarray, steepest: float) -> tuple[np.ndarray, np.ndarray]:
    return slopes(height, steepest)


def pack(made: Layer) -> np.ndarray:
    """Four grey pictures in one, 2 x 2: tone (or mask) and roughness (or tone) above, the two leans below."""
    grey = lambda a: np.clip(a, 0, 1)
    if made.drawn is not None:
        a, b, c, d = (grey(a) for a in made.drawn)
        return np.round(np.block([[a, b], [c, d]]) * 255).astype(np.uint8)
    tone = made.tone / made.tone.mean()
    first, second = (grey(tone / 2), grey(0.5 + made.rough - made.rough.mean())) if made.mask is None else (grey(made.mask), grey(tone / 2))
    lean = [grey(0.5 + a / (2 * STEEPEST)) for a in made.lean]
    return np.round(np.block([[first, second], [lean[0], lean[1]]]) * 255).astype(np.uint8)
