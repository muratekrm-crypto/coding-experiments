"""1. Small Change. The Lantern Street Band. Title theme, a brushed waltz in F.

The idea is the name of the game: a motif of five notes, C F E A G, comes back and back, and every time
one note is different. In the first eight bars its top note climbs A, B flat, C, while the F and the E stay
where they are and only the chord under them changes. In the second half the same opening reaches up to D,
the D sinks to D flat, and that one half step turns the whole street blue for a bar. The middle part goes
down where the first went up. Then the motif is heard from far away, in D flat, on small bells, before the
band walks home on a long C."""
from lib.score import Score
from lib.player import Player

SHAPES = {
    "Fmaj7": "1 x 2 2 1 x", "F6": "1 x 0 2 1 x", "F69": "1 0 0 0 1 x", "Bbmaj7": "x 1 3 2 3 x", "Bb6": "x 1 3 0 3 x", "Bb6/F": "1 x 3 3 3 x", "Gm9": "3 x 3 3 3 x", "Gm7": "3 x 3 3 3 x",
    "C13": "x 3 2 3 3 x", "C9": "x 3 2 3 3 x", "Fmaj7/A": "x 0 3 2 1 0", "D7b9": "x 5 4 5 4 x", "C9sus": "x 3 3 3 3 x", "C13sus": "x 3 3 3 3 x", "F9": "1 0 1 0 1 x",
    "Bbm6": "x 1 3 0 2 1", "F/C": "x 3 3 2 1 x", "C7b9": "x 3 2 3 2 x", "F7#5": "1 x 1 2 2 x", "Bbm9": "6 4 6 5 6 x", "Eb13": "x 6 5 6 6 x", "Abmaj9": "4 3 5 3 4 x",
    "Dbmaj7": "x 4 6 5 6 x", "Db6": "x 4 6 3 6 x", "Dbmaj9": "x 4 3 5 4 x", "Gm7b5": "3 x 3 3 2 x", "Gbmaj7": "2 x 3 3 2 x", "Ebm7": "x 6 4 6 4 x", "Ab13": "4 x 4 5 6 x", "Dm7": "x 5 3 5 3 x",
    "Am7": "5 x 5 5 5 x", "F9sus": "1 x 1 3 1 x",
}


