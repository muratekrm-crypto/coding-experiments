# Architecture

The contracts every task builds on. Only the lead changes this file; a task that needs a change says so in its report. Details of the simulation live in `docs/sim.md`, details of the look in `docs/style.md`.

## 1. Shape of the thing

```
commands ─▶ Game (src/sim, pure, JSON state) ─▶ events + signals ─▶ world (three.js), audio, ui
   ▲                                                                       │
   └──────────────── hands / input / test API / bots ──────────────────────┘
```

- **One truth.** `GameState` is plain JSON. Everything on screen and in the speakers is derived from it.
- **One door.** State changes only through `game.dispatch(command)` and `game.tick(dt)`. Hands, bots, Zeyno, the rival, the test API and the epilogue all use the same commands. That is what makes the apprentice possible.
- **Events out.** `game.drain()` returns what happened since last time (`bolt.cracked`, `part.off`, `patch.failed`, `line.said` …). Views react to events and read state; they never write it.

## 2. Folders and who may import what

```
src/sim/       pure rules. No DOM, no three, no Math.random, no Date, no audio. Runs in Node.
src/content/   data: car specs, people, lines, schedule, scores. Same purity.
src/story/     scenes and the director: who does what next, and why. Same purity, imports sim and content.
src/audio/dsp/ pure sample-generating code. Runs in Node and in the AudioWorklet.
src/audio/     Web Audio graph, mixer, triggers
src/world/     three.js: render/ camera/ set/ car/ people/ fx/ drive/ weather/
src/hands/     first-person hands, grips, verbs, tools
src/ui/        paper interface (DOM/SVG/canvas)
src/input/     bindings, mouse look, free cursor
src/app/       boot, main loop, screens, save slots, settings
src/test/      window.__gan
assets-src/    Python (Blender as a module, numpy): the source of every model and texture
public/assets/ generated packs and textures, committed, so a build never needs Blender
tools/         screenshots, scripted play, audio renders, balance, budgets, worktrees
tests/         node --test, TypeScript run directly by Node
```

`tests/boundaries.test.ts` fails when `sim`, `content` or `audio/dsp` import anything outside themselves (content may import sim types), use `Math.random`, `Date`, `performance`, or DOM names.

**TypeScript:** strict, erasable syntax only (no enums, namespaces or parameter properties), `.ts` extensions in imports, so Node runs it without a build. **Dependencies at run time:** three, nothing else.

## 3. Simulation

```ts
interface GameState { v: number; seed: number; rng: Record<string, number>; clock: Clock; money: number;
  cars: Record<CarId, CarState>; people: Record<PersonId, PersonState>;
  shop: ShopState; jobs: Job[]; zeyno: ZeynoState; story: StoryState; stats: Stats }

interface CarState { id; model; owner; colour; plate; odo;
  parts: Record<SlotId, PartState>;          // kind, grade, wear, damage, adjust, dirt, fitted, patch?
  bolts: Record<BoltId, BoltState>;          // turn 0..1.4, stripped, missing
  fluids: { coolant; oil; fuel; brake };     // level, age, contamination
  heat: { engine; rad; exhaust; soak; ambient }; // plus derived per-slot temperatures
  battery: { charge; health };
  grime: Record<RegionId, { oil; dust; soot; crust; wet }>;
  strangers: Stranger[];                     // objects inside the car, with where
  log: LogLine[];                            // who did what, when, what they said about it
  live: LiveState }                          // the running machine, so a save in mid-run goes on exactly
```

The real types are in `src/sim/car/types.ts`; how it all works and how to add to it: [`sim.md`](sim.md).

- **`CarSpec`** (content) describes a model: slots, what each slot is made of, bolts, what blocks what, where a slot sits in the metal network (section 3.1), how hot, wet, shaken or pressurised it gets, and which engine family it uses.
- **`CarRun`** is the live machine for the car being worked on or driven: 120 Hz fixed step, cheap, rebuilt from `CarState` at any time.
- **`ageCar(state, content, days, driver, weather)`** lives the days between visits with the *same* physics at representative operating points, spends patch life and wear, and returns incidents. It decides nothing at random that physics can decide.
- **Randomness:** one seeded stream per purpose, kept in `state.rng`, and dice of its own for every car (`live.dice`), so adding a roll in one place never changes another.

### 3.1 Signals: what the machine gives off

```ts
interface Signals {
  rpm; crank;                    // crank in turns, 0..2 (four-stroke cycle)
  cyl: { push: number }[];       // 0 = dead, 1 = healthy, per cylinder, per cycle
  throttle; load; speed; gear; clutch;
  noises: Noise[];
  smoke: { white; blue; black; steam: { slot; amount }[] };
  shake: { amp; uneven };        // tea, mirrors, bonnet, steering wheel
  needles: { temp; charge; oil; fuel; speed }; lamps: { charge; oil; hand };
  slotTemp(slot); slotWet(slot);
  engine; belt; wheels; sparks; smells }   // more for the voice of the engine and the picture, see signals.ts

interface Noise { id; kind: NoiseKind; at: NodeId;          // twelve kinds, design/faults.md
  sync: 'crank'|'cam'|'belt'|'wheel'|'prop'|'free'|'event';
  phase; rate; loud; bright; rough }
```

**The metal network.** Each car has about 24 nodes (rocker cover, head, block, sump, alternator, pump, gearbox, four hubs, floor, bonnet …). `reach[a][b]` says how much of a noise at `a` is heard at `b`. Ears in the air hear the radiating nodes; the rod hears one node. The Scribbler draws the sum at the needle against crank marks. Paper sounds pop at radiating nodes. So ears, needle and eyes always agree.

