"""
MP3, because it is the one compressed format that every browser decodes. How much silence a decoder leaves at the start
differs, so each pack carries a ruler: a click at a known place. Whoever plays the pack decodes it first and knows by how
much everything is moved (src/audio/bank.ts, and `offset` here).
"""

from __future__ import annotations

import subprocess
import tempfile
from pathlib import Path

import numpy as np

from .dsp import samples
from .measure import RATE

#: Seconds of silence before the first and between two variants. No decoder moves a sound by more than this.
GAP = 0.06
#: Seconds a loop is written beyond both of its ends, so that the encoder meets no edge there.
ROLL = 0.12
#: Where the click of the ruler sits.
RULER = 0.1


def ruler():
    x = np.zeros(samples(0.25))
    at = samples(RULER)
    x[at : at + 3] = 0.45, 0.9, 0.45
    return x


def encode(x, quality: int) -> bytes:
    """`quality` is that of LAME: 0 is best and largest, 9 the smallest."""
    with tempfile.TemporaryDirectory() as folder:
        out = Path(folder) / "x.mp3"
        command = ["ffmpeg", "-v", "error", "-f", "f32le", "-ar", str(RATE), "-ac", "1", "-i", "-", "-c:a", "libmp3lame", "-q:a", str(quality), "-compression_level", "2"]
        command += ["-map_metadata", "-1", "-id3v2_version", "0", "-fflags", "+bitexact", "-flags:a", "+bitexact", str(out)]
        subprocess.run(command, input=np.asarray(x, "<f4").tobytes(), check=True)
        return out.read_bytes()


def unpack(clips: list[bytes]):
    """Decodes many clips with one call, because starting the decoder takes longer than its work."""
    with tempfile.TemporaryDirectory() as folder:
        command = ["ffmpeg", "-v", "error"]
        for i, data in enumerate(clips):
            (Path(folder) / f"{i}.mp3").write_bytes(data)
            command += ["-i", f"{folder}/{i}.mp3"]
        for i in range(len(clips)):
            command += ["-map", str(i), "-f", "f32le", f"{folder}/{i}.raw"]
        subprocess.run(command, check=True)
        return [np.fromfile(f"{folder}/{i}.raw", "<f4").astype(float) for i in range(len(clips))]


def offset(ruler_clip) -> int:
    """Samples by which this decoder moves everything, from the decoded ruler."""
    return int(np.argmax(np.abs(ruler_clip))) - (samples(RULER) + 1)