def score():
    S = Score("Small Change", by="The Lantern Street Band", key="F", metre=3, tempo=112)
    S.form("intro 4 | A1 16 | A2 16 | B 16 | C 8 | A3 16 | coda 10")

    S.chords("intro", "Fmaj7 | Bb6/F | Fmaj7 | C9sus")
    A = "F6 | Bbmaj7 | Gm9 | C13 | Fmaj7/A | D7b9 | Gm9 | C9sus | F6 | F9 | Bbmaj7 | Bbm6 | F/C | D7b9 | C9sus:2 C7b9:1 | "
    S.chords("A1", A + "F69")
    S.chords("A2", A + "F69:1 F7#5:2")
    S.chords("B", """Bbm9 | Eb13 | Abmaj9 | Dbmaj7 | Gm7b5 | C7b9 | Fmaj7 | F9
                     Bbm9 | Eb13 | Abmaj9 | Dbmaj9 | Gm7   | C9   | C13sus | C7b9""".replace("\n", " | "))
    S.chords("C", "Db6 | Gbmaj7 | Ebm7 | Ab13 | C13sus | C9sus | C13sus | C7b9")
    S.chords("A3", A + "F69")
    S.chords("coda", "F6 | Bb6 | Gm9 | C13 | Fmaj7/A | Dbmaj9 | C9sus | C7b9 | F69 | F69")

    # ------------------------------------------------------------ the tune
    tune1 = """(C4q-) F4q.~ E4e A4q~ | G4h, C4q- | F4q.~ E4e Bb4q~ | A4h, C4q- | F4q.~ E4e C5q- | < D5h~ C5q | mf Bb4q.~ A4e~ F4q~ | > G4h, mp C4q- |
               F4q.~ E4e A4q~ | G4h, C4q- | < F4q.~ E4e D5q-^ | mf Db5h~ Bb4q | C5q.~ Bb4e~ A4q | D5h~ A4q | > Bb4q.~ A4e~ G4q~ | mp F4h, rq |"""
    S.play("clarinet", "A1", "mp" + tune1)

    S.play("flute", "A2", """mp (C5q-) F5q.~ E5e A5q~ | G5h, C5q- | F5q.~ E5e Bb5q~ | A5h, C5q- | F5q.~ E5e C6q- | < D6h~ C6q | mf Bb5q.~ A5e~ F5q~ | > G5h, mp C5q- |
               F5q.~ E5e A5q~ | G5h, C5q- | < F5q.~ E5e D6q- | mf Db6h~ Bb5q | C6q.~ Bb5e~ A5q | D6h~ A5q | > Bb5q.~ {A5 Bb5} A5e~ G5q~ | mp F5h., |""")
    S.play("clarinet", "A2", """p A4q.~ G4e C5q~ | A4h, F4q- | A4q.~ G4e D5q~ | C5h, E4q- | A4q.~ G4e E5q- | < F#5h~ Eb5q | mp D5q.~ C5e~ A4q~ | > Bb4h, p F4q- |
               A4q.~ G4e C5q~ | A4h, F4q- | < A4q.~ G4e F5q- | mp F5h~ Db5q | E5q.~ D5e~ C5q | F#5h~ C5q | > D5q.~ C5e~ Bb4q~ | p A4h., |""")

    S.play("violins", "B", """mp F5h.- | Eb5q.~ Db5e~ C5q | Eb5h.- | Db5q~ C5q~ Ab4q | Db5h.- | C5q.~ Bb4e~ G4q | A4h.~ | A4q C5q-< Eb5q- |
               mf F5h.- | Db5q~ Eb5q~ F5q | < G5h.- | f F5q.~ Eb5e~ C5q | > D5h.- | mf C5q~ Bb4q~ A4q | G4h.~ | > G4h pp r q |""".replace("r q", "rq"))
    # the clarinet answers in the bars where the strings hold on
    S.play("clarinet", "B", """rh. | rh. | rq p C4e~ Eb4e~ G4e~ Bb4e~ | Ab4h~ F4q, | rh. | rh. | rq E4e~ G4e~ A4e~ C5e~ | Eb5h, rq |
               rh. | rh. | rq mp C5e~ Bb4e~ Ab4e~ G4e~ | Ab4h., | rq Bb4e~ A4e~ G4e~ F4e~ | E4h., | rh. | rh. |""")

    S.play("glock", "C", """p (Ab5q) Db6q. C6e F6q | Eb6h Ab5q | Db6q. C6e Gb6q | F6h. | rh. | rh. | rh. | rh. |""")
    S.play("harp", "C", """p (Ab4q) [Db5 F4]q. C5e F5q | [Eb5 Bb4]h Ab4q | [Db5 Gb4]q. C5e Gb5q | [F5 C5]h. | G3e C4e F4e Bb4e D5e F5e | A5h. | rh. | Bb3e Db4e E4e G4e Bb4e E5e |""")
    S.play("flute", "C", """rh. | rh. | rh. | rq rq mp C5q- | < F5q.~ E5e A5q~ | mf G5h, C5q- | > F5q.~ E5e C5q~ | mp Bb4h., |""")

    S.play("clarinet", "A3", "mf" + tune1.replace("mf", "f").replace("mp", "mf").replace("D5h~ A4q", "D5q~ C5e~ Bb4e~ A4q"))
    S.play("flute", "A3", """mp C6h.~ | D6h~ A5q, | Bb5h.~ | A5q.~ G5e~ E5q, | C6h~ A5q | < A5h~ F#5q~ | mf Bb5q.~ A5e~ F5q~ | > G5h, mf C5q- |
               F5q.~ E5e A5q~ | G5h, C5q- | < F5q.~ E5e D6q- | f Db6h~ Bb5q | C6q.~ Bb5e~ A5q | D6q~ C6e~ Bb5e~ A5q | > Bb5q.~ A5e~ G5q~ | mp F5h., |""")
    S.play("glock", "A3", """rh. | rh. | rh. | rh. | rh. | p rq D6e F#6e A6q | rh. | rh. | p (C6q) F6q. E6e A6q | G6h rq | rh. | rh. | rh. | rq D6e F#6e A6q | rh. | rh. |""")

    S.play("clarinet", "coda", """mp (C4q-) F4q.~ E4e A4q~ | G4h, C4q- | F4q.~ E4e Bb4q~ | A4h, C4q- | F4q.~ E4e C5q~ | C5h., | p Bb4q.~ A4e~ G4q~ | > G4h, rq | pp rh. | rh. |""")
    S.play("glock", "coda", """rh. | rh. | rh. | rh. | rh. | rh. | rh. | rq rq p C6q | F6q. E6e A6q | [G6 C7]h. |""")

    # ------------------------------------------------------------ underneath
    S.play("bass", "intro", "p F2h. | F2h. | F2h. | C2h C2q |")
    S.play("bass", "A1", """mp F2h. | Bb1h. | G1h. | C2h G1q | A1h. | D2h. | G1h Bb1q | C2h C2q | F2h. | F2h A1q | Bb1h. | Bb1h Db2q | C2h. | D2h A1q | C2h C2q | F2h C2q |""")
    S.play("bass", "A2", """mp F2h C2q | Bb1h D2q | G1h D2q | C2h G1q | A1h C2q | D2h F#2q | G2h D2q | C2q G1q C2q | F2h C2q | F2q Eb2q C2q | Bb1h F2q | Bb1h Db2q | C2h A1q | D2h F#1q | G1h C2q | F2q F1q A1q/ |""")
    S.play("bass", "B", """mp Bb1h F2q | Eb2h Bb1q | Ab1h Eb2q | Db2h Ab1q | G1h Db2q | C2h E2q | F2h C2q | F2q Eb2q C2q |
                Bb1h F2q | Eb2q F2q G2q | mf Ab2h Eb2q | Db2h F2q | G2h D2q | C2h G1q | C2h. | > C2h G1q |""")
    S.play("bass", "C", """p Db2h. | Gb1h. | Eb2h. | Ab1h. | C2h. | C2h. | < C2h C2q | mp C2h E2q |""")
    S.play("bass", "A3", """mf F2h C2q | Bb1q D2q F2q | G2h D2q | C2q E2q G1q | A1h C2q | D2q A1q F#1q | G1h Bb1q | C2q D2q C2q | F2h C2q | F2q Eb2q C2q | Bb1h F2q | Bb1q C2q Db2q | C2h A1q | D2q C2q A1q | G1h C2q | mp F2h C2q |""")
    S.play("bass", "coda", """mp F2h. | Bb1h. | G1h. | C2h G1q | A1h. | Db2h. | p C2h. | C2h. | F1h.~ | F1h. |""".replace("F1h.~ |", "F1h._ |"))

    f = lambda sec, pat, dyn="mp", **k: S.fingers("guitar", sec, pat, SHAPES, dyn, **k)
    f("intro", "bq (32)q 4e 3e | bq (32)q 4e 3e | bq (32)q 4e 3e | bq (432)h$")
    f("A1", "bq (432)h | bq (432)q 3e 2e", "p", bars=8)
    f("A1", "bq (432)q 4e 3e | bq (432)q 3e 2e", "mp", at=8, bars=8)
    f("A2", "be 4e 3e 2e 3e 4e | be 4e 3e 2e (32)q", "p")
    f("B", "be 4e 3e 2e 3e 4e | be 4e 3e 2e 4e 3e", "p", bars=8)
    f("B", "be 4e (32)e 4e 3e 2e | be 4e 3e 2e 4e 3e", "mp", at=8, bars=6)
    f("B", "(b432)h.$ | (b432)h.$", "p", at=14, bars=2)
    f("C", "(b432)h.$ | bq (32)h", "pp", bars=4)
    f("C", "bq (432)q (432)q", "p", at=4, bars=2); f("C", "be 4e 3e 2e 3e 4e", "p", at=6, bars=2)
    f("A3", "bq (432)q 4e 3e | be 4e 3e 2e (432)q", "mp", bars=16)
    f("coda", "bq (432)h | bq (432)q 3e 2e", "p", bars=4)
    f("coda", "bq (432)h | (b432)h.$ | (b432)h.$ | bq 4q 3q | (b5432)h.$", "p", at=4, bars=5)

    S.play("piano", "intro", "p rh. | rh. | rq [A4 C5 E5]h | rq [Bb4 D5 G5]h |")
    S.play("piano", "A1", """p rh. | rh. | rh. | rh. | rh. | rh. | rh. | rq [F4 Bb4]e [G4 C5]e [Bb4 D5]q | rh. | rh. | rh. | rh. | rh. | rh. | rh. | rq C5e D5e [E5 G5]q |""")
    S.play("piano", "A2", """p rq [A3 C4 D4]q' [A3 C4 D4]q' | rq [A3 D4 F4]q' [A3 D4 F4]q' | rq [Bb3 D4 F4]q' [Bb3 D4 F4]q' | rq [Bb3 D4 E4]q' [Bb3 D4 E4]q' | rq [A3 C4 F4]q' [A3 C4 F4]q' | rq [A3 C4 Eb4]q' [A3 C4 Eb4]q' | rq [Bb3 D4 F4]q' [Bb3 D4 F4]q' | rq [Bb3 D4 F4]q' [Bb3 D4 F4]q' |
                rq [A3 C4 D4]q' [A3 C4 D4]q' | rq [A3 C4 Eb4]q' [A3 C4 Eb4]q' | rq [A3 D4 F4]q' [A3 D4 F4]q' | rq [G3 Db4 F4]q' [G3 Db4 F4]q' | rq [A3 C4 F4]q' [A3 C4 F4]q' | rq [A3 C4 Eb4]q' [A3 C4 Eb4]q' | rq [Bb3 D4 F4]q' [Bb3 Db4 E4]q' | rq [A3 C#4 Eb4]h |""")
    S.play("piano", "B", """p rh. | rq [G4 C5]e [F4 Db5]e C5q | rh. | rq [F4 Ab4]e C5e F5q | rh. | rq [E4 Bb4]e [G4 Db5]e E5q | rh. | rq [A3 Eb4 G4]q [A3 Eb4 G4]q |
                mp rq [Ab3 C4 F4]q [Ab3 C4 F4]q | rq [G3 Db4 F4]q [G3 Db4 F4]q | rq [G3 C4 Eb4]q [G3 C4 Eb4]q | rq [F3 C4 Eb4]q [F3 C4 Eb4]q | rq [F3 Bb3 D4]q [F3 Bb3 D4]q | rq [E3 Bb3 D4]q [E3 Bb3 D4]q | > rq [F3 Bb3 D4]h | p rq [E3 Bb3 Db4]h |""")
    S.play("piano", "A3", """mp rq [A3 C4 D4]q' [A3 C4 D4]q' | rq [A3 D4 F4]q' [A3 D4 F4]q' | rq [Bb3 D4 F4]q' [Bb3 D4 F4]q' | rq [Bb3 D4 E4]q' [Bb3 D4 E4]q' | rq [A3 C4 F4]q' [A3 C4 F4]q' | rq [A3 C4 Eb4]q' [A3 C4 Eb4]q' | rq [Bb3 D4 F4]q' [Bb3 D4 F4]q' | rq [Bb3 D4 F4]q' [Bb3 D4 F4]q' |
                rq [A3 C4 D4]q' [A3 C4 D4]q' | rq [A3 C4 Eb4]q' [A3 C4 Eb4]q' | rq [A3 D4 F4]q' [A3 D4 F4]q' | rq [G3 Db4 F4]q' [G3 Db4 F4]q' | rq [A3 C4 F4]q' [A3 C4 F4]q' | rq [A3 C4 Eb4]q' [A3 C4 Eb4]q' | rq [Bb3 D4 F4]q' [Bb3 Db4 E4]q' | rq C5e D5e [D5 G5]q |""")
    S.play("piano", "coda", """p rh. | rh. | rh. | rh. | rh. | rq [F4 Ab4 C5 Eb5]h$ | rh. | rh. | rh. | rh. |""")

    # strings: a carpet in the second A, tune in B, an inner voice that sinks where the tune climbs in the last A
    S.play("violas", "A2", """pp rh. | rh. | rh. | rh. | rh. | rh. | rh. | rh. | < C4h. | Eb4h. | D4h. | p Db4h. | C4h.~ | C4h. | > D4h~ Db4q~ | pp C4q C#4h |""")
    S.play("cellos", "A2", """pp rh. | rh. | rh. | rh. | rh. | rh. | rh. | rh. | < F3h. | A3h. | F3h. | p G3h. | A3h. | F#3h. | > F3h~ E3q~ | pp F3q A3h |""")
    S.play("violas", "B", """p F4h. | Db4h.~ | C4h. | F4h. | Db4h. | E4h. | E4h. | Eb4h. | mp F4h. | Db4h.~ | C4h. | Eb4h. | D4h. | E4h. | > F4h. | pp E4h rq |""")
    S.play("cellos", "B", """p Ab3h. | G3h. | G3h. | Ab3h. | F3h. | Bb3h. | A3h. | A3h. | mp Ab3h. | G3h. | Eb3h. | Ab3h. | Bb3h. | Bb3h. | > Bb3h. | pp Bb3h rq |""")
    S.play("violas", "C", """rh. | rh. | rh. | rh. | pp < D4h. | F4h. | p D4h. | < E4h. |""")
    S.play("cellos", "C", """rh. | rh. | rh. | rh. | pp < Bb3h. | Bb3h. | p Bb3h. | < Bb3h. |""")
    S.play("cellos", "A3", """mp C4h.~ | D4q~ C4q~ A3q~ | Bb3h.~ | Bb3h~ G3q | A3h. | A3q~ C4q~ Eb4q~ | D4h.~ | D4q~ Bb3q~ C4q~ | C4h. | Eb4h~ C4q | D4h.~ | Db4h~ G3q | C4h.~ | C4q~ A3q~ F#3q | G3h~ Bb3q~ | > A3h. |""")
    S.play("violas", "A3", """p D4h. | F4h. | D4h. | E4h. | C4h. | F#4h. | F4h.~ | F4h. | D4h. | G4h. | A4h.~ | F4h. | F4h. | F#4h. | F4h~ E4q | > F4h. |""")
    S.play("violins", "A3", """pp rh. | rh. | rh. | rh. | rh. | rh. | rh. | rq C5q~ E5q~ | p C5h.~ | C5h. | D5h. | Db5h. | C5h.~ | C5h. | D5h~ Db5q~ | > C5h. |""")
    S.play("violas", "coda", """rh. | rh. | rh. | rh. | rh. | pp F4h. | D4h. | Db4h. | C4h.~ | C4h. |""")
    S.play("cellos", "coda", """rh. | rh. | rh. | rh. | rh. | pp Ab3h. | Bb3h. | Bb3h. | A3h.~ | A3h. |""")

    # brushes: one hand stirs, the other places the two and the three
    S.drums("intro", "p", at=2, stir="000000|002456")
    S.drums("A1", "p", bars=8, stir="723243|723254")
    S.drums("A1", "p", at=8, bars=8, stir="723243|723254", tap="..o.o.|..o.o.|..o.o.|..o.og", kick="o.....|......")
    S.drums("A2", "mp", stir="723243|723254", tap="..o.o.|..o.og", kick="o.....|o.....", hat="....o.|..o...")
    S.drums("B", "mp", bars=14, stir="834354|834365", tap="..x.og|..o.o.", sweep="X.....|......", kick="o.....|o...g.", hat="..o.o.|..o.o.")
    S.drums("B", "p", at=14, stir="532222|211000", tap="......|......")
    S.drums("C", "pp", at=4, stir="233343|434353|535464|646577", tap="......|......|..o.o.|..o.xx")
    S.drums("A3", "mf", stir="834354|834365", tap="..o.o.|..o.og|..o.o.|..o.xo", kick="o.....|o.....|o.....|o...g.", hat="..o.o.", sweep="x.....|......")
    S.drums("coda", "p", bars=5, stir="723243|723254", tap="..o.o.|..o.o.", kick="o.....|......")
    S.drums("coda", "p", at=5, bars=5, stir="432211|322211|221100|000000|000000")
    return S


