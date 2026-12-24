"""Builds the music: python art/music/build.py [small_change low_tide_bossa cash_up … stings] [--no-sheet]

For every piece: public/audio/music/<name>.mp3 and .json (what the game needs to know), a sheet for people
(art/music/sheets/<name>.txt and .png, the tune as played in .tune.json), and the list of recordings used in art/sources.music.json.
The same scores always give the same sound. One to two and a half minutes per piece, about one when the instruments are cached.
The recordings (addresses in art/sources.music.json) are looked for in $MUSIC_SAMPLES, prepared notes are kept in $MUSIC_CACHE."""
import importlib, json, re, subprocess, sys, time
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent)); sys.dont_write_bytecode = True
from lib import bank, check, dsp, picture, produce, till
from lib.config import CACHE, HERE, OUT, SAMPLES, SHEETS, SR
from lib.score import KIND, PC, chord
import numpy as np
import soundfile as sf
from PIL import Image, ImageDraw

PIECES = ["small_change", "low_tide_bossa", "cash_up", "small_change_dots_way", "before_opening", "before_opening_again", "the_crate_on_saturday"]
NAMES = ["C", "Db", "D", "Eb", "E", "F", "Gb", "G", "Ab", "A", "Bb", "B"]


def mp3(x, path, title, by, rate="112k", channels=2, album="Ternsea FM"):
    wav = CACHE / (path.stem + "-out.wav"); sf.write(wav, x / 0.95, SR, subtype="PCM_24")        # the encoder turns everything down by a twentieth
    path.parent.mkdir(parents=True, exist_ok=True)
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", str(wav), "-map_metadata", "-1", "-c:a", "libmp3lame", "-b:a", rate, "-compression_level", "0", "-ar", "44100", "-ac", str(channels), "-metadata", f"title={title}",
                    "-metadata", f"artist={by}", "-metadata", f"album={album}", "-metadata", "comment=performed by " + by, "-id3v2_version", "3", "-fflags", "+bitexact", "-flags:a", "+bitexact", str(path)], check=True)
    wav.unlink(); back = CACHE / (path.stem + "-back.wav"); subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", str(path), str(back)], check=True); y, _ = sf.read(back, always_2d=True); back.unlink(); return y if y.shape[1] == 2 else np.repeat(y, 2, 1)


def seam(x, R, piece, fade=0.05):
    """The loop: jumps from the second place back to the first, one bar into both sections, where the band plays the same notes.
    The last hundredths before the jump already are the sound of the first place, so a plain loop has no seam."""
    S, band, pre = R["S"], R["band"], R["pre"]; a, b = (int((band.time(S.start[s] + S.metre) + pre - 0.03) * SR) for s in piece.LOOP); f = int(fade * SR); m = dsp.mono(x); best = None
    ref = m[a - f: a + f]
    for d in range(-int(.012 * SR), int(.012 * SR)):              # the moment where both waves lie on each other best
        y = m[b + d - f: b + d + f]; c = float((ref * y).sum() / np.sqrt((ref ** 2).sum() * (y ** 2).sum() + 1e-12))
        best = (c, d) if best is None or c > best[0] else best
    b += best[1]; c = max(0.0, best[0]); u = np.linspace(0, 1, f)[:, None]; g0, g1 = np.cos(u * np.pi / 2) ** 2, np.sin(u * np.pi / 2) ** 2; n = np.sqrt(g0 ** 2 + g1 ** 2 + 2 * c * g0 * g1)
    y = x.copy(); y[b - f: b] = (x[b - f: b] * g0 + x[a - f: a] * g1) / n; y[b: b + f] = (x[a: a + f] * g0 + x[b: b + f] * g1) / n
    return y, dict(start=round(a / SR, 5), end=round(b / SR, 5), startSample=a, endSample=b, likeness=round(best[0], 2))


