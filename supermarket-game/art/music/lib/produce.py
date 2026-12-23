"""From a piece to finished sound. A piece module offers:
    score()  -> Score          BAND = dict(swing=…, lift=…, …)
    VOICES   = {part: dict(player=Player(…), inst=(kind, args, kwargs), desk=dict(level=…, pan=…, …))}
    DRUMS    = dict(player=Player(…), desk={lane: dict(…)})
    MASTER   = dict(lufs=…, eq=…, …)     LEAD = {section: part}     LOOP = (section, section) or None"""
from .config import SR, CACHE, HERE
from . import dsp, bank, mix, kit
from .winds import Wind
from .struck import Struck
from .modelled import String, Tines
from .organ import Organ
from .player import Band, _rng
import hashlib, json, time, zlib
import numpy as np

KINDS = dict(wind=Wind, struck=Struck, string=String, tines=Tines, organ=Organ)
_SRC = hashlib.md5(b"".join((HERE / "lib" / f).read_bytes() for f in ("dsp.py", "bank.py", "winds.py", "struck.py", "modelled.py", "kit.py", "note.py"))).hexdigest()


def _cached(key, make):
    f = CACHE / "stems" / (hashlib.md5((key + _SRC).encode()).hexdigest() + ".npz")
    if f.exists():
        d = np.load(f, allow_pickle=True); [bank.USED.__setitem__(tuple(u), True) for u in d["used"].tolist()]
        return d["x"].astype(np.float64), float(d["stretch"])
    before = dict(bank.USED); bank.USED.clear(); x, s = make(); mine = [(str(a), b) for a, b in bank.USED]; bank.USED.update(before)
    f.parent.mkdir(exist_ok=True); np.savez(f, x=x.astype(np.float32), used=np.array(mine, dtype=object).reshape(-1, 2) if mine else np.zeros((0, 2), dtype=object), stretch=s)
    return x.astype(np.float32).astype(np.float64), s


def instrument(spec, seed):
    kind, args, kw = spec; return KINDS[kind](*args, seed=seed, **kw)


def perform(piece, S=None):
    S = S or piece.score(); band = Band(S, **piece.BAND); end = band.time(S.beats) + getattr(piece, "RING", 3.0); notes, hits = {}, {}
    for part, evs in S.parts.items():
        notes[part] = piece.VOICES[part]["player"].perform(evs, band, end + 10)
    for lane, evs in S.lanes.items():
        hits[lane] = piece.DRUMS["player"].drum(evs, band, lane, end + 10)
    fine = band.time(S.beats) - 0.25                                # the last chord may ring
    for part, N in notes.items():
        for n in N:
            if piece.VOICES[part]["inst"][0] != "wind" and n.t + n.d > fine and "'" not in n.marks:
                n.d = end - n.t
    if hasattr(piece, "touch_up"):
        piece.touch_up(S, band, notes, hits)
    return S, band, notes, hits, end


def render(piece, only=None, quiet=False):
    t0 = time.time(); S, band, notes, hits, end = perform(piece); stems, stretch = {}, {}
    pre = max(getattr(piece, "PRE", 0.35), getattr(piece, "PRE", 0.30) - min(n.t for N in notes.values() for n in N))      # room for an upbeat before the first bar
    for part, N in notes.items():
        if only and part not in only:
            continue
        for n in N:
            n.t += pre
        spec = piece.VOICES[part]["inst"]; seed = zlib.crc32((S.title + part).encode()) % 100000
        def make():
            I = instrument(spec, seed); y = I.play(N, end + pre); return y, I.stretch
        stems[part], stretch[part] = _cached(repr((spec, seed, N, round(end, 4))), make)
        if not quiet:
            print(f"  {part:12s} {len(N):4d} notes  stretch {stretch[part]:.1f}  {time.time() - t0:.0f}s", flush=True)
    for lane, H in hits.items():
        name = "drums " + lane
        if only and name not in only:
            continue
        H = ([t + pre for t in H[0]] + [H[0][-1] + pre + .3], H[1] + [0]) if lane == "stir" else [(t + pre, v, d) for t, v, d in H]
        def make():
            return kit.play({lane: H}, end + pre, seed=zlib.crc32((S.title + lane).encode()) % 100000)[lane], 0.0
        stems[name], _ = _cached(repr((lane, H, round(end, 4))), make)
    D = mix.Desk(end + pre + 0.3, **getattr(piece, "ROOM", {}))
    for name, x in stems.items():
        d = dict(piece.DRUMS["desk"][name[6:]] if name.startswith("drums ") else piece.VOICES[name]["desk"])
        if "ride" in d:                                            # {"section" or "section+bar": dB}, held until the next section
            r = []
            for sec, bars in S.sections:
                a = band.time(S.start[sec]) + pre; e = a + band.time(S.start[sec] + bars * S.metre) - band.time(S.start[sec]); r += [(a + .05, d["ride"].get(sec, 0.0)), (e - .05, d["ride"].get(sec, 0.0))]
                r += [(band.time(S.start[sec] + (int(k.split("+")[1]) - 1) * S.metre) + pre, v) for k, v in d["ride"].items() if k.startswith(sec + "+")]
            d["ride"] = sorted(r)
        D.add(name, x, **d)
    y, info = mix.master(D.sum(), **piece.MASTER)
    if not quiet:
        print(f"  mixed {time.time() - t0:.0f}s", info)
    return dict(S=S, band=band, notes=notes, hits=hits, desk=D, sound=y, info=info, pre=pre, end=end, stretch=stretch)
