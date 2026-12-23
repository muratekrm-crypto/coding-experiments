"""10. Cash Up. Double bass and brushes. The till is counted, the lamps in the aisles go out; slow swing in B flat.

A phrase of three falling notes, D C A, is laid on the counter; the second time it is a half step smaller,
D flat C G, then it goes looking and comes back. When it has been told in full it closes with four coins put down
one after the other, A flat, G, G flat, F. In the middle a muted trumpet, somewhere down the quay, holds on to one
note while the ground under it sinks from G to F sharp to F to E. Then the bass takes the tune for itself."""
from lib.score import Score
from lib.player import Player


def score():
    S = Score("Cash Up", by="double bass and brushes", key="Bb", metre=4, tempo=82)
    S.form("intro 4 | A1 8 | A2 8 | B 8 | S 8 | A3 8 | coda 4")
    S.chords("intro", "Bbmaj9 | Eb9 | Cm9 | F13sus:2 F13:2")
    S.chords("A1", "Bbmaj9 | Eb9 | Dm7 G7b13 | Cm9 F13 | Bbmaj9 Bb13 | Ebmaj9 Ebm6 | Dm7 G7b9 | Cm9 F13")
    S.chords("A2", "Bbmaj9 | Eb9 | Dm7 G7b13 | Cm9 F13 | Bbmaj9 Bb13 | Ebmaj9 Ebm6 | Dm7:1 G7b9:1 Cm9:1 F7b9:1 | Bb69")
    S.chords("B", "Gm9 | Gmmaj7/F# | Gm7/F | C9/E | Ebmaj9 | Ebm6 | Cm9 | F13sus:2 F7b9:2")
    S.chords("S", "Bbmaj9 | Eb9 | Dm7 G7b13 | Cm9 F13 | Bbmaj9 Bb13 | Ebmaj9 Ebm6 | Dm7 G7b9 | Cm9 F13")
    S.chords("A3", "Bbmaj9 | Eb9 | Dm7 G7b13 | Cm9 F13 | Bbmaj9 Bb13 | Ebmaj9 Ebm6 | Dm7:1 G7b9:1 Cm9:1 F7b9:1 | Dbmaj9:2 Gbmaj7:2")
    S.chords("coda", "Dm7 G7b9 | Cm9 F7b9 | Bb69 | Bb69")

    # ------------------------------------------------------------ the tune, right hand of the electric piano
    S.play("tune", "A1", """mp (F4e G4e) D5q. C5e~ A4q, F4e G4e | Db5q. C5e~ G4q. re, | re F4e A4e C5e Eb5q. D5e~ | C5q. Bb4e~ G4q, F4e G4e |
                            < D5q. C5e~ C5q Ab4q, | mf G4e Bb4e D5e F5e~ F5q. Eb5e~ | D5q. C5e~ Ab4h | > G4q. F4e~ D4q, mp F4e G4e |""")
    S.play("tune", "A2", """mp [F4 D5]q. C5e~ A4q, F4e G4e | [F4 Db5]q. C5e~ G4q. re, | re F4e A4e C5e {D5} Eb5q. D5e~ | C5q. Bb4e~ G4e Bb4e, F4e G4e |
                            < [F4 D5]q. C5e~ C5q Ab4q, | mf G4t Bb4t D5t [Bb4 F5]q~ F5q. Eb5e, | [A4 D5]q- [F4 Ab4]q- [Eb4 G4]q- [Eb4 Gb4]q- | [D4 F4]h.+e, re |""")
    S.play("tune", "S", """p rw | rw | rw | rh. mp F4e G4e | [F4 D5]q. C5e~ C5q Ab4q, | rw | rw | rw |""")
    S.play("tune", "A3", """p rh. rq | rq re C5e Db5e F5q., | rw | rh re D5e C5e A4e | G4h, rh | rw | rw | rq [F4 C5]q'- re [F4 Bb4]e_ [F4 Bb4]q, |""".replace("q'-", "q'"))
    S.play("tune", "coda", """p rw | rh re A4e C5e Eb5e | D5h+e, re rq | rw |""")

    # ------------------------------------------------------------ left hand
    S.play("keys", "intro", "p rw | rw | [Eb3 Bb3 D4]h+e re rq | re [Eb3 G3 Bb3 D4]q.- [Eb3 A3 D4]h |")
    S.play("keys", "A1", """p [D3 A3 C4]h.+e, re | rq re [Db3 G3 Bb3]e_ [Db3 G3 Bb3]h | [C3 F3 A3]h [F3 B3 Eb4]h | [Eb3 Bb3 D4]h re [Eb3 A3 D4]q., |
                            [D3 A3 C4]h [D3 Ab3 C4]h | [D3 G3 Bb3]h [Eb3 Gb3 C4]h | [C3 F3 A3]h [B2 F3 Ab3]h | re [Eb3 Bb3 D4]q. re [Eb3 A3 D4]q., |""")
    S.play("keys", "A2", """p [D3 A3 C4]q. [D3 A3 C4]e_ [D3 A3 C4]q rq | re [Db3 G3 Bb3]q.- [Db3 G3 Bb3]h | [C3 F3 A3]h re [F3 B3 Eb4]q. | [Eb3 Bb3 D4]h re [Eb3 A3 D4]q., |
                            [D3 A3 C4]h re [D3 Ab3 C4]q. | [D3 G3 Bb3]h [Eb3 Gb3 C4]h | [C3 F3]q- [B2 F3]q- [Bb2 Eb3]q- [A2 Eb3]q- | [D3 G3 C4]h.+e, re |""")
    S.play("keys", "B", """pp rq [F3 Bb3 D4]h. | rq [F#3 Bb3 D4]h. | rq [F3 Bb3 D4]h. | rq [E3 Bb3 D4]h. | rq [D3 G3 Bb3]h. | p rq [Eb3 Gb3 C4]h. | [Eb3 G3 Bb3]h+e [Eb3 G3 D4]q. | [Eb3 G3 Bb3 D4]h [Eb3 Gb3 A3 C4]h, |""")
    S.play("keys", "S", """p rq [A3 D4]q' rh | rq re [G3 Db4]e' rh | rq [A3 C4]q' rq [B3 Eb4]q' | rq [Bb3 D4]q' re [A3 D4]q. |
                           rq [A3 C4 D4]q' re [Ab3 C4 D4]q. | rq [G3 Bb3 D4]q' rq [Gb3 Bb3 C4]q' | [F3 A3 C4]q. [F3 Ab3 B3]e_ [F3 Ab3 B3]h | [Eb3 Bb3 D4]q. [Eb3 A3 D4]e_ [Eb3 A3 D4]q rq |""")
    S.play("keys", "A3", """p [D3 A3 C4]h.+e, re | rq [Db3 G3 Bb3]h. | [C3 F3 A3]h [F3 B3 Eb4]h | [Eb3 Bb3 D4]h [Eb3 A3 D4]h | [D3 A3 C4]h [D3 Ab3 C4]h | [D3 G3 Bb3]h [Eb3 Gb3 C4]h |
                            [C3 F3 A3]q- [B2 F3 Ab3]q- [Eb3 G3 Bb3]q- [Eb3 Gb3 A3]q- | [F3 Ab3 C4]h [F3 Bb3 Db4]h, |""")
    S.play("keys", "coda", """p [C3 F3 A3]h [B2 F3 Ab3]h | [Eb3 G3 Bb3]h [Eb3 Gb3 A3]h | [D3 G3 C4]w, | pp rq [Bb2 F3 D4 G4 C5]h.$ |""")

    # ------------------------------------------------------------ muted trumpet, far away
    S.play("trumpet", "B", """mp D5h.+e, Bb4e | D5q. Eb5e~ D5h, | re D5e~ F5q D5q~ Bb4q | A4q. G4e~ E4h, | re G4e~ Bb4e~ D5e~ < F5h- | mf Gb5q.~ F5e~ Eb5h, | D5q. C5e~ G4h, | > Bb4h~ A4q~ Gb4e~ Eb4e, |""")
    S.play("trumpet", "A3", """p (F4e G4e) D5q. C5e~ A4q, F4e G4e | Db5q. C5e~ G4h, | re F4e~ A4e~ C5e~ Eb5q.- D5e~ | C5q. Bb4e~ G4q, F4e G4e | < D5q. C5e~ C5q~ Ab4q, | mp G4e~ Bb4e~ D5e~ F5e~ F5q.~ Eb5e, |
                               D5q- Ab4q- G4q- Gb4q- | > F4w, |""")
    S.play("trumpet", "coda", """p rq re D5e~ Ab4h- | G4h~ Gb4h~ | > F4w, | pp rw |""")

    # ------------------------------------------------------------ double bass
    S.play("bass", "intro", "mf (F2e G2e) D3q. C3e A2q F2e G2e | Db3q. C3e G2h, | mp C2q. G1e C2q Eb2q | F2q. C2e F1h |")
    S.play("bass", "A1", """mp Bb1h F1q. A1e | Eb2h Bb1q. C#2e | D2h G1q. B1e | C2h F1q A1q | Bb1h D2h | Eb2h Gb2q. Eb2e | D2q. A1e G1q. B1e | C2q. G1e F1q A1q |""")
    S.play("bass", "A2", """mp Bb1q. Bb1e% F1q A1q | Bb1q Eb2q. Bb1e% Db2q | D2q. A1e G1q B1q | C2q. G1e% F1q A1q | Bb1q. F2e D2q Bb1q | Eb2q Bb1q Gb2q Eb2q | D2q- G1q- C2q- F1q- | Bb1q. F2e% Bb1q A1q |""")
    S.play("bass", "B", """mp G1q Bb1q D2q Bb1q | F#1q A1q D2q A1q | F1q G1q Bb1q D2q | E2q C2q G1q E1q | Eb2q G2q Bb2q G2q | Gb2q Eb2q Bb1q Eb2q | C2q Eb2q G2q. G1e% | F2q C2q F1q C2q |""")
    S.play("bass", "S", """mf re F2e G2e Bb2e D3q. C3e | re Bb2e C3e Db3e~ Db3e Bb2q G2e, | re A2e C3e D3e Eb3q. B2e | C3e Bb2e G2e Eb2e F2h, |
                           Bb2h Bb2q Ab2q | G2t Bb2t D3t G3q- Gb3h, | F3e D3e C3e A2e Ab2q. G2e | G2e Eb2e D2e C2e mp F2q F1q |""")
    S.play("bass", "A3", """mp Bb1h F1q. A1e | Eb2h Bb1q. C#2e | D2h G1q. B1e | C2q. G1e F1q A1q | Bb1h D2h | Eb2q. Bb1e Gb2q Eb2q | D2q- G1q- C2q- F1q- | Db2h Gb1h |""")
    S.play("bass", "coda", """mp F2h G1h | C2h F1h | Bb1h+e F2e D3q | p > Bb1w |""".replace("p > Bb1w", "p Bb1w"))

    # ------------------------------------------------------------ brushes. One hand goes round, the other sweeps two and four
    st = "52743274|52743275"
    S.drums("intro", "p", at=1, bars=1, stir="12233445"); S.drums("intro", "p", at=2, bars=2, stir=st, hat="..o...o.")
    S.drums("A1", "p", stir=st, sweep="..o...o.", hat="..o...o.")
    S.drums("A2", "p", bars=7, stir=st, sweep="..o...o.", hat="..o...o.", kick="o.......|o...o...", tap="........|.....g..")
    S.drums("A2", "p", at=7, bars=1, stir="53645566", hat="..o...o.", tap="......o.xo.x")
    S.drums("B", "p", bars=7, stir="42633263|42633264", tap="o..x.oo..x.o|o..x.oo..x.g", hat="..x...x.", kick="o...o...")
    S.drums("B", "p", at=7, bars=1, stir="42535566", tap="o..x.oo.ox.x", hat="..x...x.", kick="o.......")
    S.drums("S", "p", bars=7, stir="31532153", hat="..o...o.", sweep="..g...g.")
    S.drums("S", "p", at=7, bars=1, stir="43546576", hat="..o...o.", tap="......ooxgox")
    S.drums("A3", "p", bars=6, stir=st, sweep="..o...o.", hat="..o...o.", kick="o.......|o...o...")
    S.drums("A3", "p", at=6, bars=2, stir="53535353|54433322", hat="..o...o.|........", sweep="........|o.......")
    S.drums("coda", "p", stir="43534353|43533221|11000000|00000000", hat="..o...o.|..o.....|........|........", ride="........|........|o.......|........")
    return S


