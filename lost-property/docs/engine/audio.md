# Sound

`src/audio/index.ts` exports `audio`. Nobody else touches Web Audio. Hear everything: `node tools/demo.mjs audio --serve`, then open the printed address.

## Start

```ts
import { audio } from '../audio/index.ts';
audio.load();                                               // at once: fetches and decodes, allowed before the first click
addEventListener('pointerdown', () => audio.unlock(), true); // in EVERY pointerdown and keydown, not only the first
addEventListener('keydown', () => audio.unlock(), true);
document.addEventListener('visibilitychange', () => audio.pause(document.hidden));
audio.onCaption(key => showCaption(t(key)));
```

Browsers stop the sound when they like (a phone call, a sleeping tablet); the next `unlock()` brings it back. Until then sounds are dropped, not saved up. Without files or without Web Audio everything stays silent and the game goes on; in development there is one warning per missing file.

## Which call for which gesture

| Gesture | Call |
|---|---|
| Something is picked up, put down, pushed, knocked on | `audio.touch('leather', 'put', 'cloth', { x, force })`. The third word is what it lies on; the mat is `cloth`, the desk `wood` (default) |
| Dragging, rubbing, turning, moving the lamp arm | `audio.hold('paper.slide', speed)` in **every** step while the hand moves, `speed` 0..1 (1 is about 1500 stage px per second). `hold(id, 0)` on release. If you forget it, it dies by itself after 120 ms |
| Something that goes on by itself | `audio.hold('watch.tick', .7)` once, `hold('watch.tick', 0)` at the end. The same for `cat.purr` and `phone.line`. Others with `{ stay: true }` |
| One event | `audio.play('clasp.open', { x })` |
| A line appears in the notebook | `const lift = audio.write(text, ms)`; call `lift()` if the player skips it |
| Weather, hour, view change | `audio.room({ weather: 'rain', hour: 16, view: 'desk' })`. Safe to call often |
| Music | `audio.music('d01.morning')`, `audio.music(null)` |

Options: `x` stage px · `force` 0..1, 0.7 is normal, below 0.6 also duller · `gain` factor · `rate` speed and pitch, 0.8 for large things, 1.2 for small ones · `delay` ms, on the clock of the sound card. Use `delay` for sounds that belong together, never a timer.

**When:** on the press, not on the release and not at the end of an animation. A lid or a page: sound at the start of the movement. Putting down: in the step in which the thing touches the desk.

- Stamp: `stamp.ink` on the pad, `stamp.down` in the frame of the press, `stamp.up` 200 to 250 ms later. The room steps back under it by itself.
- Bell: the first press ever is `bell.dull`, later ones `bell.clear`. The desk remembers which.
- Clasp: `clasp.open`, the lid 60 ms later. Fold: 140 to 180 ms. Page: 160 ms, then 70 ms to lie flat.
- Not possible: `no`, a dull double knock on wood, no buzzer. Pointing at something: `hover`, at most every 120 ms.

## Ids

**Materials:** paper card cloth leather wood metal tin silver glass china rubber keys wicker feather, each with `take.` `put.` `slide.` `tap.`; under a put also `on.wood on.paper on.cloth on.metal`. Use `touch`, not these.

**To play**
- desk: `stamp.down stamp.up stamp.ink bell.dull bell.clear lamp.on lamp.off lamp.put drawer.open drawer.close peg no hover`
- tube, telephone: `tube.go tube.come phone.ring` (one double ring; repeat every 3 s) `phone.lift phone.down`
- opening things: `tin.open tin.close clasp.open clasp.close buckle zip.open zip.close key.turn keys.ring watch.open watch.close watch.wind umbrella.open umbrella.shut coin.wood coins`
- paper: `paper.unfold paper.fold paper.tear paper.crumple page.turn book.open book.close calendar.tear tag.tie bag.rustle bag.sweet`
- writing: `pencil.stroke pencil.dot` (through `write`) `pencil.line pencil.put rubber.rub`
- water, fire: `water.dip water.drip match.box match.strike match.out`
- people: `person.in person.out` (door and steps, 3 to 4 s) `door.open door.close step chair.move chair.creak cat.meow`

**To hold:** `paper.slide cloth.handle turn lamp.arm drawer.slide zip.pull rubber.rubbing water.stir`, and steady `watch.tick cat.purr phone.line`. `turn` fits every thing without its own.

**The room plays by itself:** `room.tone rain.light rain.hard wind.low wind.gust pane.drop clock.tick clock.tock room.creak tram.pass tram.gong harbour.horn`.

## The room