### 3.2 Tests and text

Every way of testing is a pure function `observe(run, test) → Observation` (typed, physical, no names of faults). `describe(observation) → string` turns it into what a player would perceive. The game shows the observation; bots and blind reviewers read the text; `tests/fairness` compares observations of every pair of causes.

### 3.3 Policies

`interface Mechanic { next(view: ShopView): Command }`. The three balance bots, Doktor Cengiz, Zeyno's chores, Zeyno's morning and the epilogue are all `Mechanic`s with different numbers. Zeyno's numbers are measured from the player.

## 4. Assets

- Models are built by Python scripts with Blender as a library (`assets-src/lib`). `python assets-src/build.py <name>` writes a pack, `python assets-src/preview.py <name>` shows it. Manual: [`assets.md`](assets.md).
- **Pack:** one file per group, extension `.wasm`: a valid empty WebAssembly module with a custom section `gan` that holds gzip'd data: a JSON header and typed buffers. Reason: the publishing platform serves only a fixed list of file types.
- **Mesh naming is the contract** between models, simulation and hands: `slot:<SlotId>`, `bolt:<BoltId>`, `dock:<DockId>` (camera and target), `node:<NodeId>` (where sound comes out), `grip:<SlotId>` (how a hand holds it), `patch:<SlotId>` (tube axis, hole or two anchor points), `door:<id>` (hinge), `is:<state>:<SlotId>` (new, worn or broken), `glow:<id>` and `lamp:<id>` (what shines), `wear:<id>` (what only some have on), `take:<id>` and `sit:<id>` (in rooms). A model comes new, unlit and undressed.
- Units are metres, Y up, car nose towards −Z, origin on the ground between the axles.
- **Vertex layout:** position, normal, `uv` (detail, metric box projection), `uv1` (unique, for baked light or grime), `mat` (u8×4: material layer, palette colour, shine offset, flags), `mask` (u8×4: occlusion, bare edge, dirt pocket, free).

## 5. Rendering

- three.js on WebGL 2. One **set material** draws nearly everything: a texture array of about 32 craft materials (normal, roughness, height) tinted from one palette texture, so a whole room can be a few draw calls. Separate small materials only for glass, liquid, smoke, decals and light shafts.
- **Light:** the still set has baked light *components* (sky through the door, sun bounce, tubes, stove, street lamps), mixed live by time and weather. Moving things use baked probes from the same components. The sun and the hand lamp are real-time with shadows. Small reflection cubes per place.
- **Steps:** people, animals and smoke update their pose 12 times a second; hands, tools, parts and vehicles every frame.
- **Quality:** low / medium / high. Automatic takes away pixels first and then goes down a quality by itself (`docs/rendering.md`, "Keeping pace"). Budgets in design section 15, checked by `tools/budget.mjs`.

## 6. Sound

`src/audio/dsp` has the voices: `engine`, `noise` (twelve kinds), `hit` (struck objects as decaying modes), `rub`, `liquid`, `air`, `mumble` (voices, impressions), `strings`/`drums` (music). Each is a class with `set(params)` and `render(out, n)`. In the browser they run in one AudioWorklet loaded from a blob; in Node they write WAV files for spectrum checks. Buses: engine, hands, street, voices, music, interface. The rod is a filter and a mix change on the buses.

## 7. Input

`Action`s (`act`, `lean`, `walk.*`, `tool.next`, `book`, `putdown`, `pause` …) are bound in one table, rebindable, saved. Two pointer modes: **look** (pointer lock, or drag when it's refused) and **hand** (free cursor while leaning in). Gestures (`pull`, `sweep`, `wrap`, `rub`, `turn`) are recognised in one place from pointer motion.

## 8. Saving

`GameState` plus a small view state (where you stand, what you hold) as JSON in IndexedDB, falling back to localStorage, falling back to memory with a notice. Three slots and an autosave after every finished action. A version number and migrations. A save can be exported as text.

## 9. Test mode

`?test=1` exposes `window.__gan`:

```ts
ready: Promise<void>; state(): GameState; send(c: Command): GameEvent[];
fast(seconds): void;                  // simulate without drawing
cam(name | {p, t, fov}): void;        // named marks or free
light(state): void; quality(q): void; freeze(on): void;
look(): { calls, tris, textures, texMB };   // renderer counters
text(): string;                       // what a player perceives right now, in words
hit(name): {x, y} | null;             // screen position of a named thing, for real mouse input
step(dt, n?): void; draw(): void;     // advance by hand (the loop starts in manual mode); draw once
real(): void; time(): number; waiting(): string[];
```

The manual is [`testing.md`](testing.md).

`tools/shot.mjs` takes stills, strips and contact sheets; `tools/play.mjs` runs scripts with real mouse and keyboard events. A lock allows two rendering processes at a time on the machine. Any console error fails the run.

## 10. Publishing

Vite builds to `dist/` with relative paths only. The build is one HTML file, JS, `assets/*.wasm`, webp and woff2. No network access at run time beyond its own files. `?` parameters are optional. For Steam, `dist/` drops into any desktop web wrapper.

Platform facts (private artifact): files are served from their own folder; `alert`, downloads, new windows and external requests are blocked; pointer lock may be refused; storage may throw. Served types include html, js, css, json, svg, png, jpg, webp, wasm, woff2, mp3, wav. Not served: glb, bin, zip, ktx2, hdr.
