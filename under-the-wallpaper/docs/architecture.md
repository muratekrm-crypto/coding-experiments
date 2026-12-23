# Architecture

How the game is cut so that many people can work on it at once, and so that a script can play it. The sketches show
intent; the real types live in `src/` and win once they exist. Change a shared interface only with the lead's agreement.
Story facts are in `story-bible.md`, behaviour in `design.md`. This file contains spoilers in names and ids.

---

## 1. Principles

1. **The truth is on the processor.** What is on the walls and what has happened are plain data that run and can be tested in
   Node. The graphics card only shows a copy.
2. **State is JSON plus wall bytes.** No class instances, functions, `Map`, `undefined` or cycles in the state. Saving is writing it down.
3. **Commands in, events out.** What a player does to the story is a `Command`; what is worth seeing or hearing is an `Event`.
   Pictures, sound and interface read state and events and never write state.
4. **Content is data.** Another paper, find, note or room beat means more data, not more code.
5. **Features are modules** that register themselves, so that two features rarely touch the same file.
6. **Everything can be driven by a script** (section 14). A feature without a way to test it is not finished.
7. **Time is stepped, chance is seeded.** Same start and same input give the same torn edge, to the byte.
8. **Nothing grows while playing.** No allocation per step in hot paths; whoever makes something on the graphics card frees it.

## 2. Stack

TypeScript (strict), Vite, three.js with `WebGLRenderer` (WebGL 2; WebGPU cannot be tested here), Preact with signals for the
interface, no physics engine (paper has its own solver), Vitest, Playwright with the preinstalled browser (never
`playwright install`). Models, baked light and drawings are made with Python: Blender 5.3 as a module (`import bpy`), numpy, scipy,
scikit-image, shapely, fontTools, soundfile, and Chromium for anything that needs vector drawing or text shaping. Finished files are
committed, so that building the game needs only Node.

## 3. Folders

```
under-the-wallpaper/
  index.html  package.json  vite.config.ts  tsconfig.json
  public/            finished files served as they are: packs/ img/ audio/ fonts/
  src/
    main.ts          reads the address, starts the app
    app/             loop, Ctx, Module, module list, settings, log
    shared/          pure helpers: maths, random, noise (also as GLSL), geometry, pack reader, easing
    data/            specs/*.json (also read by Python), their types, index, checks/
    text/en/*.json   every English sentence, by id
    wall/            pure: the wall's bytes, writers, edges, islands, wetness, codec
    peel/            pure: the paper solver, tear law, falling and lying strips
    story/           pure: state, commands, events, finds, notebook, choices, days, endings
    player/          input, camera, walking, reach, aim
    tools/           one file per tool
    rooms/           one folder per room: beats, special mechanics, set dressing
    render/          engine, picture, light/, wall/, paper/ (strips and litter), solids/, hand/, fx/, outside/
    audio/           engine, voices, places, music
    ui/              Preact: captions, close view, notebook, menus
    save/            codec, places, slots
    test/            the test API behind window.__utw, scenes
  art/               Python: kit/, papers/, writing/, building/, props/<room>/, hand/, light/, outside/, sound/; build.py
  tools/             Node scripts: setup, slot, shot, play, bench, publish check; lib/ is what they share
  tests/             Vitest specs and browser specs, by area; golden/ saves
  docs/
```

## 4. Conventions

- Metres, seconds, radians, kilograms. three.js axes: **x = east, y = up, z = south** (north is −z). Plans use `[x, y]` with y = north, so
  `z = −y`. The floor is at y = 0, ceilings at 3.20.
- **Walls** are looked at from inside their room. `u` runs to the right, `v` up from the floor. The walls of a room follow each other to
  the right (clockwise seen from above), starting at the room's north-west corner.
- Blender: Z up, front faces −Y; the exporter converts.
- Time: one **step is 1/120 s**. Pictures come at whatever rate the display has.
- Headings are compass headings in radians: 0 looks north (−z), π/2 east (+x). Pitch is positive upwards.
- Eye 1.62 m, crouched 1.00, on the trestle 2.20. Vertical field of view 60° by default.
- Ids: rooms `cor chi kit pan sit bat bed sal pap wel`; hangings `h0 … h9`, `news64`, `news55`; walls `chi.n`; finds, things and writings as in
  the bible (`chi.frieze`). An id that has been published is never changed or reused.
