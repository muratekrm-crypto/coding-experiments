# Testing in the browser

All tools open a page with `?test=1`, stop its clock and move it by hand, so they give the same result on a slow machine as on a fast one. They take one of the machine's two render slots, and wait if both are taken. Any warning, error, missing file or request to the outside makes them print it and exit with 1. Paths are relative to where you call them; `shots/` is not committed. Every tool explains itself with `--help`.

## The five commands

```sh
# Pictures: every camera in every light, plus all on one labelled sheet
node tools/shot.mjs --page bench/harness.html --cam front,side --light noon,lamp --sheet --out shots/rig

# Motion: 12 frames, 1/12 s apart, from a free camera
node tools/shot.mjs --page bench/harness.html --at 0.6,0.5,0.9 --to 0,0.4,0 --fov 30 --strip 12 --sheet --out shots/motion

# Play with a real mouse and keyboard
node tools/play.mjs bench/harness.play.mjs

# Calls, triangles and texture memory against the limits of design section 15. `--who`: and who draws them
node tools/budget.mjs harness

# The finished build instead of the sources, here after `npm run build`
node tools/shot.mjs --dist dist --out shots/build
```

Useful in `shot`: `--send '{"lever":1}'` for commands, `--do 'gan.freeze(true)'` for JavaScript, `--after 3` to let it live first, `--query "scene=stores"`, `--quality low`, `--scale 2`. Budget views are listed in `tools/budgets.json`; `--page … --cam …` measures anything else. Blender that renders or bakes runs inside a slot with `node tools/lib/lock.mjs <command>`; Blender that only builds a model needs none, start it with `nice -n 5`. In a script that does both, only the part with pictures waits for a slot. `RENDER_FIRST=1` in front of a command passes everybody who only waits: the lead says who may use it. Long calculations without pictures leave the processor to the pictures: `nice -n 10 node tools/sim/…`.

## Make your page testable

```ts
import { installTestApi, provide, whenReady } from '../test/api.ts';
import { cameraMarks, counters, screenHit } from '../test/three.ts';

const loop = new Loop('real');
installTestApi(loop);                          // before loop.start(); does nothing without ?test=1
provide({
  cam: cameraMarks(camera, { wide: { p: [0, 1.6, 4], t: [0, 1, 0], fov: 45 } }),
  look: counters(renderer, loop),
  hit: screenHit(camera, canvas, (name) => scene.getObjectByName(name)),
  light, quality, state, send, fast, text,     // whatever you have; the rest gives a clear error
});
whenReady(loadPack('keklik'), 'the Keklik');   // pictures wait for it
```

`provide` returns a function that takes the parts back. For `hit` and `text` every provider is asked, for the others the newest wins. Move things by the loop's `dt` only: `Date`, `performance.now`, timers and CSS animations follow the real clock and make pictures differ from run to run.

## Play scripts

Keep them beside the page as `bench/<name>.play.mjs`. The game lives one frame of 1/60 s per input event.

```js
export const options = { page: 'bench/harness.html', size: '960x540' };
export default async ({ click, drag, key, step, state, expect, shot }) => {
  await click('button');
  await drag(['lever', [700, 300]], 0.5);
  await key('Space', 0.2);
  await step(1);
  expect((await state()).rings === 1, 'the bell rang once');
  await shot('rung');
};
```

| Helper | |
|---|---|
| `moveTo(place, s)` `click(place)` `drag([place, …], s)` `wheel(dy)` | A place is a name known to `hit`, or `[x, y]` in page pixels. `click()` alone clicks where the pointer is |
| `moveBy(dx, dy, s)` | Relative, for looking around with the pointer locked |
| `press(what)` `release(what)` `key(code, s)` | `'left'`, `'right'`, or a key code such as `'KeyW'` |
| `step(s)` `real(s)` | Game time by hand; or the real clock for a while |
| `state()` `text()` `gan(name, …)` `run(js)` `page` | The game, any function of `window.__gan`, JavaScript in the page, the Playwright page |
| `shot(name)` `strip(name, n, dt)` `expect(ok, message)` | A failed `expect` leaves `failed.png` |
| `reload()` `loseLock()` | Saves survive a reload; `loseLock` is what Escape does |

**Pointer lock** is refused unless you say `--lock grant`, which uses full Chromium. Try both.

**Sound:** pages have no sound card unless a play says `sound: true` (or you `--sound`): nobody listens, and an engine's sound costs as much of the processor as the whole game beside it. Everything goes on as if it sounded, only the clock of the sound stands still. A play with no picture in it says `draws: false` and needs no place among those who draw. What a sound is like is asked of `tools/audio/`, and what one hears of the rules' `noises`.

