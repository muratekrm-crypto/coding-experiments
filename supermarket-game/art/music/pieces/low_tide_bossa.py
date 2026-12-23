"""2. Low Tide Bossa. Halloran Trio. The song of the shop, in A, straight eighths.

The tide goes out: under every eight bars the bass sinks by half steps, D, D, C sharp, C, B, B flat, A.
The flute climbs four notes and lets the last one stand while the harmony slides away beneath it, then
steps down; each time it lands a half step lower (F, D sharp, D, C sharp). The bridge says one phrase in
F and the same phrase a half step lower, then walks up the whole beach. The vibraphone answers, and
later has the tune for itself."""
from lib.score import Score
from lib.player import Player

SHAPES = {
    "Dmaj9": "5 5* 4 6 5 x", "Dm6": "5 5* 3 4 3 x", "C#m7": "4 4* 6 4 5 x", "Cdim7": "2 3* 4 2 4 x", "Bm9": "2 2* 0 2 2 x", "Bm7": "2 2* 4 2 3 x", "C#7#9": "4 4* 3 4 5 x", "Bb9#11": "1 1* 0 1 1 0",
    "A69": "0 0* 4 4 5 x", "Em9": "0* 2 0 0 0 2", "A13b9": "0 0* 5 6 7 x", "Am9": "5* 7 5 5 5 x", "D7b9": "5 5* 4 5 4 x", "Gm9": "3* 5 3 3 3 5", "C13": "3 3* 2 3 3 5",
    "Fmaj9": "1* 3 2 0 1 x", "F#m9": "2* 4 2 2 2 4", "B13": "2 2* 1 2 2 4", "E13": "0* 2 0 1 2 x",
}