Weather: any text; `rain`, with `heavy`, `hard` or `storm` also the strong one, `wind`, `fog`; everything else is dry. Views: `hall desk shelves window door` decide how much of the clock, the pane and the street one hears. From 18:00 fewer trams and more harbour, from 21:00 hardly any trams; in fog the street is dull, trams come slower and always ring, the horn sounds every 22 to 60 s. The street comes in while `door.open` sounds.
Nothing is a loop one could hear: beds are laid out in stretches of 9 to 17 s from anywhere in the recording that fade into each other, single sounds come at irregular moments from a seed. `room.ts` holds all numbers.

## Captions

`src/audio/cues.json` lists the sounds that mean something: id, key, plain description. The same caption comes at most every 4 s (wind every 150, the horn every 45), and it also comes when the sound is switched off or missing. **The descriptions still have to be copied to `strings/en` under their keys** (`sound.bell.clear` …). No clue may be only a sound: if a sound starts to matter, add it here.

## Music

`audio.addMusic({ 'd01.morning': { start(ctx, out, at) { …; return { stop(at) { … } } } } })`. The cue plays into `out` from the time `at` on and stops its sources at the time given to `stop`. The engine fades: 3 s in, 4 s out, crossing. A cue asked for before it is known starts when it is added. Aim at −28 LUFS.

## Levels

One-shots are measured over their loudest 200 ms, because the 3 s of the usual short-term value would call a tap silence. Beds and loops are measured as a whole. At force 0.7, volumes at 1, one channel, before pan and reverberation. A sound in the middle loses 3 dB per channel and has two of them, so its loudness stays the same.

| Class | LUFS | Window | Highest sample | What |
|---|---|---|---|---|
| loud | −13 | ±1.5 | −1.5 dBFS | stamp, bell (−2), telephone (−2) |
| hero | −18.5 | ±1.5 | −3 | one thing done on purpose |
| hand | −20 | ±1.5 | −5.5 | materials |
| soft | −26 | ±1.5 | −10 | pencil |
| tiny | −36 | ±2 | −20 | hover |
| loop | −23 | ±1.5 | −4 | held sounds at full speed |
| far | −31 | ±1.5 | −12 | trams, horn, clock |
| bed | −41.5 | ±1.5 | −12 | tone, rain, wind |

Each id has an offset to its class in `tools/audio/set.mjs` (paper quieter than keys, feather quietest). A dry click reaches its highest sample before its loudness; it may then be up to 8 dB below the window, never above. Thin peaks are bent by 4 dB at the most. On top: ±1.5 dB and ±3 % speed at random, never the same take twice in a row.
Handling therefore lies 2 dB below the −18 of the first notes, so that the stamp, whose peak is already at the top, still stands above it: by 7 dB over the average thing put on the desk, by 4 to 5 dB over the heaviest.

Way of the sound: hands, room (through the duck) and music → sum → limiter from −4 dBFS → soft stop at −0.3 dBFS. Hands and room also go into one impulse response of 0.38 s, made in `mix.ts`. Sliders are squared.

## Adding or changing a sound

1. Recordings: only CC0. A clip of FSD50K is `fs:<number>`; a pack gets an entry in `tools/audio/sources.json`. `node tools/audio/fetch.mjs <folder>` downloads what the cut sheet uses and refuses everything whose page or metadata does not say CC0. Use a folder outside the project.
2. One line in `tools/audio/set.mjs`: id, class, offset, takes, options. At least four takes if it is heard often.
3. `node tools/audio/build.mjs <folder> --only 'clasp'` prints numbers; without `--only` it writes `assets/audio`, `src/audio/sounds.json` and the section "Sound" of `docs/credits.md`.
4. Held sounds also need a line in `HOLD` in `table.ts`.
5. `node tools/audio/check.mjs` (about a minute; `--list` prints every take). `node tools/demo.mjs audio --do demo/audio.steps.mjs` renders a typical minute to `shots/audio-minute.wav`.

Files: `strike.wav` holds everything with a hard beginning, uncompressed, because mp3 smears a click forwards. The rest is mono mp3. Every file begins with a mark at 50 ms: the engine looks for it and so knows how much silence the browser's decoder has added.

## Pitfalls

- `hold` once is not enough for a moving hand: it dies after 120 ms. That is on purpose.
- `play` with an id of a held sound does nothing but warn, and the other way round.
- The same id twice within 25 ms sounds once.
- The limiter looks ahead 6 ms, so everything comes 6 ms later than the call. Do not add to it by playing at the end of a frame's work.
- A sound asked for before its file is there is dropped. Call `load()` early.
- For tests: `createAudio({ context: new OfflineAudioContext(…), seed: 1 })` renders into a buffer; call `pump()` every 2 s for the room. Chrome's limiter swallows the first few ms after time 0, so begin at 0.2 s.
