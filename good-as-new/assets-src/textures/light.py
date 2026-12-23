"""Packs the grey pictures of baked light: python3 assets-src/textures/light.py <from> <to>

Light on surfaces survives compression, light in space does not: there one pixel is half a metre,
and its colours are directions.
"""
import shutil
import sys
from pathlib import Path

from PIL import Image

source, goal = Path(sys.argv[1]), Path(sys.argv[2])
goal.mkdir(parents=True, exist_ok=True)
for picture in sorted(source.glob("*.pgm")):
    out = goal / f"{picture.stem}.webp"
    how = {"lossless": True} if picture.stem.endswith("-volume") else {"quality": 88}
    Image.open(picture).save(out, "WEBP", method=6, **how)
    print(f"{out.name}: {out.stat().st_size // 1024} kB")
for other in [*source.glob("*.json"), *source.glob("*.bin")]:
    shutil.copy(other, goal / other.name)
