"""
The steps of everybody but the player: six kinds of shoe on three kinds of floor. The player's own feet are in steps.py
and louder than all of these. Which person wears what is written in src/audio/feet.ts.
"""

from __future__ import annotations

from typing import Callable, NamedTuple

import numpy as np

from lib.dsp import band, decay, high, low, mix, norm, samples, shape, speed, through, tilt
from lib.files import clip
from lib.measure import RATE, gain
from lib.recipe import sound, stream
from lib.synth import Body, board, body, box, floor, grains, noise, push, rub, settle, shelf_air, strike

REAL = "footsteps-0/0"
MORE = "100-cc0-sfx-2/sfx100v2_"


class Shoe(NamedTuple):
    """How a foot comes down. Contacts in ms: the shorter, the harder the sole."""

    heel: float
    toe: float
    #: Seconds from heel to toe.
    roll: tuple[float, float]
    toe_db: float
    #: Dust and grit under the sole.
    grit: float
    grit_db: float
    #: What the shoe itself is made of, if one hears it, and how loud.
    own: Callable[[np.random.Generator], Body] | None
    own_db: float
    #: Weight on the floor: how much of its deep tones answers.
    deep: float
    level: float


SHOES = {
    # A leather sole with a heel of its own: tock, and the sole after it.
    "leather": Shoe(0.42, 1.5, (0.062, 0.08), -9, 1300, -15, lambda rng: body(rng, (1, 1.7, 2.6, 3.9, 5.5), rng.uniform(860, 1050), 0.02, -1.5, 0.4, 0.05), 0, -9, -31),
    # Crêpe and rubber: nearly nothing but weight.
    "rubber": Shoe(3.0, 3.8, (0.075, 0.1), -5, 1300, -9, None, 0, 0, -33),
    # Wood on wood, and hollow.
    "clog": Shoe(0.9, 1.3, (0.05, 0.07), -4, 500, -20, lambda rng: body(rng, (1, 1.62, 2.4, 3.3, 4.7, 6.2), rng.uniform(430, 540), 0.055, -2, 0.5, 0.04), 3, -9, -30.5),
    # Small canvas shoes: light, quick, a little slap.
    "sneaker": Shoe(1.6, 1.9, (0.038, 0.055), -3, 1900, -10, None, 0, -16, -33),
    # Work boots and gumboots: slow, broad, and the shaft moves.
    "boot": Shoe(2.2, 3.2, (0.085, 0.115), -4, 2100, -7, lambda rng: box(rng, rng.uniform(150, 185), 0.05), -5, 2, -30.5),
    # Slippers, sandals, soft soles: they brush, and slap once against the foot.
    "slipper": Shoe(6.0, 6.5, (0.08, 0.11), -3, 2600, -5, None, 0, -5, -34),
}


def _wood(rng, deep: float) -> Body:
    return floor(rng, rng.uniform(92, 112), 0.08).times(db=deep) + board(rng, rng.uniform(200, 270), 0.05).times(db=-2)


def _terrazzo(rng, deep: float) -> Body:
    return body(rng, (1, 1.43, 2.1, 2.8, 3.9, 5.2, 7.1), rng.uniform(330, 430), 0.026, -0.8, 0.35, 0.06) + body(rng, (1, 1.8), 130, 0.03, -3).times(db=deep - 9)


def _pavement(rng, deep: float) -> Body:
    return body(rng, (1, 1.6, 2.5, 3.8, 5.6), rng.uniform(185, 245), 0.02, -2.5, 0.3, 0.08).times(db=0.5 * deep)


#: The floor, how much it swallows of the grit, its reverberation, and recordings that fit.
GROUNDS = {
    "wood": (_wood, 0, 3800, (0.05, -18), (REAL + "3-footstep", REAL + "4-footstep", MORE + "footstep_wood_03", MORE + "footstep_wood_04")),
    "terrazzo": (_terrazzo, 1, 7000, (0.07, -16), (REAL + "1-footstep_0", REAL + "5-footstep", MORE + "footstep_01")),
    "pavement": (_pavement, 7, 6500, (0.02, -24), (REAL + "2-footstep", REAL + "6-footstep", MORE + "footstep_02")),
}


