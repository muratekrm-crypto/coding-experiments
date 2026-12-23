# Small Change: architecture

How the code is cut so that many people can work on it at once, and so that a script can play it without a screen. Type sketches show intent; the real types live in `src/` and win once they exist. Change a shared interface only with the lead's agreement.

## 1. Principles

1. **The simulation is pure.** `src/sim`, `src/data` and `src/shared` know nothing of the browser, three.js, the clock on the wall or `Math.random`. Same seed and same commands give the same day, in Node and in the browser.
2. **State is plain JSON.** No class instances, functions, `Map`, `undefined` or cycles inside `WorldState`. Saving is writing it down.
3. **Commands in, events out.** Everything a player, a staff member or a bot does is a `Command`. Everything worth seeing or hearing is a `SimEvent`. Presentation reads state and events and never writes state.
4. **Content is data.** Adding a product, a person, a piece of furniture or an event means adding data, not code.
5. **Features are modules** that register themselves, so that two features rarely touch the same file.
6. **Everything can be driven by a script** (section 9). A feature without a way to test it is not finished.

## 2. Stack

TypeScript (strict), Vite, three.js with `WebGLRenderer` (WebGL 2; WebGPU cannot be tested here and gains us little), Preact with signals for the interface, Rapier (`@dimforge/rapier3d-compat`) for loose cartons and thrown things only, Vitest, Playwright (preinstalled browser, never `playwright install`). Art is built with Blender 5.3 as a Python module and committed as finished files, so that building the game needs only Node.

## 3. Folders

```
supermarket-game/
  index.html  package.json  vite.config.ts  tsconfig.json
  public/              finished files served as they are: packs/ (models), labels/, tex/, audio/, fonts/
  src/
    main.ts            boot, module list, main loop
    shared/            pure helpers: rng, math, money, packing, grid, text formatting
    data/              content tables and their types; specs/*.json are also read by Blender
    sim/               WorldState, kernel, systems/, commands, events
    save/              codec, migrations, slots, backups
    game/              first person: input, camera, interaction, carrying, tools, physics of loose things
    render/            engine, look/, materials, lighting, shop, goods, people, street, fx, hands, overlay
    label/             label engine (Canvas 2D), used by the build and by the own-label studio
    ui/                Preact: tokens, components, hud, screens, icons
    audio/             engine, sound map, music, radio, voices
    stages/            review stages: goods, furniture, people, street, hands, interface
    test/              the test API behind window.__sc
  art/                 Blender scripts, label build, sound and music synthesis, sources.json
  tools/               Node scripts: shots, strips, day player, bots, loudness, pack, publish check
  tests/               Vitest specs, browser specs, golden saves
  docs/
```

## 4. Conventions

- Metres, seconds, radians. Y is up. The street is z > 0.5, the shop z < 0, x to the right when looking at the shop from the street. Walls are 0.5 m thick and fill whole cells of the furniture grid (`content.md`, A).
- A piece of furniture has its origin in the middle of its footprint on the floor and faces +z at rotation 0. `rot` counts quarter turns counter-clockwise seen from above.
- A package has its origin at the bottom centre; the middle of its label faces +z.
- In Blender the front faces −Y and Z is up; the exporter converts.
- Money is a whole number of cents. Prices are multiples of 5.
- Game time is seconds since midnight. One tick is **0.1 s of real time** and, at normal pace, 9 s of game time (40 s per hour).
- Ids are lower snake case and never change once saved: `osk_garden_peas`, `wall_shelf`, `halloran`. Things created in play get numbers from one counter in the state.
- Angles of view: eye height 1.62 m, crouched 1.05 m, vertical field of view 58 degrees by default.
- Code: small files, named exports, no default exports, no barrel files, comments only where the reason is not visible. No `any` in shared interfaces.

## 5. Simulation

