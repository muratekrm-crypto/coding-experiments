"""Pictures and numbers for tools/music.mjs, which sends what is needed as JSON.

    look.py till <folder>    tune, chords and scanner on one piano roll: <folder>/till.png
    look.py noon <folder>    loudness of every bus of a rendered minute: a table, noon.png and .wav files
    look.py morning <folder> the piano upstairs from several places, against the room: tables, morning.png and .wav files.
                             Fails if it is too loud, too soft, or drowned"""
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


def fetch(names, folder):
    """The samples as the browser wrote them, and a file to listen to."""
    S = {}
    for name in names:
        files = [folder / f"{name}.{side}.f32" for side in (0, 1)]; S[name] = np.stack([np.frombuffer(f.read_bytes(), "<f4") for f in files], 1).astype(float)
        for f in files:
            f.unlink()
        sf.write(folder / f"{name}.wav", S[name], SR)
    return S


def noon(J, folder):
    S = fetch(J["names"], folder)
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


OCTAVES = (125, 250, 500, 1000, 2000)       # the middle of each, in Hz: F sharp 4 to F sharp 5 is the one around 500


def octaves(x):
    """dB in each octave."""
    X = (np.abs(np.fft.rfft(x, axis=0)) ** 2).sum(1); f = np.fft.rfftfreq(len(x), 1 / SR); return np.array([10 * np.log10(X[(f >= m / 2 ** .5) & (f < m * 2 ** .5)].sum() / len(x) ** 2 * 2 + 1e-15) for m in OCTAVES])


