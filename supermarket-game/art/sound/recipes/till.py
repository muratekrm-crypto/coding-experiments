"""The checkout: scanner, belt, bag, drawer, coins, notes, the card imprinter. Heard hundreds of times a day, so all of it is kind."""

from __future__ import annotations

import numpy as np

from lib.dsp import around, band, decay, low, mix, norm, periodic, periodic_noise, samples, shape, speed, through, tilt
from lib.files import clip
from lib.measure import RATE, gain
from lib.recipe import sound
from lib.synth import COIN, board, body, box, crackle, noise, push, response, rub, settle, shelf_air, strike, tone

BITS = "202-more-sound-effects/"
PENS = BITS + "Paper & Stationery/Stationery_"
KEYS = BITS + "Keys, Locks, Door/Key_Lock_Door_"
COINS = BITS + "Money/Money_"
PAPER = "various-paper-sound-effects/WAV/"
CARDS = "54-casino-sound-effects-cards-dice-chips/"
HITS = "75-cc0-breaking-falling-hit-sfx/bfh1_"
MORE = "100-cc0-sfx-2/sfx100v2_"


def _from(names, i):
    return names[i % len(names)]


#: Every third or fourth semitone from F5 to D7, so that no note is moved by more than two.
SCAN_NOTES = [440 * 2 ** ((note - 69) / 12) for note in (77, 80, 83, 86, 89, 92, 95, 98)]


@sound("scan", "till", variants=2, pitches=SCAN_NOTES)
def scan(rng, i, f):
    """
    The scanner's note. A small tone bar behind a lamp, more vibraphone than machine: soft start, round body, an octave
    that is gone at once, a breath of felt, and two voices three cents apart so that it is never quite the same.
    """
    n = 0.26
    ring = 0.3 * (1000 / f) ** 0.35
    drift = 2 ** (rng.uniform(-1.5, 1.5) / 1200)
    main = [(1, 0, ring), (2, -15, ring * 0.42), (3, -25, ring * 0.25), (3.98, -19, ring * 0.16), (6.7, -33, ring * 0.07)]
    voice = tone(f * drift, n, main) + 0.55 * tone(f * drift * 2 ** (3.2 / 1200), n, main[:3], rng.uniform(0, 1))
    start = np.minimum(1, np.arange(len(voice)) / samples(0.0035)) ** 0.7
    felt = decay(band(noise(rng, 0.03), 700, 3800), 0.02)
    # The relay behind it, once, far below the tone.
    relay = decay(clip(_from(["51-ui-sound-effects-buttons-switches-and-clicks/switch10", KEYS + "30"], i), seconds=0.02, above=900), 0.018)
    warm = np.tanh(norm(voice * start) * 0.9)
    return through(mix((warm, 0), (felt, -21), (relay, -24)), shelf_air(rng, 0.06, -21))


@sound("scan_miss", "till", variants=2, level=-21.5)
def scan_miss(rng, i):
    """The label did not read: the same bar, damped by a finger, low."""
    voice = tone(233.1 * (1 + 0.004 * i), 0.14, [(1, 0, 0.12), (2, -8, 0.08), (3, -16, 0.05), (3.98, -14, 0.04)])
    knock = strike(rng, box(rng, rng.uniform(240, 330), 0.05), settle(rng, 2.5, 2, 0.02, 4), 0.07)
    return mix((voice, 0), (knock, 0))


BELT = 4.0


@sound("belt", "till", loop=BELT, level=-21.5)
def belt(rng, i):
    """The short belt: a small motor in rubber feet, rollers, and the seam of the belt that comes round every second."""
    t = np.arange(samples(BELT)) / RATE
    wobble = 1.5 * periodic(rng, BELT, 0.5, 6)
    out = np.zeros(len(t))
    for f, db in [(50, -10), (100, 0), (150, -9), (200, -5), (300, -12), (400, -15), (600, -20), (1175, -25), (1190, -27)]:
        f = around(t, f, BELT)
        out += gain(db) * np.sin(2 * np.pi * f * t + rng.random() * 6.28 + wobble * f / 200)
    rollers = periodic_noise(rng, BELT, lambda f: -4.5 * np.log2(np.maximum(f, 90) / 90) - 30 * (f < 70) - 0.004 * np.maximum(f - 5000, 0))
    rollers *= 1 + 0.35 * np.sin(2 * np.pi * around(t, 6, BELT) * t) + 0.2 * periodic(rng, BELT, 1, 12)
    x = norm(out) * gain(-4) + rollers
    for k in range(4):
        seam = norm(strike(rng, box(rng, 210, 0.05), settle(rng, 4, 2, 0.03, 5), 0.09)) * 0.5 * (1 + 0.15 * rng.standard_normal())
        at = samples(0.35 + k)
        x[at : at + len(seam)] += seam
    return x