```ts
interface Sim {
  readonly state: WorldState;                  // read only outside src/sim
  readonly derived: Derived;                   // rebuilt, never saved: walk grid, slot index, sight blockers
  tick(): void;                                // exactly 0.1 s
  do(cmd: Command): CommandResult;             // { ok: true, ... } | { ok: false, reason: ReasonCode }
  drain(): SimEvent[];                         // events since the last call, in order
}
interface SimSystem {
  id: string;
  init?(s: WorldState): void;                  // adds its own branch of the state
  load?(s: WorldState, d: Derived): void;      // after loading a save
  tick?(c: SimContext): void;
  commands?: { [type: string]: (c: SimContext, cmd: any) => CommandResult };
}
```

- Each system owns one branch of `WorldState` and is the only one that writes there; others ask through helper functions it exports or through events.
- Types grow by declaration merging, so that a feature brings its own state, commands and events in its own file:

```ts
// src/sim/systems/orders.ts
declare module '../types' {
  interface WorldState { orders: OrdersState }
  interface CommandMap { 'order.place': { lines: OrderLine[]; express?: boolean } }
  interface EventMap   { 'order.placed': { id: number; cost: number } }
}
```

- Order of a tick: clock, weather, street, arrivals, minds, movement, attention, tills, staff, goods, money, story, statistics. The list is `src/sim/systems/index.ts`, one line per system.
- `rng(stream)` gives every system its own random stream, saved with the state, so that a new feature does not change old days.
- The player is part of the state: once per tick the game sends `player.pose`. Distance rules are checked there (reach 2.6 m) except for bots.
- Speed target: a full day with 150 customers in under 2 s in Node on this machine.

**Main branches of the state:** `clock, rng, money, shop (rooms, furniture, slots, cartons, surfaces, dirt, lamps), range (lines, prices, rules), orders, shoppers, regulars, households, staff, tills, street, weather, rival, story (headlines, chapters, goals, notes), notebook (pairings, recipes, pins), stats, player`.

**Naming.** Commands: `noun.verb` (`slot.pour`, `price.set`, `till.scan`, `door.sign`). Events: `noun.past` (`slot.poured`, `shopper.noticed`, `till.paid`, `lamp.lit`).

### 5.1 Shelves, slots, packing

`src/data/specs/furniture/<group>.json` holds the measurements that model, simulation and pointer share: size, levels (height, depth, width, clearance, side), slots per level, access sides, sight height, storage type. `src/data/specs/packages.json` holds size, stacking and label area of the 26 package shapes.

- A **slot** is one stretch of one level for one product: `furnitureId:level:index`. It stores `product, count, pulled, price tag state, batches`.
- `pack(slotSize, package)` in `src/shared/packing.ts` returns columns, rows, stacking, capacity and the position of every unit, ordered from the front and top. Units occupy positions `pulled` to `pulled + count − 1`. Customers take the first ones, so gaps open at the front; facing up sets `pulled` to 0. Simulation, renderer and hands use the same function.
- Neighbouring slots with the same product count as one display.

### 5.2 People

Shoppers, staff, pedestrians and regulars share one body type in the state: position, heading, speed, gesture (`walk, look, reach, carry, queue, pay, talk, kneel, sweep …` with target and progress). Minds decide, movement executes, the renderer animates what it reads. Paths run on a 0.25 m grid with clearance; people keep to the right, wait, and squeeze past.

### 5.3 Attention

Formula and factors as in `design.md` 2.1, all numbers in one table `src/data/attention.ts`. Sight is tested on the 0.25 m grid against the sight height of furniture and walls at the eye height of the person. Results feed `shopper.noticed` events and the daily `stats.looks` per slot and product, which the opera glasses and the day sheet read.

## 6. Presentation

```ts
interface Ctx { sim; assets; view; audio; ui; input; settings; store; test }
interface Module {
  id: string;
  init?(ctx: Ctx): void | Promise<void>;
  tick?(ctx: Ctx): void;                       // after every simulation tick
  frame?(ctx: Ctx, dt: number, alpha: number): void;   // alpha: position between two ticks
  event?(ctx: Ctx, e: SimEvent): void;
}
```

