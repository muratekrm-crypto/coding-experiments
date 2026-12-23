"""One played note, as it leaves a player's hands."""
from dataclasses import dataclass


@dataclass
class Note:
    t: float                    # start in seconds
    d: float                    # length in seconds, as fingered
    p: float                    # pitch, MIDI number
    v: float = 0.5              # loudness 0…1 (0.5 = mezzo piano, 0.76 = forte)
    marks: str = ""             # see score.py
    slur: bool = False          # bound to the note before it
    last: bool = False          # last of a phrase
    string: int = 0             # guitar: 6 low … 1 high
    glide: float = 0.0          # semitones the note slides in from
    v2: float | None = None     # loudness at the end, for swells


def gain(v, span=30.0):
    """Loudness 0…1 to linear gain: `span` dB from 0.25 (pp) to 0.9 (ff) is what real players use, about 26 to 32."""
    return 10 ** (((v - 0.76) * span / 0.65) / 20)
