"""17. The Crate on Saturday. Dot, upstairs, on Fridays and Saturdays, when somebody small stands on the crate.

A two-step that favours one leg: the left hand's second chord comes half a beat late, as if it had to come round the
counter first. The tune counts coins into a hand, the same coin over other chords: one, two, and three. In the middle it
walks a little without counting; then the left hand stops and lets the right one show what it can do; and at the end
somebody is a coin short, looks, and has it after all."""
from lib import flat
from lib.score import Score
from lib.dot import foot, player

#: bass, the other bass, and what lies on top
HAND = {"F6": ("F2", "C3", "[A3 D4]"), "D7": ("D3", "A2", "[F#3 C4]"), "Gm7": ("G2", "D3", "[F3 Bb3]"), "C9": ("C3", "G2", "[Bb3 E4]"), "C7": ("C3", "G2", "[Bb3 E4]"),
        "F7": ("F2", "C3", "[A3 Eb4]"), "Bb6": ("Bb2", "F2", "[G3 D4]"), "Bdim7": ("B2", "Ab2", "[Ab3 D4]"), "F/C": ("C3", "F2", "[A3 C4]"), "Bb": ("Bb2", "F2", "[F3 D4]"),
        "Eb9": ("Eb3", "Bb2", "[G3 Db4]"), "D7b9": ("D3", "A2", "[F#3 C4]"), "G9": ("G2", "D3", "[F3 B3]"), "G13": ("G2", "D3", "[F3 B3]"), "C9sus": ("C3", "G2", "[Bb3 D4]")}


def limps(c):
    a, b, h = HAND[c]; return f"{a}e'- re re {h}e'% {b}e'- re {h}e'% re | "


def walks(c):
    a, b, h = HAND[c]; return f"{a}q'- {h}q'% {b}q'- {h}q'% | "


def halves(c, d):
    (a, _, h), (b, _, k) = HAND[c], HAND[d]; return f"{a}q'- {h}q'% {b}q'- {k}q'% | "


def stops(c):
    a, _, h = HAND[c]; return f"{a}e'- {h}e' rq rh | "


def strolls(c):
    a, b, h = HAND[c]; return f"{a}h- {h}q~ {b}q | "


