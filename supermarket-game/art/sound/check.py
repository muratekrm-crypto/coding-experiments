"""
Measures the sounds as they are in the pack, after decoding. `node tools/loudness.mjs` calls this and judges.

    python art/sound/check.py [--sheets <folder>]    prints JSON
"""

from __future__ import annotations

import json
import sys
from pathlib import Path

import numpy as np

HERE = Path(__file__).resolve().parent
GAME = HERE.parents[1]
sys.path[:0] = [str(HERE), str(HERE.parent / "kit")]

from pack import read_pack  # noqa: E402

from lib import measure, picture  # noqa: E402
from lib.codec import offset, unpack  # noqa: E402
from lib.recipe import KINDS  # noqa: E402

RATE = measure.RATE


def takes(entry, clip, moved):
    for start, length in entry["at"]:
        yield clip[start + moved : start + moved + length]


def round_number(x, digits=2):
    return None if x is None or not np.isfinite(x) else round(float(x), digits)


def one(name, entry, xs):
    loop = entry.get("loop", False)
    pitches = entry.get("pitch")
    size = max(RATE // 10, *(len(x) for x in xs), 0)
    looks = [measure.features(x, size) for x in xs] if len(xs) > 1 else []
    result = []
    for i, x in enumerate(xs):
        # Compared with those that could be heard in its place.
        others = [y for j, y in enumerate(looks) if j != i and (not pitches or pitches[i] == pitches[j])]
        jump, bend = measure.seam(x) if loop else (None, None)
        result.append(
            {
                "seconds": round_number(len(x) / RATE, 3),
                "lufs": round_number(measure.integrated(np.concatenate([x, x])) if loop else measure.loudest(x)),
                "peak": round_number(measure.true_peak(x)),
                "onset": None if loop else round_number(measure.onset(x) * 1000),
                "end": round_number(20 * np.log10(np.abs(x[-44:]).max() / np.abs(x).max() + 1e-9), 1),
                "centroid": round_number(measure.centroid(x), 0),
                "differs": round_number(min(measure.apart(looks[i], y) for y in others)) if others else None,
                "jump": round_number(jump),
                "bend": round_number(bend),
            }
        )
    return {"id": name, "kind": entry["kind"], "loop": loop, "takes": result}


def told_apart(heard, prefix: str):
    """
    Of sounds that say what a thing is made of: how much nearer each take is to the nearest one of its own kind than to
    any of another, in dB. Below 0 it would be taken for something else.
    """
    looks = [(name, measure.features(x, RATE // 3)) for name, xs in heard.items() if name.startswith(prefix) for x in xs]
    least: dict[str, float] = {}
    for i, (name, look) in enumerate(looks):
        far = [(other == name, measure.apart(look, there)) for j, (other, there) in enumerate(looks) if j != i]
        margin = min(d for own, d in far if not own) - min(d for own, d in far if own)
        least[name] = round_number(min(margin, least.get(name, np.inf)))
    return least


def main():
    pack = read_pack(GAME / "public/audio/sfx.wasm")
    table = json.loads((GAME / "src/audio/sounds.json").read_text())
    missing = sorted(set(table) ^ (set(pack.blocks) - {"ruler"}))
    if missing:
        sys.exit(f"The pack and src/audio/sounds.json do not fit together: {', '.join(missing)}. Run art/sound/build.py")
    clips = dict(zip(pack.blocks, unpack([block.tobytes() for block in pack.blocks.values()])))
    moved = offset(clips["ruler"])
    heard = {name: list(takes(entry, clips[name], moved)) for name, entry in table.items()}
    if "--sheets" in sys.argv:
        folder = Path(sys.argv[sys.argv.index("--sheets") + 1])
        folder.mkdir(parents=True, exist_ok=True)
        draw(folder, table, heard)
    size = (GAME / "public/audio/sfx.wasm").stat().st_size
    print(json.dumps({"kinds": KINDS, "moved": moved, "bytes": size, "belt": told_apart(heard, "belt_"), "sounds": [one(name, table[name], heard[name]) for name in table]}))


def draw(folder: Path, table, heard):
    for kind in KINDS:
        cells = []
        for name, entry in table.items():
            if entry["kind"] == kind:
                xs = heard[name]
                step = max(1, len(xs) // 6) if entry.get("pitch") else 1
                cells += [(f"{name} {i}", x) for i, x in enumerate(xs)][::step][:6]
        seconds = 12.0 if kind == "ambience" else 0.9 if kind == "room" else 0.35 if kind in ("steps", "interface") else 0.5
        picture.sheet(str(folder / f"{kind}.png"), cells, 10, width=150, height=150, seconds=seconds, title=f"{kind}: {seconds} s, 60 Hz to 16 kHz")


if __name__ == "__main__":
    main()
