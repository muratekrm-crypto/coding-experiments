"""Pictures of sounds: waveform above, spectrogram below, many on one sheet. For looking where nobody can listen."""

from __future__ import annotations

from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFont
from scipy import signal

from .measure import RATE

LOW, HIGH = 50.0, 18000.0
#: Decibels from the darkest to the brightest colour.
RANGE = 75.0
#: From the palette of the game: ink, navy, teal, mustard, butter, milk. Brighter is always louder.
RAMP = np.array([[37, 33, 29], [34, 58, 87], [31, 122, 120], [221, 160, 43], [245, 215, 122], [251, 246, 234]], float)
PAPER, INK, SOFT = (243, 233, 214), (37, 33, 29), (140, 106, 80)


def font(size: int):
    try:
        return ImageFont.truetype("DejaVuSans.ttf", size)
    except OSError:
        return ImageFont.load_default(size)


def _colours(values):
    at = np.clip(values, 0, 1) * (len(RAMP) - 1)
    low = np.minimum(at.astype(int), len(RAMP) - 2)
    part = (at - low)[..., None]
    return (RAMP[low] * (1 - part) + RAMP[low + 1] * part).astype(np.uint8)


def spectrogram(x, width: int, height: int, seconds: float, rate: int = RATE) -> Image.Image:
    """`seconds` is what the width stands for, so that sounds on one sheet can be compared."""
    size = 1024 if seconds < 3 else 2048
    hop = max(16, int(seconds * rate / width / 2))
    x = np.pad(np.asarray(x, float), (size // 2, size))
    _, _, power = signal.stft(x, rate, "hann", size, size - hop, nfft=4096, boundary=None, padded=False)
    level = 20 * np.log10(np.abs(power) + 1e-9)
    f = np.fft.rfftfreq(4096, 1 / rate)
    rows = np.geomspace(HIGH, LOW, height)
    columns = np.arange(width) * seconds * rate / width / hop
    at = np.clip(columns.astype(int), 0, level.shape[1] - 1)
    picture = np.stack([np.interp(rows, f, level[:, i]) for i in at], axis=1)
    picture[:, columns >= level.shape[1]] = -200
    # Always the same scale: 0 dB is a tone at −18 dB below full scale.
    return Image.fromarray(_colours((picture + 24 + RANGE) / RANGE))


def cell(x, label: str, width: int, height: int, seconds: float, rate: int = RATE) -> Image.Image:
    top, wave = 16, 34
    image = Image.new("RGB", (width, height), PAPER)
    draw = ImageDraw.Draw(image)
    draw.text((2, 1), label, INK, font(11))
    x = np.asarray(x, float)
    per = seconds * rate / width
    middle = top + wave // 2
    draw.line([(0, middle), (width, middle)], SOFT)
    peak = max(np.abs(x).max(), 1e-6)
    for i in range(min(width, int(len(x) / per) + 1)):
        part = x[int(i * per) : int((i + 1) * per) + 1]
        if len(part):
            draw.line([(i, middle - part.max() / peak * wave / 2), (i, middle - part.min() / peak * wave / 2)], INK)
    rest = height - top - wave - 2
    image.paste(spectrogram(x, width, rest, seconds, rate), (0, top + wave + 2))
    for f in (100, 1000, 10000):
        y = top + wave + 2 + int(np.log(HIGH / f) / np.log(HIGH / LOW) * rest)
        draw.line([(0, y), (5, y)], (251, 246, 234))
    return image


def sheet(path: str | Path, sounds, columns: int = 6, width: int = 200, height: int = 190, seconds: float | None = None, title: str = "") -> None:
    """`sounds` is a list of (label, samples). All share one time scale unless `seconds` is 0: then each fills its cell."""
    longest = max(len(x) for _, x in sounds) / RATE
    rows = -(-len(sounds) // columns)
    head = 22 if title else 0
    image = Image.new("RGB", (columns * (width + 8) + 8, rows * (height + 8) + 8 + head), PAPER)
    if title:
        ImageDraw.Draw(image).text((8, 5), title, INK, font(13))
    for i, (label, x) in enumerate(sounds):
        span = max(len(x) / RATE, 0.02) if seconds == 0 else (seconds or longest)
        note = f"{label}  {span:.2f} s" if seconds == 0 else label
        image.paste(cell(x, note, width, height, span), (8 + i % columns * (width + 8), head + 8 + i // columns * (height + 8)))
    Path(path).parent.mkdir(parents=True, exist_ok=True)
    image.save(path)
