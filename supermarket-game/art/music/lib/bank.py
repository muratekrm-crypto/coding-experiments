"""The sample bank: finds every recorded note of an instrument, measures its true pitch,
onset and level, and hands out clean mono (or stereo) notes. Results are cached."""
from . import config
from .config import VSCO, VCSL, FREEPATS, CACHE, SR
from . import dsp
import json, re, zipfile, hashlib
from dataclasses import dataclass, field, asdict
from functools import lru_cache
import numpy as np

_N = dict(c=0, d=2, e=4, f=5, g=7, a=9, b=11)
USED = {}                                                # source file -> True, for art/sources.music.json


def note_number(name):
    """c4 -> 60; a#3, bb3 and so on."""
    m = re.fullmatch(r"([a-gA-G])([#b]*)(-?\d+)", name)
    return _N[m[1].lower()] + m[2].count("#") - m[2].count("b") + 12 * (int(m[3]) + 1)


# name: (place, pattern with named groups n (note), v (layer), r (round robin), layer order or None)
_V = r"\((?P<n0>.*)\)\.flac"
IND = VCSL / "Idiophones" / "Struck Idiophones"
MEM = VCSL / "Membranophones" / "Struck Membranophones"
TONAL = {
    "flute":        (VSCO / "FluteSusVib.xrni", r"susvib_(?P<n>[a-g]#?\d)_v(?P<v>\d)_(?P<r>\d)"),
    "flute_exp":    (VSCO / "FluteExpVib.xrni", r"expvib_(?P<n>[a-g]#?\d)_v(?P<v>\d)_(?P<r>\d)"),
    "flute_short":  (VSCO / "FluteStac.xrni", r"stac_(?P<n>[a-g]#?\d)_v(?P<v>\d)_rr(?P<r>\d)"),
    "clarinet":     (VSCO / "ClarinetSus.xrni", r"suslong_(?P<n>[a-g]#?\d)_v(?P<v>\d)_rr(?P<r>\d)"),
    "clarinet_short": (VSCO / "ClarinetStac.xrni", r"stac_(?P<n>[a-g]#?\d)_v(?P<v>\d)_rr(?P<r>\d)"),
    "oboe":         (VSCO / "OboeSusVib.xrni", r"vib_(?P<n>[a-g]#?\d)_v(?P<v>\d)()"),
    "trumpet_harmon": (VSCO / "TrumpetHarmonMuteSus.xrni", r"sus_(?P<n>[a-g]#?\d)_v(?P<v>\d)_rr(?P<r>\d)"),
    "trumpet":      (VSCO / "TrumpetSusVib.xrni", r"susvib_(?P<n>[a-g]#?\d)_v(?P<v>\d)_rr(?P<r>\d)"),
    "horn":         (VSCO / "FHornSus.xrni", r"sus_(?P<n>[a-g]#?\d)_v(?P<v>\d)_(?P<r>\d)"),
    "trombone":     (VSCO / "TromboneSus.xrni", r"sus_(?P<n>[a-g]#?\d)_v(?P<v>\d)_(?P<r>\d)"),
    "violins":      (VSCO / "ViolinEnsSusVib.xrni", r"susvib_(?P<n>[a-g]#?\d)_v(?P<v>\d)()"),
    "violas":       (VSCO / "ViolaEnsSusVib.xrni", r"susvib_(?P<n>[a-g]#?\d)_v(?P<v>\d)_(?P<r>\d)"),
    "cellos":       (VSCO / "CelloEnsSusVib.xrni", r"susvib_(?P<n>[a-g]#?\d)_v(?P<v>\d)_(?P<r>\d)"),
    "violins_pizz": (VSCO / "ViolinEnsPizz.xrni", r"pizz_(?P<n>[a-g]#?\d)_v(?P<v>\d)_rr(?P<r>\d)"),
    "violas_pizz":  (VSCO / "ViolaEnsPizz.xrni", r"pizz_(?P<n>[a-g]#?\d)_v(?P<v>\d)_rr(?P<r>\d)"),
    "cellos_pizz":  (VSCO / "CelloEnsPizz.xrni", r"pizzt_(?P<n>[a-g]#?\d)_v(?P<v>\d)_rr(?P<r>\d)"),
    "bass":         (VSCO / "ContrabassPizz.xrni", r"pizz_(?!g#2|f#0_v1)(?P<n>[a-g]#?\d)_v(?P<v>\d)_rr(?P<r>\d)"),   # two takes are out of tune with themselves
    "bass_arco":    (VSCO / "ContrabassSusVB.xrni", r"susvib_(?P<n>[a-g]#?\d)_v(?P<v>\d)_rr(?P<r>\d)"),
    "harp":         (VSCO / "Harp.xrni", r"ksharp_(?P<n>[a-g]#?\d)_(?P<v>mp|mf|f)()"),
    "glockenspiel": (IND / "Glockenspiel", r"glock_(?P<v>soft|medium|loud)_(?P<n>[A-G]#?\d)_(?P<r>\d+)"),
    "piano":        (VSCO / "VSUpright1.xrni", r"ur1_(?P<n>[a-g]#?\d)_(?P<v>pp|mf|f)_rr(?P<r>\d)"),
    "upright":      (VCSL / "Chordophones/Zithers/Upright Piano, Yamaha/Sustains", r"Sus_(?P<n>[A-G]#?\d)_vl(?P<v>\d)_rr(?P<r>\d)"),
    "upright_release": (VCSL / "Chordophones/Zithers/Upright Piano, Yamaha/Releases", r"Rel_(?P<n>[A-G]#?\d)_vl(?P<v>\d)_rr(?P<r>\d)"),
    "vibes":        (IND / "Vibraphone" / "Soft Mallets", r"Vibes_soft_(?P<n>[A-G]#?\d)_v(?P<v>\d)_rr(?P<r>\d)"),
    "vibes_hard":   (IND / "Vibraphone" / "Hard Mallets", r"Vibes_hard_(?P<n>[A-G]#?\d)_v(?P<v>\d)_rr(?P<r>\d)"),
    "marimba":      (VSCO / "Marimba.xrni", r"outrigger_(?P<n>[a-g]#?\d)_(?P<v>\w+)_(?P<r>\d+)"),
    "hand_chimes":  (IND / "Hand Chimes", r"sus_(?P<n>[A-G]#?\d)_r(?P<r>\d+)"),
    "fm_piano":     (VCSL / "Electrophones/TX81Z/FM Piano", r"FMPiano_(?P<n>[A-G]#?\d)_vl(?P<v>\d)()"),
    "guitar":       (FREEPATS / "guitar/SpanishClassicalGuitar-SFZ+FLAC-20190618/samples", r"^(?P<n>[A-G]#?\d)()\.flac"),
    "organ_drawbar": (FREEPATS / "DrawbarOrganEmulation-SFZ-20190712/DrawbarOrganEmulation-SFZ-20190712/samples", r"(?P<n>[A-G]#?\d)()"),
    "organ_quiet":  (VSCO / "OrganQuiet.xrni", r"quiet_(?P<n>\d+)_rr(?P<r>\d)"),
    "tenor_sax":    (VCSL / "Aerophones/Reed Aerophones/Tenor Saxophone/Vibrato", r"Main_(?P<n>[A-G]#?\d)_var(?P<r>\d)"),
    "harmonica":    (VCSL / "Aerophones/Free Aerophones/Harmonica-Hohner-Super64/Sustains/Vib", r"_(?P<n>[A-G]#?\d)()"),
}
_ORDER = {"soft": 1, "medium": 2, "loud": 3, "pp": 1, "p": 2, "mp": 3, "mf": 4, "f": 5}
STRUCK = {"guitar", "bass", "harp", "glockenspiel", "piano", "upright", "vibes", "vibes_hard", "marimba", "hand_chimes", "fm_piano",
          "violins_pizz", "violas_pizz", "cellos_pizz", "flute_short", "clarinet_short"}