Modules are listed in `src/modules.ts`, one line each. A module may offer an interface on `ctx` (`ctx.view.goods.flash(slot)`), declared in its own file.

**Main loop.** Real time is collected into ticks; frames interpolate between the last two ticks. First-person movement, hands and pointer run at frame rate. When the page is hidden the game pauses.

**Interaction.** Each frame `game/interact` casts a ray (or uses the free cursor) against simple boxes taken from the state, not against meshes, and finds one `Target`. Actions register for a kind of target and provide prompt, `primary, secondary, use, wheel` with `down, hold, up`. The nearest useful action wins. Highlight and prompt are drawn by one place.

## 7. Rendering

- **One material for the world.** Every solid mesh carries, per vertex: position, normal, detail coordinates in metres, a material number and baked shade (ambient occlusion). A small table (from `src/data/specs/materials.json`, the single source for Blender and shader) turns the number into ink, roughness, metal, coat and grain. Colour variants replace table rows per instance. This keeps the style in one place, makes the three art treatments switchable (`render/look/*`), and lets furniture be drawn in a few batches.
- **Labels** live in a texture array, one layer per product, 512 × 256. Every package shape maps its wrap to that rectangle. Goods are drawn instanced, one draw per shape and level of detail; units on far shelves use the light version.
- **Signs and lettering** come from one atlas; prices are instanced digits.
- **Light:** one sun with a shadow map (furniture, people, building; packages do not cast), an **irradiance volume** for everything else (sky through the real windows, bounce, lamps, with blocking by furniture), computed in a worker when the layout or the hour changes and blended over; an environment capture for gloss; contact shade under and inside furniture. No other real-time lights.
- **People** are skinned meshes on one skeleton with baked clips, look-at and reach on top, fewer bones and updates far away.
- **Quality levels** (low, medium, high) change resolution, shadow size, anti-aliasing and extras, never game rules. Automatic mode watches frame time and changes resolution first.
- **Never** allocate per frame in hot paths; no per-item objects for goods; dispose what is removed.

### 7.1 Packs

A pack is one `.wasm` file (section 8 says why): the 8 bytes of an empty module, then a custom section named `sc` whose content is

```
"SCPK"   u32 version (1)   u32 flags (bit 0: body is raw deflate)   u32 jsonBytes   json   body
```

The body is a row of typed arrays. The JSON says `{ kind, name, blocks: { [name]: { type, n, off, filter? } }, meta }` with `type` one of `f32 u32 u16 i16 u8 i8`, `off` in bytes and a multiple of 4, `filter` optionally `shuffle` (bytes regrouped by position to compress better). `art/kit/pack.py` and `tools/lib/pack.mjs` write packs, `src/render/pack.ts` reads them, one test compares all three.

Kinds: `solids` (furniture, building, props), `goods` (packages and loose goods), `people` (skeleton, parts, clips), `sounds` (encoded clips).

### 7.2 Vertices

All meshes of a pack share the blocks `position, normal, uv, mat, index`; `meta.meshes[name]` gives `lods: [{ v: [first, count], i: [first, count] }]`, `bounds`, `sockets` (named points with a heading) and `moving` (parts with their own pivot, such as a door or a lever).

| Block | Type | Content |
|---|---|---|
| `position` | f32 × 3 | metres |
| `normal` | i16 × 4, normalised | xyz normal, w openness (1 open, 0 fully shaded corner), baked |
| `uv` | f32 × 2 | detail coordinates in metres; on label faces 0 to 1 over the label, u right, v up |
| `mat` | u8 × 4 | material number, colour slot (0 fixed, 1 to 3 chosen per piece), edge (how convex, for wear and highlights), flags (1 label, 2 lamp glass, 4 glass, 8 cloth that sways) |
| `joints`, `weights` | u8 × 4 each | people only, weights normalised |

`src/data/specs/materials.json` lists the materials: number, name, ink, roughness, metal, coat, grain (name of a layer in the detail texture array), grain size and strength. Blender code refers to materials by name.

### 7.3 People

