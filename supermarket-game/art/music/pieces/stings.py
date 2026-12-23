"""The motif of Small Change as the only sign of success in the game: stamp, pairing, lamp, chapter.
Written in F and played in seven keys. A till or a shelf picks the key of the song on the radio."""
from copy import deepcopy
from types import SimpleNamespace
from lib.score import Score
from lib.player import Player
from . import small_change as title

KEYS = {"C": -5, "D": -3, "Eb": -2, "F": 0, "G": 2, "A": 4, "Bb": 5}
LENGTH = {"stamp": 0.95, "pairing": 1.45, "lamp": 2.4, "chapter": 3.0}
TEMPO = {"stamp": 156, "pairing": 136, "lamp": 150, "chapter": 126}


def score(kind):
    S = Score(f"Small Change ({kind})", by="The Lantern Street Band", key="F", metre=4, tempo=TEMPO[kind]); S.form("all 2" if kind in ("lamp", "chapter") else "all 1"); T = "all"
    S.chords(T, "F69 | F69" if kind in ("lamp", "chapter") else "F69")
    if kind == "stamp":                                     # small bells and a guitar, quick as a hand
        S.play("glock", T, "mf C6s F6s E6s A6s G6q. re rq |"); S.play("guitar", T, "mf C4s F4s E4s A4s [F3 C4 G4]q. re rq |"); S.play("pizz", T, "mp rq [A4 C5]q' rh |")
    if kind == "pairing":                                   # two voices meet
        S.play("flute", T, "mf C5s~ F5s~ E5s~ A5s~ G5h., |"); S.play("clarinet", T, "mf E4s~ A4s~ G4s~ Bb4s~ A4h., |"); S.play("guitar", T, "mp rq [F3 C4]h.$ |"); S.play("glock", T, "p rq G6h. |")
    if kind == "lamp":                                      # a glow that comes up
        S.play("harp", T, "mp C4e F4e E4e A4e < G4e C5e F5e A5e | mf G5h rh |"); S.play("glock", T, "mp C6e F6e E6e A6e G6h | rq C7q rh |")
        S.play("cellos", T, "pp < F3w~ | mp F3h. rq |"); S.play("violas", T, "pp < C4w~ | mp C4h. rq |"); S.play("violins", T, "pp < A4w~ | mp A4h. rq |")
    if kind == "chapter":                                   # the whole street
        for p, o in (("flute", 5), ("clarinet", 4)):
            S.play(p, T, f"mf C{o}e~ F{o}e.~ E{o}s~ A{o}q~ G{o}q._ | G{o}h.+e, re |")
        S.play("glock", T, "mp re F6e. E6s A6q G6q. | rq C7e F7e rh |"); S.play("bass", T, "mf C2e F1h.+e_ | F1h. rq |")
        S.play("guitar", T, "mf re [F3 C4]e.- [F3 C4]s [F3 A3 D4]q- [F3 A3 C4]q.$_ | [F3 A3 C4]h. rq |"); S.play("piano", T, "mp rh re [A3 C4 D4]q.-_ | [A3 C4 D4]h. rq |")
        S.play("cellos", T, "p re F3h.+e~ | F3h. rq |"); S.play("violas", T, "p re C4h.+e~ | C4h. rq |"); S.play("violins", T, "p re < C5h.+e~ | mf D5h. rq |")
        S.drums(T, "mp", stir="33456543|32210000", sweep="...x....|........", kick=".o...o..|........")
    return S


def piece(kind, key):
    """A little piece that render() understands."""
    V = deepcopy(title.VOICES); k = KEYS[key]
    for p, v in V.items():
        v["player"] = Player(p, lag=0, drift=2, jitter=2.5, arch=0.0, accent=None, spread=(3, 8), touch=.98); v["desk"].pop("ride", None)
        if v["inst"][0] == "wind":
            v["inst"][2]["attack"] = min(v["inst"][2].get("attack", .035), .05)
    V["guitar"]["inst"][2]["squeak"] = 0
    V["pizz"] = dict(player=V["piano"]["player"], inst=("struck", ("violins_pizz",), dict(soft=(2500, 9000), damp=.2, span=20)), desk=dict(level=-27, pan=-.3, dist=2.8, eq=[("hp", 160)], wet=2))
    for p, l in dict(glock=-23, harp=-22, violins=-25, violas=-27, cellos=-27, guitar=-24, clarinet=-20.5, flute=-20.5).items():
        V[p]["desk"]["level"] = l
    D = deepcopy(title.DRUMS); D["player"] = Player("drums", lag=2, drift=2, jitter=2)

    def touch_up(S, band, notes, hits):
        for N in notes.values():
            for n in N:
                n.p += k; n.p += 12 if n.p < 28 else 0
    return SimpleNamespace(score=lambda: score(kind), VOICES=V, DRUMS=D, BAND=dict(swing=.5, drift=0.0), ROOM=dict(wet=-13.0, rt=.95), PRE=0.0, LEAD={}, LOOP=None, RING=1.6, touch_up=touch_up,
                           MASTER={**title.MASTER, "drive": .3, "glue": (0.0, 1.3)})