BARS = {"glockenspiel", "vibes", "vibes_hard", "marimba", "hand_chimes"}


@dataclass
class Zone:
    path: str
    member: str | None
    name: str
    pitch: float = 0.0            # measured, as a MIDI number with cents
    layer: int = 0
    rr: int = 0
    onset: int = 0                # samples at 44.1 kHz
    level: float = 0.0            # dB of the steady part
    length: float = 0.0
    trust: float = 0.0

    @property
    def key(self):
        return hashlib.md5(f"{self.path}|{self.member}".encode()).hexdigest()[:16]


def _files(place):
    if str(place).endswith(".xrni"):
        with zipfile.ZipFile(place) as z:
            return [(str(place), n, re.sub(r"^.*?\((.*)\)\.flac$", r"\1", n)) for n in sorted(z.namelist()) if n.endswith(".flac")]
    return [(str(p), None, p.name) for p in sorted(place.iterdir()) if p.suffix.lower() in (".wav", ".flac")]


def _onset(x):
    """First sample of the note: the level passes 2.5 % of the peak, minus a hair."""
    e = dsp.rms_env(x, 0.003, 0.001); p = e[: int(3 / 0.001)].max()
    i = int(np.argmax(e > max(p * 0.025, 1e-5)))
    return max(0, int((i * 0.001 - 0.002) * SR))


