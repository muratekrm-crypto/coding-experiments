# Architecture & module contracts

Fan-made, non-commercial racing game: the **Piston Cup Championship tie-breaker** at the **Los Angeles International
Speedway** from Pixar's *Cars* (2006). All geometry, textures and audio are generated procedurally by code — no assets
from the film are used. Everything runs in the browser (WebGL2 via three.js) and is bundled into one HTML file.

Goals (from the brief): *most realistic that can be done* · a rendering pipeline that *looks like real life* · a physics
model with the feel of **Forza Horizon 5** (grippy, progressive, forgiving, strongly assisted-or-sim) · **every race car
from the movie playable** with faithful looks · the film's final-race track.

---------------------------------------------------------------------------------------------------------------------

## 1. Conventions (everyone must follow these)

* **Units**: SI. metres, kilograms, seconds, radians, newtons. Speeds in m/s (UI converts to mph/kph).
* **World axes** (three.js): `+x` east, `+y` up, `+z` south. Right-handed.
* **Heading** `psi`: forward vector = `(sin psi, 0, cos psi)`; left vector = `(cos psi, 0, -sin psi)`. **Positive psi = LEFT turn**
  (counter-clockwise seen from above). The race runs counter-clockwise (left turns), like NASCAR ovals.
* **Body / mesh frame of a car**: `+Z` forward, `+X` **left**, `+Y` up (right-handed). Origin on the ground plane under the
  middle of the wheelbase. Wheel index: `0` front-left `(+x,+z)`, `1` front-right `(-x,+z)`, `2` rear-left `(+x,-z)`, `3` rear-right `(-x,-z)`.
* **Quaternions** are `[x, y, z, w]` (three.js order).
* **Track coordinates**: `s` = metres along the centre-line (0 at the start/finish line, wraps at `track.length`),
  `e` = signed horizontal lateral offset from the centre-line, **+e = LEFT = towards the infield**, −e = towards the outer wall.
  Racing surface is `e ∈ [-E, +E]` with `E` ≈ 11.5–13.5 m, banked so the **inner (infield) edge is lowest (y = 0)** and the surface
  rises toward the outer wall (up to ~7.6 m at the 17° turns). Then a flat **apron** (`A` = 9 m), then flat infield / pit road at y = 0.
* All shared data lives in `src/data/*` (`racers.js`, `dims.js`, `lais.js`).
* **No allocations in per-frame / per-physics-step paths** (reuse objects / typed arrays).

## 2. Repository layout & ownership

```
src/
  data/racers.js      roster (36 Piston Cup cars + Doc Hudson): numbers, sponsors, liveries, perf multipliers, AI traits
  data/dims.js        per-archetype physical+visual dimensions (CONTRACT between sim and cars)
  data/lais.js        track spec
  sim/                pure JS, no DOM/three — runs in Node for tests
    track.js          analytic track: ground(), project(), walls, pit road, grid   (done, shared)
    vehicle.js tire.js drivetrain.js aero.js specs.js collision.js world.js driver.js     <- PHYSICS
    ai.js race.js                                                                         <- game layer
  cars/               procedural car models, liveries, wheels, faces                       <- CARS
  world/              track surface/trackside (world/track/*) and stadium/scenery (world/stadium/*)  <- TRACKSIDE / STADIUM
  audio/              procedural WebAudio                                                  <- AUDIO
  render/             stage.js (baseline), full post pipeline, probes, effects             <- game layer
  ui/ main.js         menus, HUD, game loop                                                <- game layer
  dev/                one small test page per module (built with tools/build.mjs)
tools/                build.mjs (esbuild → single HTML), shot.mjs (headless screenshots), trackplot.mjs
```

Each module owner edits **only** the files listed for them (plus their own `src/dev/<module>*.js` page and `.scratch/<module>/`).

## 3. Contracts

### 3.1 Track (`src/sim/track.js`, finished)
```js
import { getTrack, SURF } from './sim/track.js';
const t = getTrack();          // singleton, length 4217.9 m, ds = 1 m
t.length;  t.pit;  t.bounds;   // pit = { entryS, wallStartS, wallEndS, exitS, wallGap, wallThickness, laneWidth, stallDepth, stallStartOffset, laneStartOffset, stalls[], speedLimit }
t.sampleAt(s, out)             // {s,x,z,psi,kappa,bank,dbank,E,A}
t.pointAt(s, e, out)           // world {x,y,z} on the surface (heights follow banking/apron)
t.heightAt(s, e)  t.dirAt(s,out)  t.curvatureAt(s, e)  t.wrap(s)
t.project(x, z, hintS, out)    // -> {s, e, c}; pass previous s as hint for O(1)
t.ground(x, z, hintS, out)     // -> {y, nx,ny,nz, surface (SURF.ASPHALT|APRON|GRASS|PIT|OUT), mu (grip multiplier), s, e, E, A, bank}
t.collideWalls(x, z, r, hintS, out)   // sphere vs outer wall + pit wall -> {hit, nx, nz (horizontal, pointing into the track), depth, wall:'outer'|'pit'}
t.hasPitWall(s)  t.pitLaneE(s)  t.stall(k, out)  t.gridSlot(i, rowGap, laneE, out)
```
Walls are vertical, `wallHeight` = 1.15 m on top of the surface edge at `e = -E` (outer) and at `e = E + A + wallGap` (pit wall, only for `pit.wallStartS ≤ s ≤ pit.wallEndS`).
A 5 m catch fence stands on top of the outer wall.

