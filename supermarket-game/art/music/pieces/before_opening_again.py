"""16b. Before Opening, on another morning.

The same piece, played again and not copied: a little slower, other breaths, and the lower voice gives other answers, one
of them upwards. At the end it says two notes instead of one. The game takes whichever it did not take the day before;
nobody has to notice."""
from pieces import before_opening as first
from pieces.before_opening import BAND, FOOT, HOUSE, LEAD, LOOP, RIDE, RING, SLIPS, VOICES


def score():
    return first.score(
        "Before Opening, another morning", 63,
        tune_asks="mp D5h.~ F5q~ | Eb5h~ C5h, | rw | rw | D5q~ Eb5q~ D5q~ G5q~ | Eb5h.~ C5q, | rw | rw |",
        lower_asks="mp rw | rw | rq G4q~ Bb4q~ G4q~ | A4h., rq | rw | rw | rq Bb4q~ A4q~ G4q~ | A4h., rq |",
        tune_again="mp D5h.~ F5q~ | Eb5h~ C5h, | rw | rw | mf D5h.~ G5q~ | > Eb5q.~ D5e~ C5h, | rw | rw |",
        lower_again="mp rw | rw | rq Bb4q~ G4h~ | A4h~ F4q, rq | rw | rw | rq G4q~ Bb4q~ A4q~ | Bb4h., rq |",
        lower_turned="mf D4h.~ F4q~ | Eb4h~ C4h, | rw | rw | D4q~ Eb4q~ D4q~ G4q~ | Eb4h.~ C4q, | mp rq F4q~ Eb4h~ | D4h., rq |",
        lower_left="p rw | rw | rw | rq F4q~ D4h |")


PEDAL = first.PEDAL | {"asks+5": "touch", "asks+7": "touch", "again+6": "waltz", "again+7": "touch", "turned+5": "touch"}
MASTER = dict(lufs=-25.5)                                        # its first minute is fuller, and has to come through the ceiling as softly as the other
B = 4
BAND = BAND | dict(seed="another morning", lift={"asks": .98, "both": 1.07, "turned": 1.01, "left": .95},
                   pauses=[(B * 2, .16), (B * 4, .22), (B * 6, .08), (B * 8, .55), (B * 10, .14), (B * 12, .16), (B * 14, .18), (B * 16, .42), (B * 18, .10), (B * 20, .22), (B * 22, .16), (B * 24, .50), (B * 26, .10), (B * 28, .34), (B * 30, .16), (B * 32, .62), (B * 34, .20)])
LISTEN = {
    "asks+3": "the lower voice goes up before it comes down; on the other morning it only came down.",
    "asks+5": "the second question does not wait: it moves on every beat.",
    "again+3": "the answer begins high, on B flat.",
    "turned+5": "the lower voice asks as the upper one did in the beginning.",
    "left+4:2": "two notes as an answer instead of one.",
}