**Speed:** `play` draws only the frames that are photographed. In all the others a `Stage` moves its things, its clock and its eye, and draws nothing, shadows and reflections neither; the next picture catches up with them. `gan('look')` draws one frame to have something to count. If something of yours grows over the frames that are drawn and looks wrong, compare with `--draw-all`.

**Frame by frame:** `step(1)` is sixty frames, and between two of them everything happens that was promised in the first, as in a browser (`__gan.live`). `__gan.step(dt, n)` runs `n` frames in one breath: an answer that a paper gives in the first of them is only heard after the last.

**Blind first:** `--blind` takes no pictures at all, only says where they would be, and so needs no render slot and runs at the priority of a test. Four of them run at a time (`takeBlindPlace` in `tools/lib/lock.mjs`), because each needs more than a gigabyte: a page that "crashed" without an error of its own was ended by a machine without memory (`dmesg | tail`). Whether a play goes through is a question for a blind run, minutes after you ask it; what it looks like is one for a second run with pictures. A play that fails blind still leaves `failed.png`.

**Memory:** `texMB` is every texture with format, layers and mip levels, including shadow maps and other targets ("drawn into"). Multisampled and depth buffers are listed apart.

`npm test` leaves out test files that passed before and depend on nothing that has changed since (`tools/lib/unchanged.mjs`; all worktrees share the memory). Of a pack it counts only what a test can name: load packs with ``new URL(`…/packs/${name}.wasm`, import.meta.url)`` and write their names out somewhere (`'keklik_bay'`, or `` `${car}_bay` ``), and a new model elsewhere won't send your test round again. Whoever lists the folder or opens files without saying which runs every time. `npm test -- --all` runs everything, `npm test -- tests/audio` one folder. All worktrees stand in one queue: at most as many test files run at once as the machine has processors, each is asked for again when its turn comes, and what somebody else is running isn't run twice. A file that passes is one line, one that fails says everything; what failed last time comes first, then the quick ones. A test that opens files names them with `new URL(…, import.meta.url)`, otherwise it runs every time.

`GAN_E2E=1 npm test` also runs the tools' own browser tests, about a minute and a half.

## A picture without a browser

`tools/lib/draw.ts` draws whatever a test has put together in Node: a picture in two or three seconds, no browser, no render slot. So one can look at every step of a movement while the queue is long.

```ts
import { Sheet } from '../../tools/lib/draw.ts';
const sheet = new Sheet([640, 360], 3);        // the size of one picture, and how many side by side
sheet.add(l.scene, l.camera);                  // `l` is a lab such as tests/verbs/feel/lab.ts
sheet.save('shots/wire.jpg');
```

It shows what stands where, what is in front of what, bones, the colours of palette and slots, and the dirt that is painted into corners. It doesn't show materials, glass, liquids, prints, lamps, shadows, or grime and wet that the car has on: one sun, and everything is a smooth something of its colour. It says whether a hand is in the way or a knot sits right. Whether something looks good is only seen in `shot`.

## Sitting down at the game

Whoever has never seen the game plays it by hand, looks at pictures and decides what to do next: strangers, critics, the lead.

```sh
node tools/sit.mjs /tmp/mine open --dist dist          # opens the build and shows the first picture
node tools/sit.mjs /tmp/mine "to 640 360; click; wait 2; look title; key w 1.5"
node tools/sit.mjs /tmp/mine "press; by -40 0 in 0.5; release; strip 8 0.1; hear"
node tools/sit.mjs /tmp/mine close
```

Every line is real mouse and keyboard input, and a picture comes back. Between two lines the game stands still, and the browser with it, so somebody who thinks costs nothing. A line doesn't wait for a render slot: the browser (or Blender) of one of the two that are taken stands still for those seconds, the command itself goes on. `sit.txt` in the folder holds everything that was typed and shown. If a crash ever leaves a program standing still (`ps` shows `T`), `kill -CONT` it.

## What a player copies

*Wishes and complaints* on the pause screen gives a text: what somebody wrote, and below it what `src/app/diary.ts` has counted meanwhile. Nothing is stored and nothing is sent. How to read it:

