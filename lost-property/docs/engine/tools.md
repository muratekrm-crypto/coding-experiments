# Tools

## For testers

You play the game in a real browser, one command per call; the game stays open between calls and waits for you. Work in the folder of the game.

1. `node tools/play.mjs start --blind --session anna` opens a new game. Choose your own session name and add `--session anna` to **every** command.
2. Every command prints the path of a fresh picture, `picture: /…/0004.png`. Open it and look. Pixels of the picture are the positions you click: 0 0 is top left, 1919 1079 bottom right.
3. `click 960 540` · `dbl x y` double click · `right x y` right button · `move x y` only point at something.
4. `drag 960 650 1200 650` press, move, let go; more points make a path. Or in steps: `hold x y`, `move x y`, `release`.
5. `look` shows the screen again. `look --zoom 700 300 400 250` (x y width height) shows that part at double size, like leaning closer.
6. `key enter` (also `esc`, `space`, `tab`, `left`, `a`, `shift+tab`) · `type some words` · `wheel 960 540 120` scrolls down.
7. `text` prints everything readable on the screen, for whoever cannot read the picture well.
8. `wait 2000` lets two seconds pass. Between calls no time passes, so think as long as you like.
9. `save my.sav`, `load my.sav` keep and bring back a state; `reload` closes the game and opens it again.
10. `stop` when you are done. `help` lists everything. A session closes by itself after an hour of rest.

Example: `node tools/play.mjs click 905 300 --session anna`

## For whoever sets up a test

- `start --blind` switches off `state`, `jump`, `eval`, `errors`, error messages and readable saves, and says so. A blind save is sealed: only `load` understands it. Technical problems go to `.play/sessions/<name>/problems.txt`.
- `--at d03` or `--save file` choose where a session starts, also a blind one. `--size 1280x720` sets the window; positions stay on the 1920×1080 stage and `start` prints how to convert them.
- `start` builds the game as it is now into the session's own folder, so later edits do not disturb it. `--from dist` plays a finished build. Use that while others are editing.
- `--demo kit` plays `demo/kit.ts`. `--framed` plays inside a sandboxed frame without storage. `--fixture` plays the stand-in that proves the tools.
- Pictures lie in `.play/sessions/<name>/pictures` until the next start with that name.

## Other commands

| Command | Does |
|---|---|
| `node tools/build.mjs [--dev]` | game to `dist/`; sizes; fails above 25 MB |
| `node tools/serve.mjs [--port 5173]` | serves a development build, builds again and reloads on change |
| `node tools/demo.mjs kit` | one demo page, one picture |
| `node tools/sheet.mjs things "c01.*"` | contact sheet: every side, high and low lamp. Also `plates`, `people`, `list`; `--cell 400 --cols 6 --lamp low --out a.png` |
| `node tools/lint.mjs [strings colours code story]` | rules of engine.md. Red on purpose: `// red: allowed`. Other exceptions: `// lint: allowed` and the reason. For texts: `allow` in `tools/lint.config.json`, by beginning of the key: `{ "c02.letter": ["quotes", "dash", "words"] }`; `forbidden` lists words that must not appear |
| `node tools/bundle.mjs > files.json` | checks `dist/` for publishing, prints `[{ as, path }]` |
| `node tools/compare.mjs a.png b.png [--max 0.5]` | percent of changed pixels and a picture of them |
| `node tools/compare.mjs high.png low.png --contrast x y w h` | how clearly that area reads in each: not visible, faint, clear |
| `node --test tests/play/` | proves the tools, under half a minute |

## Scripted play-throughs

`tests/play/<name>.test.mjs`. Any error of the game makes it fail; the last pictures of a failure lie in `shots/failed/<name>/`.

```js
import assert from 'node:assert/strict';
import { scenario } from '../../tools/lib/scenario.mjs';
scenario('ring the bell', { at: 'd01' }, async game => {
  await game.click(200, 640);              // also dbl right move hold release drag wheel key type wait look save load reload jump
  assert.match(await game.text(), /Bell/);
  const { flags } = await game.hook('state'); // any __huc call
});
```

## What the build gives the game

- `main.js` (a module) and `worker.js` (a plain script) side by side; `assets/` as it is; `strings/en.json`: a list of all files of `strings/en`, for `makeStrings(...list)`. Load everything relative to the page. `DEV` is true or false.
- **Start the worker without `type: 'module'`, and be ready for a refusal.** In a frame without an origin `new Worker(url)` throws; only a plain script from a `blob:` address starts there:
  `try { w = new Worker(url) } catch { w = new Worker(URL.createObjectURL(await (await fetch(url)).blob())) }` with `url = new URL('worker.js', import.meta.url)`.

## What the tools need from `window.__huc`

Everything in engine.md, section 4, with these details:

- `step(ms, draw = true)`: from the first call on the clock stands still between calls. With `draw` false nothing is drawn; `ready()` draws the final picture. One frame takes about half a second in the test browser, so this decides how fast testing is.
- `idle()`: nothing moves and no event waits. It does not mean "drawn". Rain, a clock and other things that never end do not count.
- `ready()`: waits for plates and draws what is not drawn yet.
- `catalogue()` → `{ plates: [id], things: [{ id, sides }], people: [{ id, moods }] }`. A plain id is enough; without `sides` the sheet asks for `front back left right tilt`.
- `show(kind, id, { side, lamp, mood })` → promise of `[x, y, w, h]`, the box of the subject in stage px. It clears the stage and shows only this one, as large as it is normally held. `lamp` is `high` or `low`. The next `show` replaces it.

`tests/play/fixture/main.ts` does all of this in small and can serve as an example.
