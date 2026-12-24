"""15. Small Change, Dot's way. Dot, upstairs, on an old upright. The title tune in B flat, where her hands know it.

The band plays it as a waltz for a street. She plays it as something she has counted by for forty years: first the
tune alone, almost with one finger; then a tenor that sinks by steps under it, D, B, B flat, A; then both hands. In the
twelfth bar of the tune one note is a half step smaller than one expects, and that is the one she cannot find: she tries
the white key below it, the white key above it, and it was the black one between them. When the place comes round again
she leans on it. At the end she counts to two and keeps the third coin in her hand for a bar."""
from lib import flat
from lib.score import Score
from lib.dot import foot, player


def score():
    S = Score("Small Change, Dot's way", by="Dot, upstairs", key="Bb", metre=3, tempo=87)
    S.form("alone 8 | joins 8 | way 11 | look 1 | on 5 | middle 8 | home 8 | coda 5")
    S.chords("alone", "Bb | Eb6 | Cm7 | F13 | Bb/D | G7/B | Cm7/Bb | F7/A")
    S.chords("joins", "Bb | Bb9/Ab | Eb/G | Cm7b5 | Bb/F | G7 | Cm7:2 F7:1 | Bb6")
    S.chords("way", "Bb | Eb6 | Cm7 | F13 | Bb/D | G7b9/B | Cm7 | F9sus:2 F7:1 | Bb | Bb9/Ab | Eb/G")
    S.chords("look", "Cm7b5")
    S.chords("on", "Cm7b5 | Bb/F | G7 | Cm7:2 F7:1 | Bb6")
    S.chords("middle", "Ebm9 | Ab13 | Dbmaj9 | Gbmaj7 | Cm7b5 | F7b9 | Bbmaj7 | F9sus:2 F7:1")
    S.chords("home", "Bb | Bb9/Ab | Eb/G | Cm7b5 | Bb/F | G7 | Cm7:2 F7:1 | Bb6")
    S.chords("coda", "Bb | Eb6/Bb | Bb | Bb6 | Bb6")

    # ------------------------------------------------------------ the tune
    S.play("tune", "alone", """mp (F4q-) Bb4q.~ A4e~ D5q~ | C5h, F4q- | Bb4q.~ A4e~ Eb5q~ | D5h, F4q- |
                               Bb4q.~ A4e~ F5q- | < G5h~ F5q~ | mf Eb5q.~ D5e~ Bb4q~ | > C5h, mp F4q- |""")
    S.play("tune", "joins", """mp Bb4q.~ A4e~ D5q~ | C5h, F4q- | Bb4q.~ A4e~ G5q- | Gb5h~ Eb5q, |
                               < F5q.~ Eb5e~ D5q~ | mf G5h~ D5q, | > Eb5q.~ D5e~ C5q~ | mp Bb4h, F4q- |""")
    S.play("tune", "way", """mf Bb4q.~ A4e~ D5q~ | C5h, F4q- | {A4} Bb4q.~ A4e~ Eb5q~ | D5h, F4q- |
                             Bb4q~ C5t~ Bb4t~ A4t~ F5q- | < G5h~ F5q~ | f Eb5q.~ D5e~ Bb4q~ | > C5h, mf F4q- |
                             Bb4q.~ A4e~ D5q~ | C5h, F4q- | Bb4q.~ A4e~ G5q-, |""")
    S.play("tune", "look", "mp F5e re G5e re mf Gb5q |")
    S.play("tune", "on", "mf Gb5h~ Eb5q, | F5q.~ Eb5e~ D5q~ | G5h~ D5q, | > Eb5t~ F5t~ Eb5t~ D5q~ C5q~ | mp Bb4h., |")
    S.play("tune", "middle", """mf Bb5h.- | Ab5q.~ Gb5e~ F5q~ | Ab5h.- | Gb5q~ F5q~ Db5q, |
                                > Gb5h.- | mp F5q.~ Eb5e~ C5q~ | D5h., | p C5h, mp F4q- |""")
    S.play("tune", "home", """mf Bb4q.~ A4e~ D5q~ | C5h, F4q- | < Bb4q.~ A4e~ G5q-, | f Gb5h~ Eb5q, |
                              mf F5q.~ Eb5e~ D5q~ | G5h~ D5q, | > Eb5q.~ D5e~ C5q~ | mp Bb4h, p F4q- |""")
    S.play("tune", "coda", "p Bb4q.~ A4e~ D5q~ | C5h, F4q- | Bb4q.~ A4e rq | rh pp D5q_ | D5h. |")

    # ------------------------------------------------------------ the right thumb, and what lies under it
    S.play("inner", "way", """p rh. | rq G4h | rh. | rq [Eb4 A4]h, | rh. | rq B4h | rq G4h | rq G4q rq | rh. | rh. | rh. |""")
    S.play("inner", "on", "p rq C5h | rq Bb4h | rq B4h | rq G4q rq | rq G4h |")
    # where the tune stands still, a third answers it, each time a step lower
    S.play("inner", "middle", "pp rq Db5q~ Bb4q, | C5h. | rq C5q~ Ab4q, | Bb4h. | rq Bb4q~ Gb4q, | A4h. | rq A4q~ F4q, | rq G4q rq |")
    S.play("inner", "home", "p rh. | rh. | rh. | rq C5h | rq Bb4h | rq B4h | rq G4q rq | rq G4q rq |")
    S.play("inner", "coda", "p rh. | rh. | rh. | rh pp G4q_ | G4h. |")

    # ------------------------------------------------------------ the left hand
    S.play("left", "alone", "p rh. | rh. | rh. | rh. | D4h. | B3h. | Bb3h. | A3h rq |")
    S.play("left", "joins", """p [Bb3 F4]h. | [Ab3 D4]h. | [G3 Eb4]h. | [C3 Bb3]h. | [F3 D4]h. | G3q [B3 F4]h | C3q [Bb3 Eb4]q [A3 Eb4]q | Bb2q [F3 D4]h, |""")
    S.play("left", "way", """p Bb2q [F3 D4]h | Eb3q Bb3h | C3q [G3 Eb4]h | F3q C4h | D3q [Bb3 F4]q C#3q | B2q [Ab3 F4]h | C3q [Bb3 Eb4]h | F3q [Bb3 Eb4]q [A3 Eb4]q |
                              Bb2q [F3 D4]h | Ab2q [F3 D4]h | G2q [Eb3 Bb3]q rq |""")
    S.play("left", "on", "p C3q [Bb3 Eb4]h | F2q [F3 D4]h | G2q [F3 D4]h | C3q [Bb3 Eb4]q [A3 Eb4]q | Bb2q [F3 D4]h, |")
    S.play("left", "middle", """p Eb3q [Bb3 Gb4]h | Ab2q Gb3h | Db3q [Ab3 F4]h | Gb2q [Db3 Bb3]h | C3q [Gb3 Eb4]h | F3q [C4 Eb4]h | Bb2q [F3 D4]h | F3q [Bb3 Eb4]q [A3 Eb4]q |""")
    S.play("left", "home", """p Bb2q [F3 D4]h | Ab2q [F3 D4]h | G2q [Eb3 Bb3]h | [C3 Bb3 Eb4]h.$ | F2q [F3 D4]q F#2q | G2q [F3 D4]h | C3q [Bb3 Eb4]q [A3 Eb4]q | Bb2q [F3 D4]h, |""")
    S.play("left", "coda", "p Bb2q [F3 D4]h | Bb2q [G3 Eb4]h | [F3 D4]h rq | rh pp [Bb2 F3 D4]q$_ | [Bb2 F3 D4]h. |")
    return S


