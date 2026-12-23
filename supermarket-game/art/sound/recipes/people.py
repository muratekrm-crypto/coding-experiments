"""What other people do with their hands: goods into a wire basket, a tin that is turned round, purses, bags, wheels."""

from __future__ import annotations

import numpy as np

from lib.dsp import band, bell, decay, high, low, mix, norm, periodic, periodic_noise, samples, shape, speed, through, tilt
from lib.files import clip
from lib.measure import RATE, gain
from lib.recipe import sound
from lib.synth import GLASS, TIN, Body, body, box, board, crackle, grains, noise, push, rub, settle, shelf_air, strike

MORE = "100-cc0-sfx-2/sfx100v2_"
BITS = "202-more-sound-effects/"
RPG = "80-cc0-rpg-sfx/"
OLD = "rpg-sound-pack/"
CARDS = "54-casino-sound-effects-cards-dice-chips/"

#: Steel wire, spot-welded and enamelled: many thin bars that ring together and stop at once.
WIRE = (1, 1.31, 1.77, 2.2, 2.85, 3.6, 4.35, 5.4, 6.6, 8.1, 9.9)


def _from(names, i):
    return names[i % len(names)]


def wires(rng, f: float = 620, ring: float = 0.075) -> Body:
    return body(rng, WIRE, f, ring, -1.8, 0.35, 0.05, pairs=0.02)


def tin(rng, f: float, ring: float = 0.1) -> Body:
    return body(rng, TIN, f, ring, -1.6, 0.75, 0.025, pairs=0.012)


def jar(rng, f: float, ring: float = 0.13) -> Body:
    return body(rng, GLASS, f, ring, -1.0, 0.6, 0.02, pairs=0.004)


# ---------------------------------------------------------------- into the basket

def _laid(rng, thing: Body, contact: float, skin, wire_db: float):
    """Something is let down onto the wires: they give, answer, and it leans over against the side."""
    touch = settle(rng, contact, 3, 0.03, 6)
    side = settle(rng, contact * 0.8, 2, 0.02, 7)
    late = rng.uniform(0.055, 0.1)
    return mix(
        (strike(rng, thing, touch, 0.12), 0),
        (strike(rng, wires(rng, rng.uniform(560, 700)), touch, 0.1), wire_db),
        (strike(rng, thing.times(1.02, 0.8), side, 0.1), -9, late),
        (strike(rng, wires(rng, rng.uniform(640, 820)), side, 0.09), wire_db - 6, late),
        skin,
    )


@sound("lay_tin", "people", variants=5, level=-29)
def lay_tin(rng, i):
    real = decay(clip(_from([MORE + "metal_hit_02", MORE + "metal_06", "100-cc0-sfx/metal_11"], i), seconds=0.09, above=400), 0.07)
    return _laid(rng, tin(rng, rng.uniform(720, 980), 0.09), 0.55, (real, -9), -4)


@sound("lay_glass", "people", variants=5, level=-29)
def lay_glass(rng, i):
    real = decay(clip(_from([MORE + "glass_04", MORE + "glass_01", "100-cc0-sfx/glass_02"], i), seconds=0.09, above=600), 0.07)
    return _laid(rng, jar(rng, rng.uniform(1150, 1600), 0.12), 0.35, (real, -10), -5)


@sound("lay_card", "people", variants=5, level=-30)
def lay_card(rng, i):
    real = decay(clip(CARDS + f"card-place-{i % 4 + 1}", seconds=0.09, above=250), 0.08)
    return _laid(rng, box(rng, rng.uniform(270, 380), 0.05), 1.5, (real, -4), -11)


@sound("lay_bag", "people", variants=5, level=-30)
def lay_bag(rng, i):
    real = clip(BITS + _from(["Plastic/Plastic_08", "Paper & Stationery/Stationery_35", "Plastic/Plastic_11", "Paper & Stationery/Stationery_29", "Plastic/Plastic_07"], i), seconds=0.17, above=500)
    foil = crackle(rng, 0.12, lambda w: 700 * np.exp(-2.5 * w), 1.1, 0.0009, 3800)
    return mix((_laid(rng, box(rng, rng.uniform(190, 260), 0.045), 2.6, (low(real, 7000), -3), -13), 0), (foil, -9, 0.004))


