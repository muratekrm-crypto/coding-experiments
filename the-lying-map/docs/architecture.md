# Architecture

How the game is built, and the promises the parts make to each other. Tasks in [`plan.md`](plan.md) own folders; this file says what crosses
the borders between them. Whoever changes a promise changes this file in the same task.

*Version 2, after the choice of rules. Section 2 is a promise: the view, the solver and the sheets are built against it at the same time.*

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
    stage/     the one canvas: layout, cameras, clock, shape, lie, fields, waves, layer list
    paper/     layer: the board, the sheet of paper and all that is on it
    land/
      ground/  layer: meadow, water, brook beds and banks, ice, height, cliffs
      things/  layer: trees, hedges, houses, animals, the Angler, the postie, signs, letterbox
    pen/       layer: the pen on the paper and the giant pen in the land
  audio/       engine, effects, music
  game/        session (state, history), pen control, walking, hints, saves, flow, test mode
  ui/          title, folded map, album, settings (all drawn on the same canvas)
  ending/
  main.ts
tools/         build, solve, bench (any sheet in plain shapes, playable), player, gate
tests/
```

## 2. The rules module (`src/core`)

The rules themselves are in [`design.md`](design.md) 2.2. Here is how they are held. All chapters' rules are in the module from the start; a sheet only uses what is on it.

### 2.1 Numbering

- Cell `c = y * W + x`; point `p = y * (W + 1) + x`.
- Interior edges only. Upright edges (between a cell and its right neighbour) come first, row by row, then level edges (between a cell and the one below).
  `edges[e] = { a, b, p, q }`: the two cells it parts, the two points it joins.
- Directions as printed on the sheet, whatever way it lies: `0` east, `1` north, `2` west, `3` south.
- `turn` counts quarter turns clockwise, 0 to 3. Turned by `t`, the reading direction (to the right on the screen) is direction `t` of the sheet. So the second half of a slip lies in direction `t` of its pin.

### 2.2 Data

```ts
type Word = 'LAKE' | 'HIGH' | 'COLD' | 'HERE';      // bits 1, 2, 4, 8
type Edge = 0 | 1 | 2 | 3;                          // nothing, printed line, fresh line, hedge

interface Sheet {
  id: string; W: number; H: number;
  edge: Uint8Array;                                 // Edge of each edge at the start
  pen: number;                                      // fresh strokes in the pen at the start
  springs: number[];                                // points
  slips: { word: Word; cell: number }[];            // cell under the pin
  prints: { text: string; cells: number[] }[];      // printed names; cells[i] is the cell letter i stands in, along one row or one column
  start: number; box: number; angler: number;       // cells; angler -1 if he is not there
  turns: boolean;                                   // one pin in the middle instead of four in the corners
  pleats: { columns: boolean; from: number; to: number }[];    // strip of columns or rows, `to` not included
  sealed: boolean;                                  // wax on HERE
  seed: number;
}

interface State {                                   // plain data, never changed in place
  edge: Uint8Array; pen: number;
  slips: Int8Array;                                 // cell under each pin
  spot: number;                                     // where the postie stands
  turn: 0 | 1 | 2 | 3;
  shut: number;                                     // bit set of closed pleats
}