def _steady(z, x, struck):
    y = x[z.onset:]; a, b = (0.12, 0.8) if struck else (0.35, 2.4)
    s = y[int(a * SR): int(min(b, max(a + 0.15, z.length * 0.8)) * SR)]
    return s if len(s) > 2000 else y[: max(2000, len(y))]


@lru_cache(None)
def zones(inst):
    """All recorded notes of an instrument with measured pitch."""
    f = CACHE / "zones" / f"{inst}.json"
    if f.exists():
        return [Zone(**d) for d in json.load(open(f))]
    place, pat = TONAL[inst]; out = []; struck = inst in STRUCK
    for path, member, name in _files(place):
        m = re.search(pat, name)
        if not m:
            continue
        g = m.groupdict(); v = g.get("v") or "1"; n = g["n"]
        z = Zone(path, member, name, layer=_ORDER.get(v, int(v) if v.isdigit() else 2), rr=int(g.get("r") or 1))
        x = dsp.mono(dsp.read(path, member)); z.onset = _onset(x); z.length = (len(x) - z.onset) / SR
        s = _steady(z, x, struck); z.level = float(dsp.db(np.sqrt(np.mean(s ** 2))))
        z._s = s; z._nom = None if n.isdigit() else note_number(n); z._f = dsp.f0_at(s)
        out.append(z)
    # which octave does the library mean? The majority wins, then each note is measured closely
    oct_ = 12 * int(np.median([round((dsp.midi(max(z._f[0], 1)) - z._nom) / 12) for z in out if z._nom is not None] or [0]))
    for z in out:
        if z._nom is not None:
            z._f = dsp.f0_at(z._s, near=float(dsp.hz(z._nom + oct_)), tight=True, bar=inst in BARS)
        z.pitch, z.trust = float(dsp.midi(z._f[0])), float(z._f[1])
    out.sort(key=lambda z: (z.pitch, z.layer, z.rr))
    f.parent.mkdir(parents=True, exist_ok=True); json.dump([asdict(z) for z in out], open(f, "w"), indent=0)
    return out


def used(z):
    USED[(z.path, z.member)] = True


@lru_cache(400)
def raw(path, member, onset, stereo=False):
    x = dsp.read(path, member)[onset:]
    return x if stereo else dsp.mono(x)


# ---------------------------------------------------------------- evenness across the register
_CENTRES = np.array([90, 180, 350, 700, 1400, 2800, 5600, 11000.0])