def morning(J, folder):
    """The tune lies in the octaves around 500 and 1000 Hz. In both the piano shall be 6 dB above all that hums indoors; out on the
    street, where a wave may cover a note now and then, a note of the tune in its own third. The first half minute of the first
    morning is heard out there: of that no note may be lost. And where tins are put down, a tin shall be 6 dB above her."""
    P = [p["name"] for p in J["places"]]; S = {p: fetch([f"{p}-{n}" for n in J["names"]], folder) for p in P}; F, I = picture.font, picture.INK; bad = []; show = {}
    print(f"{J['title']}, {J['from']} to {J['from'] + 60} s, LUFS before the volume of the player\n{'':51s}piano above the room, dB, octave around Hz        a note of the tune in its third"); print(f"{'':10s}{'piano':>8s}{'wanted':>8s}{'room':>8s}{'all':>8s}{'tin':>8s} " + "".join(f"{m:>8d}" for m in OCTAVES) + f"{'median':>12s}{'softest tenth':>15s}{'tin above piano':>18s}")
    for p in J["places"]:
        a, r, t, w = (S[p["name"]][f"{p['name']}-{n}"] for n in ("piano", "room", "tins", "all")); l = dsp.lufs(a); over = octaves(a) - octaves(r); tin = dsp.short_term(t, .05, .0125).max(); loud = np.percentile(dsp.short_term(a, .05, .0125), 95); show[p["name"]] = (a, r); own = []
        for n in J["tune"]:
            i, j = int((n["t"] - J["from"]) * SR), int((min(n["end"], n["t"] + .6) - J["from"]) * SR)
            if i >= 0 and j < len(a) and n["end"] - n["t"] > .15:
                f = np.fft.rfftfreq(j - i, 1 / SR); band = np.abs(np.log2(np.maximum(f, 1) / dsp.hz(n["p"]))) < 1 / 6; e = [(np.abs(np.fft.rfft(x[i:j], axis=0)) ** 2).sum(1)[band].sum() for x in (a, r)]; own.append((n["t"], 10 * np.log10(e[0] / e[1])))
        begin = [v for t, v in own if t < 30]; own = [v for _, v in own]; mid, low = np.median(own), np.percentile(own, 10); out = p["name"] in ("street", "yard")
        print(f"{p['name']:10s}{l:8.1f}{p['wanted'] if p['wanted'] else '':>8}{dsp.lufs(r):8.1f}{dsp.lufs(w):8.1f}{tin:8.1f} " + "".join(f"{v:8.1f}" for v in over) + f"{mid:12.1f}{low:15.1f}{tin - loud:18.1f}")
        if p["name"] == "street" and J["first"]:
            print(f"{'':10s}the first 30 s of the first morning: median {np.median(begin):.1f}, softest tenth {np.percentile(begin, 10):.1f}, softest {min(begin):.1f} dB, {len(begin)} notes")
            bad += [f"street: the first notes get lost, median {np.median(begin):.1f}, softest tenth {np.percentile(begin, 10):.1f} dB"] if np.median(begin) < 8 or np.percentile(begin, 10) < 3 else []
        bad += [f"{p['name']}: {l:.1f} instead of {p['wanted']} LUFS"] if p["wanted"] and abs(l - p["wanted"]) > 1 else []
        bad += [f"{p['name']}: only {over[k]:.1f} dB above the room around {OCTAVES[k]} Hz" for k in (2, 3) if not out and over[k] < 6]
        bad += [f"{p['name']}: half of the notes are less than {mid:.1f} dB above the room"] if p["name"] != "yard" and mid < 6 else []
        bad += [f"{p['name']}: a tin is only {tin - loud:.1f} dB above the piano"] if tin - loud < 6 and p["name"] in ("shop", "counter") else []
    W, h, w = 1500, 150, 860; im = Image.new("RGB", (W, 70 + len(P) * (h + 26)), picture.PAPER); d = ImageDraw.Draw(im); d.text((60, 14), f"{J['title']}, heard from below", fill=I, font=F(24)); lo, hi = -68, -18
    for i, p in enumerate(P):
        a, r = show[p]; y = 76 + i * (h + 26); T = len(a) / SR; d.text((60, y - 19), f"{p}: loudness of 0.4 s, LUFS", fill=I, font=F(13)); d.text((60 + w + 60, y - 19), "third by third, dB", fill=I, font=F(13))
        for l in range(-60, hi, 10):
            q = y + h - (l - lo) / (hi - lo) * h
            for x0, x1 in ((60, 60 + w), (60 + w + 60, W - 40)):
                d.line([(x0, q), (x1, q)], fill=picture.GRID)
            d.text((54, q), str(l), fill=I, font=F(11), anchor="rm")
        c = np.array([100 * 2 ** (k / 3) for k in range(0, 16)]); X = lambda f: 60 + w + 60 + np.log2(f / 90) / np.log2(4000 / 90) * (W - 40 - (60 + w + 60))
        d.rectangle([X(370), y, X(740), y + h], fill=(238, 230, 208)); d.text((X(374), y + 2), "the tune", fill=picture.DIM, font=F(11))
        for x, col in ((r, picture.ORANGE), (a, picture.TEAL)):
            m = dsp.short_term(x, .4, .1); picture.plot(d, np.arange(len(m)) * .1 + .2, np.maximum(m, lo), 60, y, w, h, (0, T), (lo, hi), col=col, width=2)
            Z = (np.abs(np.fft.rfft(x, axis=0)) ** 2).sum(1); f = np.fft.rfftfreq(len(x), 1 / SR); v = [10 * np.log10(Z[(f >= m / 2 ** (1 / 6)) & (f < m * 2 ** (1 / 6))].sum() / len(x) ** 2 * 2 + 1e-15) for m in c]
            d.line([(X(m), y + h - (np.clip(q, lo, hi) - lo) / (hi - lo) * h) for m, q in zip(c, v)], fill=col, width=3)
        for m in (125, 250, 500, 1000, 2000):
            d.text((X(m), y + h + 2), str(m), fill=picture.DIM, font=F(10), anchor="mt")
    d.rectangle([900, 24, 922, 32], fill=picture.TEAL); d.text((930, 19), "piano", fill=I, font=F(14)); d.rectangle([1000, 24, 1022, 32], fill=picture.ORANGE); d.text((1030, 19), "fridge, sea, street, lamps, clock", fill=I, font=F(14))
    im.quantize(128).save(folder / "morning.png", optimize=True); print(folder / "morning.png")
    for b in bad:
        print("✗", b)
    sys.exit(1 if bad else 0)


if __name__ == "__main__":
    {"till": till, "noon": noon, "morning": morning}[sys.argv[1]](json.load(sys.stdin), Path(sys.argv[2]))