- Commands `noun.verb`, events `noun.past`.
- Code: small files, named exports, no default exports, no barrel files, no `any` in shared interfaces, comments only where the reason is
  not visible. File names in lower-case with dashes.

## 5. App

```ts
interface Ctx { story: Story; walls: Walls; do(c: Command): Result; settings; log; root; test; save; /* modules add: */ view?; player?; audio?; ui? }
interface Module {
  id: string;
  needs?: ('view' | 'sound' | 'ui')[];        // left out when the page runs without them
  init?(ctx: Ctx): void | Promise<void>;       // one after the other, in the order of src/app/modules.ts
  reset?(ctx: Ctx): void;                      // another game: after init, new game, load
  event?(ctx: Ctx, e: GameEvent): void;
  step?(ctx: Ctx, dt: number): void;           // 1/120 s: walking, tools, paper, wetness
  frame?(ctx: Ctx, dt: number): void;          // once per picture
  pause?(ctx: Ctx, paused: boolean): void;
}
```

- The loop collects real time into steps, at most 6 per picture; after a longer gap it goes on where it was. Hidden page: paused.
- Mouse movement is read once per picture and spread over its steps.
- An error in one module is logged and does not stop the others. A module offers its interface on `ctx`, declared in its own file.
- Order: input, player, tools, paper, rooms, story-driven things, then light, solids, hand, effects, picture, sound, interface.
- **Address:** `?test=1` test mode, `&scene=<id>` a prepared situation, `?stage=<id>` a review page for one kind of thing (papers, strips, hand,
  props, light, sounds, notebook), `?blind=1` without 3D.

## 6. The flat as data

`src/data/specs/flat.json` is the only place with measurements; the building model, the walls, the light, the player and the notebook's plan all
read it.

```ts
interface Flat { rooms: Room[]; doors: Door[]; windows: Window[] }
interface Room { id; corners: [x, y][];  walls: Wall[]; height }     // corners clockwise from the north-west
interface Wall { id; from: [x, y]; to: [x, y]; openings: { id; kind; u0; u1; v0; v1 }[] }
```

| | x | y | |
|---|---|---|---|
| Corridor | 4.4 – 13.6 | 4.8 – 7.0 | front door north wall x 6.00–6.95 |
| Salon | 0 – 4.2 | 4.8 – 10.0 | bay to the west, 0.9 deep, y 5.9–8.9; door in the corridor's west end, y 5.5–6.4 |
| Sitting room | 0 – 5.5 | 0 – 4.6 | door x 4.55–5.40; folding glass doors to the salon x 0.9–3.5; window west y 1.2–3.4 |
| Kitchen | 5.7 – 8.3 | 0 – 4.6 | door x 5.85–6.65; window east y 0.3–1.4 |
| Pantry | 7.2 – 8.3 | 3.1 – 4.6 | in the kitchen's corner; slot in its east wall at 1.05 m |
| **Paper room** | 8.5 – 11.3 | 1.9 – 4.6 | hidden door x 9.50–10.30, fanlight above it; window south x 9.4–10.4 |
| Light well | 8.5 – 11.3 | −1.2 – 1.7 | |
| Bathroom | 11.5 – 13.6 | 0 – 4.6 | door x 12.30–13.05; window west y 0.3–1.3 |
| Back bedroom | 13.8 – 17.6 | 1.3 – 5.8 | door in the corridor's east end, y 4.95–5.80; window east y 2.6–4.2 |
| Child's room | 13.8 – 17.6 | 6.0 – 10.0 | door in the corridor's east end, y 6.00–6.85; window east y 7.2–8.6 |

Walls between rooms are 0.20 m thick, doors 2.15 m high, fanlights 2.25–2.75, windows 0.85–2.55 unless the file says otherwise.
All doors of the flat except the front door and the bathroom have a glazed fanlight; the hidden one does too.

## 7. Walls

### 7.1 Bytes

Each room has one **band**: its walls unrolled side by side, `u` running on from wall to wall. One texel is **4 mm** (800 rows), four bytes:

