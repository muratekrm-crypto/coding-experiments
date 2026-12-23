"""
The raw recordings. They are not in the repository: art/sources.sound.json says where they come from. They are looked for
in art/.sources/<pack>/, or in the folder named by the variable SC_SOUND_SOURCES.
"""

from __future__ import annotations

import os
import subprocess
from functools import lru_cache
from pathlib import Path

import numpy as np

from .dsp import attack_at, fade, high, norm, samples
from .measure import RATE

ART = Path(__file__).resolve().parents[2]
RAW = Path(os.environ.get("SC_SOUND_SOURCES", ART / ".sources"))

#: Everything a build has read, for art/sources.sound.json and the credits.
used: set[str] = set()


def decode(file: str | Path, channels: int = 1, rate: int = RATE):
    """Any audio file as floats. Of a stereo file the left channel, because adding both can cancel parts of it."""
    pick = ["-af", "pan=mono|c0=c0"] if channels == 1 else ["-ac", str(channels)]
    run = subprocess.run(["ffmpeg", "-v", "error", "-i", str(file), *pick, "-ar", str(rate), "-f", "f32le", "-"], capture_output=True, check=True)
    x = np.frombuffer(run.stdout, "<f4").astype(float)
    return x if channels == 1 else x.reshape(-1, channels)


@lru_cache(maxsize=None)
def _whole(name: str):
    pack, _, path = name.partition("/")
    folder = RAW / pack
    if not folder.is_dir():
        raise FileNotFoundError(f"The recordings of {pack} are not in {folder}. See art/sources.sound.json")
    known = (".wav", ".ogg", ".mp3", ".flac")
    pattern = path if path.endswith(known) else path + ".*"
    found = [p for p in folder.rglob(pattern) if p.suffix.lower() in known and "__MACOSX" not in p.parts]
    if len(found) != 1:
        raise FileNotFoundError(f"{name}: {len(found)} files of this name in {folder}")
    used.add(name)
    x = decode(found[0])
    return high(x, 25)


def clip(name: str, start: float | None = None, seconds: float | None = None, above: float = 60.0, below: float = 14.0):
    """
    A piece of a recording, normalised: "pack/file". Without `start` it begins at the first contact that comes within
    `below` dB of the loudest moment. `above` takes away rumble under this frequency.
    """
    x = _whole(name)
    x = high(x, above)
    at = attack_at(x, below) if start is None else samples(start)
    end = len(x) if seconds is None else at + samples(seconds)
    # Out over a good third, so that nobody hears where the piece was cut.
    return norm(fade(x[at:end], 0.0003, 0.02 if seconds is None else seconds * 0.4))