def score():
    S = Score("Low Tide Bossa", by="Halloran Trio", key="A", metre=4, tempo=126)
    S.form("intro 4 | A1 8 | A2 8 | B1 8 | A3 8 | V1 8 | V2 8 | B2 8 | A4 8 | coda 6")
    A = "Dmaj9 | Dm6 | C#m7 | Cdim7 | Bm9 | Bb9#11 | A69 | "
    B = "Gm9 | C13 | Fmaj9 | C#7#9 | F#m9 | B13 | Bm9:2 E13:2 | Em9:2 A13b9:2"
    S.chords("intro", "Dmaj9 | Dm6 | A69 | Em9:2 A13b9:2")
    for s in ("A1", "A3", "V1"):
        S.chords(s, (A if s[0] == "A" else A.replace("Bm9", "Bm7")) + "Em9:2 A13b9:2")
    for s in ("A2", "V2"):
        S.chords(s, (A if s[0] == "A" else A.replace("Bm9", "Bm7")) + "Am9:2 D7b9:2")
    S.chords("B1", B); S.chords("B2", B); S.chords("A4", A + "A69")
    S.chords("coda", "Bm9 | Bb9#11 | Bm9 | Bb9#11 | A69 | A69")

    # ------------------------------------------------------------ the tune
    S.play("flute", "A1", """mp re E4e- F#4e- A4q- C#5q.~_ | C#5e B4q~ A4e_ A4e F4q., | re E4e- F#4e- G#4q- B4q.~_ | B4e A4q~ F#4e_ F#4e D#4q., |
                             D4e- E4q- F#4e_ F#4e A4q.~_ | A4e G#4q.~ E4q~ D4q~ | > E4q.~ C#4e_ C#4h., rq | p rh. mp E4e- F#4e- |""".replace("C#4h., rq", "C#4h,"))
    S.play("flute", "A2", """mp A4q.- C#5e_ C#5h~_ | C#5e B4q~ A4e_ A4e F4q., | re E4e- F#4e- G#4e- B4h~_ | B4e A4e~ G#4e~ F#4e_ F#4e D#4q., |
                             D4e- E4q- F#4e_ F#4e A4q.~_ | < A4e G#4q E4e_ E4e G#4q.~ | mf A4h.+e, re | rw |""")
    S.play("flute", "B1", """mf D5h+e~ C5e~ Bb4q~ | A4h.~ G4q, | C5h+e~ A4e~ G4q~ | > E4h., mp rq | < C#5h+e~ B4e~ A4q~ | G#4h.~ F#4q, | A4q.- B4e_ B4e C#5q.- | f D5q.- E5e_ E5e F#5q., |""")
    S.play("flute", "A3", """mp re E4e- F#4e- A4q- C#5q.~_ | C#5e B4q~ A4e_ A4e F4q., | re E4e- F#4e- G#4q- {B4 C#5} B4q.~_ | B4e A4q~ F#4e_ F#4e D#4q., |
                             D4e- E4q- F#4e_ F#4e A4q.~_ | A4e G#4q.~ E4q~ D4q~ | > E4q.~ C#4e_ C#4h, | p rw |""")
    S.play("flute", "B2", """mf D5h+e~ C5e~ Bb4q~ | A4h.~ G4q, | C5h+e~ A4e~ G4q~ | E4q. F4e~ G#4e~ B4q., | < C#5h+e~ B4e~ A4q~ | G#4h.~ F#4q, | A4q.- B4e_ B4e C#5q.- | f D5q.- E5e_ E5e F#5q., |""")
    S.play("flute", "A4", """mf re E4e- F#4e- A4q- C#5q.~_ | C#5e B4q~ A4e_ A4e F4q., | mf re E4e- G#4e- B4e- C#5e~ E5q.~_ | E5e D#5q~ C5e_ C5e > A4q., | mp D4e- E4q- F#4e_ F#4e A4q.~_ | A4e G#4q.~ E4q~ D4q~ | > E4q.~ C#4e_ C#4h, | p rw |""")
    S.play("flute", "coda", """mp D4e- E4q- F#4e_ F#4e A4q.~_ | A4e G#4q.~ E4q~ D4q, | rw | rw | p E4e- F#4q- A4e_ A4h~_ | > pp A4h B4h, |""".replace("> pp A4h B4h,", "> A4q~ B4h.,"))

    # ------------------------------------------------------------ the vibraphone answers
    S.play("vibes", "intro", "p rw | rw | rh. re [E5 B5]e_ | [E5 B5]h [C#5 F#5]h, |")
    S.play("vibes", "A1", """p rw | rw | rw | rw | rw | rw | rh re E5e F#5e A5e_ | A5q. G5e_ G5q [C#5 F#5]q, |""")
    S.play("vibes", "A2", """p rw | rh. re [E5 G#5]e_ | [E5 G#5]h rh | rh. re [C5 F#5]e_ | [D5 F#5]h rh | rh. [D5 G#5]q' | rh re C#5e E5e F#5e_ | F#5q [C5 E5]q. [C5 Eb5]e_ [C5 Eb5]q, |""")
    S.play("vibes", "B1", """p [Bb4 F5]w | rq [E5 A5]q' rq [E5 G5]q' | [A4 E5]w | rh re B4e C#5e F5e | [A4 E5]w | rq [D#5 G#5]q' rq [D#5 F#5]q' | rw | rw |""")
    S.play("vibes", "A3", """p rw | rh. re [E5 G#5]e_ | [E5 G#5]h rh | rh. re [C5 F#5]e_ | [D5 F#5]h rh | rh. [D5 G#5]q' | rh mp re E5e F#5e B5e_ | B5q. A5e G5e F#5e E5e C#5e |""")
    S.play("vibes", "V1", """mf rq A4e C#5e E5q. D5e_ | D5e C#5e A4e F4e_ F4h, | re G#4e B4e E5q- D#5e B4q | C5q. A4e_ A4e F#4e D#4q, |
                             re F#4e A4e C#5e D5q. F#5e_ | F#5e E5e D5e C5e Bb4e G#4e E4q, | [C#4 F#4]q. [E4 B4]e_ [E4 B4]h, | re B4e D5e F#5e G5q F#5e C#5e, |""")
    S.play("vibes", "V2", """mf E5q. C#5e_ C#5e A4e F#4q | F4e A4e B4e D5e_ D5q. B4e, | [B4 E5]q. [G#4 C#5]e_ [G#4 C#5]q [E4 B4]q | [F#4 A4]q. [D#4 C5]e_ [D#4 C5]h, |
                             re D5e F#5e A5e_ A5q G#5e F#5e | E5q. D5e_ D5e C5e G#4q | > A4h., mp rq | rq [C5 E5]q. [C5 Eb5]e_ [C5 Eb5]q, |""")
    S.play("vibes", "B2", """p [Bb4 F5]w | rq [E5 A5]q' rq [E5 G5]q' | [A4 E5]w | rw | [A4 E5]w | rq [D#5 G#5]q' rq [D#5 F#5]q' | mp A4q. B4e_ B4e C#5q. | D5q. E5e_ E5e F#5q., |""")
    S.play("vibes", "A4", """p rw | rh. re [E5 G#5]e_ | [E5 G#5]h rh | rh. re [C5 F#5]e_ | [D5 F#5]h rh | rh. [D5 G#5]q' | rh re E5e F#5e A5e_ | A5h., rq |""")
    S.play("vibes", "coda", """p rw | rw | mp D5e E5q F#5e_ F#5e A5q._ | A5e G#5q. E5q D5q, | rw | p rq A4t C#5t F#5t B5h, |""")

    # ------------------------------------------------------------ guitar: thumb on one and three, fingers against it
    comp = "rq. (432)q.- (432)q' | re (432)q.- (432)q.- &(432)e"
    turn = "(432)q' re (432)q.- (432)q' | (43)e (2)e (432)q (3)e (432)q.-"
    push = "(432)q.- (432)q.- (432)q' | re (432)q.- (432)q.- &(432)e"
    rock = "(432)q' re (432)q.- (432)q' | re (432)q.- (432)e' rq &(432)e"
    for s, pat, d in (("A1", comp, "p"), ("A2", comp, "p"), ("B1", rock, "mp"), ("A3", comp, "p"), ("V1", comp, "p"), ("V2", push, "p"), ("B2", rock, "mp"), ("A4", comp, "p")):
        S.fingers("guitar", s, pat, SHAPES, d, bars=6); S.fingers("guitar", s, turn, SHAPES, d, at=6); S.fingers("guitar", s, "bh ah", SHAPES, d)
    S.fingers("guitar", "intro", "(432)q.- (432)q.- (432)q' | re (432)q.- (432)q.- &(432)e | rq. (432)q.- (432)q' | re (432)q.- (432)q.- &(432)e", SHAPES, "mp"); S.fingers("guitar", "intro", "bh ah", SHAPES, "mp")
    S.fingers("guitar", "coda", comp, SHAPES, "p", bars=4); S.fingers("guitar", "coda", "bh ah", SHAPES, "p", bars=4)
    S.fingers("guitar", "coda", "(b432)w$ | (b432)w$", SHAPES, "p", at=4)

    # ------------------------------------------------------------ bass
    a = """D2q. D2e A1q. D2e | D2q. A1e A1q. C#2e | C#2q. C#2e G#1q. C#2e | C2q. C2e F#1q. C2e | B1q. B1e F#1q. B1e | Bb1q. Bb1e F1q. Bb1e | """
    S.play("bass", "intro", "mp rw | rw | A1q. A1e E1q. A1e | E1q. E1e A1q. C#2e |")
    S.play("bass", "A1", "mp" + a + "A1q. A1e E1q. A1e | E1q. B1e A1q. C#2e |")
    S.play("bass", "A2", "mp" + a + "A1q. A1e E2q. E1e | A1q. E2e D2q. F#1e/ |")
    b = """G1q. G1e D2q. G1e | C2q. C2e G1q. C2e | F1q. F1e C2q. F1e | C#2q. C#2e G#1q. C#2e | F#1q. F#1e C#2q. F#1e | B1q. B1e F#1q. B1e | B1q. B1e E2q. E1e | E1q. B1e A1q. C#2e/ |"""
    S.play("bass", "B1", "mf" + b)
    S.play("bass", "A3", "mp" + a + "A1q. A1e E1q. A1e | E1q. B1e A1q. C#2e |")
    S.play("bass", "V1", "mp" + "D2q. D2e A1q. F#2e | D2q. A1e D2e C#2e% D2e C#2e/ | C#2q. G#1e C#2q. C2e | C2q. F#1e C2q. B1e | B1q. F#1e B1e D2e F#1q | Bb1q. F1e Bb1q. A1e | A1q. E1e A1q. E1e | E1q. B1e A1q. C#2e |")
    S.play("bass", "V2", "mp" + "D2q. D2e A1q. F#2e | D2q. F2e D2q. C#2e | C#2q. G#1e C#2q. C2e | C2q. F#1e C2q. B1e | B1q. F#1e B1e D2e F#1q | Bb1q. F1e Bb1q. A1e | A1q. E2e A1q. A1e | A1q. E2e D2q. F#1e/ |")
    S.play("bass", "B2", "mf" + b)
    S.play("bass", "A4", "mp" + a + "A1q. A1e E1q. A1e | A1q. E1e A1q. B1e |")
    S.play("bass", "coda", "mp B1q. B1e F#1q. B1e | Bb1q. Bb1e F1q. Bb1e | B1q. B1e F#1q. B1e | Bb1q. Bb1e F1q. A1e | A1w | p A1w |")

    # ------------------------------------------------------------ brushes, a rim, a shaker that comes and goes
    st = "72635263|72635274"
    S.drums("intro", "p", at=2, stir="22334455|63536354")
    S.drums("A1", "p", stir=st, rim="o..o..o.|..o..o..", kick="o..o o..o".replace(" ", ""))
    S.drums("A2", "p", stir=st, rim="o..o..o.|..o..o..|o..o..o.|..o..o..|o..o..o.|..o..o..|o..o..o.|..o.....", kick="o..oo..o", hat="..o...o.", tap="........|........|........|........|........|........|........|....g.ox")
    S.drums("B1", "mp", stir=st, tap="..x...xo|..x..ox.|..x...xo|..x..ox.|..x...xo|..x..ox.|..x...xo|..x.oxgx", kick="o..oo..o", hat="..o...o.", shaker="ogogogog")
    S.drums("A3", "p", stir=st, rim="o..o..o.|..o..o..", kick="o..oo..o", hat="..o...o.")
    S.drums("V1", "p", stir=st, tap="..o...o.|..o..go.", rim="x..x..x.|..x..x..", kick="o..oo..o", hat="..o...o.", shaker="gggggggg")
    S.drums("V2", "p", stir=st, tap="..o...o.|..o..go.|..o...o.|..o..go.|..o...o.|..o..go.|..o...o.|..o.xoxx", rim="o..o..o.|..o..o..", kick="o..oo..o", hat="..o...o.", shaker="ogogogog")
    S.drums("B2", "mp", stir=st, tap="..x...xo|..x..ox.", kick="o..oo..o", hat="..o...o.", shaker="ogogogog")
    S.drums("A4", "p", stir=st, rim="o..o..o.|..o..o..", kick="o..oo..o", hat="..o...o.", shaker="gggggggg")
    S.drums("coda", "p", bars=4, stir=st, rim="o..o..o.|..o..o..", kick="o..oo..o", hat="..o...o.")
    S.drums("coda", "p", at=4, stir="53322110|00000000", triangle="x.......|........")
    return S


