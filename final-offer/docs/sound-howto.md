# Final Offer: how to add sound

Everything is made by our own code: `tools/audio` builds instruments and noises and packs them into `src/audio/bank.ts`; `src/audio` plays them live. No recordings, no libraries, no services.

| Command | What it does |
|---|---|
| `npm run audio` | makes every sound again and writes `src/audio/bank.ts` (needs ffmpeg, about 15 s, same bytes every time). Commit the result. |
| `npm run audio:check -- [what] [folder]` | plays every cue, voice and piece offline in Chromium, prints the numbers, fails outside the limits (about 4 minutes). `what` is `cues`, `voices`, `music` or the names of pieces. With a folder it keeps the WAV files. |
| `npm run audio:demo` | builds `shots/audio-demo.html`: one page with a button for everything |
| `node tools/audio/render.ts out.wav script.json` | plays a script: `{"seconds": 9, "lines": [[0,"music","monday",{"tension":0.4}],[2,"cue","home",{"tile":5,"x":3}],[4,"mumble","rifat",{"length":8}],[7,"stop","bar"]]}` |
| `python3 tools/audio/look.py out.png a.wav b.wav …` | waveform, spectrogram and numbers of each file (needs numpy and Pillow) |

The browser tools need Playwright installed globally, with `NODE_PATH` pointing to it.

## Loudness, once

The bank knows how loud each take is, and the engine plays them all at the same **standard loudness**. A level is therefore always "dB below standard" and means the same for a bead and for a big drum. Do not balance inside an instrument; balance in the cue or the part.

## Numbers to stay within

| | |
|---|---|
| bank | under 2.5 MB (now 2.43: nearly full, so mix new sounds from takes that are there); new pieces need no new samples |
| cue, loudest 125 ms | -36 to -10 dB. Hover -30, bead -24, a trick -20, a step -17, sold -16, homecoming -13 to -16, the whole biscuit -13 and bone dry. What comes often is quiet. |
| peak of anything | below -0.8 dBFS; music below -1 |
| answer to a hand | first sound within 45 ms |
| a cue's length | under 1 s if it comes often, under 3 s in any case (4 for the curtain call of a record); ends in silence |
| voices | -26 to -13 dB, peak below -2 |
| a piece | -23 to -15 LUFS at every tension, no more than 5 dB between its calmest and its tensest |
| tuning | half of the notes within 6 cents of what is written, nine in ten within 18 |
| at once | 64 notes of music, 32 effects, 6 voices; the oldest gives way |

## A cue

One function in one of the files of `src/audio/cues/`: `hand`, `table` (beads, money, tea), `carpet`, `people` (visitors, audience, landlord), `ends` (handshake, last call, sale), `house`. `hit` plays a take, `tone` plays a tile of the carpet on an instrument, so it is always in key.

```ts
/** Somebody drops a lamp. */
crash(kit: Kit, { size = 0.5 }: { size?: number }) {
  hit(kit, 'glass', -9, 0, { shift: -5, pan: 0.2 })
  hit(kit, 'coins', -14 + 4 * size, 0.06)
  tone(kit, 'violin', 1, -14, 0.1, { seconds: 0.4 })
},
```

1. Name it after the event in `architecture.md` 3.4, take numbers of the event as parameters, and put it into the table in 7.
2. Frequent cues need four takes or more, or a `spread` (semitones by chance).
3. If a crowd of the same event can arrive in one frame, give it an entry in `pauses`.
4. Big moments press the music down: `kit.desk.duck('music', dB, seconds)`.
5. Add an example to the list in `tools/audio/check.ts` and a button in `tools/audio/demo/page.ts`.

## A piece

One file in `src/audio/pieces`, data only; `monday.ts` is the example, `notation.ts` explains the signs, `types.ts` every field.

