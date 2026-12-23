# Tools

```
npm run build              src/main.ts → dist/index.html, one self-contained file
npm run build -- proto     src/<name>/main.ts → dist/<name>.html
npm run dev                rebuild on change (readable code); also `-- proto`
npm run check              types + unit tests; `npm test -- rng` runs only matching files
npm run verify             smoke test of the built page: errors, CSP, sandbox, same bytes twice, holds, sizes, lost GPU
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
