# Music

Every piece is a score in text, played by small programs that behave like people: they breathe, lean on a note, come a little late. The instruments are free recordings and models. The builder mixes, measures and writes what the game needs. Sounds that are not music: `art/sound`.

    python art/music/build.py low_tide_bossa  one piece, about a minute → public/audio/music/low-tide-bossa.mp3 and .json
    python art/music/build.py stings          the five notes in four sizes and seven keys
    node tools/music.mjs till                 the scanner over every chord, against the tune: sheets/<piece>.till.txt, till.png
    node tools/music.mjs noon                 a minute at the counter as it is heard, loudness of every bus: .shots/noon
    node tools/music.mjs morning              Dot's piano as it is heard from below, in six places, against sea and fridge: .shots/morning
    node tools/music.mjs day                  a day in the browser, eight times as fast: which song played when

`python` is one with `art/requirements.txt` (`$SC_PYTHON`), and FFmpeg must be there. The recordings and their addresses are listed in `art/sources.music.json`; unpack them into `$MUSIC_SAMPLES`. Prepared notes are kept in `$MUSIC_CACHE`. The same score gives the same bytes. Then listen: `?stage=sounds` has a button for each piece and each of the five notes.

## A new piece

**1. The score**, `pieces/<name>.py`. The language is explained at the top of `lib/score.py`, the players in `lib/player.py`, what a piece has to offer in `lib/produce.py`. `pieces/cash_up.py` is the shortest one to learn from.

```python
def score():
    S = Score("Cash Up", by="double bass and brushes", key="Bb", metre=4, tempo=80)
    S.form("intro 4 | A1 8 | B 8 | coda 4")
    S.chords("A1", "Bbmaj9 | Eb9 | Dm7 G7b13 | Cm9 F13 | …")      # the till sings in these
    S.play("tune", "A1", "mp re F4e G4e Bb4e D5q. C5e~ | …")       # a bar that is too long does not build
```

`LEAD` names who has the tune in each section: the builder checks that it stands above the band on a small loudspeaker, and that the till never rubs against it. `RIDE` is the hand on the last fader. The builder prints loudness, tuning, clicks and how far the tune is ahead, and writes a sheet for people: `sheets/<name>.txt` and `.png`.

**2. The programme**: one line in `src/data/songs.ts` with title, players, mood and when it is played. Everything but `parts` is optional; a piece made for rain or for Sundays goes before the others when its moment comes.

**3. Look**: `node tools/music.mjs till` and `day`, and add the piece to `files` and `tunes` in `tests/audio/music.test.ts`.

On an ordinary day about three pieces are heard while the shop is open. Before none of them comes back within 40 minutes, about ten have to fit an ordinary noon. As long as there are fewer, the one that was heard longest ago comes next, and the same one twice only after a long pause.

## Dot's piano

In the morning the radio is silent, and Dot plays in the flat above the shop: `sheets` and `mornings` in `src/data/songs.ts` say what and on which day, `src/audio/upstairs.ts` when she begins and where she can stop. `like` marks a second performance of a piece; the game takes them in turn. For a scene, `ctx.music.upstairs(false)` takes her hands off the keys at once, `upstairs(true)` lets her go on with the phrase she was in.

- **The instrument** is `lib/upright.py`: hammers hard in the middle and soft at the ends, strings a hair apart, every key of the tunes with enough ground tone to be heard behind the sea (`voiced`), dampers, the wood of the keys, a pedal. **Her hands** are in `lib/dot.py`, the same for every piece. **The room** is `lib/flat.py`, which also has `ceiling()`, the way down to us, with the same numbers as `src/audio/speaker.ts`: change both or neither. On the street one hears her through the window instead, with the hammers; how much of it comes which way is in `src/audio/space.ts`. While she plays, the sea and the street step back by 3 dB (`aside` in `src/audio/music.ts`).
- A piece has the parts `tune`, `lower` or `inner`, and `left`, all on one keyboard: a key that is struck again ends its old sound, whichever hand did it. `PEDAL` says bar by bar what the foot does, `SLIPS` where a finger lands beside the key first. `LISTEN` says what to listen for; the sheet puts minute and second to it.
- What comes through the ceiling and out of a small loudspeaker lies between 250 and 1400 Hz. So the tune stays between G4 and G5, or not far from it, and has to be a tune without the left hand.
- The builder writes `phrases` next to the piece: from the first note of a phrase until its last has been heard. There she stops when the sign on the door is turned, after ten seconds at most; a piece with a longer phrase does not build. A comma in the score ends a phrase.

## What is measured

| | Radio | Title | Five notes | Upstairs |
|---|---|---|---|---|
| Loudness of the file, LUFS | −24 | −18 | −18 | −24 to −25.5, by what comes through the ceiling, mono |
| Peak, dB, at most | −2 | −2 | −2 | −2 |
| Tune above the rest on a small loudspeaker, dB | 4 | 4 | | 4 |
| As heard, LUFS | | | | shop −31, foot of the stairs −28, street −30 |

## What lies next to a piece

`<piece>.json`: `beats` in seconds, `sections` with their bars, `loop` for pieces that can go on without an end, `phrases` for Dot, and `chords`. Each has `tones` to rest on and a `scale` to pass through. Both leave out every note that would lie a semitone beside a note of the tune held for longer than half a beat, so the till can sing over it at any moment; gaps are filled with what the tune itself plays there. Where the tune moves too much for one set of notes, a chord has two entries. `sheets/<piece>.tune.json` is the tune as it is played, for that check.

## The five notes

Fifth, root, seventh, third, second: the beginning of the title song. `ctx.music.sting(kind)` plays them in the key that suits the chord which sounds just then, on its beat if that is near, and lowers the radio meanwhile.

| Kind | Seconds | For |
|---|---|---|
| `stamp` | 0.95 | a stamp in the book |
| `lamp` | 2.4 | a light goes on for good |
| `pairing` | 1.45 | two things belong together that did not before |
| `chapter` | 3.0 | a new page of the story |

What happens in the simulation gets its line in `moments` in `src/audio/music.ts`. Two at once are never heard: a larger one waits for a smaller one, everything else is left out.
