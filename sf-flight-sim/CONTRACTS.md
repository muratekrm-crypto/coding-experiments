# SF Flight Sim — module contracts

Browser flight simulator over the real San Francisco Bay Area, departing SFO.
Stack: plain ES modules + three.js r170 (`import * as THREE from 'three'`), Vite dev server/build,
Vitest for unit tests. No other runtime dependencies (do not add npm packages; if you
truly need one, say so in your final report instead). Everything procedural or from
our own preprocessed data in `public/data/`.

## Coordinate system (src/core/geo.js — do not change)

- Units: meters, seconds, radians internally (degrees only in UI/config).
- World frame: **+X east, +Y up, +Z south (north = −Z)**. Sea level is Y = 0.
- `ORIGIN` = SFO (37.6213, −122.3790). Use `latLonToLocal(lat, lon)` / `localToLatLon(x, z)`.
- Heading: degrees true, 0 = north (−Z), 90 = east (+X). Helpers `headingFromDir`, `dirFromHeading`.
- `WORLD_LATLON` / `WORLD_BOUNDS`: modelled area (lat 37.45–37.96, lon −122.65 – −122.10),
  ≈ 48.6 km (X) × 56.6 km (Z). minZ is the north edge.
- Useful local positions: Golden Gate Bridge mid-span ≈ (−8766, −22042); Salesforce Tower ≈ (−1607, −18691).
- **Body frame of aircraft (and aircraft 3D models): nose → −Z, up → +Y, right wing → +X**
  (three.js Object3D default forward). `state.quaternion` rotates body → world.

## Engine context `ctx` (src/core/context.js)

```
ctx.THREE, ctx.renderer (WebGLRenderer, logarithmicDepthBuffer ON, ACES tone mapping, sRGB, shadows on unless quality low)
ctx.scene, ctx.camera (PerspectiveCamera near 0.1 far 120000; owned/driven by the camera system)
ctx.bus       EventBus: on(type, fn) -> unsubscribe, emit(type, payload)
ctx.settings  { aircraftId, spawnId, timeOfDay(0-24 h), fog(0-1), clouds(0-1), wind{speedKt,fromDeg},
                quality('low'|'medium'|'high'), units('imperial'|'metric'), lang('tr'|'en'), showHud, volume, invertPitch, set(key, value) }
ctx.world     World (src/core/world.js): terrain, surfaces, obstacles, groundAt(x,z,out), collide(x,y,z,r)
ctx.aircraft  { id, config, sim, state } — the player aircraft (replaced on aircraft/spawn change)
ctx.aircraftVisual set by aircraft system: { holder (Object3D at the aircraft), info: {cockpitEye, chase, radius}, ... }
ctx.input     { controls, update(dt), bindings, reset(state) }
ctx.env       set by env system: { sun (key light; becomes the moon at night), sunDirection, moonDirection, lightDirection,
              hemi, ambient, nightFactor 0..1, sunElevation, timeOfDay, exposure, fogColor, skyColor, sunColor,
              fogUniforms, skyTexture, setTimeOfDay(h,{immediate}), marineDensityAt(x,y,z), visibilityAt(x,y,z) }
              The env system OWNS scene.fog, scene.background, scene.environment and renderer.toneMappingExposure,
              and replaces three's fog shader chunks (altitude haze + Karl the Fog for every material).
ctx.airports  set by airports system: { RUNWAYS, SPAWNS, surfaces, lights, towerCab, obstacles }
ctx.ui        set by ui system (debug/scripting): { toast, showStart, fly, pause, resume, openMap, closeMap, crash, mode, hud, map }
ctx.cameraMode 'chase' | 'cockpit' | 'orbit' | 'tower' | 'flyby' (set by camera system)
ctx.paused, ctx.time {elapsed, dt, frame}, ctx.fps
ctx.dataUrl('terrain.bin') -> URL of public/data/terrain.bin (works in dev + build)
```

### Logarithmic depth buffer
The renderer uses `logarithmicDepthBuffer: true`. Prefer built-in materials
(MeshStandardMaterial / MeshLambertMaterial / MeshBasicMaterial …) and customise them with
`onBeforeCompile`. If you write a `ShaderMaterial`, include `#include <common>`,
`#include <logdepthbuf_pars_vertex>` + `#include <logdepthbuf_vertex>` (after gl_Position) in the
vertex shader and `#include <logdepthbuf_pars_fragment>` + `#include <logdepthbuf_fragment>` in
the fragment shader, otherwise depth sorting against the rest of the world breaks.
**polygonOffset does nothing** under the log depth buffer (shaders write gl_FragDepth). For decals/draped
geometry use `applyDepthBias` from src/world/airports/pavement.js or lift the geometry.
Fog: respect `scene.fog` (use `fog: true` + fog chunks) so distant things fade consistently. Custom ShaderMaterials
with `fog: true` must include the `fog_vertex` chunk and merge `ctx.env.fogUniforms` into their uniforms (otherwise
they get plain FogExp2 without Karl).