@sound("knock_tin", "people", variants=5, level=-30.5)
def knock_tin(rng, i):
    """The tin that lies there already is pushed: rim on rim, once and a half."""
    a, b = tin(rng, rng.uniform(820, 1080), 0.12), tin(rng, rng.uniform(1150, 1500), 0.1)
    touch = settle(rng, 0.3, 2 + i % 2, 0.03, 6)
    return mix((strike(rng, a, touch, 0.14), 0), (strike(rng, b, touch, 0.12), -2), (strike(rng, wires(rng), touch, 0.06), -12))


@sound("knock_glass", "people", variants=5, level=-30.5)
def knock_glass(rng, i):
    """Two full jars touch at the shoulder."""
    a, b = jar(rng, rng.uniform(1500, 1900), 0.16), jar(rng, rng.uniform(2100, 2700), 0.13)
    touch = settle(rng, 0.2, 2 + i % 2, 0.035, 7)
    return mix((strike(rng, a, touch, 0.18), 0), (strike(rng, b, touch, 0.15), -3), (strike(rng, wires(rng), touch, 0.06), -14))


# ---------------------------------------------------------------- a hand on the goods

def _finger(rng, seconds: float):
    """Skin over paper, then the grip."""
    return shape(band(rub(rng, seconds, lambda w: np.sin(np.pi * (0.25 + 0.75 * w)) ** 0.8, 2400, 2600), 300, 3000), [(0, 1), (seconds * 0.4, 0.9), (seconds, 0.1)])


@sound("touch_tin", "people", variants=5, level=-31.5)
def touch_tin(rng, i):
    """A tin is lifted a little, turned to read it, and stands again."""
    turn = rub(rng, 0.14, lambda w: np.sin(np.pi * w) ** 0.7 * (0.7 + 0.3 * np.sin(17 * w)), 1500, 4200)
    shell = tin(rng, rng.uniform(760, 960), 0.05)
    nail = strike(rng, tin(rng, rng.uniform(1300, 1700), 0.07), push(0.4), 0.08)
    stand = strike(rng, shell + board(rng, 260, 0.04).times(db=-3), settle(rng, 0.8, 3, 0.02, 6), 0.08)
    return mix((_finger(rng, 0.09), -6), (nail, -8, 0.004), (strike(rng, shell, turn, 0.05), -5, 0.05), (stand, 0, 0.21 + rng.uniform(0, 0.03)))


@sound("touch_glass", "people", variants=5, level=-31.5)
def touch_glass(rng, i):
    turn = rub(rng, 0.13, lambda w: np.sin(np.pi * w) ** 0.7, 1300, 5200)
    wall = jar(rng, rng.uniform(1250, 1600), 0.07)
    nail = strike(rng, jar(rng, rng.uniform(1900, 2500), 0.12), push(0.3), 0.13)
    stand = strike(rng, wall + board(rng, 270, 0.04).times(db=-2), settle(rng, 0.6, 3, 0.018, 7), 0.09)
    return mix((_finger(rng, 0.08), -7), (nail, -7, 0.004), (strike(rng, wall, turn, 0.05), -10, 0.05), (stand, 0, 0.2 + rng.uniform(0, 0.03)))


@sound("touch_card", "people", variants=5, level=-31.5)
def touch_card(rng, i):
    slide = clip(CARDS + f"card-slide-{i % 8 + 1}", seconds=0.15, above=350)
    stand = strike(rng, box(rng, rng.uniform(280, 380), 0.045), settle(rng, 1.7, 2, 0.018, 6), 0.07)
    thumb = strike(rng, box(rng, rng.uniform(420, 560), 0.03), push(2), 0.04)
    return mix((low(slide, 6000), -3), (thumb, -5), (stand, 0, 0.19 + rng.uniform(0, 0.03)))


@sound("touch_bag", "people", variants=5, level=-31.5)
def touch_bag(rng, i):
    real = clip(BITS + _from(["Plastic/Plastic_02", "Plastic/Plastic_05", "Paper & Stationery/Stationery_42", "Plastic/Plastic_10", "Paper & Stationery/Stationery_41"], i), seconds=0.24, above=500, below=22)
    foil = crackle(rng, 0.2, lambda w: 420 * np.sin(np.pi * w) ** 0.8, 1.1, 0.001, 3000)
    return mix((low(real, 7000), 0), (foil, -4), (strike(rng, box(rng, 210, 0.04), push(3), 0.05), -8, 0.19))


