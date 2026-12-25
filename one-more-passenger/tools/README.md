# Tools

```
npm run build              src/main.ts → dist/index.html, one self-contained file
npm run build -- proto     src/<name>/main.ts → dist/<name>.html
npm run dev                rebuild on change (readable code); also `-- proto`
npm run check              types + unit tests; `npm test -- rng` runs only matching files
npm run verify             smoke test of the built page: errors, CSP, sandbox, licences, same bytes twice, holds, sizes, lost GPU, and in real time on a fine
                           screen: a window that changes while the page loads and in the middle of play (ONLY="part of a name" for one of them)
npm run play               plays the built game by mouse and keyboard; `-- rough keep` runs only these
npm run shot -- --help     pictures
```

Tests are `*.test.ts` next to the code, on `node:test`; they run in Node, so do not import Pixi in them.

## Pictures

Whoever works beside others builds a page of their own: `node tools/build.mjs --out /tmp/mine.html`, and `GAME=/tmp/mine.html` for `shot`, `verify` and `play`; `dist/` is then left alone.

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

`npm run play [-- names]` plays several side by side (`JOBS=3`), the long ones in pieces, and ends with a table of results and times; `act3:burst,chain` is these parts of one, and `LOGS=dir`
keeps what each says while it plays. Or one with its variables: `SEED=5 SECONDS=90 npm run shot -- --scenario tools/play/newcomer.mjs`.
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
| `menu` | turns every knob, lever and paper on the visor | a setting does not arrive; a bad save is taken, a good one is not; the bus before does not come back |
| `act1` | a bot of `tools/bots` plays the whole act at 8x (BOT, SEED, UNTIL, FROM, SPEED) | picture and rules differ in any frame; refused commands; things pile up |
| `act2` | over the hundred by mouse and arrow keys: air, the chalk about it (soon, and long enough to be read), a vent, conductors, groups, a burst; then the average bot to 2,000 (FROM, SHORT) | the same; the dough does not answer the hand |
| `act3` | through the glass, folds, stacks, calls from inside, loads in every phase and depth; then the average bot from four sizes to 50,000 (PARTS, LEGS, MINUTES) | a level is lost, picture and rules differ, no fifty thousand |
| `tricks` | a parcel up on the roof, one rope for two cords, the parcel that ticks: by mouse, right and wrong, from games that the average bot has played to that place; each loaded again half way (PARTS=roof,slide,rope,clock,keep, TAG for the pictures in `shots/t59/play`, SAVES=file keeps the games) | the hand does not feel or loses a parcel, a wrong move costs anything, a trick does not work, something is lost by loading |
| `act4` | over the city limits; the whole Waterfront by mouse and keys; the next district by the map; a jam by hand; a burst; the last district, 999,999, the last one, the credits, the last picture; ten districts by bot; loads in every district and every stage of the end; other games begun from there. About 25 minutes: `PARTS=enter,pier,jam,burst,end,ten,keep,keepend,jumps` picks some, `DISTRICTS=pier,campus` and `MINUTES=2` are for `ten`. Pictures in `shots/t54/play/` | a rule cannot be followed by watching the lips; a refused command; something is lost by loading; something of one game stays in the next |
| `pushes` | hands in the dough at 300, 900 and 2,000: the sixteen upward pushes that once tore the crowd, then a wild minute; strips in `shots/t38/play` (SIZES, SECONDS, TO) | somebody is not drawn; heads that are not of about one size |
| `swipe` | drags straight across a pocket of air, 0.15 to 3 s, three sizes, breathing in and out | a pocket does not go on in that direction |
| `away` | does nothing, with a cord for the conductors; then closes the page for hours | no trip, or one while somebody is there; no sack, or two |
| `album` | the booklet by mouse and keys, a stamp while somebody is in the hand, start over; its corner in every act at four window sizes (SIZES). About 11 minutes; pictures in `shots/t58/album/` | a stamp takes somebody out of the hand; the street goes on behind it; stamps are lost; the corner is not free |
| `night` | out of the last picture into Night Shift: stops by hand, the cards by mouse and number, dawn, the certificate and its copy button, another night, the page loaded again in the dark, home and on with it by the visor; then five nights by bot (PARTS=hand,bot, NIGHTS). Pictures in `shots/t58/night/` | the story's save changes by a letter other than for stamps; a night is lost by loading; a card goes somewhere else |

**The whole evening**, not in `npm run play` either: `whole` goes from a new save to the last picture, one bot by the handles of the player, without a jump. `FILE=/tmp/e.json MINUTES=25` plays a leg of 25 minutes on the
wall and keeps the game in the file; the same command goes on from there, with the page loaded anew from that save. It fails when nothing happens for 90 s, when picture and rules differ, or at any error. Its log has the
time of each act, district and mark, and every ten minutes the memory (BOT, SEED, SPEED; pictures in `shots/t66/whole/`).