def _colour(x, pitch):
    """Level per octave band relative to the whole, for the steady part."""
    n = 1 << int(np.ceil(np.log2(len(x)))); m = np.abs(np.fft.rfft(x * np.hanning(len(x)), n)) ** 2; f = np.fft.rfftfreq(n, 1 / SR)
    f0 = dsp.hz(pitch); tot = m[f > f0 * 0.7].sum() + 1e-20
    return np.array([10 * np.log10(m[(f > max(c / 2 ** .5, f0 * .7)) & (f <= c * 2 ** .5)].sum() / tot + 1e-9) for c in _CENTRES])


@lru_cache(None)
def matching(inst):
    """For every zone a short minimum-phase filter that brings its colour onto the smooth line
    through all recorded notes of that instrument, as an even player would sound."""
    Z = zones(inst); C = []
    for z in Z:
        x = dsp.mono(dsp.read(z.path, z.member)); z.onset = z.onset
        C.append(_colour(_steady(z, x, inst in STRUCK), z.pitch))
    C = np.array(C); P = np.array([z.pitch for z in Z]); out = {}
    L = sorted(set(z.layer for z in Z)); mid = P.mean(); w = np.ptp(P) / 2 + 1
    for l in L:
        ix = [i for i, z in enumerate(Z) if z.layer == l]
        if len(ix) < 5:
            continue
        A = np.stack([np.ones(len(ix)), (P[ix] - mid) / w, ((P[ix] - mid) / w) ** 2], 1); W = np.ones((len(ix), len(_CENTRES)))
        T = np.zeros((len(ix), len(_CENTRES)))
        for b in range(len(_CENTRES)):
            y = np.maximum(C[ix, b], -65)
            for _ in range(6):                             # robust fit: a single odd recording does not bend the line
                k = np.linalg.lstsq(A * W[:, b:b + 1], y * W[:, b], rcond=None)[0]; r = y - A @ k; W[:, b] = 1 / np.sqrt(1 + (r / 2.5) ** 2)
            T[:, b] = A @ k - y
        for j, i in enumerate(ix):
            low = _CENTRES < dsp.hz(P[i]) * 0.72                # nothing to correct below the fundamental
            g = np.where(low, 0, np.clip(T[j], -14, 2.0)); g = np.where(C[i] < -62, np.minimum(g, 0), g)
            out[Z[i].key] = g
    return out


@lru_cache(None)
def _filter(key, inst):
    g = matching(inst).get(key)
    if g is None or np.abs(g).max() < 0.7:
        return None
    n = 2048; f = np.fft.rfftfreq(n, 1 / SR); d = np.interp(np.log(np.maximum(f, 20)), np.log(_CENTRES), g)
    lm = d / 20 * np.log(10); c = np.fft.irfft(lm); h = np.zeros(n); h[0] = 1; h[1:n // 2] = 2; h[n // 2] = 1
    return np.fft.irfft(np.exp(np.fft.rfft(c * h)))[:900] * np.concatenate([np.ones(600), 0.5 + 0.5 * np.cos(np.pi * np.arange(300) / 300)])


@lru_cache(600)
def tone(z_path, z_member, onset, inst):
    """A recorded note, matched to its neighbours and faded where only room noise is left."""
    import scipy.signal as sg
    x = raw(z_path, z_member, onset); h = _filter(Zone(z_path, z_member, "").key, inst)
    if h is not None:
        x = sg.fftconvolve(x, h)[: len(x)]
    if inst in STRUCK:
        e = dsp.rms_env(x, 0.08, 0.02); floor = np.percentile(e[-max(5, len(e) // 12):], 60)
        below = np.nonzero(e < 2.2 * floor)[0]; below = below[below > 12]
        if len(below) and floor < 0.05 * e.max():
            a = int(below[0] * 0.02 * SR); n = len(x) - a
            x = x.copy(); x[a:] *= np.exp(-np.arange(n) / (0.35 * SR))
    return x