def data(name, x, R, piece, rep):
    S, band, pre = R["S"], R["band"], R["pre"]; at = lambda b: round(band.time(b) + pre, 3)
    ch = []
    for t, d, c in S.harmony:
        if ch and ch[-1]["name"] == c:
            ch[-1]["end"] = at(t + d); continue
        k = chord(c); ch.append(dict(t=at(t), end=at(t + d), name=c, root=k["root"], bass=k["bass"], tones=k["tones"], scale=k["scale"]))
    ch[-1]["end"] = round(len(x) / SR, 3)
    for a, b in zip(ch, ch[1:]):
        if abs(a["end"] - b["t"]) > .002 or not set(a["tones"]) <= set(a["scale"]):
            raise ValueError(f"{name}: chord track broken at {a['name']}, {a['end']} s")
    beats = [at(b) for b in range(S.beats)]; tune = till.tune(R, piece); ch = till.fit(ch, tune, 60 / S.tempo)
    SHEETS.mkdir(exist_ok=True); (SHEETS / f"{name.replace('_', '-')}.tune.json").write_text(compact(dict(beat=round(60 / S.tempo, 4), notes=tune)))      # for the check of the till and its picture
    root = S.key.rstrip("m")
    return dict(id=name.replace("_", "-"), title=S.title, by=S.by, file=name.replace("_", "-") + ".mp3", key=S.key, keyRoot=(PC[root[0]] + root.count("#") - root.count("b")) % 12, mode="minor" if S.key.endswith("m") else "major",
                metre=S.metre, tempo=S.tempo, swing=piece.BAND.get("swing", .5), duration=round(len(x) / SR, 3), firstBeat=at(0), lastBeat=at(S.beats), lufs=rep["lufs"], truePeak=rep["true_peak"],
                sections=[dict(name=n, t=round(a, 3), end=round(e, 3), bars=b) for (n, a, e), (_, b) in zip(check.sections(R), S.sections)], loop=None, beats=beats, chords=ch)


def phrases(R, piece, D, longest=9.4):
    """Where somebody at an instrument could stop without it sounding like an accident: [{t, end, home}, …]. From t, the first
    note of a phrase, to `end`, when its last note has been heard and the next one has not begun. home: it ends where it belongs.
    An upbeat, or somebody looking for a note, is not a phrase."""
    every = sorted((n for N in R["notes"].values() for n in N), key=lambda n: n.t); lead = [n for N in {p for L in piece.LEAD.values() for p in L} for n in R["notes"][N] if "%" not in n.marks]; lead.sort(key=lambda n: n.t); out, t = [], every[0].t
    for a, b in zip(lead, lead[1:] + [None]):
        t = a.t if t is None else t
        if not a.last or (b and (b.t < a.t + .1 or a.t + a.up - t < 1.6)):
            continue
        if b is None:
            end = min(D["duration"], a.t + 4.0)
        else:
            first = min((n.t for n in every if b.t - .12 < n.t <= b.t), default=b.t); end = min(first - .025, a.t + a.up + .8)
        c = next(c for c in D["chords"] if c["t"] <= a.t + .05 < c["end"]); out.append(dict(t=round(max(0, t - .04), 3), end=round(float(end), 3), home=c["root"] == D["keyRoot"] and a.p % 12 in c["tones"])); t = None
    far = max(p["end"] - p["t"] for p in out)
    if far > longest:
        raise ValueError(f"{D['id']}: {far:.1f} s without a place to stop")
    return out


def tidy(text):
    text = re.sub(r"(?<![\w#b])(ppp|pp|p|mp|mf|ff|f)(?=[(\[{A-G])", r"\1 ", text)
    return [" ".join(b.split()) for b in text.replace("\n", " ").strip().strip("|").split("|")]


def listen(S, piece, D):
    """What to listen for, by minute and second: the piece names section+bar:beat, so that the times stay true."""
    o = []
    for place, text in getattr(piece, "LISTEN", {}).items():
        sec, _, rest = place.partition("+"); bar, _, beat = rest.partition(":"); t = D["beats"][S.start[sec] + (int(bar or 1) - 1) * S.metre + int(beat or 1) - 1]
        o.append(f"  {int(t // 60)}:{int(t % 60):02d}  {text}")
    return ["Listen for", *o, ""] if o else []