| Line | |
|---|---|
| How smooth | All places in the shop together. 60 pictures a second is 17 ms each. If *one in 20* is far above the middle, it stutters; if the middle itself is low, the card has too much to do |
| Ready after | Since the page was asked for, so it holds the download. *Shaders* is the share that would still be there on a fast line |
| Graphics card: NOT A REAL ONE | Hardware acceleration is off. Every other number on the sheet says nothing about the game |
| Place by place | The longest first, one line for each quality. *Sharpness*: how far the automatic resolution had gone down in the end. A place that is slower than the others has something in its view that costs |
| First two seconds after a break | After loading, a pause or a hidden page. Shaders that were not made ready show up here |
| … pictures a second, behind the size of the screen | What the screen can show, guessed from the quickest pictures. 60 on a 144 Hz screen is a computer that is too slow, 60 on a 60 Hz screen is all there is |
| Went wrong | The first ten kinds of error, each with file, line and column in the build; `console.error` counts, too |
| Done last | The last sixty times something called `diary.note('bolt alt_arm 0.94')`, by the minutes in the shop. The same words with another number replace the line before for two seconds, so a bolt may say where it is while it turns |

The clock is the browser's own (`requestAnimationFrame`), so a run in which the loop is moved by hand says nothing here; use `real()`.

## The listening room

`listen.html` plays every sound of the game by itself, in Turkish and English, for whoever can hear: ill against healthy, marks, and notes to copy (`npm run dev`, then `/listen.html`; it is also in the build). Its words are in `src/content/listen.ts`, what makes each tape sound is in `src/listen/`; a tape without a source doesn't compile. `node tools/play.mjs tools/plays/listen.play.mjs` presses every button with a real mouse and measures each of them at the loudspeakers, about ten minutes; `--query only=hands` takes one shelf. A new voice in the game needs a tape here.

## The shop in words

The whole loop can be played in a terminal: somebody comes in, you listen, test, name a price, shake hands, mend or botch it, give the car back, and see who returns. Every act goes through the game's own commands, so what is learned here holds for the finished game.

```sh
node tools/shop/play.ts /tmp/a.game new                       # one car after the other, kept in that file
node tools/shop/play.ts /tmp/a.game week                      # a life by the calendar, from the first Monday on
node tools/shop/play.ts /tmp/a.game "start the engine; listen on the right; rod on the pump"
node tools/shop/play.ts /tmp/a.game help                      # also: help work, help patch, help deal, help week
node tools/shop/play.ts /tmp/a.game "days 5" --log /tmp/a.txt # and everything so far as text
node tools/shop/reveal.ts /tmp/a.game                         # what it was. Never for whoever plays
```

**A week.** `week --seed 41` begins on Monday 26 September with the shutter. People come by the calendar in `src/sim/day/`, also while you are busy: two cars fit in, whoever waits too long crosses the street, and whoever has a reason stands there again. `close up` counts the tin, tells the evening and leads to the next morning. Friday is closed, on Saturday the rent is due, and after it three weeks go by.

**A round for strangers.** Two commands, one before and one after:

```sh
node tools/shop/round.ts --players 4 --jobs 3 --out /tmp/round   # or --weeks instead of --jobs 3
node tools/shop/round.ts read /tmp/round                         # what they did beside what was true
```

Whoever plays gets the folder `play` and a number. In it lie one file that runs without this project, the games, and a README under each number. `truth` is for you: after `read` it also holds every transcript. `read` works at any time, and lists the lines that weren't understood.

**One blind test.** Deal with `new`, or choose: `new --seed 7 --who hayri --cause <cause, or nothing> --day 3 --weather rain`. Give the tester only the file's path and the `play.ts` line. They mustn't open the file (it is packed), `reveal.ts` or `src/`. A cause given on the command line stands in the shell's history. Afterwards `--log` writes the transcript, and `reveal.ts` says what was wrong, what was done, what it cost and which tests part the fault from its look-alikes.

It says only what somebody standing there could see, hear, feel or smell. What isn't understood is said, with the nearest thing that is, and then nothing more of that line is done. A sentence that should have been understood belongs in `tests/shop/ways.test.ts`. The lines of the first four strangers are in `tests/shop/strangers.json`, and fewer than three in a hundred may get lost. Three tempers live whole weeks in `tests/shop/weeks.ts`.

| To add | Where |
|---|---|
| A cause, a person, words | Nowhere. The shop reads them from the content. For `npm test`, a good and a bad way to treat a cause go into `tests/shop/causes.ts` |
| A way of testing | One entry in `RULES` (`tools/shop/rules.ts`), one in the table of `senses.ts` for what it shows; without the second, the game's own `describe` speaks |
| A mark for the lamp | `tools/shop/marks.ts`: size, colour, shape, place, and never what it means. Healthy parts have as many as ill ones |
| Something for the day | What one says and does: `tools/shop/week.ts`. What is told of it: `tools/shop/calendar.ts` |
| Other names for a part or a material | The lists at the top of `tools/shop/names.ts` |

In code it is `new Shop({ seed, who, cause, day, weather })`, `do(line)`, `save()` and `Shop.load(text)` from `tools/shop/shop.ts`.