@sound("into_bag", "till", variants=5, level=-21.5)
def into_bag(rng, i):
    """Something slides into a paper bag."""
    real = clip(_from(["100-cc0-sfx/paper_01", "100-cc0-sfx/paper_04", PAPER + "Paper Sound - 2", PAPER + "Paper Sound - 1", "100-cc0-sfx/paper_03"], i), seconds=0.26, above=260, below=18)
    folds = crackle(rng, 0.22, lambda w: 420 * np.exp(-2.5 * w), 1.1, 0.0014, 2300)
    drop = strike(rng, box(rng, rng.uniform(150, 200), 0.05), settle(rng, 4, 2, 0.02, 6), 0.08)
    return mix((tilt(low(real, 8000), -1.5), 0), (folds, -8), (drop, -5, 0.05))


@sound("drawer_open", "till", variants=4, level=-20)
def drawer_open(rng, i):
    """The bell first, then the spring pushes the drawer out on its rollers, and the coins in it slide forward."""
    f = 1568.0
    # A thick little gong inside the till: one stroke, two close voices that beat.
    gong = body(rng, (1, 2.71, 5.15, 8.43), f, 1.1, -5, 0.9, 0.004, 0.0021)
    ring = strike(rng, gong, push(0.35), 1.1)
    # A real counter bell, slowed until its lowest tone is ours: it brings the grit of the hammer and the upper tones.
    hammer = decay(speed(clip("100-cc0-sfx/bell_01", seconds=0.9, above=500), f / 1856), 0.9)
    latch = clip(KEYS + ("36", "33", "40", "35")[i], seconds=0.09, above=200)
    rollers = rub(rng, 0.2, lambda w: np.sin(np.pi * (0.1 + 0.9 * w)) ** 0.7, 1500, 3600)
    run = strike(rng, body(rng, (1, 1.6, 2.4, 3.7, 5.2), 420, 0.04, -3), rollers, 0.05)
    stop = strike(rng, box(rng, 170, 0.08) + board(rng, 260, 0.05).times(db=-3), settle(rng, 2.2, 3, 0.03, 5), 0.12)
    coins = clip(COINS + ("26", "22", "24", "19")[i], seconds=0.22, above=1200, below=20)
    return through(mix((ring, -7), (hammer, 0), (latch, -7), (run, -6, 0.03), (stop, -3, 0.2), (coins, -12, 0.2)), shelf_air(rng, 0.07, -18))


@sound("drawer_close", "till", variants=4, level=-20.5)
def drawer_close(rng, i):
    """Pushed home with the hip."""
    rollers = rub(rng, 0.15, lambda w: 0.3 + 0.7 * w, 1500, 3600)
    run = strike(rng, body(rng, (1, 1.6, 2.4, 3.7, 5.2), 450, 0.04, -3), rollers, 0.05)
    shut = strike(rng, box(rng, rng.uniform(140, 160), 0.1) + board(rng, 230, 0.06).times(db=-3), settle(rng, 1.8, 3, 0.03, 6), 0.14)
    latch = decay(clip(KEYS + ("03", "38", "35", "33")[i], seconds=0.12, above=300), 0.1)
    coins = clip(COINS + ("24", "19", "22", "26")[i], seconds=0.2, above=1500, below=20)
    hand = strike(rng, box(rng, 230, 0.05), push(2.5), 0.06)
    return through(mix((hand, -7), (run, -7), (shut, 0, 0.14), (latch, -7, 0.14), (coins, -13, 0.145)), shelf_air(rng, 0.06, -18))


COIN_NOTES = (1760.0, 2349.3, 3136.0)
COIN_CLICKS = [COINS + "08", COINS + "02", COINS + "13", COINS + "12", COINS + "09"]


def _coin(rng, i, f, ring: float, hops: int):
    """A coin drops on its edge, tips over and rattles flat: the hops come ever faster."""
    disc = body(rng, COIN, f, ring, -1.2, 0.5, 0.012, 0.005)
    layers = []
    at, step = 0.0, rng.uniform(0.045, 0.06)
    for k in range(hops):
        layers.append((strike(rng, disc.times(ring=0.8**k), push(0.12 + 0.05 * k), ring), -4.2 * k + rng.uniform(-1, 1), at))
        at += step
        step *= 0.62
    real = decay(clip(_from(COIN_CLICKS, i), seconds=0.12, above=900), 0.12)
    return layers, real


@sound("coin", "till", variants=4, pitches=COIN_NOTES, level=-21.2)
def coin(rng, i, f):
    """On the wooden counter: a light, dry clack with a short ring."""
    layers, real = _coin(rng, i, f, 0.1, 3)
    wood = strike(rng, board(rng, rng.uniform(280, 330), 0.05), settle(rng, 0.8, 3, 0.05, 6), 0.09)
    return through(mix(*layers, (real, -5), (wood, -3)), shelf_air(rng, 0.04, -19))


