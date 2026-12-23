# Task 04: the sound kit (level 4)

Read `docs/design.md` sections 3, 9 and 13, `docs/cast.md` (the "Mumbles" column and the neighbours), `docs/architecture.md` sections 3.4 (events), 5, 7, 9, and R17, R18 in `docs/research.md` part 6.

You own `src/audio/**`, `tools/audio/**`, `tests/audio/**`, `docs/sound-howto.md`.

## Goal

A bazaar you can hear with your eyes shut. All sound is ours: instruments and effects are synthesised by our own scripts, the music is composed as data and played live by the game, so that it can follow the haggle. No recordings, no libraries, no services.

## What to build

1. **Instruments.** Python with numpy only (scipy is not installed), or TypeScript, your choice, deterministic: plucked lute (ud), zither (kanun), reed flute (ney, breathy), violin or a rebab-like bowed string, hand drum (darbuka: dum, tek, ka, roll), frame drum, small bells or finger cymbals, clapping hands, a tray tapped with a spoon, low drone. They must sound like wood, skin, gut and breath, not like a chip: use physical models (plucked and bowed strings, resonators, noise in tubes), body resonance, velocity layers, round robins, humanised timing. A few notes per instrument, pitched at run time over a small range. Encoded compactly with ffmpeg (which is installed) as mono MP3 in a generated TypeScript bank (base64), together under 2.5 MB. The generated bank is committed; `npm run audio` rebuilds it.
2. **Engine** (`engine.ts`): one AudioContext that starts on the first gesture, buses for music, effects and voices with volumes, a generated room reverb (small stone hall), gentle compression and a limiter, ducking of the music under big moments, voice limits. Everything is a no-op without audio or permission and never throws. It can also render offline (`OfflineAudioContext` in the headless browser) for checks.
3. **Cues** (`cues.ts`): `cue(name, params)`. At least four variants or random pitch for everything frequent. The most frequent ones now: card hover, pick up, play (three edges sound different), draw, shuffle, swallow, bead (last bead of a string lower), step back and step closer as **notes of the carpet** (each tile is a note of a hicaz-like scale, going up toward the door), doorstep tension, homecoming (a run down the scale onto a big drum, bigger with the multiplier), price tick up and down (rate and pitch follow the size), coins, tea poured, glass emptied, favour, soft spot, hands meet, shake (drummer accelerates with every shake), grip breaks, last call (everything stops, one held breath), full-price flip good and bad, sold (stamp, till, small cheer that scales), gone, button, paper, curtain. Names and parameters follow the events in `architecture.md`; later tasks will add more.
4. **Music** (`music.ts`): a sequencer that schedules ahead, with pieces as readable data (pattern notation for melody, chords or drone, rhythm, ornaments; Turkish-style metres such as 9/8 and 7/8 welcome; microtonal scales through detune). Layers that fade in and out by `tension` (how far the customer is from the counter), by `layers`, and by `ensemble` (which instruments are still there: one neighbour leaves every evening). Changes happen on bar lines; stingers fit the key.
5. **One finished piece** for Monday's haggles: a tune people could hum, in at least four layers, two minutes before it repeats, playful at the counter, itchy at the doorstep. Quality over quantity: other pieces come later and will follow your example.
6. **Voices** (`voices.ts`): short mumbled syllables, generated from a small formant synthesiser, with a preset per character (pitch, speed, melody, mouth, extra noise). `mumble('looker', { length, mood })`. Presets now for Rıfat, Miss Just-Looking, the Napper, the Man on the Phone (two voices), Hikmet.

## Check yourself

You cannot listen, so measure and look: render mix-downs to WAV, spectrograms and waveforms to PNG, look at them; check tuning (measured pitch against the wanted one), attack, decay, noise floor, loudness of cues relative to each other and to the music (LUFS or RMS), no clipping, no clicks at the ends, no loop seam, length of tails. Compare plucked and bowed spectra with what such instruments should look like. Write a test for the sequencer's timing and for the "never throws" promise.

Put a small demo page into the tests or tools (not into the game) that plays every cue, layer and voice from buttons, so that a human can listen through it: `npm run audio:demo` builds one self-contained HTML file.

`docs/sound-howto.md`: how to add an instrument, a cue, a piece, a voice, with the numbers to stay within.
