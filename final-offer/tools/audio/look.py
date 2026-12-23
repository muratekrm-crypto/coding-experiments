"""Pictures and numbers of sounds, for people who cannot listen right now.

python3 tools/audio/look.py out.png a.wav [b.wav ...]
For every file: waveform, spectrogram (log frequency, 80 dB range) and a line of measurements.
"""
import subprocess
import sys

import numpy as np
from PIL import Image, ImageDraw

RATE = 44100
WIDTH, WAVE, SPEC = 900, 70, 230
LOW, HIGH = 40.0, 16000.0


def read(path):
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", path, "-ac", "1", "-ar", str(RATE), "-f", "f32le", "-"],
                         check=True, capture_output=True).stdout
    return np.frombuffer(raw, np.float32).astype(float)


def spectrum(x, size=4096, columns=WIDTH):
    window = np.hanning(size)
    padded = np.concatenate([np.zeros(size // 2), x, np.zeros(size)])
    starts = np.linspace(0, len(x) - 1, columns).astype(int)
    frames = np.stack([padded[s:s + size] * window for s in starts])
    return np.abs(np.fft.rfft(frames, axis=1)) / (window.sum() / 2)


def centroid(x):
    power = np.abs(np.fft.rfft(x)) ** 2
    return float((np.fft.rfftfreq(len(x), 1 / RATE) * power).sum() / (power.sum() + 1e-20))


def envelope(x, step=0.005):
    n = int(step * RATE)
    return np.sqrt(np.mean(x[:len(x) // n * n].reshape(-1, n) ** 2, axis=1) + 1e-16)


def numbers(x):
    env = envelope(x)
    top = int(env.argmax())
    level = 20 * np.log10(env / env[top])
    attack = top - int(np.argmax(level > -20))
    def fall(db):
        below = np.nonzero(level[top:] < db)[0]
        return f"{below[0] * 5}" if len(below) else "-"
    ends = max(abs(x[0]), abs(x[-1]))
    return (f"{len(x) / RATE:.2f} s  peak {20 * np.log10(np.abs(x).max() + 1e-9):.1f} dB  rms {20 * np.log10(np.sqrt((x ** 2).mean()) + 1e-9):.1f} dB  "
            f"attack {attack * 5} ms  -20 dB after {fall(-20)} ms  -40 after {fall(-40)}  centroid {centroid(x):.0f} Hz  ends {ends:.4f}")


def picture(x, title):
    image = Image.new("RGB", (WIDTH, WAVE + SPEC + 18), "#120c16")
    pen = ImageDraw.Draw(image)
    pen.text((4, 3), f"{title}: {numbers(x)}", fill="#ffe9c0")
    edges = np.linspace(0, len(x), WIDTH + 1).astype(int)
    top = np.abs(x).max() + 1e-9
    for column in range(WIDTH):
        part = x[edges[column]:max(edges[column] + 1, edges[column + 1])] / top
        middle = 18 + WAVE / 2
        pen.line([(column, middle - part.max() * WAVE / 2), (column, middle - part.min() * WAVE / 2)], fill="#f6b01e")
    spec = 20 * np.log10(spectrum(x) + 1e-9)
    spec -= spec.max()
    rows = LOW * (HIGH / LOW) ** (np.linspace(1, 0, SPEC))
    bins = np.clip((rows / RATE * 4096), 0, 2047)
    low = bins.astype(int)
    share = (bins - low)[:, None]
    values = spec.T[low] * (1 - share) + spec.T[low + 1] * share
    heat = np.clip(values / 80 + 1, 0, 1)
    rgb = np.stack([np.clip(heat * 1.9 - 0.25, 0, 1), np.clip(heat * 1.9 - 0.8, 0, 1), np.clip(0.55 * np.sin(heat * 3.1) + np.clip(heat * 4 - 3, 0, 1), 0, 1)], axis=2)
    image.paste(Image.fromarray((rgb * 255).astype(np.uint8)), (0, 18 + WAVE))
    for mark in (100, 200, 500, 1000, 2000, 5000, 10000):
        y = 18 + WAVE + (1 - np.log(mark / LOW) / np.log(HIGH / LOW)) * SPEC
        pen.line([(0, y), (6, y)], fill="#ffffff")
        pen.text((9, y - 6), str(mark), fill="#bbbbbb")
    return image


def main():
    target, *paths = sys.argv[1:]
    images = []
    for path in paths:
        x = read(path)
        print(f"{path}: {numbers(x)}")
        images.append(picture(x, path.rsplit("/", 1)[-1]))
    sheet = Image.new("RGB", (WIDTH, sum(i.height + 6 for i in images)), "#000000")
    y = 0
    for image in images:
        sheet.paste(image, (0, y))
        y += image.height + 6
    sheet.save(target)


if __name__ == "__main__":
    main()