@sound("coin_tray", "till", variants=4, pitches=COIN_NOTES, level=-21.2)
def coin_tray(rng, i, f):
    """Into the brass bowl for change: brighter, and the bowl answers."""
    layers, real = _coin(rng, i + 1, f, 0.17, 4)
    bowl = strike(rng, body(rng, (1, 1.62, 2.38, 3.4, 4.7, 6.1), rng.uniform(840, 900), 0.24, -2, 0.7, 0.01, 0.004), settle(rng, 0.4, 3, 0.05, 5), 0.24)
    return through(mix(*layers, (real, -4), (bowl, -6)), shelf_air(rng, 0.05, -19))


@sound("note", "till", variants=4, level=-21.5)
def note(rng, i):
    """A banknote is laid down and smoothed."""
    real = clip(_from([PENS + "42", "book-flip-sounds/BookFlip4", PENS + "41", "book-flip-sounds/BookFlip2"], i), seconds=0.22, above=350, below=18)
    finger = shape(band(noise(rng, 0.16), 900, 4200), [(0, 0.2), (0.05, 1), (0.16, 0)])
    pat = strike(rng, board(rng, 260, 0.04), push(3.5), 0.05)
    return mix((tilt(low(real, 7000), -1.5), 0), (finger, -9, 0.03), (pat, -8, 0.02))


def _lever(rng, length: float, up: bool):
    """The roller of the imprinter over a ribbed plate: a purr of small teeth that hurries."""
    n = samples(length)
    way = np.linspace(0, 1, n)
    pace = np.sin(np.pi * (0.12 + 0.8 * way)) ** 0.8
    teeth = np.cumsum(pace * 150) / RATE
    ticks = np.zeros(n)
    hits = np.flatnonzero(np.diff(np.floor(teeth)) > 0)
    ticks[hits] = 1 + 0.35 * rng.standard_normal(len(hits))
    plate = body(rng, (1, 1.51, 2.2, 2.9, 3.8, 5.1, 6.9), 520 if up else 470, 0.035, -2.2, 0.5, 0.03, 0.01)
    purr = strike(rng, plate, through(ticks, push(0.5)), 0.05)
    roll = strike(rng, box(rng, 190, 0.04), rub(rng, length, lambda w: np.interp(w, way, pace), 1800, 2600), 0.05)
    return mix((purr, 0), (roll, -2))


@sound("imprint_there", "till", variants=4, level=-20.5)
def imprint_there(rng, i):
    """Ka—: the lever goes over the card."""
    grip = decay(clip(KEYS + ("40", "35", "33", "03")[i], seconds=0.09, above=200), 0.08)
    end = strike(rng, box(rng, 210, 0.08) + body(rng, (1, 1.7, 2.6, 3.9), 740, 0.05, -2).times(db=-6), settle(rng, 1.2, 3, 0.03, 6), 0.12)
    return through(mix((grip, -5), (_lever(rng, 0.24, True), -3, 0.02), (end, 0, 0.255)), shelf_air(rng, 0.06, -18))


@sound("imprint_back", "till", variants=4, level=-20)
def imprint_back(rng, i):
    """—chunk: it comes home, heavier, and the carbon paper lets go."""
    end = strike(rng, box(rng, 135, 0.11) + board(rng, 200, 0.07).times(db=-2), settle(rng, 1.9, 3, 0.04, 5), 0.16)
    metal = decay(clip(_from([MORE + "metal_hit_02", KEYS + "03", HITS + "metal_hit_01", KEYS + "35"], i), seconds=0.14, above=350), 0.12)
    slip = clip(PENS + "19", seconds=0.12, above=700, below=20)
    grip = strike(rng, box(rng, 260, 0.04), push(1.5), 0.05)
    return through(mix((grip, -8), (_lever(rng, 0.2, False), -4), (end, 0, 0.2), (metal, -7, 0.2), (slip, -15, 0.26)), shelf_air(rng, 0.07, -17))


@sound("slip_torn", "till", variants=4, level=-21)
def slip_torn(rng, i):
    """Along the holes, in one pull."""
    length = 0.17
    real = clip(_from([PAPER + "Paper Ripped - 1", PENS + "31", PENS + "10", PENS + "32"], i), seconds=0.22, above=400, below=18)
    holes = np.zeros(samples(length))
    at = np.cumsum(rng.uniform(0.7, 1.3, 60) * np.linspace(0.0045, 0.0021, 60))
    for k in at[at < length - 0.003]:
        holes[samples(k)] = rng.uniform(0.6, 1.2)
    snaps = through(holes, response(rng, body(rng, (1, 1.8, 2.9, 4.3), 1500, 0.006, -1, 0.3, 0.1), 0.008))
    return mix((tilt(low(real, 9500), -1), 0), (snaps, -4), (band(noise(rng, 0.05), 800, 5000) * np.linspace(1, 0, samples(0.05)), -14, length))