Four more only measure: `cost` (ms of a frame by section, mean and worst, at SIZES aboard, or at the giants of Act IV: `DISTRICTS=all`, or seen from inside: `INSIDE=1`; every frame over 40 ms is named; and draw calls, triangles, new data and pixels for the graphics card) and `listen`
(the real game's sound, rendered in step with the clock into a WAV and a picture, with the loudness of every part of a trip; MIX, KNOBS), `heap` (what there is more of after ten minutes: REACH, WARM, MINUTES; a small `--size` saves an hour), and `hitch` (which frames take long, and the functions in which the time went: WHERE=credits, night, act4, reach:12500). Build with
`--names` to be able to read the last two.

`lib.mjs` has the hands (`shove`, `mash`, `pull`, `buy`) and `sameBus`; `bots.mjs` brings any bot into the page. `core.mjs` has the rules without a picture, and
`citySave({ at: 'stadium', aboard: 20000, parts, money, seed, change })`: a save at the open door of any district, those before it empty; `do('load', text)` takes it.
The game adds to `state()`: `game crowd hand sound hud lessons scene gadgets debut finale menu settings cost quality pilot mood ride`; to `do()`:
`mood(id)` (that is what goes on at the next stop), `give(money)`, `reach(most aboard, seed)` (played by the rules alone, then shown), `part(id, levels)`, `pocket(share, x, y)` (the only air in the belly), `forget(kind)` (they make their
entrance again), `save()`, `load(text)`, `night(name)` (that night, at once), `dawn(seconds left)`, `story()` (the save of the story behind a night), `play(bot)`, `measure(true)` (ms by section in `state().cost`), `census()`, `hear([names])` (only
these sounds from now on), `ending(part, t)` (the end once more: `empty walk queue over credits last`). `city` in the state is Act IV: `glance`, `giant`, `light`, `near`, `map`, `last`.

## Bots: `tools/bots`

`node tools/bots/report.mjs --seeds 12` plays from the first shove to the end of the last act that has rules, without a picture, and prints a table for
each act: how long, how many trips, what they lived on (`--act 1` stops after Act I; `--help` for the rest). `--all` puts the acts together to whole evenings: how long they are, act by
act, and where in them nothing is new, nothing is bought, or the wall is empty. `--from 3` begins with the evenings in `tools/bots/evenings`, which the average bot has
played to that act, and is much quicker; the tests begin with them, too, so after a change of prices play them anew with `--evenings`. `--pay all` shows what each district of Act IV pays when it is hammered, shoved on the
breath, and played by its rule: that one has to pay best. `--moods all` or `--moods rain,photo`
tells instead what such a stop pays against a plain one, at three sizes of that act, to those who mind it and to those who do not. Change a price or
a mood, and run both. `dry` never kneads, `masseur` never shoves: neither may be stuck.

## Sound: `tools/audio`

Everything goes through the game's own engine, on a sound card that writes into memory.

```
node tools/audio/render.mjs pfft size=1 character=stutter      WAV, picture and numbers into shots/audio; --help for the rest
node tools/audio/render.mjs knead bubble --muffle --sheet x    as heard from inside the bus; all on one picture
node tools/audio/render.mjs pop level=1 --depth 0              Act III: a sound on level 1, with the ear at depth 0, 1 or 2
node tools/audio/render.mjs bite kind=hamam part=1             Act IV: a giant; `gesture what=wakes`, `rule kind=stadium laps=3`
node tools/audio/render.mjs --scenario city                    a scripted scene, see below; --solo reed,extra for some of the band
node tools/audio/check.mjs                                     every sound once, the worst mix of every act, the desk, the lab page: 70 s
node tools/audio/check.mjs --act 3                             one act in depth (1 to 4; the ending belongs to 4): 10 to 25 s
node tools/audio/check.mjs --live 60 | --all                   the lab page with a long hammering | everything
node tools/audio/music.mjs                                     cues on the breath, do they stand out, level: the fullest page of every act: 50 s
node tools/audio/music.mjs --act 4 | --all                     all pages of one song, and in tune: 1 min | everything
node tools/bots/report.mjs --nights 16                        sixteen nights of the Night Shift for each bot
npm run build -- lab-album && node shots/t60/album.mjs         the stamp album with real mouse and keys in three sizes, pictures in shots/t60/
npm run build -- lab-audio                                     dist/lab-audio.html, every sound on a pad: for ears
```

Run the short ones always, `--act n` after touching act n, `--all` when the engine, the desk, the conductor or the band has changed.

| Act | A round with band and effects | The band alone | Into it | The worst |
| --- | --- | --- | --- | --- |
| I | shift, evening | band, alone, light, packed, nervous, ride, title, shop, form, tempo, gasp, menu | | worst, hammer |
| II | dough | alone-2 ... form-2, quick-2 | arrive | worst-2, masses |
| III | belly | alone-3 ... form-3; heard from inside: packed-3-in, packed-3-deep | arrive-3 | worst-3, hammer-3; the walls: way-0..2, dither-0..2 |
| IV | city, ending | alone-4 ... form-4; colour-pier ... colour-high-rise, districts; faster-4, wedding-4; thin-4, lone-4; credits | arrive-4 | worst-4, hammer-4 |

A new sound is a recipe in `sfx/bank.ts` (or `DOUGH`, `PARCELS`, `CITY`, `THE_END` in the file of its act), a method on `Sfx`, a row in `sfx/catalogue.ts`;
tests, pads and checks then find it by themselves. A song is one file of score (`music/act2.ts`), read by `music.play(ACT_2)`. Its cues need `needs`: the
pieces that must be made before it starts. A song may have `colours` (Act IV): who has the tune, which neighbours play along, and what is in their hands, by
the id of the district; `leaves` says who gets out when the city empties. A song with `ends` (the credits) keeps its own time and is played once.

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