KEYS = dict(level=-23, pan=-0.22, dist=2.2, width=.8, eq=[("hp", 95), ("pk", 420, .8, -2.0), ("hs", 3000, .7, 3)], wet=0)
BAND = dict(swing=0.63, lift={"B": 1.02, "A3": 0.985, "coda": 0.95}, drift=0.006, bends=[(4 * 45, 4 * 47, 1.0, 0.74), (4 * 47, 4 * 48, .8, .7)], pauses=[(4 * 44, 0.12), (4 * 46, 0.10)])
VOICES = {
    "tune": dict(player=Player("keys", lag=24, drift=10, jitter=5, arch=.06, rubato=20, accent=[.02, 0, .01, -.01, 0], spread=(4, 9), contour=.006), inst=("tines", (), dict(span=20, bite=1.05)),
                 desk={**KEYS, "level": -20.5, "eq": [("hp", 180), ("pk", 420, .8, -1), ("pk", 1800, .8, 1), ("hs", 3000, .7, 3)]}),
    "keys": dict(player=Player("keys", lag=20, drift=10, jitter=5, arch=.02, accent=[.02, 0, 0, 0, -.02], spread=(5, 12)), inst=("tines", (), dict(span=20, bite=.8)), desk={**KEYS, "level": -26.5, "ride": {"S": -2.5}}),
    "trumpet": dict(player=Player("trumpet", lag=30, drift=12, jitter=5, arch=.07, rubato=30, accent=[.01, 0, 0, 0, 0], contour=.005), inst=("wind", ("trumpet_harmon",), dict(vib=(5.0, 14, .8), delay=.45, scoop=14, span=14, layers=3, glide=.05, release=.10)),
                    desk=dict(level=-21.5, pan=0.30, dist=3.0, eq=[("hp", 250), ("pk", 700, .6, 2.0), ("pk", 2300, .8, -4), ("hs", 3600, .6, -6.5)], wet=4)),
    "bass": dict(player=Player("bass", lag=-3, drift=6, jitter=3.5, accent=[.03, 0, .01, 0, -.03], arch=0.01, touch=.97, unsteady=.02), inst=("struck", ("bass",), dict(layers=(.40,), soft=(1300, 5000), damp=.09, span=18, vib=(4.4, 8), hp=.75)),
                 desk=dict(level=-20.5, pan=0.05, dist=1.8, eq=[("hp", 36), ("pk", 170, .7, 1.5), ("pk", 1000, .8, 2)], wet=-6, early=-6, ride={"S": 3.6, "intro": 1.5, "B": -1})),
}
DRUMS = dict(player=Player("drums", lag=9, drift=7, jitter=4), desk={
    "stir": dict(level=-29.8, pan=0.18, dist=2.1, eq=[("pk", 1000, .7, -2), ("hs", 5000, .7, 2)], wet=-3, ride={"S": -1.5}), "tap": dict(level=-28, pan=0.18, dist=2.3, wet=-1), "sweep": dict(level=-31, pan=0.18, dist=2.2, wet=-1),
    "kick": dict(level=-33, pan=0.04, dist=2.4, wet=-8, early=-8), "hat": dict(level=-33, pan=0.3, dist=2.3, wet=-2), "ride": dict(level=-32, pan=-.3, dist=2.6, wet=2)})
MASTER = dict(lufs=-24.0, drive=0.6, glue=(4.0, 1.7), eq=[("pk", 330, 1, -1), ("pk", 700, .7, -1), ("pk", 1300, .7, 1.5), ("pk", 2600, 1.2, -2), ("hs", 4500, .5, 5.5)])
ROOM = dict(wet=-14.0, rt=1.0)
LEAD = {"A1": ["tune"], "A2": ["tune"], "B": ["trumpet"], "S": ["bass", "tune"], "A3": ["trumpet"], "coda": ["trumpet"]}
LOOP = None
RING = 3.5