# ---------------------------------------------------------------- the basket itself

def _hinge(rng, length: float, rate):
    """The bow of the handle turns in its two eyes and catches in the enamel."""
    out = np.zeros(samples(length))
    at = 0.0
    while at < length - 0.01:
        way = at / length
        n = samples(at)
        p = push(0.18) * np.exp(rng.normal(0, 0.5)) * np.sin(np.pi * (0.3 + 0.65 * way))
        out[n : n + len(p)] += p[: len(out) - n]
        at += np.exp(rng.normal(0, 0.12)) / np.interp(way, (0, 0.5, 1), rate)
    return strike(rng, body(rng, (1, 1.52, 2.23, 3.1, 4.4), rng.uniform(1050, 1500), 0.022, -2, 0.4, 0.05), out, 0.03)


@sound("basket_creak", "people", variants=6, level=-32.5)
def basket_creak(rng, i):
    """Carried on the arm, it swings a little at every second step."""
    peak = rng.uniform(210, 330)
    a = _hinge(rng, rng.uniform(0.1, 0.17), (90, peak, 130))
    layers = [(a, 0), (strike(rng, wires(rng, 700, 0.05), push(0.5), 0.05), -11, 0.02)]
    if i % 2:
        layers.append((_hinge(rng, 0.08, (120, peak * 0.8, 90)), -6, rng.uniform(0.2, 0.27)))
    return mix(*layers)


@sound("basket_take", "people", variants=4, level=-28.5)
def basket_take(rng, i):
    """Off the stack: it comes out of the next one with a scrape, and the handle falls to the side."""
    pull = rub(rng, 0.2, lambda w: np.sin(np.pi * (0.1 + 0.9 * w)) ** 0.7 * (0.65 + 0.35 * np.sin(31 * w)), 1500, 6000)
    scrape = strike(rng, wires(rng, 640, 0.09), pull, 0.1)
    real = decay(clip(OLD + f"metal-small{i % 3 + 1}", seconds=0.2, above=500), 0.18)
    handle = strike(rng, wires(rng, 880, 0.09), settle(rng, 0.35, 4, 0.07, 4), 0.1)
    return through(mix((scrape, 0), (low(real, 7000), -9, 0.05), (handle, -2, 0.24)), shelf_air(rng, 0.05, -18))


@sound("basket_down", "people", variants=4, level=-28)
def basket_down(rng, i):
    """Set down with goods in it: wire on wood, then the handle, then what is inside finds its place."""
    foot = settle(rng, 1.1, 3, 0.03, 5)
    ground = strike(rng, board(rng, rng.uniform(170, 210), 0.07), foot, 0.1)
    frame = strike(rng, wires(rng, rng.uniform(480, 560), 0.1), settle(rng, 0.5, 3, 0.035, 5), 0.12)
    handle = strike(rng, wires(rng, 900, 0.1), settle(rng, 0.35, 4, 0.08, 4), 0.11)
    inside = strike(rng, tin(rng, rng.uniform(800, 1100), 0.08), push(0.6), 0.09)
    return through(mix((ground, 0), (frame, -1), (inside, -9, 0.045), (handle, -5, 0.15 + rng.uniform(0, 0.04))), shelf_air(rng, 0.06, -17))


# ---------------------------------------------------------------- clothes, purses, bags

@sound("coat", "people", variants=5, level=-32)
def coat(rng, i):
    """Something heavy turns round with somebody in it: wool, oilskin, a stiff apron."""
    real = clip((OLD + "cloth-heavy", OLD + "cloth", BITS + "Cloth/Cloth_01", BITS + "Cloth/Cloth_07", BITS + "Cloth/Cloth_04")[i], seconds=0.34, above=220, below=20)
    length = rng.uniform(0.3, 0.38)
    fold = shape(band(rub(rng, length, lambda w: np.abs(np.sin(np.pi * (w * 1.4 + 0.16))) ** 0.8, 3200, 2400), 260, 2800), [(0, 0.55), (length * 0.35, 1), (length, 0)])
    return mix((low(real, 3800), -2), (fold, 0))


