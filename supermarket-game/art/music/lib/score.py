"""The score language.

    S = Score("Small Change", by="The Lantern Street Band", key="F", metre=3, tempo=112)
    S.form("intro 4 | A 16 | B 16 | coda 8")
    S.chords("A", "Fmaj9 | Bb6 | Gm9 | C13 | Am7 | D7b9 | Gm7:2 C7:1 | %")
    S.play("clarinet", "A", "mp (C4q~) F4q.~ E4e~ A4q | G4h, C4q | …")

Notes      F#4  Bb3 …  r is a rest, [F3 A3 C4] a chord. C4 is middle C.
Lengths    w h q e s, dots, t = triplet eighth, T = triplet quarter; h+e adds up. Without a length the last one holds.
Bars       | must fall on the bar, or the score does not build. % repeats the bar before.
Upbeat     (…) before the first bar sounds before the section begins.
Marks      ~ slur to the next   _ tie to the next   - full length   ' short   > accent   ^ scoop from below
           / slide into the note   % ghost   $ rolled chord   * lie back a little   ! early (pushes)
Breath     , ends a phrase (a rest does too)
Loudness   pp p mp mf f ff, and < or > between two of them for a swell to the next sign.
{E4}       a grace note before the next note."""
import re
from dataclasses import dataclass, field

DYN = {"ppp": .20, "pp": .28, "p": .38, "mp": .48, "mf": .59, "f": .72, "ff": .86}
LEN = {"w": 4, "h": 2, "q": 1, "e": .5, "s": .25, "t": 1 / 3, "T": 2 / 3}
PC = dict(C=0, D=2, E=4, F=5, G=7, A=9, B=11)

# chord kinds: chord tones, then the notes that never rub against it (the till chooses from these)
KIND = {
    "": ([0, 4, 7], [0, 2, 4, 7, 9]), "6": ([0, 4, 7, 9], [0, 2, 4, 7, 9]), "69": ([0, 4, 7, 9, 2], [0, 2, 4, 7, 9]),
    "maj7": ([0, 4, 7, 11], [0, 2, 4, 7, 9, 11]), "maj9": ([0, 4, 7, 11, 2], [0, 2, 4, 7, 9, 11]), "maj7#11": ([0, 4, 7, 11, 6], [0, 2, 4, 6, 7, 9, 11]),
    "m": ([0, 3, 7], [0, 2, 3, 5, 7, 10]), "m6": ([0, 3, 7, 9], [0, 2, 3, 5, 7, 9]), "m69": ([0, 3, 7, 9, 2], [0, 2, 3, 5, 7, 9]),
    "m7": ([0, 3, 7, 10], [0, 2, 3, 5, 7, 10]), "m9": ([0, 3, 7, 10, 2], [0, 2, 3, 5, 7, 10]), "m11": ([0, 3, 7, 10, 5], [0, 2, 3, 5, 7, 10]),
    "mmaj7": ([0, 3, 7, 11], [0, 2, 3, 5, 7, 9, 11]), "7": ([0, 4, 7, 10], [0, 2, 4, 7, 9, 10]), "9": ([0, 4, 7, 10, 2], [0, 2, 4, 7, 9, 10]),
    "13": ([0, 4, 7, 10, 9], [0, 2, 4, 7, 9, 10]), "9#11": ([0, 4, 7, 10, 2, 6], [0, 2, 4, 6, 7, 9, 10]), "7b9": ([0, 4, 7, 10, 1], [0, 1, 4, 7, 10]),
    "13b9": ([0, 4, 7, 10, 1, 9], [0, 1, 4, 7, 9, 10]), "7#9": ([0, 4, 7, 10, 3], [0, 3, 4, 7, 10]), "7b13": ([0, 4, 10, 8], [0, 1, 4, 8, 10]),
    "7#5": ([0, 4, 8, 10], [0, 2, 4, 8, 10]), "7alt": ([0, 4, 10, 1, 8], [0, 1, 3, 4, 8, 10]), "7sus": ([0, 5, 7, 10], [0, 2, 5, 7, 9, 10]),
    "9sus": ([0, 5, 7, 10, 2], [0, 2, 5, 7, 9, 10]), "13sus": ([0, 5, 7, 10, 2, 9], [0, 2, 5, 7, 9, 10]), "m7b5": ([0, 3, 6, 10], [0, 3, 5, 6, 8, 10]),
    "dim7": ([0, 3, 6, 9], [0, 2, 3, 5, 6, 8, 9, 11]), "sus2": ([0, 2, 7], [0, 2, 7, 9]), "add9": ([0, 4, 7, 2], [0, 2, 4, 7, 9]),
}


