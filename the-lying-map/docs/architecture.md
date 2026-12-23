# Architecture

How the game is built, and the promises the parts make to each other. Tasks in [`plan.md`](plan.md) own folders; this file says what crosses
the borders between them. Whoever changes a promise changes this file in the same task.

*Draft, written while the rule sketches run. Section 2 is confirmed or changed when milestone 0 closes.*

## 0. Principles

1. **One truth.** The rules module holds the state of a sheet. Paper, land, sound, solver, hints and tests all ask it. Nothing else decides anything.
2. **One shape.** The curve you see on the paper, the bank in the land, the edge of a wash, and the line your boots stop at are the same numbers.
3. **One clock.** A change has one start time and one travelling wave. Every layer reads both. Nothing starts its own timer.
4. **Time is handed in, never fetched.** Layers get `dt` and `now` from the stage. A test can stop the clock and step it, and gets the same picture every time.
5. **Randomness is seeded** by sheet, so a sheet looks the same every time it is opened.
6. **Nothing is loaded.** Art, letters and sound are made by code when the game starts.

## 1. Folders

```
src/
  core/        the rules. Pure functions and plain data. Imports nothing from outside core/
  sheets/      puzzles as text, with solutions, envelopes, notes, hints
  ink/         pen strokes, hatching, washes, pictures drawn with them, packed into sprite sheets
  lettering/   capitals, pencil hand, plain hand
  view/
    stage/     the one canvas: layout, cameras, clock, shape, fields, waves, layer list
    paper/     layer: the sheet of paper and all that is on it
    land/
      ground/  layer: meadow, water, banks, ice, height, roads
      things/  layer: trees, houses, animals, the Angler, the postie, signs, letterbox
    pen/       layer: the pen on the paper and the giant pen in the land
  audio/       engine, effects, music
  game/        session (state, history), pen control, walking, hints, saves, flow, test mode
  ui/          title, folded map, album, settings (all drawn on the same canvas)
  ending/
  main.ts
tools/         build, solve, player, gate
tests/
```

## 2. The rules module (`src/core`)

### 2.1 Numbering

- cell `c = y * W + x`; point `p = y * (W + 1) + x`.
- Interior edges only. Upright edges (between a cell and its right neighbour) come first, row by row, then level edges (between a cell and the one below).
  `edges[e] = { a, b, p, q }`: the two cells it parts, the two points it joins.

### 2.2 Data

```ts
type Line = 0 | 1 | 2 | 3 | 4;              // none, river, road, hedge, cliff
type Word = 'LAKE' | 'WOOD' | 'BULL' | 'WINTER' | 'NIGHT' | 'HIGH';

interface Sheet {
  id: string; W: number; H: number;
  line: Uint8Array;                          // Line of each edge at the start
  fresh: Uint8Array;                         // 1 where the ink can be rubbed out
  springs: number[];                         // points
  names: { word: Word; cell: number; loose: boolean }[];
  start: number; box: number; angler: number;   // cells
  pen: { river: number; road: number };      // drops in the pen at the start
  seed: number;
}

interface State {
  line: Uint8Array;                          // now
  fresh: Uint8Array;                         // now (what is drawn is always fresh)
  at: Int16Array;                            // cell of each name, -1 while in the hand
  pen: { river: number; road: number };
  spot: Spot;                                // { cell } or, on a road, { edge }
}

interface World {                            // everything that follows from a State
  place: Int16Array;                         // place number of each cell
  words: number[];                           // bit set of words, by place
  wet: Uint8Array;                           // by edge
  ground: Uint8Array;                        // by cell: meadow, water, ice, logs, trees, bull, sleeping bull
  level: Uint8Array;                         // by cell: 0 or 1
}
```

`derive(sheet, state): World`, `canStep(...)`, `reach(sheet, state, world): Uint8Array`, `legal(sheet, state): Action[]`,
`act(sheet, state, action): State` (never changes its input), `key(state): string`.

### 2.3 Actions

`rub edge`, `draw edge ink`, `lift name`, `drop name cell`, `walk spot`. Later chapters add `fold`, `swap`, `scale`, `take`, `plant`.
An action that is not legal returns the state unchanged; the caller can ask `why(sheet, state, action)` for the reason (printed, no ink, taken).

### 2.4 Sheets are written as text

One picture per sheet, two characters-rows per cell row, so that people and agents can read and edit them:

```
o~~~+   +   +      points: + plain, o spring
| @ R   : L |      upright edges: R r river (capital = fresh), B b road, : hedge, # cliff
+RRR+...+###+      level edges: the same letters three times
```

Cells hold up to three marks: `@` start, `*` letterbox, `A` Angler, and names `L W T H N B` (T is WOOD, timber), small letters for loose slips.

## 3. From action to picture

