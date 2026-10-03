# Piston Cup: The Final Race — Architecture & Module Contracts

Fan-made, non-commercial browser racing game recreating the **Piston Cup tie-breaker race at Los Angeles
International Speedway** from Pixar's *Cars* (2006). Every asset (geometry, textures, liveries, sound) is
**generated procedurally in code**: no ripped movie assets, no external downloads at runtime.

This file is the single source of truth for module boundaries. If you implement a module, implement
EXACTLY the exported API below (you may add more). If you consume a module, use ONLY the API below.

## Tech stack
- three.js 0.186 (WebGL2 `WebGLRenderer` + `three/addons/...` postprocessing), plain modern JavaScript ES modules
  (no TypeScript), bundled by esbuild into ONE self-contained `dist/index.html` (opens from file://).
- `npm run build` → `dist/index.html`; `npm run dev` → watch + serve on http://localhost:5173;
  `npm test` → node:test unit tests in `tests/unit/*.test.mjs` (pure modules only: track, physics, ai, race);
  `node tools/shoot.mjs --query "..." --out qa/screens/x.png` → headless Chromium screenshot + JSON report.
- Pure-simulation modules (`src/core`, `src/data`, `src/track`, `src/physics`, `src/ai`, `src/race`) MUST NOT touch
  the DOM/WebGL so they run in Node tests. They may import `three` math classes (Vector3, Quaternion, Matrix3/4...).
- Use `createRng(seed)` from `src/core/rng.js` for anything that affects the simulation. No `Math.random` in sim.

## Units & frames (see `src/core/constants.js`)
- SI units. World: +Y up. Car local frame: **forward = −Z, right = +X, up = +Y** (`CAR_FORWARD/CAR_RIGHT/CAR_UP`).
  Car meshes are modeled with the nose pointing to −Z, origin at the center of the wheelbase on the ground plane
  (y = 0 at the bottom of the tires at static ride height).
- Cars race **counter-clockwise seen from above** (all left turns) in the direction of increasing arc length `s`.
- Track coordinates `(s, d)`: `s ∈ [0, track.length)` arc length along the centerline of the racing surface,
  `d` lateral offset, **d > 0 = right of travel = toward the outside wall**, d < 0 = toward the infield.
- Fixed physics substep `PHYSICS_DT = 1/240 s`; controllers (AI + player input) run at 120 Hz.

## Directory map & owners
```
src/main.js                 bootstrap: create GraphicsEngine, UI, Game; expose window.__game        [integration]
src/game/Game.js            app state machine: boot → menu → garage → loading → race → results      [integration]
src/game/RaceSession.js     owns one race: track, world, vehicles, AI, director, views, fixed loop   [integration]
src/game/DebugApi.js        window.__game test/automation API (see below)                            [integration]
src/core/*                  constants, rng, events (Emitter), settings (load/save)                   [scaffold — done]
src/core/input.js           keyboard + gamepad + touch → normalized controls                         [ui]
src/data/roster.js          ROSTER: every Piston Cup car in the final race                            [car-core]
src/track/TrackModel.js     generic spline track model: frames, projection, surface, walls, pit lane  [track]
src/track/lais.js           createLAIS(): Los Angeles International Speedway definition                [track]
src/physics/*               tire, suspension, drivetrain, aero/draft, vehicle, collisions, world      [physics]
src/ai/*                    racing line + speed profile, AI driver, pit strategy                      [ai]
src/race/*                  race director: grid, pace laps, flags, cautions, scoring, pits, results    [race]
src/render/GraphicsEngine.js renderer, scene, sky, sun/shadows, env map, post-processing, quality      [render-core]
src/render/CameraRig.js     chase / hood / bumper / cockpit / TV / helicopter / orbit cameras          [render-core]
src/render/Effects.js       tire smoke, sparks, skid marks, debris, confetti                          [render-core]
src/render/car/*            procedural car bodies, livery painter, wheels, windshield eyes, CarView   [car-core + hero-cars]
src/render/env/*            track surface meshes, walls, stands, crowd, infield, skyline, blimp...    [environment]
src/ui/*                    menus, garage/car select, race setup, settings, HUD, pause, results       [ui]
src/audio/*                 WebAudio procedural engines, tires, wind, impacts, crowd, announcer       [audio]
src/styles.css              imported by main.js                                                      [ui]
```

---------------------------------------------------------------------------------------------------------
## 1. Track — `src/track/TrackModel.js`, `src/track/lais.js`  (pure, no DOM)

```js
import { createLAIS } from './track/lais.js';
const track = createLAIS();            // TrackModel
track.name                             // 'Los Angeles International Speedway'
track.length                           // m, centerline length
track.startFinishS                     // s of the start/finish line
track.getFrame(s, out?) → {            // all Vector3, world space; s wraps modulo length
  pos,        // centerline point ON the road surface
  tangent,    // unit, direction of travel
  right,      // unit, points to +d (toward the outside wall), lies IN the banked surface
  normal,     // unit surface normal (banking included) = right × tangent ... must point up-ish (+Y)
  bank,       // rad, banking angle at s (positive = outside edge higher)
  curvature,  // 1/m, signed (+ = left turn)
  widthLeft,  // m, from centerline to the inside (d<0) edge of the racing surface (before apron)
  widthRight, // m, from centerline to the outside wall face
}
track.pointAt(s, d, out?) → Vector3    // world point on the surface at (s, d)
track.project(x, y, z, hintS?) → {     // fast (use hintS = last result's s); nearest centerline param
  s, d, height,                        // height = surface y at that (x, z)
  normal,                              // Vector3 surface normal there
  surface,                             // 'track' | 'apron' | 'pit' | 'grass' | 'wall'
  friction,                            // multiplier for tire grip: track 1.0, apron 0.95, pit 0.95, grass 0.45
  rolling,                             // rolling-resistance multiplier (grass ≫ asphalt)
}
track.surfaceAt(x, z, hintS?) → same shape as project() (alias kept for physics readability)
track.wallContact(x, y, z, radius, hintS?) → null | { normal: Vector3 (points back toward the track),
                                          depth: m, wall: 'outer' | 'inner' | 'pit' }
track.pit = {
  entryS, exitS,                       // where pit lane splits from / merges into the track
  laneD,                               // lateral offset of the pit-lane center (negative = infield side)
  speedLimit,                          // m/s (≈ 55 mph)
  boxes: [{ s, d }],                   // one per car, in order along pit road
  roadS: [startS, endS],               // speed-limited section
  isInPitLane(s, d) → boolean,
}
track.grid(n) → [{ s, d }]             // 2-wide starting grid behind the start line, P1 first (inside lane = pole)
track.sectors → [s1, s2]               // sector split points for timing
track.features                         // render hints: { grandstands:[{s0,s1,side,rows,height}], tunnels, flagStandS,
                                       //   pylonPos, victoryLane, infieldObjects, ... } — free-form, documented in lais.js
track.samples                          // Float32Array/arrays of the 1 m sampled centerline (for minimap, AI, rendering)
```
Required behaviour: height continuous across the whole infield/apron/track/outside area; banking per the
research (`docs/research/track-lais.md`). Racing surface continues to the outside SAFER wall; inside there is
an apron, then grass infield with pit lane on the front-stretch infield side.

## 2. Physics — `src/physics/*`  (pure, no DOM)

```js
import { Vehicle } from './physics/Vehicle.js';
import { PhysicsWorld } from './physics/PhysicsWorld.js';
import { STOCK_CAR } from './physics/carSpecs.js';        // baseline 2006-era Cup car parameters

const world = new PhysicsWorld(track, { seed });
const car = new Vehicle(spec /* STOCK_CAR merged with roster entry .physics */, { id });
world.add(car);
car.placeOnTrack(track, s, d, speed = 0);                   // pose on surface, wheels settled
car.controls = { throttle: 0..1, brake: 0..1, steer: -1..1 /* −1 = full LEFT */, handbrake: 0..1,
                 shiftUp: false, shiftDown: false /* edge-triggered, physics clears them */,
                 pitLimiter: false };
car.assists = { abs: true, tcs: true, stability: false, autoShift: true, steering: 'assisted' };
world.substep(PHYSICS_DT);   // one fixed step for all cars (+ car–car & car–wall collisions, drafting)
world.step(frameDt);         // convenience: accumulator + substeps; returns number of substeps run
```
Vehicle readouts (updated every substep; render/audio/HUD/AI read these, never write):
```
car.position (Vector3, chassis origin per car local frame), car.quaternion, car.velocity (world m/s),
car.angularVelocity, car.speed (m/s, signed forward), car.speedKmh(), car.localVelocity,
car.prevPosition / car.prevQuaternion (state at the previous substep → render interpolation),
car.rpm, car.gear (-1 R, 0 N, 1..4), car.throttleOut, car.brakeOut (after assists), car.absActive, car.tcsActive,
car.engineLoad (0..1), car.fuel (liters), car.track = { s, d, lap?, surface } (updated by world each substep),
car.wheels[0..3]  // 0 FL, 1 FR, 2 RL, 3 RR — { localPos (Vector3, hub at rest), steer (rad), spin (rad,
                  //   cumulative, for rendering), spinRate (rad/s), compression (m, + = compressed), radius,
                  //   contact (bool), contactPoint (Vector3), surface, load (N), slipRatio, slipAngle (rad),
                  //   skid (0..1 visual/audio intensity), temp (°C), wear (0..1), brakeTemp (°C) }
car.damage = { front, rear, left, right, engine, suspension: [4] }  // 0..1
car.aero = { draftFactor (0..1 benefit from car ahead), dirtyAir }
car.events  // Emitter: 'collision' {point, normal, impulse, other|null, kind:'car'|'wall'},
            //          'scrape' {point, intensity} (body touching ground/wall), 'shift' {gear}, 'backfire'
car.reset(track, s, d)  // recovery after crash (re-place on track, zero velocity)
```
Realism targets (tests must assert): 0–60 mph ≈ 3.5–4.5 s; top speed on LAIS straights ≈ 195–205 mph;
qualifying-style lap ≈ research target ±3 %; peak lateral grip ≈ 1.5–1.8 g (+ banking); stable at standstill
(no jitter/creep); drafting: car ~1 car-length behind gains 4–8 mph top speed; no NaNs over a 200-lap sim.
Model: 6-DOF rigid body, 4 raycast/contact-patch wheels on `track.project`, Pacejka Magic Formula tires with
combined slip (friction ellipse), load sensitivity, relaxation length, temperature & wear; springs/dampers/
anti-roll bars with real weight transfer; V8 torque curve, 4-speed gearbox + clutch, locked rear (spool) or
LSD; brakes w/ bias; aero drag + downforce + drafting/dirty air from cars ahead; car–car OBB collisions with
friction + restitution; car–wall collisions; chassis–ground contact for rollovers.

## 3. AI — `src/ai/*`  (pure)
```js
import { buildRacingLine } from './ai/RacingLine.js';
const line = buildRacingLine(track, STOCK_CAR);  // { d: Float32Array per meter, speed: Float32Array per meter (m/s) }
import { AIDriver } from './ai/AIDriver.js';
const ai = new AIDriver(car, track, line, { skill, aggression, consistency, rng, personality });
ai.update(dt, ctx);  // 120 Hz. ctx = { cars: [Vehicle], flag: 'green'|'yellow'|'white'|'checkered'|'pace',
                     //   paceCarS, ownPosition, pitRequest: bool, laneRequest?: 'inside'|'outside' }
                     // Writes car.controls only.
ai.wantsPit → boolean    (fuel/tire strategy)
```
Behaviour: follows line with lateral offset to pass; drafts in packs; avoids side contact; 2-wide racing;
yellow-flag: slows and holds position behind pace car; personalities (Chick Hicks = aggressive bump-drafter,
The King = smooth veteran, McQueen = fast but risky).

## 4. Race — `src/race/*`  (pure)
```js
import { RaceDirector } from './race/RaceDirector.js';
const race = new RaceDirector({ track, world, entries: [{ id, rosterEntry, car, controller: 'player'|'ai', ai? }],
                                laps, cautions: true, rng, startMode: 'rolling' });
race.update(dt);   // 120 Hz, after physics
race.phase        // 'pre' | 'pace' | 'green' | 'caution' | 'finished'
race.flag         // 'none'|'green'|'yellow'|'white'|'checkered'
race.standings    // [{ id, position, lap, lapProgress, totalDistance, gapToLeader (s), interval (s), lastLap,
                  //    bestLap, pitStops, inPit, finished, dnf, finishTime }]
race.leaderLap, race.totalLaps, race.elapsed, race.paceCar (Vehicle or null)
race.events       // Emitter: 'phase', 'flag', 'lap' {id, lap, time}, 'position' {id, from, to}, 'caution' {reason},
                  //   'pitIn' {id}, 'pitOut' {id, service}, 'finish' {id, position}, 'raceEnd' {results}
race.requestPit(id)     // player request
race.pitService(id) → null | { phase:'entering'|'stopped'|'servicing'|'leaving', remaining: s, tires:bool, fuel:bool }
race.results()          // final classification
```
Pit stops: pit-road speed limit, stop in box, service 4 tires + fuel (≈13 s; Guido-style quick tire change
option for the player's crew per the film), release. Cautions on crashes/stopped cars; lucky-dog optional.

## 5. Rendering core — `src/render/GraphicsEngine.js`, `CameraRig.js`, `Effects.js`
```js
const gfx = new GraphicsEngine(canvas, settings.graphics);
gfx.renderer, gfx.scene, gfx.camera (PerspectiveCamera)
gfx.setQuality('low'|'medium'|'high'|'ultra'); gfx.autoQuality(); gfx.resize();
gfx.setTimeOfDay('movie'|'noon'|'sunset'|'night')   // sun direction/color, sky, fog, exposure, env map
gfx.sun (DirectionalLight), gfx.envMap (PMREM texture used for scene.environment)
gfx.setShadowFocus(vector3)   // keep high-res shadows centered on the player
gfx.render(dt)                // full post chain: AO, bloom, motion blur, DOF (when enabled), AA, tone map, grade
gfx.effects                   // Effects instance:
  .smoke(pos, vel, amount)  .sparks(pos, normal, intensity)  .skid(wheelKey, pos, normal, width, intensity)
  .debris(pos, vel, kind)   .confetti(pos)   .update(dt, camera)
const rig = new CameraRig(gfx.camera);
rig.setMode('chase'|'chase-far'|'hood'|'bumper'|'cockpit'|'tv'|'helicopter'|'orbit'|'pit');
rig.cycle(); rig.update(dt, targetState /* {position, quaternion, velocity, speed} */, track);
rig.lookBack = bool; rig.shake(intensity)
```
Realism targets: ACES/AgX tone mapping + sRGB output, PMREM env from the physical sky, cascaded or focused
high-res soft shadows, GTAO/SAO ambient occlusion, subtle bloom, per-object or camera motion blur at speed,
SMAA, atmospheric haze, lens flare from the sun. Quality presets must keep 60 fps on a mid-range laptop at
"medium" and degrade gracefully.

## 6. Cars — `src/data/roster.js`, `src/render/car/*`
```js
import { ROSTER, getRosterEntry } from './data/roster.js';
ROSTER[i] = { id, name, number: '95', sponsor, role: 'contender'|'field', bodyStyle, bio,
  colors: { primary, secondary, accent, number, numberOutline }, livery: {...painter params},
  eyeColor, physics: { massKg?, powerMult, dragMult, gripMult }, ai: { skill, aggression, consistency, personality },
  stats: { speed, accel, handling } /* 1..10 for UI bars */, confidence, sources }
import { CarView } from './render/car/CarView.js';
const view = new CarView(rosterEntry, { quality, eyes: true, envMap });   // view.object3d → add to scene
view.update(dt, carState, alpha)  // carState = Vehicle (reads position/quaternion/prev*, wheels, damage, rpm,
                                  // brakeOut, steer...). alpha = render interpolation factor.
view.setEyes(enabled); view.setLOD(level 0..2); view.dispose()
view.blink(), view.lookAt(worldPoint)   // windshield eyes behaviour (characters!)
```
Body styles: `mcqueen`, `king-superbird`, `chick-buick`, `generic-*` (from research). Paint = clear-coated
`MeshPhysicalMaterial` with livery `CanvasTexture`s (numbers, sponsor logos/text, stripes, lightning bolt…).
Tires show "LIGHTYEAR" sidewall lettering. Race cars have sticker headlights/tail lights (decals).

## 7. Environment — `src/render/env/*`
```js
import { buildEnvironment } from './render/env/Environment.js';
const env = buildEnvironment(track, gfx, settings.graphics);   // adds everything to gfx.scene
env.update(dt, camera)   // crowd animation, camera flashes, blimp, flags, LOD
env.dispose()
```
Track asphalt (procedural PBR: aggregate albedo/normal/roughness, rubbered groove, seams, oil stains),
painted lines, start/finish line, apron, SAFER walls + catch fence, pit road with boxes, garages, grandstands
full of spectator *cars* (instanced), infield RVs/haulers, scoring pylon, flag stand, Dinoco blimp,
billboards for in-universe sponsors, light towers, palm trees, LA skyline + mountains backdrop.

## 8. UI & input — `src/ui/*`, `src/core/input.js`, `src/styles.css`
```js
const input = new Input(settings.controls); input.update(dt) → { throttle, brake, steer, handbrake,
  shiftUp, shiftDown, camera, lookBack, pause, pit, reset, menuUp/Down/Left/Right/Ok/Back }  // edges as booleans
const ui = new UI(rootElement, { settings, roster: ROSTER, onAction });  // DOM overlay
ui.show('title'|'main'|'garage'|'setup'|'settings'|'controls'|'loading'|'hud'|'pause'|'results')
ui.hud.update(hudState)  // { speed, rpm, maxRpm, gear, position, total, lap, laps, lastLap, bestLap, gapAhead,
                         //   gapBehind, flag, fuel, tireWear[4], tireTemp[4], damage, pit, standingsTop,
                         //   minimap: { cars:[{x,z,color,isPlayer}] , outline }, message }
ui.setLoading(progress 0..1, text)
ui.garage.setPreview(fn)  // integration supplies a 3D preview renderer for the selected car
onAction({ type: 'startRace', options } | { type: 'settings', settings } | { type: 'quit' } ...)
```
Look: Piston Cup TV-broadcast style, bold italic display type, clean panels, works on 1280×720 up to 4K and
on phones (touch controls overlay with steering/pedals).

## 9. Audio — `src/audio/AudioEngine.js`
```js
const audio = new AudioEngine(settings.audio); await audio.unlock();      // after first user gesture
audio.setListener(camera); audio.addCar(id, carState, { isPlayer }); audio.removeCar(id)
audio.update(dt, { cars, playerId, camera, crowdExcitement })            // engine synthesis by rpm/load,
                                                                       // tire squeal by slip, wind, doppler
audio.oneShot('impact'|'scrape'|'shift'|'backfire'|'airwrench'|'crowd-cheer'|'horn', { pos, intensity })
audio.announce(text)   // optional speech-synth commentary lines
```

## 10. Game integration & debug API — `src/game/*`, `src/main.js`
`window.__game` (always present, used by tools/shoot.mjs and QA agents):
```
ready: boolean                          // true once the title/menu is interactive
goto(screen, opts?) → Promise           // 'main' | 'garage' | 'setup' | 'settings' | 'results'
startRace(opts) → Promise               // opts: { car: rosterId, laps, field, startPosition, cam, quality,
                                        //   timeOfDay, autopilot: bool (AI drives the player car), seed }
simulate(seconds) → Promise             // fast-forward sim (no rendering) deterministically
setCamera(mode); renderFrames(n) → Promise; setTimeScale(x)
getState() → { screen, race: { phase, flag, lap, standings(top 10) }, player: { speedMph, rpm, gear, s, d },
               fps, drawCalls, triangles, errors }
```
URL params (same as startRace opts): `?race=1&car=lightning-mcqueen&laps=3&field=36&cam=chase&skip=20&
quality=high&autopilot=1&tod=movie&screen=garage` — `skip` = seconds to fast-forward after the start.