interface World {                                   // everything that follows from a State
  near: Int16Array;                                 // [c * 4 + d] neighbour as the paper now lies; -1 at the frame and for hidden cells
  between: Int16Array;                              // [c * 8 + d * 2 + 0 | 1] the one or two edges crossed on the way there (two at a closed pleat); -1 none
  hidden: Uint8Array;                               // by cell: folded away
  patch: Int16Array;                                // by cell: largest set of cells joined without crossing a line; -1 hidden
  place: Int16Array;                                // by cell: patches that share a name have the same number
  names: number[];                                  // bit set, by place
  runs: Uint8Array;                                 // by edge: 0 dry or no line, 1 running, 2 running under ice
  ground: Uint8Array;                               // by cell: 0 meadow, 1 water, 2 ice
  level: Uint8Array;                                // by cell: 0 or 1
  said: { print: number; from: number; to: number; word: Word; cells: number[] }[];   // stretches of printed names that say something (letters from..to-1)
}
```

`derive(sheet, state): World`, `step(sheet, state, world, from, d)`, `reach(sheet, state, world): Uint8Array`, `slots(sheet, state, world, slip): Uint8Array` (where a slip can be pushed),
`legal(sheet, state): Action[]`, `act(sheet, state, action): State`, `why(sheet, state, action): Reason | null`, `done(sheet, state)`, `fish(sheet, state)` (has the Angler got water), `key(state): string`.

### 2.3 Actions and reasons

`rub edge` · `draw edge` · `push slip, cell` · `turn way` (1 or -1) · `fold pleat` (shuts or opens) · `walk cell` · `slide cell` (HERE pushed like a name). The first five are *changes*; walking and sliding are free and are not
counted. An action that is not legal returns the same state object.

`Reason` says what is in the way and where, so that the screen can point at it: `{ why, edge?, slip?, cell?, pleat? }` with `why` one of `printed`, `no ink`, `taken` (something is on that edge), `under a slip`,
`line` (a slip meets a line), `slip`, `frame`, `pinned`, `crease` (a slip lies over it), `you` (you stand there), `river`, `water`, `too high`, `too deep`, `hedge`, `sealed`, `another place`, `hidden`.

### 2.4 Sheets are written as text

One picture per sheet, so that people and agents can read and edit them:

```
+---+---+---+---@      corners: + plain, @ spring
|   |     L*  l |      upright edges: | printed line, o fresh line, x hedge, blank nothing
+ooo+===+   +xxx+      level edges: === printed, ooo fresh, xxx hedge
| a         | j |      cells: a the postie, * the letterbox, j the Angler,
+---+---+---+---+             L H C the pin half of LAKE, HIGH, COLD, small letter: its other half
```

with fields in lines under it: `pen: 1`, `turns`, `pleat: columns 2 to 3` (the strip holds columns 2 and 3, counted from 0), `unsealed`, and printed names with a slash between cells: `print: LAKE/SIDE from 1,0` (LAKE in column 1, row 0,
SIDE in column 2), `print: N/O/W/H/E/R/E from 0,1`, `print: HI/GH from 0,0 down` (the next cell is the one below). `read(text): Sheet` refuses a sheet that breaks a rule and says why; `write(sheet): text` gives the text back. Actions are written `rub 5`, `draw 5`, `push 0 to 7`, `turn right`, `turn left`, `fold 0`,
`walk 3`, `slide 3`.

### 2.5 Laws the tests hold it to

Fresh strokes on the paper plus in the pen never change. Nobody ever stands in a hidden cell. Slips never overlap, never cross a line, never leave the sheet. Every action can be taken back by the history. `near` is
symmetric. From any state the start can be reached again by reset, and undo leads there step by step.

### 2.6 The small print

- A **slip** covers its pin cell and `near[pin, turn]`. Two halves with a line between them are impossible; a hedge between them is fine. A line cannot be drawn between the two halves (`under a slip`), anywhere else it can.
- **Pushing** a slip: from its position, one cell in any of the four directions at a time; each half may not cross a line or enter another slip. A push goes to any position that can be reached so. If its place has other patches
  (namesakes), it can also go to every position in them where it fits.
- **A fold** needs: no slip with one half inside the strip and one outside (`crease`), and you outside (`you`). **Opening** needs: no slip lying across the closed pleat (`crease`), and every slip that comes out must fit the way the sheet now lies.
- **A closed pleat**: `near` jumps over the strip, `between` names both creases. The points on the two creases are one point. Points, springs, edges, slips and letters strictly inside the strip are not there. Drawing on the closed pleat puts
  the ink on the first crease (`from`); it is `taken` if either crease has something. Rubbing takes whichever of the two is fresh. A pleat may touch the frame; then its strip simply goes away.
- **A turn** needs: every visible slip's new second half inside the sheet (`frame`), no line between (`line`), no overlap between any two slips after all have swung (`slip`). Hidden slips do not matter until the pleat opens.
- **Printed names** are print: they turn and fold with the sheet and count whatever way they lie. *The land reads what stands together.* Go along the letters: a letter in a closed pleat is not there and is skipped; the next letter stands together with the
  last one if both are in the same cell, or in neighbouring cells (`near`, so also across a closed pleat) with no line between, printed or fresh. A hedge does not part them. A longest stretch that reads LAKE, HIGH, COLD or HERE names the
  patch its letters stand in, exactly like a slip; anything else says nothing. So: LAKESIDE is nothing, LAKE | SIDE is a lake; SLAKE with its S folded away is a lake; a printed LAKE over two cells with a line through it (LA | KE) is no lake any more. Printed names
  cannot be pushed. Slips may lie on them; then they still count.
- **HERE** is on the postie's cell. A place in which a printed HERE is awake is the same place as the postie's.
- **Ice**: a running line is under ice if a cell on either side of it is COLD. Water still passes below it.
- **Cliffs** need no rule of their own: only a line parts two places, so every cliff stands on a line.

### 2.7 A page of the game (`src/sheets/<chapter>.ts`)

```ts
interface Page {
  id: string;                      // 'waterside-3'
  sheet: string;                   // 2.4
  point: string;                   // for us: the one thing this sheet makes you see
  needs: Idea[];                   // ideas it cannot be solved without; the solver proves each
  road: string[];                  // a shortest solution, as actions
  stamp: string[];                 // a solution that ends with the Angler having water
  envelope: { hand: Hand; lines: string[] };
  note: string;                    // Hanne's pencil
  hint: { ring: string; ask: string; scrap: string };       // cells to ring; a question; a tiny sheet
  dress: string;                   // what stands where in the land, in words the things layer understands
}
interface Idea { name: string; used(before: Seen, action: Action, after: Seen): boolean }     // Seen = { state, world }
```

`node tools/solve/check.mjs` replays every `road` and `stamp` in the game, proves every `needs`, and prints one line a sheet. It runs after every change of a rule.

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

**History** (`game/session.ts`): one step for every change; walks and slides in a row are one step. Undo takes back the last step only. A line dragged from one edge to another is one step. Reset is a step.
The session, not the core, knows about sheets being finished, stamps and saves.

## 4. Shape and lie (`view/stage/shape.ts`, `view/stage/lie.ts`)

**Shape** is what the sheet looks like lying flat and unturned, in sheet units (one cell = 1, x east, y south).

- Points are nudged off the lattice by a seeded amount (at most 0.17 of a cell; points on the frame move only along it).
- Where exactly two lines of any kind meet, the curve rounds the point; at ends, crossings and forks it runs into it. Rounding eases in over 0.15 s when a
  neighbour appears or goes, so nothing jumps.
- Output for each edge: 17 points of its curve. Output for chains: strokes for ribbons, with running length.
- `cellAt(x, y)`: which cell a spot belongs to, seen from the *curved* lines, from a raster of 20 texels to a cell. The same raster gives places to the fields and
  floor to the feet. A test compares it with `core.reach` on thousands of random states: the feet can go exactly where the rules say.

**Lie** is how the sheet lies now: `{ angle, shut: number[] }`, both running smoothly while a turn or a fold is under way or held half-way by the hand. Two functions say where a spot of the sheet is:

- `paperOf(x, y, lift)`: on the paper; `landOf(x, y, z)`: in the land. Both exist in TypeScript and as one GLSL function, `lie(vec3)`, and a test compares them.
- **Every vertex of every layer goes through them.** Nobody computes a screen position in any other way. Then turning and folding work for everything, also for what is built later.
- Standing sprites and slips send only their *foot* or *pin* through it and stay upright themselves. That is the rule of the game, made visible.

## 5. Fields and waves (`view/stage/fields.ts`)

One small set of textures per sheet, 20 texels to a cell with one cell of margin, remade only when something changes:

| Texture | Channels |
|---|---|
| `before` | signed distance (in cells) to the edge of LAKE, HIGH, COLD as they were; the heart of the lake (distance to its word) |
| `after` | the same, as they will be |
| `wave` | arrival time of the wave (s), then two spare |

- The wave starts at the place of the cause (the rubbed edge, the pin of the name) and travels by true distance through the places that change. Draining runs from the
  shore towards the deepest spot. In a namesake far away it starts at that place's own name, at the same moment.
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

`SheetView` gives sheet, state, world, shape, lie, field textures, line times, seed and the two projections.
Order: land ground, land things, giant pen, board, paper, paper pen, interface. The land is a painted ground with ribbons and standing sprites; see `sketches/look/README.md` for why. High ground is a
second level of the same ground with cliffs drawn between the two on whichever sides face the viewer, so that it holds when the map is turned.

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
| `open(id or Sheet text)` | jump to a sheet, also to one that is not in the game |
| `state()` | plain JSON of the state, the world, the screen we are on |
| `act(a)`, `solve(id)` | act through the session; replay the stored solution |
| `at(side, x, y)` | screen position of a spot of the sheet, as it lies now, so a script can move the real mouse there; `at('paper', { edge })`, `{ slip }`, `{ cell }`, `{ corner }`, `{ crease }` too |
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