| Byte | Name | Meaning |
|---|---|---|
| 0 | `H` | what is left: **24 steps per layer**, 0 is bare plaster. `H = 24·k` means layer *k* is whole and on top |
| 1 | `W` | wetness |
| 2 | `R` | residue on what is exposed: fleece, paste, pulp, powder |
| 3 | `L` | lift: paper that has let go of the wall but still hangs in place (tongue, bubble, loosened edge) |

- Every wall has its own list of layers from the plaster up (at most 10). Taking paper off always lowers `H`; layers never change order. New paper in
  the last act is a band of its own in front.
- Between two levels the value runs over one to three texels. The picture reads those in-between values as the torn slope of the paper, so an edge
  must always be written **anti-aliased**, never as a hard step.
- Bytes are written only through the writers in `src/wall/`: they mark dirty rectangles and keep counts (area per wall, layer and drop) up to date.
- The band is stored whole on the processor and folded into rows of at most 4096 texels on the graphics card; folds lie in room corners. Only
  dirty rectangles are uploaded, straight from the array (`UNPACK_ROW_LENGTH`). Rooms far away sleep: bytes deflated, texture freed.
- The top 12 cm (`v > 3.08`) belong to the white strip and cannot be worked until the last act.

### 7.2 Layers, zones, drops

```ts
interface LayerSpec {                       // src/data/specs/hangings.json, per room, plaster first
  id: 'h6'; material: MaterialId;           // duplex, lining, vinyl, flock, gloss, tile, board, distemper, news …
  zones: { v0; v1; paper: PaperId }[];      // dado, main field, border
  walls?: WallId[];                         // when only some have it; per wall other papers: `papers`
  drop: { width: 0.53; from: number };      // seams; v offset per drop comes from the paper's match
  thread?: boolean;                         // Nuri's red thread along the left edge of each drop
  bond: { dry; wet; toBelow };              // how hard it holds
}
```

`MaterialId` rows (`materials.json`) hold thickness, stiffness, curl, tear strength, how it takes water, whether its rim is white, brown or none, what residue
stays, and which voice it tears with.

### 7.3 Papers

A paper is **printed**, not photographed: a ground colour and up to four **inks**. Its drawing is a **plate**: RGBA, one channel per ink, storing distance to the
ink's edge (0.5 on the edge, ± 4 texels), 1024 × 1024 for one repeat. The shader turns distance into a crisp edge at any nearness.

```ts
interface Paper {
  id: 'kites55'; plate: number; repeat: [0.53, 0.53]; match: 'straight' | 'half' | 'free' | 'panel';
  ground: Colour; faded: Colour;                     // new and after its years in the light
  inks: { colour; faded; rough; metal; relief /* mm */; soft /* 0 crisp … 1 blurred */; dry /* brush or roller gaps */; shift: [mm, mm] }[];
  body: 'pulp' | 'duplex' | 'vinyl' | 'flock' | 'lime' | 'gloss' | 'ceramic' | 'wood'; back: 'plain' | 'mud' | 'fleece' | 'news';
}
```

Ghosts, sun-bleaching, thread, misprint and metal all follow from this without another texture. Papers are Python files in `art/papers/`, built into
`packs/papers-<room>.wasm`; `src/data/papers.json` is the generated index.

### 7.4 On the wall: marks

Everything drawn, stained or scratched on a layer is a **mark**: a quad in wall coordinates tied to one layer, visible only where that layer is on top (the shader reads the same
bytes as the wall). Marks multiply what is under them (`2 × source × destination`), so pencil, felt-tip, soot, ghosts and scratches need no light of their own.
Relief marks (scratches, pinholes, dents) carry a normal and answer to the lamp. Drawn in one instanced call per room from an atlas.
A mark may be a **find**; then it has a *hold*: an outline in which the paper is not let go (section 9).

## 8. Paper in the hand

`src/peel/` is pure and deterministic. One interface, whatever is behind it:

```ts
interface PaperWorld {
  grab(at: WallPoint, hand: Vec3): Grab | null;        // null: nothing loose here
  pull(hand: Vec3, eye: Pose, dt: number): PullState;  // the hand the player wants; answer: the hand that really is
  release(): void;
  step(dt: number): void;                              // hanging, falling, landing, settling
  strips: readonly Strip[];                            // awake ones, for the picture
  drain(): PeelEvent[];
  save(): Bytes; load(b: Bytes): void;
}
interface PullState { hand: Vec3; tension: number; speed: number; width: number; wet: number; layers: [top, bottom]; front: { u; v; angle }; angle: number }
type PeelEvent = { type: 'grabbed' | 'slipped' | 'seam' | 'thread' | 'narrowed' | 'came-off' | 'whole' | 'let-go' | 'landed' | 'gave-up'; … }
```