def chord(name):
    """'Bbm7/Eb' -> dict(name, root, bass, tones, scale), all pitch classes."""
    m = re.fullmatch(r"([A-G])([#b]?)([^/]*)(?:/([A-G])([#b]?))?", name)
    if not m or m[3] not in KIND:
        raise ValueError(f"unknown chord {name}")
    acc = {"#": 1, "b": -1, "": 0, None: 0}; r = (PC[m[1]] + acc[m[2]]) % 12; b = (PC[m[4]] + acc[m[5]]) % 12 if m[4] else r
    t, s = KIND[m[3]]
    return dict(name=name, root=r, bass=b, tones=[(r + i) % 12 for i in t], scale=sorted((r + i) % 12 for i in s))


def pitch(s):
    m = re.fullmatch(r"([A-G])([#b]*)(-?\d)", s)
    return PC[m[1]] + m[2].count("#") - m[2].count("b") + 12 * (int(m[3]) + 1)


def length(s):
    tot = 0
    for p in s.split("+"):
        b = LEN[p[0]]; d = p.count("."); tot += b * (2 - 0.5 ** d)
    return tot


@dataclass
class Ev:
    beat: float; dur: float; ps: list; dyn: float; marks: str; section: str
    slur: bool = False; end: bool = False; trip: bool = False; dyn2: float | None = None; head: bool = False
    lane: str = ""; strings: list = field(default_factory=list)


_TOK = re.compile(r"\{[^}]*\}|\[[^\]]*\][whqestT.+]*[~_\-'>^/%$*!]*|[A-Gr](?:[#b]*-?\d)?[whqestT.+]*[~_\-'>^/%$*!]*|\||,|\(|\)|%|<|>|ppp|pp|p|mp|mf|ff|f")