def sheet_text(S, piece, rep, tune, D):
    """The score as a musician would like to get it."""
    o = [f"{S.title.upper()}", f"performed by {S.by}", "", (sys.modules[piece.__name__].__doc__ or "").strip().split("\n", 1)[1].strip(), "", *listen(S, piece, D),
         f"Key {S.key}    {S.metre}/4    {S.tempo} beats a minute    first eighth of a beat: {piece.BAND.get('swing', .5) * 100:.0f} %    {int(D['duration'] // 60)}:{D['duration'] % 60:04.1f}",
         "Form  " + " | ".join(f"{n} {b}" for n, b in S.sections), *(["Foot  " + ", ".join(f"{k}: {w}" for k, w in piece.PEDAL.items()) + "    (section+bar; lib/upright.py)"] if S.foot else []), "",
         "How to read: C4 is middle C. w h q e s are whole to sixteenth notes, a dot adds half, t is a triplet eighth, r a rest, [ ] a chord, ( ) an upbeat.",
         "~ slur, _ tie, - full length, ' short, > accent, ^ scoop, / slide, % ghost, $ rolled, { } grace note, a comma is a breath. < and > lead to the next loudness.",
         "Guitar patterns: b thumb on the bass string, a the other bass string, 1 to 6 that string, & takes the coming chord. Drums: one sign per eighth, . none, g ghost,",
         "o soft, x normal, X accent; for the stirring brush 0 to 9 is the speed of the hand. Patterns repeat until the section or the next pattern; a number in brackets after a player is the bar where that line begins.", ""]
    for name, bars in S.sections:
        t = [s for s in D["sections"] if s["name"] == name][0]; o += ["=" * 100, f"{name}   {bars} bars   {int(t['t'] // 60)}:{t['t'] % 60:04.1f}", "=" * 100]
        for part, sec, text, at in S.text:
            if sec != name:
                continue
            B = tidy(text); n = 4; part = f"{part} ({at + 1})" if at else part
            for i in range(0, len(B), n):
                o.append(f"  {part if i == 0 else '':16s}| " + " | ".join(B[i: i + n]) + " |")
        o.append("")
    o += ["=" * 100, "Measured", "=" * 100]
    for k, v in rep.items():
        o.append(f"  {k:12s} {v}")
    for p, v in tune.items():
        o.append(f"  tuning {p:10s} {v['n']:3d} notes measured, worst {v['worst']} cents, mean {v['mean']}, more than 12 cents off: {len(v['bad'])}")
    return "\n".join(l.rstrip() for l in o) + "\n"


def sheet_picture(x, R, D, path):
    W, x0, w = 1800, 60, 1700; im = Image.new("RGB", (W, 1010), picture.PAPER); d = ImageDraw.Draw(im); T = len(x) / SR; X = lambda t: x0 + t / T * w; I, F = picture.INK, picture.font
    d.text((x0, 14), D["title"], fill=I, font=F(26)); d.text((x0 + 12 + d.textlength(D["title"], font=F(26)), 22), f"performed by {D['by']}     {D['key']}, {D['metre']}/4, {D['tempo']}     {int(T // 60)}:{T % 60:04.1f}     {D['lufs']} LUFS, peak {D['truePeak']} dB", fill=picture.DIM, font=F(15))
    y1, h1, y2, h2, y3, h3 = 90, 170, 280, 440, 760, 200; picture.wave(d, x, x0, y1, w, h1); im.paste(picture.spectrogram(x, w, h2), (x0, y2)); picture.label_freqs(d, x0, y2, w, h2)
    lo, hi = D["lufs"] - 14, D["lufs"] + 7
    for l in range(int(np.ceil(lo / 4) * 4), int(hi) + 1, 4):
        y = y3 + h3 - (l - lo) / (hi - lo) * h3; d.line([(x0, y), (x0 + w, y)], fill=picture.GRID); d.text((x0 - 6, y), str(l), fill=I, font=F(11), anchor="rm")
    st = dsp.short_term(x, 3, .25); m = dsp.short_term(x, .4, .1); picture.plot(d, np.arange(len(m)) * .1 + .2, m, x0, y3, w, h3, (0, T), (lo, hi), col=(226, 190, 150), width=1); picture.plot(d, np.arange(len(st)) * .25 + 1.5, st, x0, y3, w, h3, (0, T), (lo, hi), width=3)
    y = y3 + h3 - (D["lufs"] - lo) / (hi - lo) * h3; d.line([(x0, y), (x0 + w, y)], fill=picture.TEAL)
    for s in D["sections"]:
        d.line([(X(s["t"]), 66), (X(s["t"]), y3 + h3)], fill=picture.TEAL); d.text((X(s["t"]) + 4, 66), f"{s['name']}  {s['bars']}", fill=picture.TEAL, font=F(14))
    if D["loop"]:
        for k in ("start", "end"):
            d.line([(X(D["loop"][k]), y1), (X(D["loop"][k]), y2)], fill=picture.ORANGE, width=2); d.text((X(D["loop"][k]) + 4, y1 + h1 - 14), "loop " + k, fill=picture.ORANGE, font=F(12))
    for t in range(0, int(T) + 1, 10):
        d.text((X(t), y3 + h3 + 8), f"{t // 60}:{t % 60:02d}", fill=I, font=F(11), anchor="mt")
    d.text((x0, y3 - 18), "loudness, 3 s (thick) and 0.4 s", fill=picture.DIM, font=F(12)); path.parent.mkdir(parents=True, exist_ok=True); im.quantize(128).save(path, optimize=True)


def sources(name):
    f = HERE.parent / "sources.music.json"; J = json.load(open(f)); L = set()
    for p, m in bank.USED:
        q = Path(p); q = q.relative_to(SAMPLES) if q.is_relative_to(SAMPLES) else q; L.add(f"{q}#{m}" if m and m != "None" else str(q))
    J["used"][name.replace("_", "-")] = sorted(L); json.dump(J, open(f, "w"), indent=1, ensure_ascii=False); open(f, "a").write("\n")