W3 = [0.045, -0.02, -0.01, -0.035]
BAND = dict(swing=0.575, lift={"B": 1.03, "C": 0.985, "A3": 1.015, "coda": 0.985}, drift=0.006,
            bends=[(3 * 3 + 1, 12, 1.0, 0.96), (3 * 58.5, 3 * 60, 1.0, 0.90), (3 * 81, 3 * 84, 0.97, 0.68), (3 * 84, 3 * 86, 0.75, 0.75)], pauses=[(3 * 52, 0.10), (3 * 82, 0.18), (3 * 84, 0.12)])
VOICES = {
    "clarinet": dict(player=Player("clarinet", lag=8, drift=8, jitter=4, arch=0.07, rubato=22, accent=[.02, 0, .0, -.02], contour=.007), inst=("wind", ("clarinet",), dict(vib=(4.9, 5, .5), delay=.45, scoop=8, span=17)),
                     desk=dict(level=-20.5, pan=-0.12, dist=2.2, eq=[("hp", 120), ("pk", 1250, 0.9, -2.5), ("pk", 500, 1, -1), ("hs", 5000, .7, 2)], wet=1, ride={"A2": -3, "B": -2.5, "A3": 1, "coda": 2.5})),
    "flute": dict(player=Player("flute", lag=5, drift=8, jitter=4, arch=0.07, rubato=18, accent=[.02, 0, 0, -.02], contour=.004), inst=("wind", ("flute",), dict(vib=(5.1, 13, 1.1), delay=.30, span=16)),
                  desk=dict(level=-21.5, pan=0.18, dist=2.4, eq=[("hp", 220), ("pk", 1000, .9, -2), ("hs", 6000, .7, 2)], wet=2, ride={"A2": 1.5, "C": 1.5, "A3": -2, "A3+9": 0.5})),
    "violins": dict(player=Player("violins", lag=-14, drift=7, jitter=3, arch=0.06, rubato=10, accent=[.01, 0, 0, 0]), inst=("wind", ("violins",), dict(vib=(5.4, 2, .2), delay=.2, cross=.10, attack=.05, rise=.06, release=.18, glide=.07, span=17, breath_end=.3)),
                    desk=dict(level=-19.0, pan=-0.42, dist=3.2, eq=[("hp", 200), ("pk", 1300, .9, -2.5), ("hs", 6000, .7, 1.5)], wet=1.5, ride={"B": 1, "B+9": -0.7, "B+13": -0.7, "A3": -5})),
    "violas": dict(player=Player("violas", lag=-14, drift=7, jitter=3, arch=0.04), inst=("wind", ("violas",), dict(vib=(5.2, 2, .2), delay=.2, cross=.12, attack=.06, rise=.075, release=.22, glide=.07, span=17, breath_end=.3)),
                   desk=dict(level=-29, pan=0.30, dist=3.5, eq=[("hp", 150), ("pk", 200, .8, 1.5), ("pk", 1200, .7, -3), ("hs", 5000, .7, -2)], wet=2, ride={"B": -1.5})),
    "cellos": dict(player=Player("cellos", lag=-12, drift=7, jitter=3, arch=0.05), inst=("wind", ("cellos",), dict(vib=(5.0, 2, .2), delay=.2, cross=.12, attack=.06, rise=.075, release=.22, glide=.08, span=17, breath_end=.3)),
                   desk=dict(level=-28, pan=0.52, dist=3.4, eq=[("hp", 80), ("pk", 190, .8, 1.5), ("pk", 1200, .7, -2), ("hs", 5000, .7, -2)], wet=2)),
    "guitar": dict(player=Player("guitar", lag=2, drift=5, jitter=3, accent=[.03, -.01, -.02, -.05], arch=0, spread=(6, 14), unsteady=.025), inst=("struck", ("guitar",), dict(rr=2, soft=(3000, 11000), damp=.08, span=22, squeak=-15)),
                   desk=dict(level=-26, pan=-0.42, dist=2.3, eq=[("hp", 80), ("pk", 160, 1, 1), ("pk", 700, .8, -2.5), ("hs", 3000, .7, 4)], wet=0, ride={"intro": 1, "B": -1.5, "C": -1, "A3": -1, "coda": -.5})),
    "piano": dict(player=Player("piano", lag=4, drift=5, jitter=4, accent=[.02, -.01, -.03, -.04], arch=0.02, spread=(5, 12), unsteady=.03), inst=("struck", ("piano",), dict(layers=(.34, .78), soft=(2600, 10000), damp=.10, span=22)),
                  desk=dict(level=-28, pan=0.40, dist=2.9, eq=[("hp", 110), ("pk", 180, .8, 1.5), ("pk", 800, .8, -3), ("hs", 3500, .7, 4)], wet=1, ride={"B": -1.5})),
    "glock": dict(player=Player("glock", lag=6, drift=6, jitter=4, arch=.03), inst=("struck", ("glockenspiel",), dict(layers=(.5, .8), soft=(4000, 12000), damp=.5, span=20, hp=.8, maxlen=4)),
                  desk=dict(level=-29, pan=0.34, dist=3.0, eq=[("hp", 700), ("hs", 6000, .7, -3)], wet=4)),
    "harp": dict(player=Player("harp", lag=0, drift=6, jitter=4, arch=.04, spread=(6, 14)), inst=("struck", ("harp",), dict(soft=(2500, 9000), damp=.6, span=22)),
                 desk=dict(level=-25, pan=-0.30, dist=3.0, eq=[("hp", 110)], wet=3)),
    "bass": dict(player=Player("bass", lag=-4, drift=5, jitter=3, accent=[.04, -.02, 0, 0], arch=0, touch=.97, unsteady=.02), inst=("struck", ("bass",), dict(layers=(.40,), soft=(1100, 4200), damp=.09, span=20, vib=(4.5, 7), hp=.75)),
                 desk=dict(level=-22.5, pan=0.04, dist=2.0, eq=[("hp", 36), ("pk", 170, .7, 2.5), ("pk", 900, .8, 1)], wet=-6, early=-7)),
}
DRUMS = dict(player=Player("drums", lag=5, drift=5, jitter=3.5), desk={
    "stir": dict(level=-31.5, pan=0.16, dist=2.4, eq=[("pk", 1200, .7, -2), ("hs", 5000, .7, 2)], wet=-3), "tap": dict(level=-28.5, pan=0.16, dist=2.6, wet=0), "sweep": dict(level=-31, pan=0.16, dist=2.6, wet=0),
    "kick": dict(level=-33, pan=0.05, dist=2.6, wet=-8, early=-7), "hat": dict(level=-34.5, pan=0.26, dist=2.6, wet=-2)})
MASTER = dict(lufs=-18.0, drive=0.5, glue=(4.0, 1.7), eq=[("pk", 165, .7, 3.5), ("pk", 480, 1, -1.5), ("pk", 1200, .6, -3), ("hs", 1700, .4, 2.0), ("hs", 4000, .5, 7.5), ("pk", 7000, .9, 1.5)])
ROOM = dict(wet=-14.0, rt=0.95)
# More players make it larger; the last fader keeps the street from shouting.
RIDE = {"intro": 1.0, "A1": 0.5, "B+9": -1.0, "B+11": -1.8, "B+15": -0.6, "C": 0.4, "C+3": 0.8, "A3": -0.9, "A3+9": -1.1, "coda": 0.5, "coda+7": 1.0}
LEAD = {"A1": ["clarinet"], "A2": ["flute"], "B": ["violins"], "C": ["glock", "harp", "flute"], "A3": ["clarinet", "flute"], "coda": ["clarinet"]}
LOOP = ("A1", "coda")
RING = 3.2
