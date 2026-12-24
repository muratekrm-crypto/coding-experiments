"""Draws and counts one rendered scene. Called by tools/listen.mjs, which writes the files it reads."""

from __future__ import annotations

import json
import sys
from collections import defaultdict
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFont
from scipy.io import wavfile
from scipy.signal import resample_poly, stft

from lib.measure import integrated

file = Path(sys.argv[1])
scene = json.loads(Path(f"{file}.json").read_text())
rate = scene["rate"]
sides = [np.fromfile(f"{file}.{i}.f32", "<f4").astype(float) for i in (0, 1)]
for i in (0, 1):
    Path(f"{file}.{i}.f32").unlink()
Path(f"{file}.json").unlink()
stereo = np.stack(sides, 1)
wavfile.write(f"{file}.wav", rate, (np.clip(stereo, -1, 1) * 32767).astype("<i2"))
mono = stereo.mean(1)
seconds = len(mono) / rate


def db(x):
    return 20 * np.log10(np.maximum(x, 1e-9))


# ---------------------------------------------------------------- how loud

part = int(rate * 0.1)
blocks = mono[: len(mono) // part * part].reshape(-1, part)
level = db(np.sqrt((blocks**2).mean(1)))
quiet, usual, loud = np.percentile(level, (10, 50, 95))
spectrum = np.abs(np.fft.rfft(mono)) ** 2
f = np.fft.rfftfreq(len(mono), 1 / rate)
edges = 62.5 * 2 ** np.arange(0, 9)
octaves = [10 * np.log10(spectrum[(f >= a) & (f < 2 * a)].sum() + 1e-12) for a in edges[:-1]]
octaves = np.array(octaves) - max(octaves)
print(f"whole {integrated(mono):.1f} LUFS, peak {db(np.abs(stereo).max()):.1f} dB; tenths of a second: quiet {quiet:.0f}, usual {usual:.0f}, loud {loud:.0f} dB")
print("octaves from 62 Hz:", " ".join(f"{o:.0f}" for o in octaves))
if stereo.shape[1] == 2:
    left, right = (np.sqrt((s**2).mean()) for s in sides)
    print(f"left against right: {db(left) - db(right):+.1f} dB")

# ---------------------------------------------------------------- what

heard, lost = defaultdict(list), defaultdict(int)
twice = 0
last = {}
# In the order in which they are heard, not in which they were asked for.
for entry in sorted(scene["diary"], key=lambda entry: entry["time"] + entry["delay"]):
    if entry["not"]:
        lost[(entry["id"], entry["not"])] += 1
        continue
    kind, lufs = scene["kinds"][entry["id"]]
    heard[(kind, entry["id"])].append((entry["time"] + entry["delay"], entry["db"] + lufs, entry["why"]))
    if not entry["why"].startswith("loop"):
        if last.get(entry["id"]) == entry["take"]:
            twice += 1
        last[entry["id"]] = entry["take"]

print(f"{'':10}{'':26}{'times':>6}{'loudest':>9}{'usual':>7}{'softest':>9}   LUFS at the ear")
for (kind, name), rows in sorted(heard.items()):
    goes_on = rows[0][2].startswith("loop")
    levels = np.array(scene["humming"][name] if goes_on else [r[1] for r in rows])
    text = f"{len(levels) / seconds / 10:.0%}" if goes_on else str(len(rows))
    print(f"{kind:10}{name:26}{text:>6}{levels.max():9.0f}{np.median(levels):7.0f}{levels.min():9.0f}")
once = [r for (kind, _), rows in heard.items() for r in rows if not r[2].startswith("loop")]
print(f"{len(once) / seconds:.1f} sounds a second; the same take twice in a row: {twice}")
if lost:
    print("not played: " + ", ".join(f"{name} {count}× {why}" for (name, why), count in sorted(lost.items(), key=lambda item: -item[1])[:10]))
if "--times" in sys.argv:
    for time, loudness, name in sorted((r[0], r[1], name) for (_, name), rows in heard.items() for r in rows):
        print(f"{time:6.1f} {loudness:5.0f} {name}")

# ---------------------------------------------------------------- the picture

PAPER, INK = (244, 233, 215), (38, 34, 28)
WIDTH, HIGH, LINE = 1500, 300, 16
kinds = ["steps", "people", "hands", "till", "room", "ambience"]
colours = {"steps": (31, 122, 120), "people": (216, 67, 46), "hands": (221, 160, 43), "till": (109, 51, 80), "room": (110, 74, 51), "ambience": (45, 108, 159), "interface": (90, 90, 90)}
rows_of = [(kind, name) for kind in kinds for (k, name) in sorted(heard) if k == kind and not heard[(k, name)][0][2].startswith("loop")]
image = Image.new("RGB", (WIDTH, 40 + 90 + HIGH + 20 + LINE * max(1, len(rows_of)) + 20), PAPER)
draw = ImageDraw.Draw(image)
font = ImageFont.load_default(12)
left_edge = 170
across = WIDTH - left_edge - 10
draw.text((8, 8), f"{scene['name']}: {seconds:.0f} s, usual level {usual:.0f} dB, quiet {quiet:.0f} dB", INK, font=ImageFont.load_default(15))

# The course of loudness, 0.1 s each, from -70 to -10 dB.
top = 34
for k in range(-70, -9, 20):
    y = top + 86 * (-10 - k) / 60
    draw.line((left_edge, y, WIDTH - 10, y), (214, 200, 176))
    draw.text((left_edge - 34, y - 7), str(k), INK, font=font)
points = [(left_edge + across * i / len(level), top + 86 * min(1, max(0, (-10 - v) / 60))) for i, v in enumerate(level)]
draw.line(points, INK, 1)

# The spectrogram: 60 Hz to 14 kHz in octaves, 70 dB deep.
top += 96
low_rate = 32000
x = resample_poly(mono, 320, 441)
freq, _, z = stft(x, low_rate, nperseg=2048, noverlap=2048 - 512)
power = np.abs(z)
marks = np.geomspace(60, 14000, HIGH)[::-1]
table = np.array([np.interp(marks, freq, column) for column in power.T]).T
columns = np.array_split(np.arange(table.shape[1]), across)
shown = np.stack([table[:, c].max(1) if len(c) else table[:, 0] for c in columns], 1)
depth = np.clip((db(shown) + 95) / 60, 0, 1)
stops = np.array([[33, 30, 26], [30, 70, 92], [44, 130, 120], [232, 175, 60], [255, 245, 220]], float)
place = depth * (len(stops) - 1)
base = np.minimum(place.astype(int), len(stops) - 2)
rgb = stops[base] + (stops[base + 1] - stops[base]) * (place - base)[..., None]
image.paste(Image.fromarray(rgb.astype("uint8")), (left_edge, top))
for mark in (100, 300, 1000, 3000, 10000):
    y = top + int(np.argmin(np.abs(marks - mark)))
    draw.line((left_edge - 6, y, left_edge, y), INK)
    draw.text((left_edge - 44, y - 7), str(mark), INK, font=font)

# Who did it: a row for each sound, thicker is louder.
top += HIGH + 14
for i, key in enumerate(rows_of):
    y = top + LINE * i + LINE // 2
    draw.text((8, y - 7), key[1], colours[key[0]], font=font)
    draw.line((left_edge, y, WIDTH - 10, y), (232, 218, 196))
    for time, loudness, _ in heard[key]:
        at = left_edge + across * time / seconds
        size = max(1.0, min(7.0, (loudness + 60) / 5))
        draw.rectangle((at - 1, y - size, at + 1, y + size), colours[key[0]])
image.save(f"{file}.png")
print(f"{file}.png")