class Score:
    def __init__(self, title, by, key, metre, tempo):
        self.title, self.by, self.key, self.metre, self.tempo = title, by, key, metre, tempo
        self.foot = []; self.sections = []; self.start = {}; self.harmony = []; self.parts = {}; self.text = []; self.lanes = {}

    def form(self, text):
        b = 0
        for s in text.split("|"):
            n, bars = s.split(); self.sections.append((n, int(bars))); self.start[n] = b * self.metre; b += int(bars)
        self.bars = b; self.beats = b * self.metre

    def chords(self, section, text):
        self.text.append(("chords", section, text, 0)); at = self.start[section]; n = 0; last = None
        for bar in [b.strip() for b in text.strip().strip("|").split("|")]:
            if bar == "%":
                bar = last
            last = bar; c = bar.split(); ds = [float(x.split(":")[1]) if ":" in x else self.metre / len(c) for x in c]
            if abs(sum(ds) - self.metre) > 1e-6:
                raise ValueError(f"{section}: chord bar '{bar}' is not {self.metre} beats")
            t = at + n * self.metre
            for x, d in zip(c, ds):
                self.harmony.append((t, d, x.split(":")[0])); chord(x.split(":")[0]); t += d
            n += 1
        self.harmony.sort()                                     # sections may be written in any order
        want = dict(self.sections)[section]
        if n != want:
            raise ValueError(f"{section}: {n} bars of chords for {want} bars")

    def harmony_at(self, beat):
        for t, d, c in self.harmony:
            if t - 1e-6 <= beat < t + d - 1e-6:
                return c, t, t + d
        return self.harmony[-1][2], self.harmony[-1][0], self.beats

    def play(self, part, section, text, at=0):
        """at: starts this many bars into the section."""
        self.text.append((part, section, text, at)); base = self.start[section] + at * self.metre; M = self.metre
        evs = self.parts.setdefault(part, []); new = []; beat = 0.0; last_len = 1.0; dyn = getattr(self, "_dyn", {}).get(part, .48); self._dyn = getattr(self, "_dyn", {})
        swell = None; barstart = 0; bar_evs = []; prev_bar = []; pick = None; grace = []; slur = tie = False; nbar = 0
        toks = _TOK.findall(text); joined = re.sub(r"\s+", "", "".join(toks)); want = re.sub(r"\s+", "", text)
        if joined != want:
            for i, (a, b) in enumerate(zip(joined, want)):
                if a != b:
                    raise ValueError(f"{part}/{section}: cannot read '…{want[max(0, i - 12):i + 12]}…'")
            raise ValueError(f"{part}/{section}: cannot read the end of the text")
        for tk in toks:
            if tk == "(":
                pick = beat; continue
            if tk == ")":
                L = beat - pick
                for e in new:
                    e.beat -= L
                beat = 0.0; pick = None; barstart = 0; bar_evs = []; continue
            if tk == "|":
                if abs(beat - barstart) < 1e-6 and not bar_evs:
                    continue
                if abs((beat - barstart) - M) > 1e-4:
                    raise ValueError(f"{part}/{section} bar {nbar + 1}: {beat - barstart:.3f} beats instead of {M}")
                nbar += 1; barstart = beat; prev_bar = bar_evs; bar_evs = []; continue
            if tk == "%":
                for e in prev_bar:
                    c = Ev(**{**e.__dict__, "beat": e.beat - (barstart - M) + barstart}); new.append(c); bar_evs.append(c)
                beat = barstart + M; continue
            if tk == ",":
                if new:
                    new[-1].end = True
                continue
            if tk in DYN:
                if swell:
                    a, d0 = swell; span = [e for e in new[a:]]
                    for e in span:
                        T = max(1e-6, base + beat - span[0].beat); u = max(0, (e.beat - span[0].beat) / T); w = (e.beat + e.dur - span[0].beat) / T
                        e.dyn = d0 + (DYN[tk] - d0) * u; e.dyn2 = d0 + (DYN[tk] - d0) * min(1, w)
                    swell = None
                dyn = DYN[tk]; continue
            if tk in "<>":
                swell = (len(new), dyn); continue
            if tk[0] == "{":
                grace = [pitch(x) for x in tk[1:-1].split()]; continue
            m = re.fullmatch(r"(\[[^\]]*\]|[A-Gr](?:[#b]*-?\d)?)([whqestT.+]*)([~_\-'>^/%$*!]*)", tk); head, ln, marks = m.groups()
            d = length(ln) if ln else last_len; last_len = d; trip = "t" in ln or "T" in ln
            if head == "r":
                if new:
                    new[-1].end = True
                slur = tie = False; beat += d; continue
            ps = [pitch(x) for x in head[1:-1].split()] if head[0] == "[" else [pitch(head)]
            if tie and new and new[-1].ps == ps:
                new[-1].dur += d; new[-1].marks += marks.replace("_", ""); tie = "_" in marks; slur = "~" in marks; beat += d; continue
            for i, g in enumerate(grace):
                gl = 0.11 * (len(grace) - i); new.append(Ev(base + beat - gl, 0.11, [g], dyn - .08, "", section, slur=slur or i > 0, trip=True)); slur = True
            grace = []
            e = Ev(base + beat, d, ps, dyn, marks, section, slur=slur, trip=trip); new.append(e); bar_evs.append(e)
            slur = "~" in marks; tie = "_" in marks; beat += d
        if bar_evs and abs((beat - barstart) - M) > 1e-4 and abs(beat - barstart) > 1e-4:
            raise ValueError(f"{part}/{section} last bar: {beat - barstart:.3f} beats instead of {M}")
        for a, b in zip(new, new[1:]):
            if b.beat - (a.beat + a.dur) > 0.4:
                a.end = True
            if a.end:
                b.head = True
        if new:
            new[0].head = True; new[-1].end = True
        self._dyn[part] = dyn; evs.extend(new); return self

    def fingers(self, part, section, pattern, shapes, dyn="mp", at=0, bars=None):
        """Guitar from chord shapes. pattern: bars of tokens like  bq (321)q (321)q'  :
        b = the bass string (marked * in the shape, else the lowest), a = the other bass string, 1…6 = that string; & before a token takes the coming chord."""
        self.text.append((part, section, f"{dyn} {pattern}", at)); base = self.start[section] + at * self.metre; n = bars or dict(self.sections)[section] - at
        P = [p.strip() for p in pattern.strip().strip("|").split("|")]; out = self.parts.setdefault(part, [])
        for b in range(n):
            beat = 0.0
            for tk in P[b % len(P)].split():
                m = re.fullmatch(r"(&?)(\([ba1-6]+\)|[ba1-6]|r)([whqestT.+]+)([~\-'>%$*!^]*)", tk)
                if not m:
                    raise ValueError(f"{part}/{section}: finger pattern '{tk}'")
                amp, who, ln, marks = m.groups(); d = length(ln); t = base + b * self.metre + beat; beat += d
                if who == "r":
                    continue
                name, c0, c1 = self.harmony_at(t)
                if amp:
                    name, c0, c1 = self.harmony_at(min(c1, self.beats - .01))
                sh = shapes[name]; cells = sh.split(); fr = {6 - i: f.strip("*") for i, f in enumerate(cells) if f != "x"}; low = sorted(fr, reverse=True); ps, st = [], []
                root = next((6 - i for i, f in enumerate(cells) if "*" in f), low[0]); alt = next(s for s in low if s != root)
                for ch in who.strip("()"):
                    s = root if ch == "b" else alt if ch == "a" else int(ch)
                    if s in fr and s not in st:
                        st.append(s); ps.append(OPEN[s] + int(fr[s]))
                if not ps:
                    raise ValueError(f"{part}/{section}: {tk} has no string in {name} {sh}")
                out.append(Ev(t, d, ps, DYN[dyn], marks, section, strings=st, lane="hold" if not set("'-") & set(marks) else "", dyn2=c1))
            if abs(beat - self.metre) > 1e-6:
                raise ValueError(f"{part}/{section}: finger bar '{P[b % len(P)]}' has {beat} beats")
        return self

    def drums(self, section, dyn="mp", at=0, bars=None, **lanes):
        """One character per eighth: . nothing, g ghost, o soft, x normal, X accent. stir: hand speed 0…9.
        Several bars are separated by |, and repeat until the section ends."""
        n = bars or dict(self.sections)[section] - at; base = self.start[section] + at * self.metre
        W = dict(g=-.17, o=-.09, x=0.0, X=.11)
        for lane, text in lanes.items():
            self.text.append((f"drums {lane}", section, f"{dyn} {text}", at)); P = [p.strip().replace(" ", "") for p in text.strip().strip("|").split("|")]; L = self.lanes.setdefault(lane, [])
            for b in range(n):
                bar = P[b % len(P)]; step = self.metre / len(bar); trip = len(bar) % 3 == 0 and self.metre != 3 or len(bar) in (9, 18)
                for i, c in enumerate(bar):
                    t = base + b * self.metre + i * step
                    if lane == "stir":
                        L.append(Ev(t, step, [], int(c) / 9 * (0.72 + 0.6 * (DYN[dyn] - .48)), "", section, trip=trip))
                    elif c != ".":
                        L.append(Ev(t, step, [], max(.22, DYN[dyn] + W[c]), "", section, trip=trip))
        return self


OPEN = {6: 40, 5: 45, 4: 50, 3: 55, 2: 59, 1: 64}