def score():
    S = Score("The Crate on Saturday", by="Dot, upstairs", key="F", metre=4, tempo=101)
    S.form("comes 2 | counts 8 | again 8 | strolls 8 | shows 8 | once 8 | short 4")
    A = "F6 | D7 | Gm7 | C9 | F7 | Bb6 | Bdim7:2 F/C:2 | C7:2 F6:2"
    S.chords("comes", "F6 | F6")
    for n in ("counts", "shows", "once"):
        S.chords(n, A)
    S.chords("again", A.replace("C7:2 F6:2", "C7:2 F7:2")); S.chords("strolls", "Bb | Eb9 | F6 | D7b9 | G9 | G13 | C9sus | C9"); S.chords("short", "F6 | F6 | F6 | F6")

    # ------------------------------------------------------------ the coins
    S.play("tune", "counts", """mp D5e'- re D5e' re re C#5e~ D5e'- re | C5q.~ A4e~ F#4q'- rq, | D5e'- re D5e' re re C#5e~ D5e'- re | Bb4q.~ G4e~ E4q'- rq, |
                                D5e'- re Eb5e' re re D5e~ Eb5e'- re | mf D5q.~ F5e~ D5e~ Bb4e~ G4q', | Ab4e~ B4e~ D5e~ F5e- C5q~ A4q~ | > Bb4e~ A4e~ G4e~ E4e~ F4e'- re rq, |""")
    S.play("tune", "again", """mp D5e'- re D5e' re re C#5e~ D5e'- re | C5t~ D5t~ C5t~ A4q~ F#4q'- rq, | D5e'- re D5e' re re C#5e~ D5e'- re | Bb4e~ B4e~ C5e~ G4e~ E4q'- rq, |
                               < D5e'- re Eb5e' re re D5e~ Eb5e'- re | mf F5q.~ G5e~ F5e~ D5e~ Bb4q', | Ab4e~ B4e~ D5e~ F5e- C5q~ A4q~ | Bb4e~ A4e~ G4e~ E4e~ F4e'- re Eb5q~ |""")
    S.play("tune", "strolls", """mf F5h~ D5q~ Bb4q~ | Db5h.~ Bb4q, | C5q~ A4q~ F5h~ | Eb5h.~ C5q, | B4q~ D5q~ F5h~ | E5h.~ B4q, | > D5h~ C5q~ Bb4q~ | mp G4q.~ Bb4e~ E4q', rq |""")
    S.play("tune", "shows", """mp D5e'- re C#5e~ D5e~ F5e~ D5e~ C5e~ A4e~ | F#4e'- re A4e~ C5e~ Eb5e~ C5e~ D5q', | D5e'- re C#5e~ D5e~ G5e~ D5e~ Bb4e~ G4e~ | E4e'- re G4e~ Bb4e~ D5e~ Bb4e~ C5q', |
                               < Eb5e'- re D5e~ Eb5e~ F5e~ Eb5e~ C5e~ A4e~ | mf Bb4e'- re D5e~ F5e~ G5e~ F5e~ D5q', | Ab4t~ B4t~ D5t~ F5q-~ C5q~ A4q~ | > Bb4e~ D5e~ G4e~ E4e~ F4e'- re rq, |""")
    S.play("tune", "once", """mp D5e'- re D5e' re re C#5e~ D5e'- re | C5q.~ A4e~ F#4q'- rq, | D5e'- re D5e' re re C#5e~ D5e'- re | Bb4q.~ G4e~ E4q'- rq, |
                              < D5e'- re Eb5e' re re D5e~ Eb5e'- re | mf D5q.~ F5e~ G5e~ D5e~ Bb4q', | Ab4e~ B4e~ D5e~ F5e- C5q~ A4q~ | > Bb4e~ A4e~ G4e~ E4e~ F4e'- re rq, |""")
    S.play("tune", "short", "mp D5e'- re D5e' re re C#5e~ D5e'- re | C5q.~ A4e~ F4q'- rq, | p D5e'- re D5e'- re rh | rq mp D5e'- re rh |")

    S.play("inner", "once", """p rw | rq E4e~ Eb4e~ D4q' rq | rw | rq D4e~ Db4e~ C4q' rq | rw | rq Bb4e' re rh | rw | rw |""")

    # ------------------------------------------------------------ the leg
    S.play("left", "comes", "mf " + limps("F6") + limps("F6"))
    S.play("left", "counts", "mp " + limps("F6") + walks("D7") + limps("Gm7") + walks("C9") + limps("F7") + walks("Bb6") + halves("Bdim7", "F/C") + "C3q'- [Bb3 E4]q'% F2e'- re rq | ")
    S.play("left", "again", "mp " + limps("F6") + walks("D7") + limps("Gm7") + "C3q'- [Bb3 E4]q'% G2q'- E2q'- | " + limps("F7") + walks("Bb6") + halves("Bdim7", "F/C") + "C3q'- [Bb3 E4]q'% F2q- [A3 Eb4]q~ | ")
    S.play("left", "strolls", "p " + strolls("Bb") + strolls("Eb9") + strolls("F6") + strolls("D7b9") + strolls("G9") + strolls("G13") + strolls("C9sus") + "C3q- [Bb3 E4]q' G2e'- re C3e'- re | ")
    S.play("left", "shows", "mp " + stops("F6") + stops("D7") + stops("Gm7") + stops("C9") + stops("F7") + stops("Bb6") + halves("Bdim7", "F/C") + "C3q'- [Bb3 E4]q'% F2e'- re C3e'- re | ")
    S.play("left", "once", "mp " + limps("F6") + walks("D7") + limps("Gm7") + walks("C9") + limps("F7") + walks("Bb6") + halves("Bdim7", "F/C") + "C3q'- [Bb3 E4]q'% F2e'- re C3e'- re | ")
    S.play("left", "short", "mp " + limps("F6") + "F2q'- [A3 D4]q'% C3q'- rq | rw | rq [F2 C3 A3]e'- re rh |")
    return S


B = 4
BAND = dict(swing=0.60, lift={"comes": .97, "strolls": .96, "shows": 1.02, "short": .97}, drift=0.012,
            bends=[(B * 17, B * 18, 1.0, .90), (B * 25, B * 26, .98, .84), (B * 33, B * 34, 1.0, .92), (B * 41, B * 42, 1.0, .88), (B * 43, B * 44, 1.0, .9)],
            pauses=[(B * 2, .06), (B * 10, .10), (B * 18, .08), (B * 22, .10), (B * 26, .26), (B * 34, .14), (B * 42, .16), (B * 45 + 1, .62)])
VOICES = player("tune", "inner", "left", lean=[.04, -.03, .02, -.02], rubato=16)
FOOT = foot()
PEDAL = {"*": "dry", "strolls": "halves"}
SLIPS = {"shows+3:3": -1}
HOUSE = flat
MASTER = dict(lufs=-24.6)                                        # more of it comes through the ceiling than of the two slow ones
LEAD = {n: ["tune"] for n in ("counts", "again", "strolls", "shows", "once", "short")}
LOOP = None
RING = 3.0
RIDE = {}
LISTEN = {
    "comes": "the left hand alone. Its second chord comes half a beat late: that is the leg that hurts.",
    "counts": "the tune counts on one note. No pedal in the whole two-step but for the stroll.",
    "counts+2": "the bass walks straight here and lame again a bar later; the limp is in every other bar only.",
    "counts+7": "the one long climb, over a diminished chord, and down again to the cadence.",
    "again+2": "the second time round she turns the corner with a triplet.",
    "strolls": "the pedal, and long notes. The left hand forgets to limp.",
    "shows": "the left hand plays two strokes and stops; the right one runs in eighths until the bar is full.",
    "shows+3:3": "a finger slips off the edge of a key, in the middle of the run, and the run goes on.",
    "once+2:2": "three notes of the left thumb slide down under the held note, and do it again two bars later.",
    "short+3": "one, two, and nothing: a coin is missing. She looks, and there it is.",
}