@sound("stoop", "people", variants=5, level=-31.5)
def stoop(rng, i):
    """Down to the lowest board: trousers, the ball of the foot, and a hand on the shelf."""
    cloth = clip(BITS + f"Cloth/Cloth_0{(4, 5, 7, 6, 1)[i]}", seconds=0.3, above=240)
    foot = strike(rng, board(rng, rng.uniform(190, 250), 0.05), push(4), 0.07)
    sole = band(rub(rng, 0.1, lambda w: np.sin(np.pi * w), 1800, 2400), 300, 2600)
    hand = strike(rng, board(rng, rng.uniform(300, 380), 0.045), settle(rng, 2.0, 2, 0.02, 6), 0.06)
    return mix((low(cloth, 4000), 0), (sole, -9, 0.12), (foot, -5, 0.2), (hand, -4, rng.uniform(0.34, 0.42)))


@sound("purse_open", "people", variants=5, level=-29)
def purse_open(rng, i):
    """The two brass balls let go of each other, and a finger stirs in small change."""
    clasp = decay(clip("small-metal-clasp-open-close-switching/small_metal_clasp", seconds=0.07, above=500), 0.06) if i == 0 else None
    snap = strike(rng, body(rng, (1, 1.7, 2.6, 3.8), rng.uniform(1900, 2400), 0.03, -2, 0.4, 0.05), settle(rng, 0.3, 2, 0.006, 3), 0.04)
    stir = clip(BITS + f"Money/Money_{('04', '08', '12', '16', '20')[i]}", seconds=0.42, above=900, below=18)
    layers = [(snap, 0), (shape(low(stir, 9000), [(0, 0), (0.05, 0.8), (0.25, 1), (0.42, 0)]), -4, 0.12)]
    return mix(*layers, *([(clasp, -4)] if clasp is not None else []))


@sound("purse_shut", "people", variants=4, level=-29.5)
def purse_shut(rng, i):
    snap = strike(rng, body(rng, (1, 1.7, 2.6, 3.8), rng.uniform(1500, 1850), 0.04, -2, 0.4, 0.05) + box(rng, 380, 0.03).times(db=-6), settle(rng, 0.35, 2, 0.008, 4), 0.05)
    coins = decay(clip(f"{RPG}item_coins_0{i % 3 + 1}", seconds=0.2, above=1200), 0.2)
    return mix((snap, 0), (coins, -11, 0.01))


@sound("bag_up", "people", variants=5, level=-28.5)
def bag_up(rng, i):
    """A full paper bag is taken under the arm: it crackles where it is gripped, and what is in it leans over."""
    real = clip(_from(["various-paper-sound-effects/WAV/Paper Crushed - 1", BITS + "Paper & Stationery/Stationery_41", "various-paper-sound-effects/WAV/Paper Sound - 1", BITS + "Paper & Stationery/Stationery_42", "various-paper-sound-effects/WAV/Paper Crushed - 2"], i), seconds=0.45, above=350, below=20)
    folds = crackle(rng, 0.4, lambda w: 380 * np.sin(np.pi * np.sqrt(w)) ** 0.8, 1.2, 0.0014, 2200)
    lean = strike(rng, box(rng, rng.uniform(170, 220), 0.06), settle(rng, 2.6, 3, 0.04, 5), 0.09)
    return mix((low(real, 6500), 0), (low(folds, 7000), -5), (lean, -6, rng.uniform(0.14, 0.2)))


# ---------------------------------------------------------------- what one hears of some people before they come

@sound("keys", "people", variants=5, level=-31.5)
def keys(rng, i):
    """Eleven room keys on a ring, at every other step."""
    real = decay(clip(_from([RPG + "chain_02", OLD + "metal-small3", BITS + "Keys, Locks, Door/Key_Lock_Door_30", RPG + "chain_01", OLD + "metal-small1"], i), seconds=0.2, above=1500), 0.2)
    layers = [(low(real, 9500), -3)]
    for _ in range(5):
        key = body(rng, (1, 2.1, 3.4, 5.0), rng.uniform(2300, 3900), 0.09, -1.5, 0.5, 0.03, 0.004)
        layers.append((strike(rng, key, push(0.16), 0.1), rng.uniform(-9, -1), rng.uniform(0, 0.13)))
    return mix(*layers)