def build(name, sheet=True):
    t0 = time.time(); bank.USED.clear(); P = importlib.import_module("pieces." + name); R = produce.render(P, quiet=True); x = R["sound"]; e = dsp.rms_env(dsp.mono(x), .05, .01); x = x[: min(len(x), int((np.nonzero(e > 10 ** (-66 / 20))[0][-1] * .01 + .15) * SR))].copy(); n = int(1.2 * SR); x[-n:] *= (np.cos(np.linspace(0, np.pi, n)) * .5 + .5)[:, None]
    loop = None
    if P.LOOP:
        x, loop = seam(x, R, P)
    R["sound"] = x; sources(name); rep = check.report(R, P); D = data(name, x, R, P, rep); D["loop"] = loop; out = name.replace("_", "-")
    if hasattr(P, "PEDAL"):
        D["phrases"] = phrases(R, P, D)
    y = mp3(x, OUT / f"{out}.mp3", D["title"], D["by"], **getattr(getattr(P, "HOUSE", None), "FILE", {})); rep["mp3"] = dict(seconds=round(len(y) / SR, 3), lufs=round(dsp.lufs(y), 2), true_peak=round(dsp.true_peak(y), 2), kB=(OUT / f"{out}.mp3").stat().st_size // 1024)
    D["truePeak"] = rep["mp3"]["true_peak"]; (OUT / f"{out}.json").write_text(compact(D))
    line = [p for p in P.VOICES if R["notes"].get(p)]
    if sheet:
        tune = check.tuning_table(R, P, line); SHEETS.mkdir(exist_ok=True); (SHEETS / f"{out}.txt").write_text(sheet_text(R["S"], P, rep, tune, D)); sheet_picture(y, R, D, SHEETS / f"{out}.png"); print({p: v["worst"] for p, v in tune.items()})
    for k, v in rep.items():
        print(f"  {k:11s} {v}")
    print(f"{name}: {time.time() - t0:.0f} s", flush=True)


def compact(D):
    """JSON a person can still read: one chord, one section per line."""
    o = []
    for k, v in D.items():
        if isinstance(v, list) and v and isinstance(v[0], dict):
            v = "[\n  " + ",\n  ".join(json.dumps(i, separators=(",", ":")) for i in v) + "\n ]"
        else:
            v = json.dumps(v, separators=(",", ":"), ensure_ascii=False)
        o.append(f' "{k}": {v}')
    return "{\n" + ",\n".join(o) + "\n}\n"


def stings():
    SHEETS.mkdir(exist_ok=True)
    from pieces import stings as St
    t0 = time.time(); bank.USED.clear(); L = []; n = int(.22 * SR); show = []
    for kind, sec in St.LENGTH.items():
        for key, k in St.KEYS.items():
            P = St.piece(kind, key); R = produce.render(P, quiet=True); x = R["sound"][: int(sec * SR)].copy(); x[-n:] *= (np.cos(np.linspace(0, np.pi, n)) * .5 + .5)[:, None]; x *= 10 ** ((-18 - dsp.lufs(x)) / 20)
            x *= min(1.0, 10 ** ((-2.3 - dsp.true_peak(x)) / 20)); f = f"stings/{kind}-{key}.mp3"; y = mp3(x, OUT / f, f"Small Change ({kind}, {key})", "The Lantern Street Band"); root = (5 + k) % 12
            L.append(dict(kind=kind, key=key, keyRoot=root, file=f, duration=sec, tones=[(root + i) % 12 for i in (7, 0, 11, 4, 2)], lufs=round(dsp.lufs(y), 1), truePeak=round(dsp.true_peak(y), 1))); m = R["stretch"]
            if max(m.values()) > 3.2 or check.clicks(x):
                print("  look at", kind, key, m, check.clicks(x))
            if key == "F":
                show.append((f"{kind} in F, {sec} s", x))
    (OUT / "stings.json").write_text(compact(dict(title="Small Change", by="The Lantern Street Band", motif="fifth, root, seventh, third, second of the key", stings=L))); sources("stings")
    picture.sheet(show, SHEETS / "stings.png", cols=4, w=400, h=300, lo=80, nfft=2048); print(L[0], L[-1]); print(f"stings: {time.time() - t0:.0f} s")


if __name__ == "__main__":
    a = [k for k in sys.argv[1:] if not k.startswith("-")] or PIECES + ["stings"]
    for k in a:
        stings() if k == "stings" else build(k.replace("-", "_"), "--no-sheet" not in sys.argv)
