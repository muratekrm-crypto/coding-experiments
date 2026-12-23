# Sounds

Every sound is a short Python function that mixes cut recordings (all CC0) with synthesised bodies: struck tin, glass, board, floor. The builder cuts, fades and levels all of them in the same way and packs them into one file. Music is made in `art/music`.

    python art/sound/build.py                 all sounds → public/audio/sfx.wasm, src/audio/sounds.json
    python art/sound/build.py pour carton     cooks what begins so and draws it: .shots/sound-pour-carton.png
    node tools/loudness.mjs --sheets          measures the pack as it is shipped, draws .shots/sounds/<kind>.png
    node tools/loudness.mjs --coverage        events and cues without a sound; sounds that no rule plays

`python` is one with `art/requirements.txt` (`$SC_PYTHON`), and FFmpeg must be there. The recordings are listed in `art/sources.sound.json`; unpack each into `art/.sources/<name>/`, or name another folder in `SC_SOUND_SOURCES`. The same recipes give the same bytes.

Then listen: `?stage=sounds` has a button for each.

## A new sound

**1. The recipe**, in `recipes/<group>.py`:

```python
@sound("jar_lid", "hands", variants=4)
def jar_lid(rng, i):
    """The lid gives, then turns."""
    real = clip("small-metal-clasp-open-close-switching/small_metal_clasp", seconds=0.12, above=300)
    lid = strike(rng, body(rng, TIN, rng.uniform(900, 1000), 0.05, -2), settle(rng, 0.5), 0.1)
    return mix((real, 0), (lid, -5), (noise(rng, 0.2, -3), -20, 0.06))    # samples, dB, seconds
```

`rng` is a generator of its own for each variant, so nothing changes in one sound when another one is edited. Whatever is heard more than ten times a day needs at least four variants. For sounds that sing, `pitches=(659.3, 932.3)` makes a set of variants for each frequency and hands it over as third argument; the engine takes the nearest and stretches it by three semitones at most. `loop=6.0` makes a loop of exactly that length: use `periodic_noise` and `periodic`, which close by themselves, or `loop(x, cross)`.

**2. The rule**, in `src/audio/map/<feature>.ts`, and a new file also in `src/audio/maps.ts`:

```ts
events: {
  'jar.opened': ({ x, z, by }) => ({ sound: 'jar_lid', at: by === 0 ? undefined : { x, y: 1, z } }),
},
silent: { 'jar.emptied': 'one sees it' },
```

`at` is a place in the shop; without it the sound is in our own hands, `null` plays nothing. `SoundOptions` in `src/audio/rules.ts` explains the rest: `note` and `bell` for pitch, `delay`, `gap`, `apart`, `line`, `most`, `weight`, `caption` for players who hear nothing. `loops` returns whatever hums at this moment, `chances` is for gulls, `tick` for things that are seen in the state and not told by an event. Every event has a sound or a reason in `silent`.

**3. Notes.** `ears.next('scan', rangeOf('scan'))` gives the next note of a melody that goes on for as long as somebody scans; `ears.run(range, count)` gives all notes of a pour at once. `ears.rank(range, place, count)` gives things of different size a fixed note each, such as coins. All of them follow the chord of the song. For whatever several people do at the same time, give each a `line` and a melody of their own: `map/till.ts` shows how.

## Loudness

In LUFS before the volume sliders, from docs/style.md 4.2. Peaks stay below −2 dBFS.

| Kind | From | Usual | To | |
|---|---|---|---|---|
| `hands` | −24 | −22.5 | −20 | goods, cartons, tools |
| `till` | −21.5 | −20.5 | −19.5 | |
| `room` | −26 | −23 | −20 | doors, bells, lamps, switches |
| `steps` | −34 | −31 | −28 | heard a thousand times a day |
| `interface` | −29.5 | −28 | −26.5 | |
| `ambience` | −36 | −33 | −30 | loops, gulls |

A short sound counts with its loudest eighth of a second, a loop with its whole length. LUFS after the book need 0.4 s, and most sounds here are shorter.

The checker also refuses: a hand sound that starts later than 10 ms, an end that breaks off, two variants that are nearly the same, a loop whose joint bends more sharply than the sound around it, a pack above 2.5 MB.

## In the game

`src/audio/module.ts` offers `ctx.audio`: `play`, `setHarmony`, `song` (a clock that says beat and chord), `speaker` (music from files, from the radio or straight into the ears), `dialogue`, `glasses`, `door`, `listenFrom`, `onCaption`. Nothing is heard before the first click; where the browser allows no sound, everything runs on silently.

Clips are MP3, because every browser decodes it. Decoders shift the sound by some samples; the clip `ruler` with its single click tells the game by how many.
