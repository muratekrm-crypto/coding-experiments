"""Measures scenes, songs and single sounds of our own against each other. Called by tools/balance.mjs, which writes the files it reads."""

from __future__ import annotations

import json
import sys
from collections import defaultdict
from pathlib import Path

import numpy as np
from scipy import signal

sys.path.insert(0, str(Path(__file__).resolve().parent))

from lib import measure  # noqa: E402
from lib.recipe import KINDS  # noqa: E402

folder = Path(sys.argv[1])
given = json.loads((folder / "parts.json").read_text())
#: Our own sounds have to stand so far above the rest, in decibels.
CLEAR = 6.0
#: Our feet a little less: one knows when they come down.
FEET = 3.0
#: What is far away or behind a pane may be lifted by the rules, so a kind may pass its highest level by this much.
TOLERANCE = 2.0
SHOWN = ("till", "room", "people", "steps", "ambience")
#: Thirds of an octave in which the sounds of small things live.
THIRDS = 200 * 2 ** (np.arange(0, 18) / 3)


def sides(i: int):
    return np.stack([np.fromfile(folder / f"{i}.{side}.f32", "<f4").astype(float) for side in (0, 1)], 1)


def thirds(x, rate: int):
    """Level in each third of an octave, a row for each twentieth of a second."""
    step = int(rate * 0.05)
    out = []
    for f in THIRDS:
        band = signal.sosfilt(signal.butter(2, (f * 2 ** (-1 / 6), f * 2 ** (1 / 6)), "bandpass", fs=rate, output="sos"), x, axis=0)
        power = (band**2).sum(1)
        power = np.add.reduceat(power, np.arange(0, len(power) - step + 1, step)) / step
        out.append(10 * np.log10(power + 1e-12))
    return np.array(out).T


wrong: list[str] = []
rests: dict[str, tuple[np.ndarray, float]] = {}
own: dict[str, np.ndarray] = {}
print(f"{'':18}{'whole':>7}{'quiet':>7}{'usual':>7}{'loud':>6}{'a second':>10}{'clear':>7}   " + "".join(f"{kind:>14}" for kind in SHOWN))
for i, part in enumerate(given["parts"]):
    what, _, name = part["name"].partition(" ")
    x = sides(i)
    if what == "own":
        own[name] = np.stack([thirds(x[int(k * part["rate"]) : int((k + 0.9) * part["rate"])], part["rate"]).max(0) for k in range(4)])
        continue
    level = measure.fast_level(x, part["rate"])[:: part["rate"] // 20]
    quiet, usual, loud = np.percentile(level[20:], (10, 50, 95))
    rests[part["name"]] = np.percentile(thirds(x, part["rate"])[20:], 95, axis=0), part["lift"]
    at_ear = defaultdict(list)
    for sound, db in part["diary"]:
        kind, lufs = given["kinds"][sound]
        # Hands are ours; those of others are people, whatever the recipe says.
        at_ear["people" if kind == "hands" else kind].append(lufs + db)
    cells = []
    for kind in SHOWN:
        levels = at_ear[kind]
        if not levels:
            cells.append(f"{'–':>14}")
            continue
        top = np.percentile(levels, 95)
        cells.append(f"{np.median(levels):7.0f} …{top:4.0f} ")
        if top > KINDS[kind][2] + TOLERANCE:
            wrong.append(f"{part['name']}: {kind} at {top:.1f} LUFS, and {KINDS[kind][2]} is the most")
    count = len(part["diary"]) / part["seconds"]
    #: Those that rise above what is always there. The others only make it thicker.
    clear = sum(value > usual for levels in at_ear.values() for value in levels) / part["seconds"]
    whole = measure.integrated(x, part["rate"])
    print(f"{part['name']:18}{whole:7.1f}{quiet:7.0f}{usual:7.0f}{loud:6.0f}{count:10.1f}{clear:7.1f}   " + "".join(cells))
    if what != "song" and whole > -24:
        wrong.append(f"{part['name']}: {whole:.1f} LUFS is louder than the song")

print(f"\nour own, above {'':8}" + "".join(f"{name:>11}" for name in own))
for name, (rest, lift) in rests.items():
    row = {sound: float(np.median((takes - rest).max(1))) + (lift if sound.startswith("step") else 0) for sound, takes in own.items()}
    print(f"{name:23}" + "".join(f"{value:11.0f}" for value in row.values()))
    if name.split()[-1] in ("counter", "aisle") or name.startswith("song"):
        wrong += [f"{name}: our own {sound} stands only {value:.1f} dB above the rest" for sound, value in row.items() if value < (FEET if sound.startswith("step") else CLEAR)]

print("\nAll in order." if not wrong else "")
for text in wrong:
    print(f"✗ {text}")
sys.exit(1 if wrong else 0)