One skeleton for everybody, about 30 joints with Unreal-style names (`pelvis, spine_01 … head, clavicle_l, upperarm_l, lowerarm_l, hand_l, thumb_l, fingers_l, thigh_l, calf_l, foot_l, ball_l`, the same with `_r`). A person is a recipe: body, head, hair, garments, accessories, inks, height, walk style. Parts of all people sit in one batch, joint matrices in one texture. The hands of the player have their own skeleton with full fingers.

### 7.4 Labels

Sheets of 2048 × 2048 with 32 labels of 512 × 256, cut into the layers of the array at load time. `labels/index.json` maps a product to sheet and cell.

## 8. Files the page may use

Tested against the real viewer's own copy in December 2026:

- Served: `html js mjs css json txt csv svg xml wasm png jpg webp avif mp3 ogg wav webm mp4 woff2 woff ttf otf pdf`. **Not served (415): `glb gltf bin ktx2 dat zip gz hdr exr m4a`.**
- Binary data therefore travels in `.wasm` files: a valid, empty WebAssembly module with the data in a custom section named `sc`. `tools/pack` writes them, `src/render/pack.ts` reads them.
- Works: WebAssembly, module workers and blob workers, `eval`, IndexedDB, localStorage (both may still throw), Web Audio after a click, full screen, `requestPointerLock()` **without options** (with `unadjustedMovement` it can fail, so try that first and fall back). Clipboard and pointer lock may be refused: always catch, always have another way.
- Blocked: other hosts, `alert`, `confirm`, `prompt`, `window.open`, downloads started by the page, service workers.
- All paths relative. Music streams through an audio element (a decoded two-minute piece costs 40 MB); short sounds are decoded once from packs.

## 9. Test mode

`?test=1` starts without title and without real time. `window.__sc`:

```ts
interface TestApi {
  ready: Promise<void>;
  newGame(o?: { seed?: number; day?: number; preset?: string }): void;
  load(json: string): void;  save(): string;
  advance(seconds: number, o?: { fps?: number }): Promise<void>;   // simulation and presentation in fixed steps
  live(on: boolean): void;                                         // real time on or off
  do(cmd: Command): CommandResult;  state(): WorldState;  events(): SimEvent[];
  player: { place(x, z, yaw, pitch?); lookAt(x, y, z); aim(): TargetInfo };
  camera(p: { pos; look; fov? } | null): void;                     // free camera for pictures
  look(name: string): void;  hour(h: number): void;  weather(w: string): void;
  perf(): { calls; triangles; textures; textureMB; geometries; programs };
  sounds(): { id; t; gain; from }[];
  errors(): string[];
}
```

- Presets are named situations built through commands or data (`day1`, `slice`, `week2_rush`, `full_shop`, `night`), usable by every test.
- `tools/shot` takes pictures (stage or preset, camera, hour, size), `tools/strip` makes strips of consecutive frames, `tools/day` plays whole days through the API or with real mouse and keyboard only, `tools/bots` runs weeks without graphics and prints money, unlocks and problems, `tools/loudness` measures every sound, `tools/perf` checks budgets.
- Rendering here is done in software: about a quarter of a second per picture at 1280 × 720. Tests must step time, never wait for it, and use small pictures unless a person will look at them.
- **Two render slots.** Everything that draws 3D (browser or Blender with Cycles) starts through `node tools/slot.mjs -- <command>`, which waits for one of two locks kept in the shared `.git` folder, so all worktrees together never draw more than two pictures at once. The tools above do this by themselves.

## 10. Saves

One string per shop: a header (version, day, money, picture) and the compressed state. IndexedDB with localStorage as fallback, three rolling backups per slot, written in the evening, at every open hour and when the page is hidden. `migrations[n]` lifts version n to n + 1. For every published build one golden save stays in `tests/golden/`; a test loads each of them and plays a day. Never change the meaning of a stored field without a migration.

## 11. Checks everybody runs

`npm run check` = types, lint, unit tests, content validation; under a minute. `npm run build` must stay clean. No warnings or errors in the browser console, ever.
