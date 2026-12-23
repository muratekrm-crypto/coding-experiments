"""The scanner of the till sings in the scale of the chord that sounds (src/audio/notes.ts). Here every chord gets a scale
that also leaves the tune alone: no note a semitone beside a melody note that is held for longer than half a beat."""
import numpy as np

HELD = 0.5          # beats
STEP = 5            # semitones: no wider gap between two notes of a scale, or a pour of tins would not be a line
LEAP = 7            # nor between two notes of the chord
COINS = 6, range(91, 106)       # so many coins have a note each, between these


def tune(R, P):
    """What the ear follows, as it is played: [{part, t, end, p}, …]. The lead-in of the recording is already in the notes (produce.render)."""
    from .check import sections
    out = []
    for name, a, e in sections(R):
        for part in P.LEAD.get(name, []):
            out += [dict(part=part, t=round(float(n.t), 3), end=round(float(n.t + n.d), 3), p=int(round(n.p))) for n in R["notes"].get(part, []) if a - .05 <= n.t < e - .05 and "%" not in n.marks]
    return sorted(out, key=lambda n: (n["t"], n["p"]))


def rubs(notes, a, e, beat):
    """{pitch class: (seconds it would rub, against which note)} between two moments."""
    out = {}
    for n in notes:
        s = min(e, n["end"]) - max(a, n["t"])
        if s > HELD * beat:
            for c in ((n["p"] + 1) % 12, (n["p"] - 1) % 12):
                if s > out.get(c, (0, 0))[0]:
                    out[c] = (round(s, 2), n["p"])
    return out


def gap(classes):
    """The widest gap between neighbours, going round the octave."""
    s = sorted(set(classes)); return max((b - a for a, b in zip(s, s[1:] + [s[0] + 12])), default=12)


def notes_for(c, notes, beat):
    """One chord without what rubs. Gaps are filled first with what the tune itself plays there, then with whatever rubs
    neither against the tune nor against the chord. Returns it with the number of rough notes that had to be taken; None if too little is left."""
    bad = rubs(notes, c["t"], c["end"], beat); held = {n["p"] % 12 for n in notes if min(c["end"], n["end"]) - max(c["t"], n["t"]) > HELD * beat}
    free = [k for k in range(12) if k not in bad]; tones = [k for k in c["tones"] if k not in bad]; scale = [k for k in free if k in c["scale"] or k in held]
    beside = lambda k: sum((k - o) % 12 in (1, 11) for o in c["tones"])
    lacks = lambda s: max(0, gap(s) - STEP) + max(0, COINS[0] - sum(p % 12 in s for p in COINS[1]))
    rough = 0
    while lacks(scale):
        more = [k for k in free if k not in scale]
        if not more:
            return None
        scale.append(min(more, key=lambda k: (beside(k), lacks(scale + [k])))); rough += beside(scale[-1])
    while gap(tones) > LEAP:
        more = [k for k in scale if k not in tones]
        if not more:
            return None
        tones.append(min(more, key=lambda k: (max(gap(tones + [k]), LEAP), beside(k), gap(tones + [k]))))
    return {**c, "tones": tones, "scale": sorted(scale)}, rough


def fit(chords, notes, beat):
    """Every chord with the notes that go with the tune. Where the tune moves too much for one set, the chord is cut where it moves on."""
    def best(c, depth=0):
        whole = notes_for(c, notes, beat); options = [(whole[1] * (c["end"] - c["t"]) if whole else np.inf, [whole[0]] if whole else [])]
        if options[0][0] > 0 and depth < 3:
            for cut in sorted({n["t"] for n in notes if c["t"] + .15 < n["t"] < c["end"] - .15}):
                a, b = best({**c, "end": cut}, depth + 1), best({**c, "t": cut}, depth + 1); options.append((a[0] + b[0] + .1, a[1] + b[1]))
        return min(options, key=lambda o: o[0])
    out = []
    for c in chords:
        cost, pieces = best(c)
        if not np.isfinite(cost):
            raise ValueError(f"{c['name']} at {c['t']}: the tune leaves the till too little")
        out += pieces
    return out
