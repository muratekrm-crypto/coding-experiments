# Hold the Sprinkles

A single-player, first-person 3D incremental game for the desktop browser. Table 7 at *The Tall Order*, a diner
whose customers are giants, ordered one glazed donut and said "hold the sprinkles". It came with all 31,415,926 of
them. You are the newest hire, with a pair of plating tweezers: pluck the sprinkles, pour them down the chute at
the Pass to be paid, buy better tools and a crew from the Supply Locker, and work outward zone by zone until the
last sprinkle comes off by hand. The model of a steady player finishes in about 4 h 20 min (`docs/BALANCE.md`).
A finished shift can be followed by a Second Helping: another donut, or one everything bagel, "hold everything",
which is the same job with other toppings and other words. In English and in Turkish (*Sade Olsun*). Every picture
and sound is made by the game's own code, and it sends nothing anywhere.

## Install, run, build, verify

Run these inside this folder, with Node 22.12 or later (`package.json`, `engines`).

```bash
npm ci            # install the exact pinned versions (package-lock.json)
npm run dev       # play at http://127.0.0.1:5173/
npm run build     # the release: static files in dist/
npm run check     # the quick gate for every commit
npm run verify    # every verification layer; the gate for a milestone and for done
```

- **Build.** `dist/` is static files with relative paths: copy it to any static web host, in any folder, and
  open `index.html` from there. It needs no server code and asks for nothing but its own files. Opened straight
  from the disk (`file://`), the game cannot start (browsers refuse the page's module script and styles there), and
  the page says so and what to do instead: `npm run preview` serves `dist/` at http://127.0.0.1:4318/.
- **Check** (12 to 13 minutes here on four cores, up to 22 beside other work): type check, lint and both builds; the
  rules tests (30 seeds for the finds); the content tests; the model players' tests and the steady player's run on
  the house seed (three draws, with every gated band); the sound bank rendered offline; half an hour of random play;
  and the browser tests tagged `@check` (the first minutes through real input, the same state hash in Node and in
  the browser, the honest picture).
- **Verify** (2 h 30 min here, on 2026-12-25, from a clean clone with next to nothing beside it, 14 of 14
  steps; 2 h 01 min of it the browser tests): all of check's layers in full (1,000 find seeds), the whole
  balance matrix (every model player and policy on five seeds), three shifts of random play to the bell, the
  budgets in Node and in the browser, and every browser test, among them the first 15 minutes through real
  input, a whole game to the ending and a Second Helping, the screenshot matrix, the settings and the sound
  checks. It writes `docs/VERIFY_REPORT.txt` and ends with a table of the brief's budgets, each with its
  limit and what was measured.
- **Tests.** The dev server and the test build (`npm run build:test`, `dist-test/`) also carry the test hooks
  (`window.__hts`, `src/testhooks/`); the browser tests open the game with `?test=1`, which skips the cold open. The
  release build has none of this. The browser tests run in Playwright 1.63.0's Chromium: where it was built, that
  Chromium came preinstalled (`PLAYWRIGHT_BROWSERS_PATH=/opt/pw-browsers`); elsewhere `npx playwright install
  chromium` fetches it.
- **On the desktop.** `tools/desktop/` shows the release build in a window of its own (Electron, with its own Chromium; no
  installer). After `npm run build`: `npm ci --prefix tools/desktop` (once; about 100 MB), then `npm start --prefix
  tools/desktop` plays it and `npm run smoke:desktop` tests it (not part of check or verify).

Other commands: `npm run test:rules`, `npm run test:content`, `npm run balance` (the balance simulator; `-- --quick`
for one seed), `npm run demo:saves` (shift files at 30 min, 2 h, Last Call and the last sprinkle, each on the donut and
on the bagel, and a finished shift, for a slot's Import), `npm run build:demo` (the hosted preview page's build: three.js
and the fonts from a CDN, not the release), `npm run build:trial` (the trial shift, `dist-trial/`: the release, over
after zone 3; its saves go on in the full game), and `node tools/ledger.ts` (the requirements ledger).

## Controls

The defaults, as `src/platform/input.ts` (`DEFAULT_BINDINGS`) binds them and the Employee Handbook's Controls page
lists them (`src/content/handbook.ts`, `CONTROL_ROWS`). Every one can be rebound in Settings, Controls, apart from
Escape for a break. Keys are physical positions, named here as on a US keyboard; the game names them as your
layout does where the browser tells it. Mouse and gamepad work at the same time.

| To | Keyboard and mouse | Gamepad |
|---|---|---|
| Walk | W A S D / ↑ ← ↓ → | Left stick |
| Look around | Mouse | Right stick |
| Use the tool in hand | LMB | RT |
| Steady aim | RMB | LT |
| Interact | E | A |
| Hop | Space | B |
| Sprint | Shift | LS |
| Choose a tool | 1 2 3 4 5 6 | – |
| Next or previous tool | Wheel↓ / Wheel↑ | RB / LB |
| Hold the Dowsing Fork | F | D↑ |
| Call a gust from the fan | G | – |
| Lane lock: keep this heading | C | X |
| Keep walking forward | Z | D↓ |
| Supply Locker | Tab | Y |
| Map | M | View |
| Order tickets | T | RS |
| Employee Handbook | H | – |
| Photo mode | P | – |
| Take a break | Esc | Menu |
| Full screen | V | – |
| Performance overlay | ` | – |

On a gamepad a gust is the use trigger, with the Fan Remote in hand or from the Glazier's seat, and the Handbook
opens from the break card (Menu). In every menu the d-pad or the left stick moves, A chooses, B goes back and LB
and RB change tabs; these are fixed.

Photo mode is on the break card too. The world stands still, the camera flies up to 40 m from the player, and the
picture is saved as a PNG with the browser's downloads. A bar at the foot names its keys and buttons.

## Comfort

Every comfort option is in Settings from the first minute (on the title screen, and on the break card): hold or
toggle for using a tool, sprint, steady aim and the Glazier's throttle, sensitivities, invert, dead zone and curve
(Hands); field of view, a centre dot, top walking speed, screen shake, reduce motion, the Glazier's camera, plain
fades for the rides, brightness and glow (Stomach); reduce flashing, a colour-blind palette with patterns, text
size and a high-contrast reticle (Eyes); pausing in the background and the shift clock (Attention); five volumes
and podcast mode (Sound); quality, resolution, full screen and the performance overlay (Graphics). The first
time, the title times the graphics for two seconds and chooses Low, Medium or High; the resolution goes down by
itself while frames run long. Both can be set by hand.

## Where everything lives

- `src/sim/`: the pure simulation core: fixed 60 Hz ticks, no DOM, three.js, clock or `Math.random`
  (`tsconfig.sim.json` compiles it without the DOM). State changes only through `step()` and `applyCommand()`.
- `src/content/`: the typed tables the rules read (tools, catalog, toppings, zones, crew, perks, tickets, finds,
  achievements, the handbook, music, credits, type) and `strings/` (`en.ts`, `tr.ts`, the same keys).
- `src/render/`: the three.js scene, drawn from the simulation's state and events; it decides nothing.
- `src/ui/`: the heads-up display and every screen, in HTML and CSS over the canvas; `fonts.css` bundles the faces.
- `src/audio/`: the synthesised sound effects and the band, played through Web Audio.
- `src/platform/`: input (keyboard, mouse and gamepad into one state), rebinding, settings, storage, files, the
  one-tab lock, time away on the wall clock, best times.
- `src/app/`: the game loop and the shift: saves and slots, the run log, the cold open, the ending, interaction,
  the trial shift's end (`trial.ts`).
- `src/i18n/`: the string lookup and number formats of both languages. `src/testhooks/`: `window.__hts`, in dev and
  test builds only. `src/main.ts` starts it all.
- `public/`: copied into every build: the icons and `licences.txt`, the copyright notices and licences of the
  others' work in the game. `index.html` is the page. The configuration: `vite.config.ts` (the four builds),
  `vitest.config.ts`, `playwright.config.ts`, `tsconfig.json`, `tsconfig.sim.json`, `.oxlintrc.json`.
- `tools/`: `balance/` (the balance simulator and its model players), `check.ts`, `verify.ts` and `pipeline.ts`
  (the two gates), `budgets.ts` (the brief's budgets, and the table verify ends with), `ledger.ts`,
  `demo-saves.ts`, `runlog.ts` (a shift file's run log as CSV), `flash.ts` and `png.ts` (the flash tests' frame
  reading), `make-icons.ts`, `matrix-sheets.ts`; `desktop/` (the desktop window, with packages of its own, and its
  smoke test).
- `tests/`: `rules/` (the simulation), `content/` (the tables, strings, fonts, credits, the offline rules),
  `tools/` (the model players and bands), `game/` (random play), `sound/`, `budgets/`, `e2e/` (the browser tests;
  `playwright.config.ts`), `fixtures/` (saves and settings from earlier versions), `types/`.
- `docs/`:
  - `SPEC.md`: the brief, saved unchanged.
  - `requirements.json`: the ledger of every requirement, with its status and evidence.
  - `PROGRESS.md`: where the work stands. `DECISIONS.md`: every numbered decision and why. `JOBS.md`: the jobs left.
  - `BALANCE.md` with `balance/` (the CSV tables and the previous report): the bands and the model players'
    results.
  - `VERIFY_REPORT.txt`: the last `npm run verify`. `FINAL_REPORT.md`: what was built, how to play and check
    it, and what is open, for somebody who has seen none of the work.
  - `PLAYTEST.md`: the checklist for a person's first session, and what to send back.
  - `CREDITS.md`: the packages, typefaces and licences. `DISCLOSURE.md`: how the game was made.
  - `NAMECHECK.md`: the check of every proper name. `STORE_PAGE_DRAFT.md`: a draft store page.
  - `reviews/`: the independent reviews. `screenshots/`: the gallery of the game's best moments (`gallery/`), the
    screenshot matrix and the pictures of each milestone.
  - `KNOWN_ISSUES.md`: everything imperfect, unverified or cut, each with its evidence.
