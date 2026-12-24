"""16. Before Opening. Dot, upstairs. For most mornings, so it asks for nothing.

Two voices. The upper one asks something in two bars, the lower one thinks and answers in two. The bass stays on B flat as
long as it can, and only the ground under the same few notes changes. In the middle they say something together, in
sixths, as people do who have known each other long: twice it sinks, the third time it goes up instead, to G and G flat. Then
the lower one asks and the upper one answers, and at the end the question is left lying for a bar, and all it gets is one note.
The rests are written; they belong to the shop."""
from lib import flat
from lib.score import Score
from lib.dot import foot, player


def score(title="Before Opening", tempo=66, **other):
    """other: lines that go differently on another morning, before_opening_again.py: tune_again="…"."""
    S = Score(title, by="Dot, upstairs", key="Bb", metre=4, tempo=tempo); play = lambda part, sec, text: S.play(part, sec, other.get(f"{part}_{sec}", text))
    S.form("asks 8 | again 8 | both 8 | turned 8 | left 4")
    S.chords("asks", "Bb | Cm7/Bb | Eb/Bb | F7/A | Gm7 | Ebm6/Gb | Bb6/F | F7")
    S.chords("again", "Bb | Am7b5:2 D7b9:2 | Ebmaj7 | F7/Eb | Bb6/D | Ebm6 | Bb6/F:2 F9:2 | Bb")
    S.chords("both", "Ebmaj7 | F7/Eb | Dm7 | Gm7 | Cm7 | Ebm6/Gb | Bb/F | F9")
    S.chords("turned", "Bb | Cm7/Bb | Eb/Bb | F7/A | Gm7 | Ebm6/Gb | Bb/F:2 F7:2 | Bb")
    S.chords("left", "Bb | Cm7/Bb | Bb | Bb")

    # ------------------------------------------------------------ the one who asks
    play("tune", "asks", "mp D5h.~ F5q~ | Eb5h~ C5h, | rw | rw | D5h.~ G5q~ | Eb5h.~ C5q, | rw | rw |")
    play("tune", "again", "mp D5h.~ F5q~ | Eb5q.~ D5e~ C5h, | rw | rw | mf D5h.~ G5q~ | > Eb5h.~ C5q, | rw | rw |")
    play("tune", "both", "mf G5h~ F5q~ Eb5q~ | F5h., rq | F5h~ Eb5q~ D5q~ | D5h., rq | mp Eb5h~ F5q~ G5q~ | Gb5h., rq | rq F5q~ D5h~ | > Eb5h~ C5q, rq |")
    play("tune", "turned", "mp rw | rw | rq G5h~ Eb5q~ | F5h., rq | rw | rw | rq D5q~ C5h~ | Bb4h., rq |")
    play("tune", "left", "p D5h.~ F5q~ | Eb5h~ C5h, | rw | rw |")

    # ------------------------------------------------------------ the one who answers
    play("lower", "asks", "mp rw | rw | rq G4h~ Eb4q~ | F4h., rq | rw | rw | rq Bb4h~ G4q~ | A4h., rq |")
    play("lower", "again", "mp rw | rw | rq G4h~ Eb4q~ | F4h~ A4q, rq | rw | rw | rq Bb4q~ G4q~ A4q~ | Bb4h., rq |")
    play("lower", "both", "p Bb4h~ A4q~ G4q~ | A4h., rq | A4h~ G4q~ F4q~ | F4h., rq | G4h~ A4q~ Bb4q~ | Bb4h., rq | rw | rw |")
    play("lower", "turned", "mf D4h.~ F4q~ | Eb4h~ C4h, | rw | rw | D4h.~ G4q~ | Eb4h.~ C4q, | mp rq F4q~ Eb4h~ | D4h., rq |")
    play("lower", "left", "p rw | rw | rw | rq D4h. |")

    # ------------------------------------------------------------ the ground
    play("left", "asks", "p [Bb2 F3]w | [Bb2 G3]w | Bb2q [Eb3 Bb3]h. | [A2 Eb3 C4]h. rq | [G2 F3 Bb3]w | [Gb2 Eb3 Bb3]w | [F2 D3]w | F2q [Eb3 C4]h rq |")
    play("left", "again", "p Bb2h [F3 D4]h | [A2 G3]h [D3 F#3]h | Eb3w | [Eb3 C4]h. rq | D3h [F3 Bb3]h | Eb3h [Gb3 Bb3]h | F2h [Eb3 C4]h | Bb2q [F3 D4]h rq |")
    play("left", "both", "p Eb3w | Eb3h C4q rq | D3w | G2h Bb3q rq | C3w | Gb2h Eb3q rq | F2h [D3 Bb3]h | [F2 Eb3 G3]h rh |")
    play("left", "turned", "p [Bb2 F3]w | [Bb2 G3]w | Bb2q [Eb3 G3]h. | [A2 Eb3 C4]h. rq | [G2 F3 Bb3]w | [Gb2 Eb3 Bb3]w | F2h A3h | Bb2q F3h rq |")
    play("left", "left", "p [Bb2 F3]w | [Bb2 G3]w | rw | [Bb2 F3]w |")
    return S


B = 4
BAND = dict(swing=0.5, lift={"both": 1.05, "left": 0.94}, drift=0.012,
            bends=[(B * 7, B * 8, 1.0, .88), (B * 14.5, B * 16, 1.0, .88), (B * 22, B * 24, 1.0, .80), (B * 30, B * 32, 1.0, .86), (B * 33, B * 34, 1.0, .85)],
            pauses=[(B * 2, .10), (B * 4, .30), (B * 6, .10), (B * 8, .45), (B * 10, .08), (B * 12, .22), (B * 14, .10), (B * 16, .50), (B * 18, .14), (B * 20, .16), (B * 22, .20), (B * 24, .60), (B * 26, .14), (B * 28, .26), (B * 30, .12), (B * 32, .55), (B * 34, .15)])
VOICES = player("tune", "lower", "left", lean=[.02, -.01, .01, -.02], rubato=34, left=-.05)
FOOT = foot()
PEDAL = {"*": "chord", "both+1": "waltz", "both+3": "waltz", "both+5": "waltz"}
SLIPS = {}
HOUSE = flat
MASTER = dict(lufs=-24.0)
LEAD = {n: ["tune", "lower"] for n in ("asks", "again", "both", "turned", "left")}
LOOP = None
RING = 4.0
RIDE = {}
LISTEN = {
    "asks": "two bars of question. Every note is let ring until the harmony moves, and then the pedal changes and not before.",
    "asks+3": "the lower voice answers after a rest, as if it had to think. The B flat in the bass has not moved for three bars.",
    "asks+8:4": "a rest of a good second. The shop is meant to be heard in it.",
    "again+2": "the same question on darker ground: A half diminished, D seven. The tune only adds one passing note.",
    "again+7": "the answer comes home to B flat for the first time.",
    "both": "both voices together, in sixths, sinking; the fullest place of the piece, and still not loud.",
    "both+5": "the third time it goes up instead: G, then G flat, with G flat in the bass too.",
    "turned": "the lower voice asks now, in the middle of the keyboard, and the upper one answers.",
    "left": "the question once more, softer. After it a whole bar in which nothing happens.",
    "left+4:2": "one note as an answer. She lets it ring until it has gone.",
}