@sound("bottles", "people", variants=5, level=-31.5)
def bottles(rng, i):
    """A crate of empty bottles walks past: hollow, and each a little different."""
    layers = []
    at = 0.0
    for k in range(2 + i % 3):
        glass = jar(rng, rng.uniform(1700, 3100), 0.2)
        neck = body(rng, (1, 2.9), rng.uniform(330, 420), 0.05, -8)
        layers.append((strike(rng, glass + neck.times(db=-9), push(0.18), 0.22), rng.uniform(-6, 0), at))
        at += rng.uniform(0.03, 0.09)
    return mix(*layers, (strike(rng, box(rng, 260, 0.04), push(1.5), 0.05), -10))


def _rolling(rng, seconds: float, turn: float, colour, bumps: int):
    """A wheel is never quite round, and the floor never quite flat. `turn` seconds for one revolution."""
    n = samples(seconds)
    t = np.arange(n) / RATE
    turns = round(seconds / turn)
    beat = 0.5 + 0.5 * np.cos(2 * np.pi * turns * t / seconds)
    base = periodic_noise(rng, seconds, colour) * (0.6 + 0.25 * beat + 0.15 * periodic(rng, seconds, 0.5, 5, 9))
    joints = np.zeros(n)
    for k in range(bumps):
        # Every board has an edge.
        at = samples((k + rng.uniform(0.2, 0.8)) * seconds / bumps)
        hit = norm(strike(rng, board(rng, rng.uniform(170, 260), 0.045), settle(rng, 2.4, 2, 0.05, 3), 0.06)) * gain(rng.uniform(-9, -2))
        np.add.at(joints, (at + np.arange(len(hit))) % n, hit)
    return base, joints, turns


@sound("pram", "ambience", loop=6.0, level=-33)
def pram(rng, i):
    """High wheels on leaf springs: a soft roll, a squeak once in every turn, and the hood that nods."""

    def colour(f):
        return np.interp(np.log2(np.maximum(f, 1)), np.log2([40, 110, 260, 700, 1800, 5000, 16000]), [-20, -4, 0, -7, -18, -34, -60])

    base, joints, turns = _rolling(rng, 6.0, 0.86, colour, 11)
    squeaks = np.zeros(samples(6.0))
    for k in range(turns):
        length = rng.uniform(0.05, 0.08)
        t = np.arange(samples(length)) / RATE
        f = rng.uniform(1180, 1260) + 900 * t
        squeak = (np.sin(2 * np.pi * f * t) + 0.4 * np.sin(4 * np.pi * f * t)) * np.hanning(len(t)) * gain(rng.uniform(-12, -3))
        at = samples((k + rng.uniform(-0.03, 0.03)) * 6.0 / turns)
        np.add.at(squeaks, (at + np.arange(len(squeak))) % len(squeaks), squeak)
    return norm(base) * 0.2 + joints * 0.75 + squeaks * 0.3


@sound("wheelchair", "ambience", loop=6.0, level=-34)
def wheelchair(rng, i):
    """Narrow rubber and good bearings: it whispers, and ticks where a spoke has a scratch."""

    def colour(f):
        return np.interp(np.log2(np.maximum(f, 1)), np.log2([40, 120, 300, 900, 2400, 6000, 16000]), [-24, -8, -3, 0, -9, -28, -55])

    base, joints, turns = _rolling(rng, 6.0, 1.2, colour, 13)
    ticks = np.zeros(samples(6.0))
    spoke = norm(strike(rng, body(rng, (1, 1.9, 3.3), 2100, 0.03, -2), push(0.25), 0.04))
    for k in range(turns * 2):
        at = samples((k + rng.uniform(-0.04, 0.04)) * 6.0 / turns / 2)
        np.add.at(ticks, (at + np.arange(len(spoke))) % len(ticks), spoke * gain(rng.uniform(-14, -5) - 6 * (k % 2)))
    return norm(base) * 0.2 + joints * 0.35 + ticks * 0.6