```
pointer ─▶ pen control ─▶ session.do(action) ─▶ core.act ─▶ new State + World
                                      │
                                      ▼
                        stage.change({ before, after, origin, cause })
                                      │  shape: new curves
                                      │  fields: distances and arrival times
                                      ▼
             every layer.change(view)          audio.change(view)
                                      │
                    each frame: layer.tick(now, dt)
```

The state is new at once. Only the *picture* takes time. Feet obey the picture: a spot can be entered when the wave has passed it.

## 4. Shape (`view/stage/shape.ts`)

- Points are nudged off the lattice by a seeded amount (at most 0.17 of a cell; points on the frame move only along it).
- Where exactly two lines of any kind meet, the curve rounds the point; at ends, crossings and forks it runs into it. Rounding eases in over 0.15 s when a
  neighbour appears or goes, so nothing jumps.
- Output for each edge: 17 points of its curve. Output for chains: strokes for ribbons, with running length.
- `cellAt(x, y)`: which cell a spot belongs to, seen from the *curved* lines, from a raster of 20 texels to a cell. The same raster gives places to the fields and
  floor to the feet. A test compares it with `core.reach` on thousands of random states: the feet can go exactly where the rules say.

## 5. Fields and waves (`view/stage/fields.ts`)

One small set of textures per sheet, 20 texels to a cell with one cell of margin, remade only when something changes:

| Texture | Channels |
|---|---|
| `before` | signed distance (in cells) to the edge of LAKE, WINTER, WOOD, HIGH as they were |
| `after` | the same, as they will be |
| `wave` | arrival time of the wave (s), then before/after of NIGHT, then spare |

- The wave starts at the place of the cause (the rubbed edge, the pin of the name) and travels by true distance through the places that change. Draining runs from the
  shore towards the deepest spot.
- If a change comes while a wave is still running, the picture at that moment is frozen into `before` first. So any number of quick undos look right.
- Undo sends the wave backwards at double speed.
- Lines carry their own times: for each edge, when its ink grows or goes and from which end, and when water reaches each of its two points.
- `coverage(word, x, y, now)` exists in TypeScript and in GLSL with the same result; a test compares them.

## 6. Layers

```ts
interface Layer {
  open(v: SheetView): void;        // a sheet is shown; build what stays
  change(v: SheetView, c: ViewChange): void;
  tick(now: number, dt: number): void;
  close(): void;
}
```

`SheetView` gives sheet, state, world, shape, field textures, line times, seed and the two projections (`paperOf(x, y)`, `landOf(x, y, z)`).
Order: land ground, land things, giant pen, paper, paper pen, interface. The land is a painted plane with ribbons and standing sprites, not modelled ground; see
`sketches/look/README.md` for why. High ground is a second plane with cliffs drawn between the two.

## 7. Drawing with the pen code

- `ink/` offers `stroke`, `hatch`, `wash` on a 2D canvas, with a nib model and a seeded hand. Pictures are functions that draw at a given size.
- Pictures are painted once at start into sprite sheets, three times each with a different tremble; the view cycles them at about 5 a second (off with reduced motion).
- The title screen draws itself while the sprite sheets are being made. That is the loading screen.

## 8. Sound

`audio.change(view, change)` receives the same data as the layers and places its sounds on the wave's own times. `audio.mood(world)` tells the music which names are present and
which pairs share a place. All sound is made by Web Audio nodes and buffers computed at start. Everything also runs in an `OfflineAudioContext` for the tests.

## 9. Test mode

Always built in, silent for players: `window.game`.

| Call | Does |
|---|---|
| `open(id)` | jump to a sheet |
| `state()` | plain JSON of the state, the world, the screen we are on |
| `act(a)`, `solve(id)` | act through the session; replay the stored solution |
| `at(side, x, y)` | screen position of a spot, so a script can move the real mouse there |
| `freeze()`, `step(ms)` | stop the clock; move it by hand |
| `idle()` | resolves when no wave is running |
| `errors()` | everything the console would have shown |

## 10. Build

`npm run build` writes `dist/`: `index.html` with everything inside it. It runs from any address, from disk, inside a sandboxed frame without storage, and in a desktop shell.
`npm test` runs the tests with Node's own runner; `npm run check` is the type check; `npm run dev` rebuilds on change.

Budgets at 1080p on integrated graphics: 60 fps, under 4 ms of script a frame, under 12 ms for a change of the map, ready to play in 3 s, page under 4 MB, no growth in memory
over an hour.

## 11. Style

- TypeScript that Node can run by stripping types: no enums, no namespaces, no parameter properties; imports end in `.ts`.
- Names from the design document: place, line, name, sheet, postie, Angler, letterbox. A comment says why, not what.
- No new dependency without the lead. Today: `three`; for building only: `esbuild`, `typescript`, `@types/three`.