## System modules

Every system is a file exporting `async function init(ctx)` that returns
`{ update(dt, ctx) }` (dt = 0 while paused). `src/main.js` (integrator — do not edit) inits and
updates them in this order:

| # | system    | file                              | owner agent |
|---|-----------|-----------------------------------|-------------|
| 1 | env       | src/env/index.js                  | atmosphere  |
| 2 | terrain   | src/world/terrain/index.js        | terrain     |
| 3 | airports  | src/world/airports/index.js       | airport     |
| 4 | city      | src/world/city/index.js           | city        |
| 5 | landmarks | src/world/landmarks/index.js      | city        |
| 6 | aircraft  | src/aircraft/index.js (visuals)   | aircraft-visuals |
| 7 | camera    | src/camera/index.js               | aircraft-visuals |
| 8 | ui        | src/ui/index.js                   | ui          |
| 9 | audio     | src/audio/index.js                | ui          |

`init` may be slow (loading data) — emit `ctx.bus.emit('loading:progress', {label, fraction})`.
The flight model (`src/flight/index.js`, owner: flight) is created by main.js after the airports system.

## World queries (src/core/world.js)

- Terrain system sets `ctx.world.terrain = { getHeight(x,z), isWater(x,z), bounds, heightTexture? }`.
  `getHeight` returns meters MSL (negative = seabed). Must be fast (called many times per physics step)
  and must include the airport flatten zones (`src/world/airports/flatten.js`).
- `ctx.world.addSurface({ name, sample(x,z) -> null | {height, type, friction} })` — exactly flat paved
  surfaces (airport agent: type 'runway' | 'taxiway' | 'apron').
- `ctx.world.addObstacle({ name, test(x,y,z,r) -> null | {name} })` — solid things the aircraft can hit
  (buildings, bridge towers/decks/cables, control tower, Sutro Tower…). Must be fast: use a spatial grid.
- `ctx.world.groundAt(x,z,out)` → `{height, type, friction}`; water returns height 0 type 'water'.
- `ctx.world.collide(x,y,z,r)` → first obstacle hit or null.

## Flight model contract (src/flight/, owner: flight)

```
import { AIRCRAFT, createFlightSim, createInput } from './flight/index.js'
AIRCRAFT: { c172: config, b737: config, fa18: config }   // config: { id, name, description, ... physics params,
                                                          //   gearHeight (m, CG above ground when parked), wingspan, length,
                                                          //   engine: 'piston'|'jet', vSpeeds {vr, vref, vne, stall} in knots, flapDetents [deg...] }
createFlightSim({ config, world, bus }) -> sim
  sim.state   (mutated in place, never replaced)
  sim.reset(spawn)          // spawn from src/world/airports/spawns.js
  sim.update(dt, controls)  // variable dt (0..0.1); substeps internally at fixed rate
createInput(ctx) -> { controls, bindings, update(dt), reset(state), setAxisOverride(axis, value|null), trigger(action) }
  // bindings: [{ keys: ['KeyW','ArrowUp'], label: 'Pitch down', group: 'Flight controls' }, ...] (for the help screen)
  // setAxisOverride('pitch'|'roll'|'yaw'|'throttle'|'brake', -1..1 | null): touch/on-screen controls (UI) drive axes;
  //   null hands the axis back to keyboard/gamepad.
  // trigger('gearToggle'|'flapsDown'|'flapsUp'|'parkingBrake'|'lights'): discrete actions from UI buttons.
```

`state` fields (SI units unless noted):
```
position Vector3 (world, CG), quaternion Quaternion (body->world), velocity Vector3 (world m/s),
angularVelocity Vector3 (body rad/s), airspeed (m/s, indicated≈true), groundSpeed, verticalSpeed (m/s),
altitudeMSL, altitudeAGL (m, from gear bottom), heading, pitch, roll (deg), aoa, sideslip (deg), gForce,
throttle 0..1, engineRpm 0..1 (N1 or rpm fraction), flaps 0..1 (actual), flapsDetent (int), gearDown bool,
gearPosition 0..1 (animated), brake 0..1, parkingBrake bool, surfaces {elevator, aileron, rudder} (-1..1 actual deflection),
onGround bool, stall bool, crashed bool, crashReason string|null, lightsOn bool, config
```
controls (written by input): `{ pitch, roll, yaw (-1..1; +pitch = nose up, +roll = right bank, +yaw = nose right),
throttle 0..1, brake 0..1, flapsDetent int, gearDown bool, parkingBrake bool, lightsOn bool, trim -1..1 }`.