def step(rng, i: int, shoe: Shoe, ground: str):
    """Heel, roll, toe; the floor answers to each, and the shoe too if it is hard."""
    under, grit_more, bright, air, recordings = GROUNDS[ground]
    roll = rng.uniform(*shoe.roll)
    slab = under(rng, shoe.deep)
    heel, toe = settle(rng, shoe.heel, 2, 0.018, 6), settle(rng, shoe.toe, 2, 0.02, 6)
    real = decay(clip(recordings[i % len(recordings)], seconds=0.15, above=110 if ground == "wood" else 200), 0.12)
    real = speed(real, rng.uniform(0.92, 1.14))
    if shoe.heel > 2:
        real = low(real, 2600 if shoe.heel < 5 else 1500)
    layers = [(strike(rng, slab, heel, 0.1), 0), (strike(rng, slab, toe, 0.08), shoe.toe_db, roll), (real, -6)]
    if shoe.own:
        own = shoe.own(rng)
        layers += [(strike(rng, own, heel, 0.07), shoe.own_db), (strike(rng, own, toe, 0.05), shoe.own_db + shoe.toe_db - 3, roll)]
    dust = shape(low(grains(rng, roll + 0.05, lambda w: shoe.grit * np.sin(np.pi * w) ** 0.7, 1.0), bright), [(0, 0.3), (roll, 1), (roll + 0.05, 0)])
    layers.append((high(dust, 500), shoe.grit_db + grit_more, 0.004))
    if shoe is SHOES["slipper"]:
        brush = rub(rng, 0.12, lambda w: np.sin(np.pi * w) ** 0.8, 3200, 2600)
        slap = strike(rng, box(rng, 420, 0.025), push(1.6), 0.03)
        layers += [(band(brush, 350, 3200), -3), (slap, -8, roll + 0.03)]
    if shoe is SHOES["boot"] and i % 3 == 1:
        # The shaft of the boot gives a little.
        layers.append((strike(rng, box(rng, 520, 0.02), rub(rng, 0.06, lambda w: np.sin(np.pi * w), 300, 2200), 0.03), -14, roll * 0.6))
    if shoe is SHOES["rubber"] and ground == "terrazzo" and i == 4:
        # Once in a while a rubber sole sings on polished stone.
        n = samples(0.045)
        f = np.linspace(1500, 1900, n) * (1 + 0.01 * np.cumsum(rng.standard_normal(n)) / np.sqrt(n))
        layers.append((np.sin(2 * np.pi * np.cumsum(f) / RATE) * np.hanning(n), -15, roll))
    return through(mix(*layers), shelf_air(rng, *air))


def _recipe(shoe: str, ground: str):
    @sound(f"tread_{shoe}_{ground}", "steps", variants=6, level=SHOES[shoe].level)
    def tread(rng, i):
        return step(rng, i, SHOES[shoe], ground)


for _shoe in SHOES:
    for _ground in GROUNDS:
        _recipe(_shoe, _ground)


@sound("wipe_feet", "people", variants=4, level=-31)
def wipe_feet(rng, i):
    """Twice over the mat inside the door: coarse coir under a sole."""

    def one(length):
        stroke = rub(rng, length, lambda w: np.sin(np.pi * (0.2 + 0.8 * w)) ** 0.6, 2600, 3000)
        return mix((band(stroke, 260, 3600), 0), (low(strike(rng, floor(rng, 105, 0.05), stroke, 0.05), 700), -6))

    a, b = rng.uniform(0.15, 0.19), rng.uniform(0.13, 0.17)
    return mix((one(a), 0), (one(b), -2.5, a + rng.uniform(0.05, 0.09)))


@sound("cane", "people", variants=5, level=-30.5)
def cane(rng, i):
    """A stick with a rubber foot that has worn through to the brass."""
    stick = body(rng, (1, 2.4, 4.1, 6.3), rng.uniform(560, 660), 0.045, -4, 0.5, 0.04)
    hit = settle(rng, 0.8, 2, 0.012, 9)
    return through(mix((strike(rng, stick, hit, 0.07), 0), (strike(rng, board(rng, 230, 0.05), hit, 0.07), -2)), shelf_air(rng, 0.05, -18))