A4 = [0.03, -.01, 0.02, -.01, -.03]
BAND = dict(swing=0.512, lift={"B1": 1.008, "B2": 1.01, "coda": 0.985}, drift=0.004, bends=[(4 * 72, 4 * 74, 1.0, 0.72)], pauses=[(4 * 73, 0.08)])
VOICES = {
    "flute": dict(player=Player("flute", lag=16, drift=9, jitter=5, arch=0.06, rubato=20, accent=[.01, 0, 0.01, 0, .01], contour=.005, swing=.52), inst=("wind", ("flute",), dict(vib=(4.8, 12, 1.0), delay=.42, scoop=6, span=14, release=.11, breath_end=.2)),
                  desk=dict(level=-16.8, pan=0.06, dist=1.9, eq=[("hp", 180), ("pk", 1350, .8, -4.5), ("pk", 3200, .7, 2), ("hs", 6000, .7, 3)], wet=0, early=-5, ride={"A1": 1.5, "A2": 2.2, "B1": -0.5, "A3": 1.5, "B2": -1.5, "A4": 0.5, "coda": 1})),
    "vibes": dict(player=Player("vibes", lag=9, drift=7, jitter=4, arch=0.05, accent=A4, spread=(3, 8), swing=.53, touch=1.0), inst=("struck", ("vibes_hard",), dict(layers=(.72,), soft=(1800, 7000), damp=.22, span=20, hp=.8)),
                  desk=dict(level=-23.0, pan=0.42, dist=2.5, eq=[("hp", 180), ("pk", 1200, .8, -1.5), ("hs", 5000, .7, 3)], wet=2, ride={"V1": -1.5, "V2": -1, "B2": -2})),
    "guitar": dict(player=Player("guitar", lag=0, drift=5, jitter=3.5, accent=[.03, -.01, 0, 0, -.01], arch=0, spread=(5, 12), unsteady=.025, touch=.92), inst=("struck", ("guitar",), dict(rr=2, soft=(3500, 13000), damp=.055, span=20, squeak=-15)),
                   desk=dict(level=-22.3, pan=-0.36, dist=2.0, eq=[("hp", 85), ("pk", 180, 1, 1.5), ("pk", 500, .7, -4), ("hs", 2500, .7, 7.5)], wet=0, ride={"intro": 1.5, "A1": -.5, "A2": -1, "B1": .5, "B2": .5})),
    "bass": dict(player=Player("bass", lag=3, drift=5, jitter=3, accent=[.04, 0, .02, 0, -.05], arch=0, touch=.93, unsteady=.02), inst=("string", ("bass",), dict(span=16)),
                 desk=dict(level=-22.8, pan=0.0, dist=2.0, eq=[("hp", 36), ("pk", 160, .7, 1.5), ("pk", 800, .8, 1)], wet=-9, early=-9)),
}
DRUMS = dict(player=Player("drums", lag=4, drift=5, jitter=3), desk={
    "stir": dict(level=-28.0, pan=0.18, dist=2.4, ride={"V1": -2, "V2": -2}, eq=[("pk", 1000, .7, -2), ("hs", 5000, .7, 2)], wet=-3), "tap": dict(level=-28.5, pan=0.18, dist=2.4, wet=-1),
    "rim": dict(level=-33, pan=-0.14, dist=2.5, eq=[("pk", 1200, .8, -2)], wet=0), "kick": dict(level=-31, pan=0.03, dist=2.4, wet=-8, early=-8),
    "hat": dict(level=-31.5, pan=0.28, dist=2.5, wet=-2), "shaker": dict(level=-31.0, pan=-0.48, dist=2.6, wet=-1), "triangle": dict(level=-36, pan=-0.5, dist=2.8, wet=3)})
MASTER = dict(lufs=-24.0, drive=0.5, glue=(4.0, 1.7), eq=[("pk", 190, .7, 2), ("pk", 650, .7, -1.5), ("pk", 1300, .8, -2), ("hs", 1700, .4, 2.0), ("hs", 4000, .5, 7.8)])
ROOM = dict(wet=-15.0, rt=0.8)
LEAD = {"A1": ["flute"], "A2": ["flute"], "B1": ["flute"], "A3": ["flute"], "V1": ["vibes"], "V2": ["vibes"], "B2": ["flute", "vibes"], "A4": ["flute"], "coda": ["flute", "vibes"]}
LOOP = None
RING = 3.0
