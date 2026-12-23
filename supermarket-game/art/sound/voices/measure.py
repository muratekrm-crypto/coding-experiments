"""Measures the voices of the game, and draws them.

    python art/sound/voices/measure.py                    a table as JSON
    python art/sound/voices/measure.py --sheets .shots/voices   also spectrograms: voices.png, vowels.png, wordless.png
    python art/sound/voices/measure.py --beside FOLDER --sheets …   recordings of real speech in FOLDER on a sheet of their own, measured alike

render.mjs lets the game itself speak, in Node.
"""

from __future__ import annotations

import argparse
import json
import subprocess
import sys
import tempfile
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw
from scipy import linalg, signal

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent))
from lib import measure  # noqa: E402
from lib.picture import INK, PAPER, _colours, font  # noqa: E402

RATE = measure.RATE
VOICES = ["child", "light", "bright", "warm", "dry", "deep", "old_high", "old_low"]
SOUNDS = ["hm", "mhm", "ooh", "tut", "sigh", "chuckle", "sniff", "cough", "whistle"]
VOWELS = ["ee", "a", "aw", "oo"]
SAYS = [
    ("Forty for jam?", "asks"), ("Where has the tea gone?", "asks"), ("Bit dark back there.", "murmurs"), ("That's all my pocket money.", "cross"),
    ("Not on my list. In my basket.", "glad"), ("Everybody wants the same shelf.", "says"), ("I have been here a while now.", "tired"),
]
#: Four bars of nobody's song.
NOTES = [{"note": n, "from": a, "to": b} for n, a, b in [(67, 0, 0.3), (69, 0.3, 0.6), (71, 0.6, 1.05), (67, 1.05, 1.5)]]


def speak(wishes: list[dict]) -> list[tuple[dict, np.ndarray]]:
    """Each wish as render.mjs explains it, and what was heard."""
    with tempfile.TemporaryDirectory() as folder:
        subprocess.run(["node", str(HERE / "render.mjs"), folder], input=json.dumps(wishes).encode(), check=True)
        known = json.loads((Path(folder) / "list.json").read_text())
        return [(one, signal.resample_poly(np.fromfile(f"{folder}/{i}.raw", "<f4").astype(float), 147, 80)) for i, one in enumerate(known)]


def pitch(x: np.ndarray, low=65, high=640, step=0.01) -> np.ndarray:
    """Rows of time, Hz (0 where nobody sings) and how well one swing follows the other."""
    y, rate = signal.resample_poly(x, 1, 4), RATE / 4
    size, first, last = int(rate * 0.04), int(rate / high), int(rate / low)
    loud, rows = np.sqrt((y**2).mean()), []
    for t in np.arange(0, len(x) / RATE - 0.04, step):
        s = y[int(t * rate) : int(t * rate) + size]
        if len(s) < size or np.sqrt((s**2).mean()) < loud * 0.15:
            rows.append((t + 0.02, 0, 0))
            continue
        s = s - s.mean()
        a = s[: size - last]
        c = np.array([(a * s[k : k + len(a)]).sum() / np.sqrt((a**2).sum() * (s[k : k + len(a)] ** 2).sum() + 1e-20) for k in range(first, last)])
        tops = [k for k in range(1, len(c) - 1) if c[k] > 0.88 * c.max() and c[k] >= c[k - 1] and c[k] >= c[k + 1]]
        if not tops or c[tops[0]] < 0.5:
            rows.append((t + 0.02, 0, c.max()))
            continue
        k = tops[0]
        bend = 0.5 * (c[k - 1] - c[k + 1]) / (c[k - 1] - 2 * c[k] + c[k + 1] + 1e-12)
        rows.append((t + 0.02, rate / (first + k + bend), c[k]))
    return np.array(rows)


def hollows(x: np.ndarray, top: float) -> list[float]:
    """The first three formants of a held vowel, by linear prediction below `top` Hz."""
    rate, order = 2 * top, 10
    low = signal.sosfiltfilt(signal.butter(8, top * 0.95, fs=RATE, output="sos"), x)
    y = np.interp(np.arange(0, len(x) / RATE, 1 / rate), np.arange(len(x)) / RATE, low)
    y = np.append(y[0], y[1:] - 0.95 * y[:-1])
    size, rows = int(0.03 * rate), []
    for t in np.arange(0.12, len(x) / RATE - 0.13, 0.01):
        s = y[int(t * rate) : int(t * rate) + size] * np.hamming(size)
        r = np.correlate(s, s, "full")[size - 1 : size + order]
        z = np.roots(np.append(1, -linalg.solve_toeplitz(r[:order], r[1 : order + 1])))
        z = z[z.imag > 0]
        f, wide = np.angle(z) * rate / 2 / np.pi, -np.log(np.abs(z)) * rate / np.pi
        found = sorted(f[(f > 150) & (f < top - 100) & (wide < 500)])
        if len(found) >= 3:
            rows.append(found[:3])
    return [round(float(v)) for v in np.median(rows, 0)] if rows else [0, 0, 0]


def octaves(x: np.ndarray) -> list[int]:
    """Decibels in the octaves round 125 Hz to 8 kHz, against the loudest."""
    f, p = signal.welch(x, RATE, nperseg=2048)
    level = np.array([10 * np.log10(p[(f >= c / 2**0.5) & (f < c * 2**0.5)].sum() + 1e-20) for c in (125, 250, 500, 1000, 2000, 4000, 8000)])
    return [round(float(v)) for v in level - level.max()]