@sound("upstairs", "people", variants=6, level=-32, tail=0.05)
def upstairs(rng, i):
    """Aunt Dot walks over the ceiling in felt slippers: joists and plaster, no shoe at all. Now and then a board of hers."""
    joists = body(rng, (1, 1.35, 1.8, 2.4, 3.1, 4.2, 5.6), rng.uniform(74, 88), 0.17, -3.5, 0.5, 0.05)
    # Small loudspeakers have nothing down there; the plaster carries it.
    plaster = body(rng, (1, 1.5, 2.2, 3.1), rng.uniform(215, 260), 0.07, -4, 0.5, 0.05)
    layers = [(strike(rng, joists, push(9), 0.24), -2), (strike(rng, plaster, push(3.2), 0.1), 0), (strike(rng, joists, push(11), 0.2), -8, 0.12), (strike(rng, plaster, push(4), 0.1), -7, 0.12)]
    if i % 3 == 2:
        layers.append((low(creak(rng, 0.2, (34, 80, 52), board(rng, 330, 0.03)), 900), -7, 0.08))
    return low(mix(*layers), 900)


def creak(rng, seconds: float, pace, wood: Body, uneven: float = 0.16):
    """
    Dry wood or a dry hinge gives way in small jerks. `pace` are jerks per second along the way; each one pushes the
    body once, so that slow ones are heard as clicks and quick ones as a tone.
    """
    course = np.interp(np.linspace(0, 1, 64), np.linspace(0, 1, len(pace)), pace)
    out = np.zeros(samples(seconds) + 64)
    at = 0.0
    while at < seconds:
        way = at / seconds
        n = samples(at)
        p = push(0.35) * np.exp(rng.normal(0, 0.45)) * np.sin(np.pi * min(1, 0.08 + way)) ** 0.7
        out[n : n + len(p)] += p[: len(out) - n]
        at += np.exp(rng.normal(0, uneven)) / course[min(63, int(way * 64))]
    return strike(rng, wood, out, float(min(0.2, wood.ring.max())))


BUSTLE = 13.0


@sound("bustle", "ambience", loop=BUSTLE, level=-35)
def bustle(rng, i):
    """
    Many people at once, none of them near: soles, sleeves, something set down, all of it run together by the room. The
    feet of whoever is close are played one by one; this stands for the rest.
    """
    n = samples(BUSTLE)
    out = np.zeros(n)
    kinds, weights = ("leather", "rubber", "sneaker", "boot", "slipper"), (0.2, 0.42, 0.13, 0.13, 0.12)

    def add(x, at, db):
        where = (samples(at) + np.arange(len(x))) % n
        np.add.at(out, where, norm(x) * gain(db))

    # Nine walkers with a pace of their own, who start and stop, are a crowd; evenly strewn steps would be rain.
    for walker in range(9):
        at, own = rng.uniform(0, BUSTLE), stream("bustle", walker)
        shoe = SHOES[own.choice(kinds, p=weights)]
        steps = [step(own, k, shoe, "wood") for k in range(4)]
        end, pace, near = at + BUSTLE, own.uniform(0.47, 0.66), own.uniform(-12, -3)
        while at < end:
            for k in range(own.integers(3, 9)):
                add(steps[own.integers(4)], at % BUSTLE, near + own.uniform(-2.5, 1.5))
                at += pace * own.uniform(0.95, 1.05)
            at += own.uniform(1.0, 4.5)
    for _ in range(26):
        length = rng.uniform(0.2, 0.5)
        add(shape(band(noise(rng, length, -2), 350, 2400), [(0, 0), (length * 0.4, 1), (length, 0)]), rng.uniform(0, BUSTLE), rng.uniform(-24, -15))
    # The room takes off the edges. Round, so that the loop stays one.
    tail = low(rng.standard_normal(n), 2600, 1) * np.exp(-6.91 * np.arange(n) / RATE / 0.55)
    tail[: samples(0.004)] *= np.linspace(0, 1, samples(0.004))
    wet = np.fft.irfft(np.fft.rfft(out) * np.fft.rfft(tail), n)
    dull = np.fft.rfftfreq(n, 1 / RATE)
    mixed = norm(out) * gain(-13) + norm(wet)
    # What is left over at the other end of a room: neither the thump nor the click.
    colour = 1 / (1 + (dull / 2200) ** 2) / (1 + (330 / np.maximum(dull, 1)) ** 4)
    return np.fft.irfft(np.fft.rfft(mixed) * colour, n)