B = 3
BAND = dict(swing=0.56, lift={"alone": 0.95, "joins": 0.98, "middle": 1.04, "home": 0.99, "coda": 0.92}, drift=0.011,
            bends=[(B * 7, B * 8, 1.0, 0.90), (B * 15, B * 16, 1.0, 0.92), (B * 26.6, B * 27, .9, .8), (B * 27, B * 28, .97, .97), (B * 32, B * 33, 1.0, .92), (B * 39, B * 41, 1.0, .84), (B * 47, B * 49, 1.0, .86), (B * 52, B * 54, .95, .85)],
            pauses=[(B * 4 - 1, .10), (B * 8 - 1, .16), (B * 12, .07), (B * 16 - 1, .20), (B * 20 - 1, .09), (B * 24 - 1, .12), (B * 27, .34), (B * 28 - 1, .16), (B * 28, .12), (B * 33, .22), (B * 37, .10), (B * 41 - 1, .24), (B * 44, .16), (B * 49 - 1, .22)])
VOICES = player("tune", "inner", "left", lean=[.03, -.02, .0, -.03])
FOOT = foot()
PEDAL = {"alone": "dry", "alone+5": "touch", "joins": "waltz", "way": "waltz", "look": "dry", "on": "waltz", **{f"middle+{b}": "bar" if b % 2 else "waltz" for b in range(1, 9)}, "home": "waltz", "coda": "waltz", "coda+3": "touch", "coda+4": "bar"}
SLIPS = {"way+7:1": 1}
HOUSE = flat
MASTER = dict(lufs=-24.0)
LEAD = {n: ["tune"] for n in ("alone", "joins", "way", "look", "on", "middle", "home", "coda")}
LOOP = None
RING = 4.0
RIDE = {}
LISTEN = {
    "alone": "one hand, nearly one finger. No pedal: each note stops when the key comes up, and one hears the wood of it.",
    "alone+5": "the left hand comes in with single notes that sink by half steps, D, B, B flat, A; the tune does not notice.",
    "joins+3:3": "G, and in the next bar G flat: the note this is about, the first time without any trouble.",
    "way+1": "both hands now. The second and third beat stay well behind the tune.",
    "way+7:1": "a finger beside the key, for a tenth of a second. She does not go back for it.",
    "way+11:3": "the left hand stops halfway through the bar, because the right one does not know what comes.",
    "look": "looking: the white key below, the white key above, then the black one between them. Two seconds, no joke in it.",
    "middle": "the only high place. Where the tune holds still a third answers it below, each time a step lower.",
    "home+4": "the same G flat, and now she leans on it, over a chord that rolls up to it.",
    "coda+3": "two coins of three; a bar of nothing; then the third, with the last chord.",
}
