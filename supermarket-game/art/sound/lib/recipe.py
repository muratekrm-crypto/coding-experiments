"""
What a recipe is. A function that makes one variant of one sound, with a line above it that says what it is for:

    @sound("carton_put", "hands", variants=4)
    def carton_put(rng, i):
        ...
        return samples

`rng` is a random generator of its own for each variant, `i` counts them. Everything else, trimming, level, fades, peak,
is done here in the same way for all.
"""

from __future__ import annotations

import hashlib
from dataclasses import dataclass
from typing import Callable

import numpy as np

from .dsp import attack_at, fade, high, samples, soft_clip
from .measure import RATE, gain, integrated, loudest, true_peak

#: Loudness of each kind, from docs/style.md 4.2, in LUFS before the master volume: from, usual, to.
#: One-shots are measured at their loudest moment, loops over their length: see measure.py.
KINDS = {
    "hands": (-24.0, -22.5, -20.0),
    "till": (-21.5, -20.5, -19.5),
    # Doors, bells, lamps, machines that somebody uses.
    "room": (-26.0, -23.0, -20.0),
    # A step is heard a thousand times a day and must stay below everything that hands do.
    "steps": (-34.0, -31.0, -28.0),
    # What the hands, clothes and baskets of others do. Always further back than the player's own.
    "people": (-33.0, -30.0, -27.0),
    "interface": (-29.5, -28.0, -26.5),
    "ambience": (-36.0, -33.0, -30.0),
}
#: Encoding adds a little to the peaks, so we stay further down than the −2 dB of the rule.
CEILING = -2.6


@dataclass
class Sound:
    id: str
    kind: str
    variants: int
    #: Seconds the loop lasts, or None for a one-shot.
    loop: float | None
    #: Hz each variant is tuned to, if notes may be played on it.
    pitches: list[float] | None
    #: LUFS, if it should not have the usual level of its kind.
    level: float
    make: Callable[[np.random.Generator, int], np.ndarray]
    #: Seconds it lets itself fade at the end.
    tail: float
    file: str


recipes: dict[str, Sound] = {}


def sound(name: str, kind: str, variants: int = 1, loop: float | None = None, pitches=None, level: float | None = None, tail: float = 0.012):
    """`pitches`: one frequency per group of variants. The recipe then gets the frequency as its third argument."""
    low, usual, highest = KINDS[kind]
    target = usual if level is None else level
    if not low <= target <= highest:
        raise ValueError(f"{name}: {target} LUFS is outside {low} to {highest} for {kind}")

    def add(make):
        if name in recipes:
            raise ValueError(f"There are two recipes for {name}")
        each = [float(p) for p in pitches for _ in range(variants)] if pitches is not None else None
        recipes[name] = Sound(name, kind, len(each) if each else variants, loop, each, target, make, tail, make.__module__.split(".")[-1])
        return make

    return add


def stream(name: str, i: int) -> np.random.Generator:
    """Always the same numbers for the same variant, whatever else is built."""
    return np.random.default_rng(int.from_bytes(hashlib.sha256(f"{name}/{i}".encode()).digest()[:8], "little"))


def cook(recipe: Sound, i: int) -> np.ndarray:
    rng = stream(recipe.id, i)
    raw = recipe.make(rng, i, recipe.pitches[i]) if recipe.pitches else recipe.make(rng, i)
    if not np.isfinite(raw).all():
        raise ValueError(f"{recipe.id} {i}: not a number")
    return finish_loop(raw, recipe) if recipe.loop else finish(raw, recipe)


def finish(x, recipe: Sound):
    """Starts at the first contact, ends when nothing is left to hear, has the level of its kind."""
    x = high(x, 38)
    x = x[max(0, attack_at(x, 26) - samples(0.0004)) :]
    size = samples(0.004)
    envelope = np.sqrt(np.convolve(x**2, np.ones(size) / size, "same"))
    loud = np.flatnonzero(envelope > envelope.max() * gain(-52))
    x = fade(x[: loud[-1] + samples(recipe.tail)], 0.0006, recipe.tail)
    ceiling = gain(CEILING)
    # Bending the peaks costs a little loudness, so it takes a few rounds.
    level = x * gain(recipe.level - loudest(x))
    for _ in range(8):
        bent = soft_clip(level, ceiling * 0.97)
        missing = recipe.level - loudest(bent)
        if abs(missing) < 0.05:
            break
        level = level * gain(np.clip(missing, -3, 1.5))
    over = true_peak(bent) - CEILING
    return bent * gain(-over) if over > 0 else bent


def finish_loop(x, recipe: Sound):
    assert recipe.loop
    if len(x) != samples(recipe.loop):
        raise ValueError(f"{recipe.id}: the loop is {len(x) / RATE:.3f} s long, not {recipe.loop}")
    x = x - x.mean()
    for _ in range(4):
        x = soft_clip(x * gain(recipe.level - integrated(np.concatenate([x, x]))), gain(CEILING))
    return x