**What any solver has to do**

- The **front** is the line where paper leaves the wall. It has a left and a right end, a direction and a width, and it advances when the pull is stronger than
  the paste: `F (1 − cos φ) ≥ Γ · w`. `Γ` comes from the bond, wetness and a fixed noise (dry spots, old wounds), so it moves in **slips** of
  0.5 to 4 cm: tension builds, lets go, builds.
- Each side runs inwards by `sin θ = K √(2ΓB)/(G t) · (1 − cos(φ/2)) / sin(φ/2)`; φ is 180° when the strip is folded flat back along the wall in the direction of
  travel, 90° when it is pulled straight off. Grain noise makes the edge fray. An edge that meets a seam at a small angle follows it; at a seam nothing tears.
- The front never enters a hole, another torn area, an opening or a *hold*: its end slides along the border instead. If both sides close, the strip ends in a point.
- As the front moves it writes the wall: `H` down to the bottom layer, slopes at the two sides, residue, wetness kept.
- Free paper does not stretch (≤ 1 %), is stiff along its curl, has weight and air drag, curls with the print inside and the tighter the sharper it was peeled,
  never goes through the wall, the floor or the player's eye, and carries the wall coordinates it came from, so that print, back and holes match.
- **The hand:** at 180° the hand would have to travel two metres for one metre of front. The solver solves this for the player, for example by letting the paper run
  through the fingers and out behind the hand, never by going slack or by jumping.
- **Answer time:** the first movement in the same picture as the pull, at the latest 0.1 s.
- Released while still on the wall it hangs there and can be taken again, also after loading a save.
- Fallen strips land on what lies there (a height grid of 10 cm), settle, and become part of the **litter**: one mesh per room, old layers simplified.
- **Budget:** 1.2 ms per step for everything awake, no allocation.

**The tear in the picture.** Wall and strip use the same noise in wall coordinates, so the missing piece fits its hole.

**End of a layer.** `src/wall/islands.ts` finds pieces smaller than a hand and layers below 7 % and gives them to the solver as falling flakes; pieces with a hold
stay.

## 9. Finds

```ts
interface Find {                 // src/data/finds/<room>.ts
  id; room; kind: 'thing' | 'mark' | 'words' | 'place' | 'sound';
  where: { wall; layer; u; v; w; h; hold?: Outline } | { prop: PropId } | { spot: Vec3 };
  see: { share: 0.7; size: number };          // how much must be free and in view to be noticed
  decide?: ('leave' | 'window' | 'off')[]; take?: boolean;
  tells: ConclusionId[];                       // checked against the bible by a test
}
```

`noticed` puts it into the notebook with its translation. A *hold* can only be opened by the command `find.decide … off`, given in the close view.
A test walks all main conclusions: after the most careless possible play every one of them still has three clues.

## 10. Story

`src/story/` owns one JSON state: day and part of the day, room progress, finds, notebook, repairs, things and their places, choices, notes, ending. Each
file owns one branch and adds its commands and events by declaration merging:

```ts
declare module './types' {
  interface StoryState { finds: Record<FindId, FindState> }
  interface CommandMap { 'find.see': { id: FindId }; 'find.decide': { id: FindId; how: 'leave' | 'window' | 'off' } }
  interface EventMap  { 'find.seen': { id: FindId }; 'find.decided': { … } }
}
```

**Rooms run on beats:** data, not code. `{ id, when: Condition, then: Effect[] }` with conditions such as `stripped('chi','h8',0.93)`, `seen('chi.frieze')`, `done('chi.stencil')`,
and effects such as `light(0.6)`, `question('n-who')`, `unlock('brush')`, `play('bell')`. The light of a room only moves forward, driven by its beats.
Special work (carpet, boards, tiles, steam, glass, stencil, hanging) are modules in `src/rooms/` or `src/tools/` that report progress as commands.

The endings are one pure function `ending(state): EndingId` (table in `design.md` 11), tested with every combination.

## 11. First person

