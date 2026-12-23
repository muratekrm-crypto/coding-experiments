# Tools

```
npm run build              src/main.ts → dist/index.html, one self-contained file
npm run build -- proto     src/<name>/main.ts → dist/<name>.html
npm run dev                rebuild on change (readable code); also `-- proto`
npm run check              types + unit tests; `npm test -- rng` runs only matching files
npm run verify             smoke test of the built page: errors, CSP, sandbox, same bytes twice, holds, sizes, lost GPU
npm run play               plays the built game by mouse and keyboard; `-- rough keep` runs only these
npm run shot -- --help     pictures
```

Tests are `*.test.ts` next to the code, on `node:test`; they run in Node, so do not import Pixi in them.

## Pictures

Build first. No GPU here: a drawn frame costs up to a second once shaders are heavy, so ask only for frames you will look at.

```
npm run shot -- --at 0,500 --out bus                    shots/bus-0.jpg, bus-500.jpg
npm run shot -- proto --strip 6 --every 80 --out pop    6 frames in one image, with times
npm run shot -- --strip 9 --crop 600,300,700,500        only that part, in design units
npm run shot -- --scenario my.mjs                       real mouse and keys
```

Any console error, exception or outside request fails the command. A scenario:

```js
export default async (page, h) => {
  await h.mouse.move(600, 500);           // design units: 0..1920, 0..1080
  await h.mouse.down();
  await h.step(300);                      // game ms; the clock stands still otherwise. Does not draw.
  await h.strip('release', { frames: 6, every: 60, during: async (i) => { if (i === 1) await h.mouse.up(); } });
  await h.key.press('Space', 200);        // KeyboardEvent.code, held for 200 ms of game time
  await h.until((s) => s.clock.time > 5); // runs in the page: no outside variables
  console.log(await h.state(), await h.shot('end'));
};
```

Also: `mouse.up / click / hold(x, y, ms) / drag(x0, y0, x1, y1, ms) / wheel(d)`, `key.down / up`, `do(action, ...args)`,
`eval(fn, arg)`, `startStrip()` for frames at uneven moments, `pageShot()` when DOM elements must show.
As a module: `import { withGame, openGame, launch } from './shot.mjs'`; the options are listed above `openGame`.
Share one `launch()` browser between pages: starting it is the slow part.

## Playing: `tools/play`

`npm run play [-- names]`, or one with its variables: `SEED=5 SECONDS=90 npm run shot -- --scenario tools/play/newcomer.mjs`.
Pictures go to `shots/t17/play/`.

| Scenario | Who plays | Fails when |
|---|---|---|
| `start` | opens the page in real time; then without WebGL, and with a failure on the way | nothing painted at once, a long freeze, no message |
| `newcomer` | reads nothing, has no ear, pokes about (SEED, SECONDS) | no pop in 15 s, no fares in 2 min, more than 8 lines of chalk |
| `evening` | shoves on the beat, buys by mouse (SEED, TRIPS, BEST) | a long wait between trips; a click on a tag buys nothing |
| `moods` | goes to every stop with a mood and plays it the way it wants to be played (IDS, SIZE aboard before, SEED, TAG; STRIPS=1 films it) | it does not come, cannot be won, or the pot does not reach the purse |
| `bursts` | overdoes it, at four sizes; saves the bus in the scream (SIZES) | the door stays shut; no reason given; somebody stays lying there |
| `keep` | loads the page again in every phase; broken saves; no storage; hand-over | something is lost, or it does not go on |
| `rough` | new window sizes mid-shove, lost focus, let go outside, hidden tab | a hand is stuck; something is outside of the picture |
| `menu` | turns every knob, lever and paper on the visor | a setting does not arrive; a bad save is taken, a good one is not |
| `act1` | a bot of `tools/bots` plays the whole act at 8x (BOT, SEED, UNTIL, FROM, SPEED) | picture and rules differ in any frame; refused commands; things pile up |

Two more only measure, and are not in `npm run play`: `cost` (ms of a frame by section, mean and worst, at SIZES aboard) and `listen`
(the real game's sound, rendered in step with the clock into a WAV and a picture, with the loudness of every part of a trip; MIX, KNOBS).

`lib.mjs` has the hands (`shove`, `mash`, `pull`, `buy`) and `sameBus`; `bots.mjs` brings any bot into the page.
The game adds to `state()`: `game crowd hand sound hud lessons scene gadgets debut finale menu settings cost pilot mood ride`; to `do()`:
`mood(id)` (that is what goes on at the next stop), `give(money)`, `reach(most aboard, seed)` (played by the rules alone, then shown), `part(id, levels)`, `forget(kind)` (they make their
entrance again), `save()`, `load(text)`, `play(bot)`, `measure(true)` (ms by section in `state().cost`), `census()`, `hear([names])` (only
these sounds from now on).

## Bots: `tools/bots`

`node tools/bots/report.mjs --seeds 12` plays from the first shove to the end of the last act that has rules, without a picture, and prints a table for
each act: how long, how many trips, what they lived on (`--act 1` stops after Act I; `--help` for the rest). `--moods all` or `--moods rain,photo`
tells instead what such a stop pays against a plain one, at three sizes of that act, to those who mind it and to those who do not. Change a price or
a mood, and run both. `dry` never kneads, `masseur` never shoves: neither may be stuck.

## Sound: `tools/audio`

Everything goes through the game's own engine, on a sound card that writes into memory.

```
node tools/audio/render.mjs pfft size=1 character=stutter      WAV, picture and numbers into shots/audio; --help for the rest
node tools/audio/render.mjs knead bubble --muffle --sheet x    as heard from inside the bus; all on one picture
node tools/audio/render.mjs --scenario dough                   a scripted scene: shift, evening, worst; Act II: dough, arrive, form-2, masses, worst-2 ...
node tools/audio/check.mjs [15]                                levels, latency, muffle, worst mixes, hammering, the lab page; about 2 minutes
node tools/audio/music.mjs                                     both songs: cues on the breath, do they stand out, tuning, level; about 4 minutes
npm run build -- lab-audio                                     dist/lab-audio.html, every sound on a pad: for ears
```

A new sound is a recipe in `sfx/bank.ts` (or `DOUGH` in `sfx/act2.ts`), a method on `Sfx`, a row in `sfx/catalogue.ts`; tests, pads and checks
then find it by themselves. A song is one file of score (`music/act2.ts`), read by `music.play(ACT_2)`. Its cues need `needs`: the pieces
that must be made before it starts.

## `window.__omp`

`manual(on)`, `step(ms, dt?, draw?)`, `speed(x)`, `state()`, `do(name, …)`, `actions()`, `ready`. `?test=1` starts with the clock
standing still. Systems add themselves: `hook.register('bus', () => ({ aboard, strain }))` returns plain data for `state()`;
`hook.action('give', (n: number) => …)` for `do()`.

## Rules that keep it working

- `clock.onStep` for simulation (always 1/120 s), `clock.onFrame(dt, alpha)` for views, springs and `Tweens`. Seconds, not ms.
  `onFrame` also runs once with dt = 0 before the first picture: place things there.
- No `setTimeout`, promises or `Pixi.Ticker` for anything that moves: they do not follow `step()`. Use `tweens.after()`.
- The host's CSP refuses `fetch`, also for `data:` URIs, and workers from a URL. Import fonts and pictures (they become data: URIs):
  `new FontFace('Tabela', `url(${ttf})`)`; `Assets.load(png)`.
- Scenery reaches the edges of `app.visible`, and redraws on `app.events.on('resize')`; render textures also on `'restored'`.
- Pixi's own pointer events work under `app.hud` only. The scene uses `app.input`.
