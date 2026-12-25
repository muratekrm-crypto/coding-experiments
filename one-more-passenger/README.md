# One More Passenger

A single-player browser incremental game in which you try to fit one million people into one minibus, all at the same time.

You stand at the door of a dolmuş, a shared minibus. Soft, bean-shaped people queue up; you shove them in while the crowd inside breathes out, and you pull away for their fares before the bus bursts. Fares buy parts for the bus. Later the crowd has to be kneaded like dough, a smaller bus turns up inside the bus, and in the end the city boards. The design is four acts and an ending in three to four hours, then an endless Night Shift. It is written in TypeScript with PixiJS (WebGL) and WebAudio, every picture and sound is made by code, and it builds into one HTML file.

## Where the build stands

2026-12-25. Change this section when it is no longer true.

- The game can be played from the first passenger to the last: Acts I to IV, the ending and its credits, the stamp album, and Night Shift after the ending.
- A bot has played it in one go from a new save to the last picture, by the handles that the player has and without a jump: 3 h 10 min of game (Act I 27 min, II 48, III 49, IV 64, the end 3), 239 trips, 25 bursts, no command refused, no error. A bot does not hesitate and does not look around; people will need longer.
- It has been played by scripts with real mouse and key events, and by bots, in headless Chromium without a graphics card. How it feels in the hand, how it sounds to an ear, how long people take, and how fast it runs on ordinary computers has still to be found out by people.

## Run it

Needs Node.js 22 or later. Tried on Linux only.

```
npm ci
npm run build
```

Then open `dist/index.html` in a desktop browser with WebGL. It needs no server and no network. It was developed and tested in Chromium; Firefox and Safari were not tried.

## How to play

1. Somebody waits at the door. Hold to press them in, let go to pop them in.
2. Let go while the crowd breathes out, the long beat of the music: there is more room and the bus is strained far less.
3. Pull the horn cord to drive off and be paid. A tighter bus pays more per head. A burst bus pays much less.
4. Spend the fares on parts.
5. After the ending comes Night Shift, from the last picture ("ONE MORE?") or from the pause menu: nine minutes from midnight to six, everybody wants to go home, and every trip brings home whoever is aboard. At a junction you choose one of three cards. Night 14 is the same night for everybody; the certificate at six has a text to compare. The story stays as it was, except for stamps that are won at night.

| What | Mouse | Keys |
|---|---|---|
| Shove (hold, then let go) | on a person in the queue, or on the door | Space |
| Choose the opening | drag the person there | arrows |
| Pull away | click the horn cord | Enter |
| Buy a part | click its price tag | 1 to 4 (the parts on the hooks) |
| Knead the dough (from Act II) | drag on the belly | arrows while you hold nobody; Shift + arrows move a vent |
| Megaphone (a part), and the horn of Act IV | click it | M |
| Help at a stop where something is wrong (thieves, pigeons, a late guest) | click | H |
| Go into the bus inside (Act III) | click its window, or wheel away from you | Tab |
| Come back out | click the rubber around the picture, or wheel towards you | Shift + Tab |
| Pull away from inside (speaking tube, a part) | click it | T |
| City map (Act IV) | click the plate at the top left | C opens it; 1 to 3, arrows or WASD choose; Enter or Space goes; C or Esc closes it |
| Fold a floor or stamp a form (two districts of Act IV) | click the building | up or down arrow, F or S |
| Cards at a junction (Night Shift) | click one | 1 to 3; or arrows, then Enter or Space |
| Stamp album | click the booklet at the bottom left | B opens and closes it; arrows, Q and E or 1 to 5 turn the pages; Esc closes |
| Certificate (Night Shift) | its buttons | Enter: another night. C: copy the text. Esc: home |
| Pause and settings | the pause button | Esc or P opens and closes |

The pause menu has volume for music and effects, screen shake, flashes, paper grain, easier timing, fullscreen, export and import of the save, "Start over" (the stamps stay), "The bus before" when an earlier game is kept, and after the ending the way into Night Shift and home from it. There is no gamepad support. Touch uses the same handlers as the mouse and was not tried.

## Saves

- The game saves in the browser's `localStorage`, at every trip, purchase, burst, new act and change of a setting, and when the page is hidden or closed. Keys: `omp.save` (the game), `omp.save.before` and `omp.save.good` (earlier games, for "The bus before"), `omp.left` (when you left), `omp.settings`.
- Night Shift has keys of its own: `omp.night` (the night that has been begun, for whoever goes home before six), `omp.night.on` (it was on when the page was closed: the page opens in it again), `omp.nights` (how many nights, the best one, who has been met). A night never writes into the story's save, except to add a stamp that it has won. Export save exports the story.
- The browser keeps this for the site or file the page came from. To move a game to another browser or machine, use Export save and Import save in the pause menu. A save is one line of text that starts with `OMP.`, with a checksum; saves of older versions are read.
- If the browser refuses storage, the game says so and keeps the save only until the page is closed.

