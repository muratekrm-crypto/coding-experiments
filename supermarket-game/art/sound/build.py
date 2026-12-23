"""
Makes all sounds and writes public/audio/sfx.wasm and src/audio/sounds.json.

    python art/sound/build.py            everything
    python art/sound/build.py pour bag   cooks only what begins so and draws it: .shots/sound-pour-bag.png, no pack

The raw recordings must be there: see lib/files.py. The same recipes always give the same bytes.
"""

from __future__ import annotations

import importlib
import json
import sys
from pathlib import Path

import numpy as np

HERE = Path(__file__).resolve().parent
GAME = HERE.parents[1]
sys.path[:0] = [str(HERE), str(HERE.parent / "kit")]

from pack import write_pack  # noqa: E402

from lib import files, measure, picture, recipe  # noqa: E402
from lib.codec import GAP, ROLL, encode, ruler  # noqa: E402
from lib.dsp import samples  # noqa: E402

PACK = GAME / "public/audio/sfx.wasm"
LIST = GAME / "src/audio/sounds.json"
LARGEST = 5_000_000
#: Quality of the encoder (0 is best, 9 the smallest) where it need not be 4: what is soft or far away hides its losses.
QUALITY = {"steps": 7, "people": 7, "ambience": 7}


def load():
    for file in sorted((HERE / "recipes").glob("*.py")):
        importlib.import_module(f"recipes.{file.stem}")
    return recipe.recipes


def lay_out(sound: recipe.Sound, takes):
    """All variants of a sound behind each other, and where each one lies, in samples."""
    if sound.loop:
        x, roll = takes[0], samples(ROLL)
        return np.concatenate([x[-roll:], x, x[:roll]]), [[roll, len(x)]]
    gap = np.zeros(samples(GAP))
    parts, places, at = [gap], [], len(gap)
    for x in takes:
        places.append([at, len(x)])
        parts += [x, gap]
        at += len(x) + len(gap)
    return np.concatenate(parts), places


def look(names):
    pictures = []
    for sound in load().values():
        if any(sound.id.startswith(name) for name in names):
            for i in range(sound.variants):
                x = recipe.cook(sound, i)
                pictures.append((f"{sound.id} {i}", x))
                print(f"{sound.id:<18}{i:>3}{len(x) / measure.RATE:7.3f} s{measure.loudest(x):7.1f} LUFS{measure.true_peak(x):7.1f} dB{measure.centroid(x):7.0f} Hz")
    out = GAME / ".shots" / f"sound-{'-'.join(names)}.png"
    out.parent.mkdir(exist_ok=True)
    picture.sheet(str(out), pictures, 9, width=158, height=170, seconds=max(0.3, min(1.2, max(len(x) for _, x in pictures) / measure.RATE)))
    print(out)


def build():
    blocks = {"ruler": np.frombuffer(encode(ruler(), 2), "u1")}
    table = {}
    for sound in load().values():
        takes = [recipe.cook(sound, i) for i in range(sound.variants)]
        clip, places = lay_out(sound, takes)
        blocks[sound.id] = np.frombuffer(encode(clip, 6 if sound.loop else QUALITY.get(sound.kind, 4)), "u1")
        table[sound.id] = {
            "kind": sound.kind,
            "lufs": sound.level,
            **({"loop": True} if sound.loop else {}),
            **({"pitch": [round(p, 2) for p in sound.pitches]} if sound.pitches else {}),
            "at": places,
        }
        print(f"{sound.id:<18}{len(takes):>3}{len(clip) / measure.RATE:8.2f} s{blocks[sound.id].size:>9} bytes")
    PACK.parent.mkdir(parents=True, exist_ok=True)
    size = write_pack(PACK, "sounds", "sfx", blocks, {"rate": measure.RATE}, compress=False)
    lines = ",\n".join(f"  {json.dumps(name)}: {json.dumps(entry, separators=(', ', ': '))}" for name, entry in table.items())
    LIST.write_text(f"{{\n{lines}\n}}\n")
    print(f"{len(table)} sounds, {sum(len(entry['at']) for entry in table.values())} takes, {size / 1e6:.2f} MB")
    write_used()
    if size > LARGEST:
        sys.exit(f"The pack may have {LARGEST / 1e6} MB at most")


def write_used():
    """Notes in art/sources.sound.json which files of each pack are really in the game."""
    path = HERE.parent / "sources.sound.json"
    if not path.exists():
        return
    sources = json.loads(path.read_text())
    for name, entry in sources["packs"].items():
        entry["used"] = sorted(file.partition("/")[2] for file in files.used if file.startswith(name + "/"))
    path.write_text(json.dumps(sources, indent=1, ensure_ascii=False) + "\n")


if __name__ == "__main__":
    look(sys.argv[1:]) if len(sys.argv) > 1 else build()
