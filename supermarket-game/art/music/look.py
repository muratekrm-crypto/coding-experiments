"""Pictures and numbers for tools/music.mjs, which sends what is needed as JSON.

    look.py till <folder>    tune, chords and scanner on one piano roll: <folder>/till.png
    look.py noon <folder>    loudness of every bus of a rendered minute: a table, noon.png and .wav files"""
import json, sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent)); sys.dont_write_bytecode = True
from lib import dsp, picture
from lib.config import SR
import numpy as np
import soundfile as sf
from PIL import Image, ImageDraw

NAMES = ["C", "Db", "D", "Eb", "E", "F", "Gb", "G", "Ab", "A", "Bb", "B"]


def till(J, folder):
    a, b = J["from"], J["to"]; W, H, x0, y0, w, h = 1700, 900, 70, 96, 1600, 700; im = Image.new("RGB", (W, H), picture.PAPER); d = ImageDraw.Draw(im); F, I = picture.font, picture.INK
    lo = min(n["p"] for n in J["tune"]) - 5; hi = max(max(s["p"] for s in J["scans"]), max(n["p"] for n in J["tune"])) + 4; row = h / (hi - lo + 1)
    X = lambda t: x0 + (t - a) / (b - a) * w; Y = lambda p: y0 + h - (p - lo + 1) * row
    d.text((x0, 16), f"{J['title']}: fourteen goods over the tune", fill=I, font=F(24))
    d.text((x0, 52), "Shaded: the notes the till may take from each chord, darker where it rests.", fill=picture.DIM, font=F(14))
    for c in J["chords"]:
        l, r = max(a, c["t"]), min(b, c["end"])
        if r <= l:
            continue
        for p in range(lo, hi + 1):
            if p % 12 in c["scale"] + c["tones"] and p >= min(s["p"] for s in J["scans"]) - 3:
                d.rectangle([X(l) + 1, Y(p) + 1, X(r) - 1, Y(p) + row - 1], fill=(238, 222, 184) if p % 12 in c["tones"] else (245, 236, 214))
        d.line([(X(l), y0), (X(l), y0 + h)], fill=picture.GRID)
        if X(r) - X(l) > 44:
            d.text((X(l) + 4, y0 + h + 6), c["name"], fill=I, font=F(13))
    for p in range(lo, hi + 1):
        if p % 12 in (0, 5):
            d.line([(x0, Y(p) + row), (x0 + w, Y(p) + row)], fill=picture.GRID); d.text((x0 - 8, Y(p) + row / 2), f"{NAMES[p % 12]}{p // 12 - 1}", fill=I, font=F(12), anchor="rm")
    for n in J["tune"]:
        if n["end"] > a and n["t"] < b:
            d.rounded_rectangle([X(max(a, n["t"])), Y(n["p"]) + 1, max(X(max(a, n["t"])) + 3, X(min(b, n["end"])) - 1), Y(n["p"]) + row - 1], 3, fill=picture.TEAL)
    for s in J["scans"]:
        x, y = X(s["t"]), Y(s["p"]) + row / 2; d.line([(x, y), (x, y0 + h)], fill=(236, 190, 160)); d.ellipse([x - row * .42, y - row * .42, x + row * .42, y + row * .42], fill=picture.ORANGE, outline=picture.PAPER)
    for t in range(int(np.ceil(a / 5) * 5), int(b) + 1, 5):
        d.text((X(t), y0 + h + 30), f"{t // 60}:{t % 60:02d}", fill=picture.DIM, font=F(12), anchor="mt")
    x = x0
    for col, text in ((picture.TEAL, "tune, as the guitar and the flute play it"), (picture.ORANGE, "scanner")):
        d.rounded_rectangle([x, H - 36, x + 22, H - 24], 3, fill=col); d.text((x + 30, H - 38), text, fill=I, font=F(14)); x += 60 + d.textlength(text, font=F(14))
    im.quantize(96).save(folder / "till.png", optimize=True); print(folder / "till.png")


def noon(J, folder):
    S = {}
    for name in J["names"]:
        files = [folder / f"{name}.{side}.f32" for side in (0, 1)]; S[name] = np.stack([np.frombuffer(f.read_bytes(), "<f4") for f in files], 1).astype(float)
        for f in files:
            f.unlink()
        sf.write(folder / f"{name}.wav", S[name], SR)
    print(f"{'':14s}{'LUFS':>8s}{'loudest 3 s':>13s}{'loudest 0.4 s':>15s}{'peak dB':>9s}")
    for name, x in S.items():
        print(f"{name:14s}{dsp.lufs(x):8.1f}{dsp.short_term(x, 3, .5).max():13.1f}{dsp.short_term(x, .4, .1).max():15.1f}{dsp.true_peak(x):9.1f}")
    names = [n for n in J["names"] if not n.startswith("all")]; cols = [picture.TEAL, picture.ORANGE, picture.PLUM, picture.MUSTARD, picture.DIM]
    W, x0, w = 1500, 60, 1400; im = Image.new("RGB", (W, 760), picture.PAPER); d = ImageDraw.Draw(im); F, I = picture.font, picture.INK; T = len(S["all"]) / SR
    d.text((x0, 14), "One minute behind the counter at noon", fill=I, font=F(24)); im.paste(picture.spectrogram(S["all"], w, 300), (x0, 60)); picture.label_freqs(d, x0, 60, w, 300); y, h, r = 400, 280, (-62, -12)
    for l in range(-60, -11, 6):
        q = y + h - (l - r[0]) / (r[1] - r[0]) * h; d.line([(x0, q), (x0 + w, q)], fill=picture.GRID); d.text((x0 - 6, q), str(l), fill=I, font=F(11), anchor="rm")
    x = x0
    for name, col in zip(names, cols):
        m = dsp.short_term(S[name], .4, .1); picture.plot(d, np.arange(len(m)) * .1 + .2, np.maximum(m, r[0]), x0, y, w, h, (0, T), r, col=col, width=2); d.rectangle([x, 728, x + 20, 736], fill=col); d.text((x + 28, 724), name, fill=I, font=F(14)); x += 130
    d.text((x0, y - 20), "loudness of 0.4 s, LUFS", fill=picture.DIM, font=F(12)); im.quantize(128).save(folder / "noon.png", optimize=True); print(folder / "noon.png")


if __name__ == "__main__":
    {"till": till, "noon": noon}[sys.argv[1]](json.load(sys.stdin), Path(sys.argv[2]))