- **Input** maps keys and buttons to actions; everything can be rebound. Pointer lock is asked for with `unadjustedMovement`, then without, then
  given up: the hand follows the free cursor, the view turns near the edges or with the right button held.
- **Aim:** a point on the picture that moves freely inside a zone of about ± 15° before it turns the head; while something is held the zone grows and turning is
  capped. `ctx.player.aim` gives ray, surface point and what is there.
- **One target per picture.** Providers (wall edge, thread, find, prop, door, tool) offer; the nearest with something to do wins. Rays are cast against simple
  shapes from the data, never against meshes.
- **Tools** implement `press / hold / release / cancel / idle / pose`; `pose` says where hand and tool are, the hand module draws them.
- Walking: capsule against wall lines and boxes, trestle and crouch as smooth changes of eye height. Never stuck, never shaken.

## 12. Picture

**Order.** Shadow maps that changed · scene into a half-float target with 4× MSAA · light shafts at half size · bloom · tone curve, grade, grain, faint vignette, dither.
Exposure is authored per room and light, with a slow blend, not automatic.

### 12.1 Light

The flat is lit from few sources, and the **transport** of each is baked without colour, so that a room needs little memory and any colour can be put on
afterwards:

| Map (per room, half float, about 2.5 cm per texel) | r | g | b | a |
|---|---|---|---|---|
| `lightA` | sky, direct | sky, bounced | bulb, direct | bulb, bounced |
| `lightB` | sun bounce, time 1 | time 2 | time 3 | time 4 |

- `E = sky·A.r + tint·(sky·A.g + sun·mix(B)) + bulb·(A.b + tint·A.a) + sun direct + lamp`. **`tint`** is the average colour of what is on the walls now, relative
  to the grey used for baking: the room warms up when orange comes out and cools down at the plaster.
- Baked with Cycles from the building and the standing furniture. Furniture and other fixed things carry the same eight values per vertex. Moving things (paper, hand, carried
  things) read a coarse 3D texture of the same values. Rooms whose light changes for good (shutters, painted glass) have a second set.
- **Sun, direct:** analytic. From the shaded point go back along the sun to the plane of each window; there read a small **window picture** (bars, wavy glass, paint that is
  still on it, etched birds, colour). Its blur grows with the distance, as real sun does. A shadow map adds paper, hand, furniture.
- **Work lamp:** one spot with its own shadow map. **Bulb:** baked, plus soft contact shade under moving things.
- To let baked light show relief, the direction to the nearest window (or bulb) is used to shade normals: torn edges and embossing always read.
- **Shafts and dust:** the same window pictures along the view ray, at half size; motes are instanced and lit the same way.

### 12.2 Wall shader

Reads bytes, applies the shared fibre noise where the slope is steep, finds the top layer, the part of its thickness that is torn (print skin, white core), looks up
drop and paper, draws ink by ink, adds residue, wetness (darker, smoother), lift (raised, soft shadow), relief from all of it, a short shadow towards the main light. At most 12 texture
reads. One draw per room.

### 12.3 Solids

One material for building, furniture and props. Vertices carry position, normal, coordinates in metres, a material number, wear masks (openness, edges, dirt) and
baked light. A material (`materials-solid.json`) is a palette of three colours, a **grain plate** from one texture array (normal x, normal y, height, tone), gloss, metal and how it wears: the same idea as the papers, so
everything looks as if one hand had made it. Batches per room; mouldings and wood have rounded edges in the mesh.

### 12.4 Which rooms are drawn

The room you are in, the corridor, and what can be seen through open doors: a small table in the data, at most three rooms. Rooms load ahead and sleep behind.

## 13. Files, packs, sound, text, saves

- **Hosting** (tested): served are `html js mjs css json txt csv svg xml wasm png jpg webp avif mp3 ogg wav webm mp4 woff2 woff ttf otf pdf`; not served are `glb gltf bin ktx2 dat zip gz hdr exr
  m4a`. Everything relative, no other hosts, no `alert`, `confirm`, `window.open` or downloads; IndexedDB, localStorage, clipboard and pointer lock may throw.