- **Write a tune first,** alone, for one instrument. Phrases of two bars that answer each other; a rest to breathe; one idea that comes back; a new place in the middle. Then bass, then drum, then the others in the gaps the tune leaves.
- **Metre** is the way it is counted: `[2, 2, 2, 3]`. `tempo` counts steps, not beats. `swing` 0.53 to 0.6 and a few ms of `lean` make it walk instead of march.
- **Layers** are parts with `when: [from, below]`. Tension is tile divided by last tile: 0 at the counter, 1 on the doorstep. Two layers always play. From 0.9 on Monday changes character: the tune is gone and everything waits. Use that idea, find another one for each day.
- **Players:** `by` lists who takes the part when somebody has left. Every tune needs a line that ends with an instrument that stays. With `tray` alone there must still be a rhythm.
- **Carpet** is a rising row in the scale of the piece, one note for each tile, seven tiles or more. Steps and homecomings are played on it.
- **Tuning** in cents from the piano. Hicaz: second a little high, third a little low.
- Ranges: ud C2 to F5, kanun F#3 to F#6, ney B3 to D#6, violin G3 to E6, drone A1 to E3. Notes outside are moved by octaves.
- **One tune for the street:** `title` and `evening` play the same melody in two scales, and `record` quotes Monday's. Use the street's tune again (the Buyer, the true ending) before you write another.
- **Memory:** a part with `without: 'violin'` is heard only when that player has left. `farewell` names the part a player plays alone when the wish `goodbye` asks them to leave.
- Whoever takes over a line that is too high plays all of it an octave lower.
- Two minutes before it repeats, sections of eight bars. `guest: true` plays in the key of whatever was playing before.
- Export it from its file; `src/audio/index.ts` knows all planned names already. `tests/audio/sequencer.test.ts` then checks its bars, scale and layers by itself.

## A voice

One entry in `src/audio/voices.ts`. Start from the "Mumbles" column of `cast.md` and change what the ear notices first:

| | |
|---|---|
| `pitch`, `range` | Hz, and semitones the sentence moves up or down |
| `speed` | syllables in a second; 3 is sleepy, 10 is furious |
| `melody` | `rise` asks, `fall` judges, `chat` wanders, `nag` drills, `flat` does not care |
| `tract` | size of the head: 0.95 big man, 1.15 woman, 1.3 child |
| `breath`, `rough`, `nose`, `edge`, `open` | air, gravel, nose, tense cords, how far the mouth opens; 0 to 1 |
| `consonants`, `vowels` | the syllables they like. Two or three odd ones make a character. |
| `words`, `glide`, `halts`, `cracks`, `most` | length of words and pauses; every word slides; stops in the middle; the voice breaks; never more than so many syllables |
| `props` | takes of the bank between the words: dice, coins from a pocket |
| `notes`, `other`, `through`, `asleep` | sings tiles of the carpet; a second voice; the telephone or glass; snores |

Lines get quieter from the fourth syllable on, long ones are cut, and somebody who speaks again within nine seconds does it a little lower: nobody may tire the player. No two people of one day within 15 % of each other in both pitch and speed. Moods bend every voice in the same way and need no work. Use `syllables(line)` for `length`, and the returned `beats` to move the mouth: they are right even when nothing can be heard.

## An instrument or a noise

1. Make it in `tools/audio/synth`: a function of note, hardness and seed that returns samples at 44.1 kHz. Use what `dsp.ts` has: struck modes, bodies, contact noise, tuning by measuring. Same seed, same sound.
2. Give it a line in `tools/audio/recipes.ts`. Plucked: a note every four semitones, two layers of hardness. Held: 2.5 s or more, `slow`. Noises: four takes or more.
3. If it plays in pieces, add it to `Instrument` in `types.ts`, and to `kits` (drums) or `reach` (notes) in `players.ts`.
4. `npm run audio`, then look at it with `look.py`. A plucked string: sharp start, high partials die first. A bowed one: partials fall by 1/n, steady, with a late vibrato. A flute: the first partial leads, noise around it. A drum: no harmonic row. Nothing starts or ends with a vertical line it did not earn.

## The engine

`audio.load()` early, `audio.listen(window)` once. The sound starts at the first gesture by itself. No call ever throws, and each works without a sound card. The music is written 0.4 s ahead by a timer; it changes on bar lines. Work for later sounds goes through `desk.later`, so that no frame does it all.
