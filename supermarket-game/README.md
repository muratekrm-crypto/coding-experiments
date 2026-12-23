# Small Change

A first-person supermarket game for the browser. You inherit a corner shop in the harbour town of Ternsea and see how one small change on a shelf changes what people buy.

What the game should be is in `docs/design.md`, how the code is cut in `docs/architecture.md`, what is done and what comes next in `docs/plan.md`.

## Run

Needs Node 22.12 or newer.

```
sh tools/setup.sh      once in every checkout: installs the packages; a worktree is linked to those of the main checkout
npm run dev            the game on a local address, always up to date
npm run build          the finished page in dist/
```

## Test

```
npm run check          all of the following
npm run types          types of the game, of the simulation without a browser, and of the tests
npm run lint
npm run content        all tables in src/data; prints every problem at once
npm test               all tests; one file: npx vitest run tests/core/clock.test.ts
```

Tests are written in `.ts`. Those that start programs or read files are `.mjs`. What needs Python with NumPy (the variable `SC_PYTHON` names it, otherwise `python3`) or a browser (Playwright, installed for the whole machine) is skipped where there is none.

## Look

```
node tools/shot.mjs --preset slice --plan      a picture of the shop on paper, in .shots/
node tools/slot.mjs -- <command>               for other programs that draw 3D: only two at a time on one machine
```

The top of `tools/shot.mjs` lists its options: camera, hour, size, a script to run before, strips of pictures. Both tools need `flock`, which every Linux has.

In a browser, `?plan=1&preset=slice` shows the plan and `?stage=<name>` a review page. `?stage=labels` shows labels on their packages, on shelves and on cartons. With `?test=1` time stands still and a script plays through `window.__sc`, see `src/test/api.ts`.

`?stage=furniture` is the review page of the renderer: keys 1 to 5 change what is shown (three hundred solids with moving parts, a shelf of labels, all materials, the shop, every way to draw a thing), L the look, the arrows the hour. `?quality=low` and `?look=<id>` work everywhere.

```
node tests/render/browser.mjs       the renderer in a real browser: draw calls, memory, texture fetches, comings and goings,
                                    a lost context; takes minutes and is not part of npm run check
```

## Listen

```
node tools/loudness.mjs                        measures every sound and fails outside docs/style.md 4.2
node tools/loudness.mjs --coverage             lists events that have no sound and no reason to be silent
```

`?stage=sounds` has a button for each sound, short scenes, the music, and places to hear them from. `__sc.sounds()` tells what was played and why.

## Folders

| | |
|---|---|
| `src/shared` | helpers that know nothing of the game: random streams, money, grid, packing |
| `src/data` | what the game is made of, as tables; `specs/*.json` are read by Blender too |
| `src/sim` | the game itself, without a screen: state, commands, events, one file per system |
| `src/app.ts` | the main loop, and what a module is |
| `src/render`, `game`, `ui`, `audio`, `label`, `save` | everything that shows, steers, sounds and saves the game, as modules |
| `src/stages` | review pages |
| `src/test` | situations to begin with, the test API, the plan view |
| `public` | finished files, served as they are |
| `art` | scripts that make models, textures, labels and sounds |
| `tools`, `tests` | scripts for Node; tests |

## Add

| What | Where | And one line in |
|---|---|---|
| a rule of the game | `src/sim/systems/<name>.ts`, like `clock.ts` | `src/sim/systems/index.ts` |
| something to see or hear | a `Module` in its folder | `src/modules.ts` |
| goods | `src/data/products/<department>.ts` | `src/data/content.ts` |
| the label of a product | `src/label/products/<brand>.ts`; for a new brand also `src/label/brands/<brand>.ts`; then `node art/labels/build.mjs` | |
| a sound | `art/sound/recipes/<group>.py`, then `src/audio/map/<feature>.ts`: see `art/sound/README.md` | `src/audio/maps.ts`, for a new file |
| furniture | `src/data/specs/furniture/<group>.json` | `src/data/furniture.ts`, for a new group |
| a situation | `src/data/starts.ts` | `src/test/presets.ts`, `src/data/content.ts` |
| a review page | `src/stages/<name>.ts` with `export const stage: Stage` | |
| a layer of the plan | a file in `src/test/plan` | `src/test/plan/layers.ts` |
| a material | a row in `src/data/specs/materials.json`, see `docs/architecture.md` 7.2 | |
| a grain for materials | a function in `art/textures`, then `python art/textures/build.py <name>` | `grains` in `materials.json` |
| models of furniture, doors, building parts | a pack from `art/kit` in `public/packs` | `src/render/solids/packs.ts` |
| a look | a folder in `src/render/look`, like `base` | `src/render/look/list.ts` |
| a function for scripts | `ctx.test`, in the `init` of a module | |