def about(x: np.ndarray) -> dict:
    rows = pitch(x)
    sung = rows[rows[:, 1] > 0]
    low, middle, high = np.percentile(sung[:, 1], [10, 50, 90]) if len(sung) > 4 else (0, 0, 0)
    tone = np.clip(np.median(sung[:, 2]), 0.01, 0.9999) if len(sung) else 0.01
    return dict(
        seconds=round(len(x) / RATE, 2), pitch=[round(float(v)) for v in (low, middle, high)], tone=round(float(10 * np.log10(tone / (1 - tone))), 1),
        lufs=round(float(measure.loudest(x)), 1), peak=round(float(measure.true_peak(x)), 1), octaves=octaves(x),
    )


# ---------------------------------------------------------------- pictures


def cell(x, label: str, width: int, height: int, seconds: float, top=8000.0) -> Image.Image:
    """Windows of 6 ms, so that each closing of the vocal cords is a line of its own; dots are the pitch, on a scale ten times finer."""
    image = Image.new("RGB", (width, height), PAPER)
    draw = ImageDraw.Draw(image)
    draw.text((2, 1), label, INK, font(11))
    size, hop, tall = int(0.006 * RATE), max(1, int(seconds * RATE / width)), height - 16
    y = np.append(x[0], x[1:] - 0.9 * x[:-1])
    window = np.hanning(size)
    level = np.full((tall, width), -200.0)
    f, rows = np.fft.rfftfreq(2048, 1 / RATE), np.linspace(top, 0, tall)
    for i in range(min(width, (len(y) - size) // hop)):
        level[:, i] = np.interp(rows, f, 20 * np.log10(np.abs(np.fft.rfft(y[i * hop : i * hop + size] * window, 2048)) + 1e-9))
    image.paste(Image.fromarray(_colours((level - level.max() + 55) / 55)), (0, 16))
    for t, hz, _ in pitch(x):
        if hz > 0:
            at = (t / seconds * width, 16 + tall * (1 - hz * 10 / top))
            draw.ellipse((at[0] - 1.5, at[1] - 1.5, at[0] + 1.5, at[1] + 1.5), fill=(238, 122, 91))
    return image


def sheet(path: Path, sounds: list[tuple[str, np.ndarray]], columns: int, width=250, height=140) -> None:
    seconds = max(len(x) for _, x in sounds) / RATE
    image = Image.new("RGB", (columns * (width + 6) + 6, -(-len(sounds) // columns) * (height + 6) + 6), PAPER)
    for i, (label, x) in enumerate(sounds):
        image.paste(cell(x, label, width, height, seconds), (6 + i % columns * (width + 6), 6 + i // columns * (height + 6)))
    path.parent.mkdir(parents=True, exist_ok=True)
    image.save(path)


def recording(path: Path) -> np.ndarray:
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", str(path), "-ac", "1", "-ar", str(RATE), "-f", "f32le", "-"], capture_output=True, check=True).stdout
    x = np.frombuffer(raw, "<f4").astype(float)
    loud = np.flatnonzero(np.convolve(np.abs(x), np.ones(441) / 441, "same") > np.abs(x).max() * 0.02)
    return x[max(0, loud[0] - 500) : loud[-1] + 800]


def main() -> None:
    options = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    options.add_argument("--sheets", type=Path)
    options.add_argument("--beside", type=Path)
    asked = options.parse_args()

    said = speak([dict(say=text, voice=voice, feeling=feeling, seed=i) for voice in VOICES for i, (text, feeling) in enumerate(SAYS)])
    # Without breath and roughness the hollows are measured, not the noise.
    held = speak([dict(vowel=vowel, voice=voice, change=dict(airy=0.05, rough=0.002, trembles=0)) for voice in VOICES for vowel in VOWELS])
    let = speak([dict(sound=sound, voice=voice, seed=3, notes=NOTES) for voice in ("warm", "dry", "child") for sound in SOUNDS])

    voices = {}
    for voice in VOICES:
        own = [(one, about(x)) for one, x in said if one["voice"] == voice]
        top = {"child": 5800, "dry": 5000, "deep": 4900, "old_low": 5100}.get(voice, 5400)
        voices[voice] = dict(
            pitch=round(float(np.median([a["pitch"][1] for _, a in own]))), tempo=round(sum(len(one["beats"]) for one, _ in own) / sum(one["seconds"] for one, _ in own), 1),
            tone=round(float(np.median([a["tone"] for _, a in own])), 1), octaves=[round(float(v)) for v in np.mean([a["octaves"] for _, a in own], 0)],
            vowels={one["vowel"]: dict(heard=hollows(x, top), meant=one["hollows"]) for one, x in held if one["voice"] == voice},
        )
    result = dict(
        voices=voices, said=[dict(text=one["say"], voice=one["voice"], feeling=one["feeling"], **about(x)) for one, x in said],
        wordless=[dict(sound=one["sound"], voice=one["voice"], **about(x)) for one, x in let],
    )
    if asked.beside:
        real = [(path.stem, recording(path)) for path in sorted(asked.beside.iterdir())]
        result["beside"] = [dict(name=name, **about(x)) for name, x in real]
        if asked.sheets:
            sheet(asked.sheets / "beside.png", real, 4)
    if asked.sheets:
        sheet(asked.sheets / "voices.png", [(f'{one["voice"]}: {one["say"]}', x) for one, x in said if one["say"] in [text for text, _ in SAYS[:4]]], 4)
        sheet(asked.sheets / "vowels.png", [(f'{one["voice"]}: {one["vowel"]}', x) for one, x in held], len(VOWELS) * 2, 150, 120)
        sheet(asked.sheets / "wordless.png", [(f'{one["voice"]}: {one["sound"]}', x) for one, x in let], len(SOUNDS), 150, 120)
    print(json.dumps(result))


if __name__ == "__main__":
    main()