### 3.2 Physics (`src/sim/*`)
```js
import { Vehicle } from './sim/vehicle.js';
import { makeVehicleSpec } from './sim/specs.js';        // (racer) -> spec (uses data/dims.js + racer.perf multipliers)
import { PhysicsWorld } from './sim/world.js';

const world = new PhysicsWorld(track);
const v = new Vehicle(makeVehicleSpec(racer), track, { id });     // assists: v.assists = { abs, tcs, stm, steerAssist, autoGear }
v.place({ s, e, speed })        // put on the track facing along it, at rest ride height, moving `speed` m/s
world.add(v);
v.controls = { throttle:0..1, brake:0..1, steer:-1..1 (+ = LEFT), handbrake:0..1, gearUp:false, gearDown:false, pitLimiter:false };
world.step(dt);                 // fixed dt (1/240 recommended); handles aero interaction (drafting), collisions, walls
```
`Vehicle` read-only state used by renderer / audio / HUD / AI (all in world frame unless noted):
`pos[3]` CoM · `quat[4]` · `vel[3]` · `angVel[3]` · `speed` (m/s along heading, signed) · `speedKph/mph` getters · `rpm` · `gear` (−1 R, 0 N, 1…) ·
`throttle, brake, steerAngle` (applied) · `s, e` (track coords of the CoM) · `onGround` · `surface` · `lateralG, longG, verticalG` ·
`wheels[4] = { pos[3] (hub, world), steer, spin (accumulated rad, + = rolling forward), comp (suspension compression m, + = wheel moves up), load (N), slipRatio, slipAngle, slip (0..1 combined, 0 = gripping, 1 = fully sliding), temp (°C), wear (0..1), surface, skid (0..1 smoke/marks intensity) }` ·
`draft` (0..1 wake strength we are in) · `damage { front, rear, left, right, engine (0..1) }` · `dents[]` (see 3.3) · `abs/tcs/stm` active flags ·
`getBodyPose(outPos, outQuat)` → pose of the **mesh frame** (ground-level, mid-wheelbase) for rendering ·
`events` array drained by the game each frame: `{type:'impact'|'wall'|'scrape', other, speed, point:[x,y,z], normal:[x,y,z]}` ·
`snapshot() / restore(snap)` (for rewind).

### 3.3 Car models (`src/cars/index.js`)
```js
import { createCarView, preloadCars } from './cars/index.js';
await preloadCars((frac, msg) => {...});          // optional: shared geometry/textures
const view = createCarView(racer, { quality: 'high'|'medium'|'low', shadows: true });
scene.add(view.root);                              // root origin = mesh frame (ground, mid-wheelbase), +Z fwd, +X left
view.setPose(pos[3], quat[4]);                     // mesh-frame pose in the world
view.setWheels([{ steer, spin, comp }, ...4]);     // steer: rad about +Y (+ = left), spin: accumulated rad, comp: m (+ = wheel up)
view.setLights({ brake: 0..1, head: bool, reverse: bool });
view.setDamage(dents);                             // [{x,y,z, nx,ny,nz, radius, depth}] mesh-frame dents (max 8) -> vertex displacement
view.setFace({ lookX, lookY, blink: 0..1, mood: 'neutral'|'happy'|'angry'|'scared' });   // windshield eyes + mouth
view.updateLOD(camera);  view.dispose();
```
Every racer in `data/racers.js` (37) must render with its own livery (colours, pattern, sponsor logo, number), eyes on the windshield and a mouth on the front bumper, as in the film.

### 3.4 World (`src/world/index.js`)
```js
import { createWorld } from './world/index.js';
const world = createWorld({ stage, track, quality, timeOfDay });
world.update(dt, cameraPosition);     // animate crowd, flags, blimps, etc.; LOD by distance
world.addSkid(s, e, intensity, wheelSide)   // rubber marks / skid decals (optional, TRACKSIDE)
world.setTimeOfDay('afternoon'|'noon'|'golden'|'night');
world.dispose();
```

### 3.5 Audio (`src/audio/index.js`)
```js
const audio = new GameAudio();  await audio.start();          // call from a user gesture
audio.update({ dt, listener: {pos, quat}, player: vehicle, cars: [vehicle...], master: 0..1 });
audio.event({type:'impact'|'wall'|'gear'|'flag'|'pit', ...}); audio.setMaster(v); audio.stop();
```

## 4. Quality bars & budgets

* **Look**: modern PBR, physically-based lighting (sun + sky IBL), soft shadows, believable materials and scale, no flat-shaded "prototype" look.
  Details sell it: panel gaps, rubber on the track, tyre sidewall text, fence moiré avoided, grandstands full of colourful spectator cars.
* **Performance targets** (mid-range desktop GPU, 1080p, 60 fps): ≤ 2.5 M visible triangles, ≤ 1200 draw calls, ≤ 400 MB texture memory.
  Cars: LOD0 ≤ 60 k tris, LOD1 ≤ 15 k, LOD2 ≤ 3 k; ≤ 14 draw calls per car at LOD0. Use InstancedMesh for crowds, trees, fence posts, lights.
  Quality presets must scale (shadow size, crowd density, probe res, resolution scale).
* **Physics**: ≤ 0.05 ms per car per 1/240 s step in Node on this machine (36 cars at 240 Hz must leave most of the frame to rendering).
* No external network assets. Single-file bundle must stay < 25 MB.

## 5. Dev workflow

```
node tools/build.mjs --entry src/dev/<page>.js --out .scratch/<module>/index.html --dev --title "<module>"
node tools/shot.mjs .scratch/<module>/index.html .scratch/<module>/a.png --w 1280 --h 720 [--query "k=v"] [--eval "js"]
```
The sandbox has **4 CPU cores shared by several agents** and software GL (SwiftShader): keep screenshots ≤ 1280×720, render few frames,
run one headless Chromium at a time. Dev pages must set `window.__ready = true` after the first frame and render on demand
(`preserveDrawingBuffer` via `shot: true` in `createStage`). Do not run git. Do not touch files you do not own.