## Build, check, look

| Command | What it does |
|---|---|
| `npm run build` | `src/main.ts` to `dist/index.html`, minified |
| `npm run build -- lab-audio` | a lab page, `dist/lab-audio.html` (list below) |
| `npm run dev` | rebuilds on change, readable code, to `dist/index.dev.html`; `dist/index.html` is only written by `npm run build` |
| `npm run check` | type check and all tests |
| `npm test -- rng` | only the test files whose names match |
| `npm run verify` | smoke test of the built page: opens from disk without errors, same pictures on a second run and under a strict content security policy in a sandbox, input, window sizes, lost GPU context, the licence notices, and that nothing is half painted on a fine screen in real time |
| `npm run shot -- --help` | screenshots of the built page |
| `npm run play` | plays the built game by mouse and keyboard; `npm run play -- start menu keep` runs only those, and `whole` plays an entire evening. All of them take a long time without a GPU |
| `node tools/bots/report.mjs --seeds 12` | bots play the rules without a picture and report times; `--help` for options |
| `node tools/audio/check.mjs` | renders and checks the sound |

`shot`, `verify`, `play`, `tools/audio/render.mjs` and `check.mjs`, and the font sample sheet need Playwright and its Chromium, which `package.json` does not list. If it is not installed globally: `npm install --no-save playwright@1.63.0`, then `npx playwright install chromium`. (Tried where the browser was already installed.) More in [tools/README.md](tools/README.md). The font is rebuilt as described in [assets/font/README.md](assets/font/README.md).

**Lab pages** show one thing on its own: `lab-album`, `lab-art`, `lab-audio`, `lab-belly`, `lab-city`, `lab-crowd`, `lab-dive`, `lab-ending`, `lab-fx`, `lab-giants`, `lab-interior`, `lab-menu`, `lab-squeeze`, `lab-street`, `lab-ui`, and `proto`, the first prototype. The comment at the top of each `main.ts` says what its address parameters do.

## Folders

| Folder | What is in it |
|---|---|
| `src/core/` | the rules: plain TypeScript, no DOM and no PixiJS, with tests |
| `src/engine/` | app, clock, input, random numbers, springs, how much care the picture takes, painted sheets on their way to the graphics card |
| `src/game/` | the game as played: input, what happens when, sound and speech, keeping the save |
| `src/render/` | the pictures: bus, people, crowd, street, belly, dive, city, ending |
| `src/ui/` | signs, horn cord, shop, menu, map, album |
| `src/audio/` | synthesised effects, voices and music |
| `src/squeeze/` | the soft-bean physics |
| `src/proto/`, `src/lab-*/` | prototype and lab pages, not part of the game |
| `assets/font/` | the two fonts |
| `tools/` | build, tests, checks, screenshots, play scenarios, bots, sound and font tools |
| `docs/` | documents, below |
| `dist/`, `shots/` | build output and pictures, not in git |

## How the one-file build works

`tools/build.mjs` has esbuild bundle `src/main.ts` and PixiJS into one minified script (syntax target: Chrome 109, Firefox 115, Safari 16.4). The two fonts go in as `data:` addresses; everything else is code already. The script is put into `src/index.template.html`, with the two character sequences that could end a `<script>` element early escaped, and written as `dist/index.html`, about 2.7 MB. Nothing is loaded at run time.

The licence notices of the libraries in it stand at the top of the script, put there by `NOTICE` in `tools/build.mjs`: a list by hand, to be changed when a library comes or goes (see [docs/credits.md](docs/credits.md#the-notice-in-the-built-file)).

## Documents

- [docs/brief.md](docs/brief.md): what was asked for
- [docs/research.md](docs/research.md): what was looked at first
- [docs/design.md](docs/design.md): the game
- [docs/architecture.md](docs/architecture.md): how the code fits together
- [docs/plan.md](docs/plan.md): tasks and where they stand
- [docs/reviews-1.md](docs/reviews-1.md), [2](docs/reviews-2.md), [3](docs/reviews-3.md), [4](docs/reviews-4.md): reviews
- [docs/credits.md](docs/credits.md): sources and licences
- [docs/desktop.md](docs/desktop.md): packaging for Steam later