- **Pack:** one `.wasm` file: the 8 bytes of an empty module, then a custom section named `utw`:
  `"UTWP"  u32 version (1)  u32 flags (bit 0: body is raw deflate)  u32 jsonBytes  json  (zeros to a multiple of 4)  body`. The JSON is
  `{ kind, name, blocks: { [name]: { type: 'f32'|'f16'|'u32'|'u16'|'i16'|'u8'|'i8', n, off, filter?: 'shuffle' } }, meta }`. `art/kit/pack.py` writes, `src/shared/pack.ts` reads,
  `tools/lib/pack.mjs` does both; one test compares all three. Kinds: `papers`, `marks`, `solids`, `light`, `hand`, `sounds`.
- **Size:** 60 MB in all, 12 MB until one can play; files over 20 MB are split.
- **Sound:** Web Audio, started by the first click. Buses: work, things, outside, music, all through the room's own reverb, whose damping follows the amount of paper left on the walls. The voice of
  tearing gets `PullState` every step and makes its sound from grains; every slip is heard. Short sounds travel as 16-bit mono in packs, long ones as mp3 streamed through an
  audio element. Every sound has an id, a caption and a loudness target.
- **Text:** `t('find.chi.frieze')` from `src/text/en/*.json`. What is written on walls is art: `src/data/specs/writing.json` holds original, hand, size and place; a test compares it with the
  bible. No sentence in code.
- **Saves:** IndexedDB, then localStorage, then memory. A save is the story state, the bands (difference to the untouched wall, run-length, deflate), strips, litter,
  player and settings of the moment; three places plus one copy per morning. Written after every finished pull, decision and beat, at most every 5 s while working, and
  when the page is hidden. It is written whole before the list names it. `window.claude?.hot` carries the running game over a new build.

## 14. Test mode

`?test=1` starts without title and without real time. `window.__utw`:

```ts
interface TestApi {
  ready: Promise<void>;
  scene(id: string, o?: object): Promise<void>;              // 'wall', 'corridor', 'child-morning', 'child-half', 'sunday' …
  advance(seconds: number, o?: { fps?: number }): Promise<void>;   // steps, and pictures at that rate; fps 0 draws only the last
  live(on: boolean): void;                                   // real time on or off
  do(c: Command): Result;  state(): StoryState;  events(from?: number): GameEvent[];
  room(id: RoomId, o?: { layer?: string; light?: number }): Promise<void>;   // jump there, walls down to that layer
  player: { place(x, y, heading, pitch?); lookAt(x, y, z); aim(): object | null };
  wall: { at(room, u, v): { layer; h; w; r; l }; area(room, wall, layer): number; strip(room, shape, toLayer): void; hash(room): string };
  pull(path: { t; u; v; out }[], o?): Promise<PullLog>;      // a gesture as a hand would make it, through the real tool
  camera(p: { pos; look; fov? } | null): void;
  save(): Promise<string>;  load(s: string): Promise<void>;
  perf(): { calls; triangles; textures; textureMB; geometries; programs; stepMs; frameMs; uploadKB };
  sounds(): { time; id; db; pan }[];  captions(): string[];
  errors(): string[];
}
```

- `tools/shot.mjs` takes pictures (scene or stage, camera, light, size) and with `--strip` sheets of consecutive pictures; it fails if the page complained.
- `tools/play.mjs <script>` plays with real mouse and keyboard events. `tools/bench.mjs` replays recorded gestures and prints numbers.
- Rendering here is done in software, about ¼ s per picture at 1280 × 720. Tests step time, never wait for it, and use small pictures unless a person will look at them. Never quote frame rates
  from this machine; count calls, triangles, megabytes and milliseconds of script.
- **Two render slots.** Whatever draws 3D (browser or Blender with Cycles) starts through `node tools/slot.mjs -- <command>`, which waits for one of two locks kept in the shared `.git`
  folder. Our own tools do it by themselves, a page at its first WebGL context.

## 15. Budgets

Per picture: 220 draw calls with shadows, 450,000 triangles, 1 MB uploaded, 4 ms of script while peeling (8 ms worst). Graphics memory 300 MB: wall bytes 70, papers 90,
light 40, solids 60, the rest 40. All files 60 MB. A save 2 MB. `npm run budgets` checks them in all scenes.

## 16. Checks everybody runs

`npm run check` = types, lint, data checks, unit tests, under a minute. `npm run build`. The check of the task. For anything visible: pictures, looked at. For anything that moves: strips of
consecutive pictures. For anything that sounds: length, peak, loudness and a spectrogram.