Bus events emitted by the flight model: `aircraft:touchdown {verticalSpeed, groundSpeed}`,
`aircraft:gear {down}`, `aircraft:flaps {detent}`, `aircraft:stall {stall}`. main.js emits
`aircraft:crash {reason, state}` on the crashed transition.

## Key bindings (use `KeyboardEvent.code` — works on Turkish-Q and other layouts)

| keys | action | owner |
|------|--------|-------|
| W/S, ArrowUp/ArrowDown | pitch (Up/W = nose down, Down/S = nose up) | flight |
| A/D, ArrowLeft/ArrowRight | roll | flight |
| Q/E | rudder / nosewheel steering | flight |
| R / F | throttle up / down (hold) | flight |
| Shift+R / Shift+F | throttle full / idle | flight |
| BracketRight / X | flaps down one notch | flight |
| BracketLeft / Z | flaps up one notch | flight |
| G | gear toggle | flight |
| Space | wheel brakes (hold) ; `Period` parking brake toggle | flight |
| L | lights toggle | flight |
| PageUp / PageDown | pitch trim | flight |
| C | cycle camera (chase → cockpit → orbit → tower → flyby) | aircraft-visuals |
| mouse drag / wheel | look around / zoom (orbit & chase) | aircraft-visuals |
| H | toggle HUD | ui |
| M | toggle map | ui |
| Escape / P | pause menu | ui |
| N | cycle time of day | ui (sets settings.timeOfDay) |
| Backspace | reset to spawn | main.js |
Gamepad (standard mapping) supported by the flight input. Mouse wheel belongs to the camera.
Input must ignore key events whose target is an <input>/<select>/<textarea>.

## Bus events

`loading:progress {label, fraction}`, `sim:ready ctx`, `sim:pause`, `sim:resume`, `sim:reset`,
`settings:changed {key, value}`, `aircraft:changed {id, config, sim, state}`, `aircraft:crash {reason, state}`,
`aircraft:touchdown`, `aircraft:gear`, `aircraft:flaps`, `aircraft:stall`, `camera:mode {mode}`,
`viewport:resize {width, height}`.
Startup: main.js starts **paused** when the UI system exists (UI shows a start menu and emits
`sim:resume`). URL params for testing: `?autostart=1&aircraft=b737&spawn=golden-gate&time=19&fog=0.8&quality=low`.

## Data files (public/data/, fetched with ctx.dataUrl(name))

| file | owner | contents |
|------|-------|----------|
| terrain.bin + terrain.json | terrain | real elevation + bathymetry heightmap over WORLD_BOUNDS |
| landcover.png (+ .json) | data | RGBA raster over WORLD_BOUNDS: R = water, G = vegetation/park, B = urban/developed, A = 255 |
| buildings.bin (+ .json) | data | building footprints + heights (Overture Maps) |
| roads.bin (+ .json) | data | major road polylines (Overture Maps) |
Loaders for data files live next to their owner (`src/data/*.js` for the data agent) and must be
documented with JSDoc. Keep each file ≤ 12 MB (it must stay deployable as a static site).

## Dev ports (one per agent, `npx vite --port <port> --strictPort`)

data 5100 (if needed) · flight 5101 · terrain 5102 · atmosphere 5103 · city 5104 · airport 5105 ·
aircraft-visuals 5106 · ui 5107 · integrator 5173

## Rules for all agents

- Only edit files you own (your directories + files listed in your brief). Shared core files
  (`src/core/*`, `src/main.js`, `index.html`, `package.json`, `vite.config.js`, this file) belong to
  the integrator — if you need a change there, describe it in your final report.
- Do not run `git commit`/`git push`/`git checkout`/`git stash`; the integrator commits.
- Test in isolation with your own sandbox page `sandbox/<your-name>.html` (Vite serves every html file)
  using `createContext`/`startLoop` from `src/core/context.js`, on **your assigned dev port**
  (`npx vite --port <port> --strictPort`). Screenshot with
  `node tools/screenshot.mjs "http://127.0.0.1:<port>/sandbox/<name>.html" shots/<name>-x.png --wait 8000`
  and look at the PNG with the Read tool. Headless WebGL is software-rendered (SwiftShader): it is
  slow, so don't judge FPS by it — judge by triangle/draw-call counts (`renderer.info`).
- Performance budget (whole sim, mid laptop, 60 fps): < 800 draw calls, < 3M triangles visible.
  Merge geometry, use InstancedMesh, share materials, dispose what you drop.
- Write Vitest unit tests for non-visual logic (`*.test.js` next to the code); `npx vitest run <path>`.
- Kill the dev servers you started before finishing.
