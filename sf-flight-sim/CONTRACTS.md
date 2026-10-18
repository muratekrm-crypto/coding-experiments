# SF Flight Sim v3 — module contracts

A polished browser flight simulator over the REAL San Francisco Bay Area: take off from SFO,
fly under the Golden Gate, over downtown, through Karl the Fog. Quality bar: it should look and
feel like a real, modern game — real data, beautiful light, solid physics, smooth 60 fps on a
mid-range laptop — and it must actually work end to end.

Stack: plain ES modules + **three.js r186** (`import * as THREE from 'three'`, addons via
`'three/addons/…'` ONLY — never `three/examples/jsm/…`), Vite 7, Vitest 3. No other runtime
dependencies (don't add npm packages; ask the integrator in your report if you truly need one).
When unsure about a three r186 API, read `node_modules/three/src/…` — don't guess
(e.g. `PCFSoftShadowMap` was removed; `Geometry` is long gone; use `BufferGeometryUtils.mergeGeometries`).

## Coordinate system (`src/core/geo.js` — do not change)

- Units: meters, seconds, radians internally (degrees only in UI/configs).
- World frame: **+X east, +Y up, +Z south (north = −Z)**. Sea level Y = 0.
- `ORIGIN` = SFO (37.6213, −122.3790). Use `latLonToLocal(lat, lon)` / `localToLatLon(x, z)`.
  Python pipelines replicate it exactly (recipe in `tools/README.md`).
- Heading: degrees true, 0 = north (−Z), 90 = east (+X). Helpers `headingFromDir`, `dirFromHeading`.
- `WORLD_LATLON`/`WORLD_BOUNDS`: lat 37.45–37.96, lon −122.65 – −122.10 (≈ 48.6 km × 56.6 km;
  minZ is the north edge). `HI_LATLON`/`HI_BOUNDS`: high-detail core (SF, Golden Gate, Marin
  Headlands, Alcatraz, Treasure Island, SFO) for 15 m terrain and 10 m imagery.
- Handy local positions (measured on real data): Golden Gate deck centreline at z = −22042 is x ≈ −8791
  (deck runs (−8610, −20732) → (−8986, −23421), axis ≈ 352°); Salesforce Tower ≈ (−1583, −18699);
  SFO 28R threshold ≈ (1930, 862).
- **Aircraft body frame (physics AND 3D models): nose → −Z, up → +Y, right wing → +X.**
  `state.quaternion` rotates body → world; `state.position` is the CG.

## Engine context `ctx` (`src/core/context.js`)

```
ctx.THREE, ctx.renderer, ctx.scene, ctx.camera (PerspectiveCamera near 0.1 far 150 km; driven by the camera system)
ctx.bus        EventBus: on(type, fn) -> off, once, emit(type, payload)
ctx.settings   { aircraftId, spawnId, timeOfDay (PDT clock hours, late September), fog 0..1, clouds 0..1,
                 wind {speedKt, fromDeg}, quality 'low'|'medium'|'high', units 'imperial'|'metric',
                 lang 'tr'|'en', showHud, volume, invertPitch, flightAssist, traffic, callouts, set(key, value) }
ctx.world      World: terrain, surfaces, obstacles, heightAt(x,z), groundAt(x,z,out), collide(x,y,z,r)
ctx.data       { url(name), binary(name,{onProgress}), json(name), bitmap(name), pixels(name) }  (src/core/data.js)
ctx.aircraft   { id, config, sim, state } — the player aircraft; REPLACED on aircraft/spawn change
ctx.aircraftVisual  set by aircraft system: { holder (Object3D at the aircraft), info {cockpitEye, cockpitFov, chase, radius, …} }
ctx.input      flight input (see Flight model)
ctx.env        set by env system (see Atmosphere)
ctx.airports   set by airports system (see Airports)
ctx.landmarks  set by landmarks system (see Landmarks)
ctx.ui         set by ui system (debug/scripting handle)
ctx.city       set by city system: { roads (loaded roads data, reused by ambient traffic), stats() }
ctx.audio      set by audio system: { unlocked, unlock(), say(text, {role}), play(name), stats() } (optional-chain it)
ctx.ambient    set by ambient system: { aircraft [{x,y,z,heading,type,callsign}], boats [...] } (map dots, audio)
ctx.cameraMode 'chase' | 'cockpit' | 'orbit' | 'tower' | 'flyby' | 'replay'
ctx.paused, ctx.manual (deterministic test mode), ctx.time {elapsed, dt, frame}, ctx.fps, ctx.perf (adaptive resolution)
```

## Rendering rules (everyone)

- **Logarithmic depth buffer is ON.** `material.polygonOffset` does NOTHING. For decals / draped
  geometry (runway markings, roads, foam, shadows on ground) use `applyDepthBias(material, relBias)`
  from `src/core/depth.js`. Custom `ShaderMaterial`s must include `#include <common>`,
  `<logdepthbuf_pars_vertex>`, `<logdepthbuf_vertex>` (after gl_Position), `<logdepthbuf_pars_fragment>`,
  `<logdepthbuf_fragment>`. Prefer built-in materials + `onBeforeCompile` (chain any previous hook and
  set `customProgramCacheKey`).
- **Fog is owned by the env system**, which replaces three's `fog_*` ShaderChunks at init with altitude
  haze + Karl the Fog. Every material with `fog: true` gets it for free. Custom ShaderMaterials with
  fog: include the `fog_pars_vertex`/`fog_vertex`/`fog_pars_fragment`/`fog_fragment` chunks, set
  `fog: true` and build uniforms as `{ ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), ...(ctx.env?.fogUniforms ?? {}), ...yours }`
  — the spread keeps env's uniform objects BY REFERENCE (never clone those). Sandboxes without env still work (plain fog).
- Env also owns `scene.fog`, `scene.background`, `scene.environment`, `renderer.toneMapping(Exposure)`
  and the sun/moon/hemisphere lights. Nobody else changes those.
- Colour: colour textures `colorSpace = SRGBColorSpace`, data textures stay linear (`NoColorSpace`).
- Night: read `ctx.env?.nightFactor` (0 day … 1 night) for emissive windows/lights; never assume env exists.
- Performance budgets at typical views (mid laptop, 60 fps): env ≤ 20 draw calls; terrain ≤ 20 calls /
  ≤ 1.5 M tris; city (buildings+roads+trees) ≤ 250 calls / ≤ 1.2 M tris; landmarks ≤ 100 calls /
  ≤ 400 k tris; airports ≤ 60 calls; ambient ≤ 40 calls; aircraft+effects ≤ 40 calls.
  Merge geometry, use InstancedMesh/BatchedMesh, share materials, dispose what you drop, no per-frame
  allocations in hot paths.
- `init(ctx)` must resolve FAST: ≤ ~1.5 s of main-thread work after its data is fetched. Build heavy
  geometry progressively in `update()` (time-sliced, nearest-first) or in a Web Worker
  (`new Worker(new URL('./x.js', import.meta.url), { type: 'module' })`).

## System modules

Every system exports `async function init(ctx)` returning `{ update(dt, ctx) }` (dt = 0 while paused).
`src/main.js` (integrator — do not edit) inits and updates them in this order:

| # | system    | file                            | owner agent |
|---|-----------|---------------------------------|-------------|
| 1 | env       | src/env/index.js                | atmosphere  |
| 2 | terrain   | src/world/terrain/index.js      | terrain     |
| 3 | airports  | src/world/airports/index.js     | airport     |
| 4 | city      | src/world/city/index.js         | city        |
| 5 | landmarks | src/world/landmarks/index.js    | landmarks   |
| — | (player aircraft spawns here: `sim.reset(spawn)`) | | |
| 6 | ambient   | src/ambient/index.js            | ambient     |
| 7 | aircraft  | src/aircraft/index.js (visuals) | aircraft    |
| 8 | camera    | src/camera/index.js             | aircraft    |
| 9 | ui        | src/ui/index.js                 | ui          |
| 10| audio     | src/audio/index.js              | audio       |

Report loading progress with `ctx.bus.emit('loading:progress', { label, fraction })` (fraction 0..1
of YOUR system — main.js maps it into your slice of the bar). The flight model (`src/flight/`) is
created by main.js.

## World queries (`src/core/world.js`)

- Terrain sets `ctx.world.terrain = { getHeight(x,z), isWater(x,z), getNormal(x,z,out), bounds, heightTexture }`.
  `getHeight` = meters MSL (negative = seabed), bilinear, zero-alloc, ≥ 5 M queries/s; includes the
  airport flatten zones. Outside the data: sensible extrapolation (Pacific ≈ −50 m west of the map).
- `ctx.world.addSurface({ name, sample(x,z) -> null | {height, type, friction} })` — exactly flat paved
  areas (airports: type 'runway' | 'taxiway' | 'apron').
- `ctx.world.addObstacle({ name, test(x,y,z,r) -> null | {name, label?} })` — solid things (buildings,
  bridge towers/decks/cables, towers, cranes, parked aircraft…). Spatial grid; ≤ ~2 µs per query.
  `label` is a human name when known ("Salesforce Tower"), `name` a stable category/id.
- `groundAt(x,z,out)` → `{height, type, friction}` (water → height 0, type 'water'); `collide(x,y,z,r)`.

## Flight model (`src/flight/`, owner: flight)

```
import { AIRCRAFT, createFlightSim, createInput } from './flight/index.js'
AIRCRAFT = { c172, b737, fa18 }  // config: { id, name, description {tr, en}, engine 'piston'|'jet', engineCount,
                                 //   gearHeight (m, CG above ground at rest), wingspan, length, cockpitEye [x,y,z],
                                 //   vSpeeds {vr, vref, vne, stall, stallClean} (kt), flapDetents [deg…], retractableGear,
                                 //   gear.wheels [{x,y,z}] (body frame), … physics params }
createFlightSim({ config, world, bus, settings }) -> sim { state, reset(spawn), update(dt, controls) }
  // variable dt 0..0.1, substeps internally (≥ 120 Hz); state is mutated in place, never replaced
createInput(ctx) -> { controls, bindings, update(dt), reset(state), setAxisOverride(axis, v|null), trigger(action) }
```

`state` (SI units unless noted): `position` Vector3 (world, CG), `quaternion` (body→world), `velocity`
(world m/s), `angularVelocity` (body rad/s), `airspeed` (TAS m/s), `ias` (m/s), `mach`, `groundSpeed`,
`verticalSpeed`, `altitudeMSL`, `altitudeAGL` (m, gear bottom), `heading`/`pitch`/`roll`/`aoa`/`sideslip`
(deg), `gForce`, `throttle` 0..1, `engineRpm` 0..1, `thrust` (N), `afterburner` 0..1, `flaps` 0..1,
`flapsDetent`, `flapsAngle` (deg), `gearDown`, `gearPosition` 0..1, `gearCompression[]` (m, per
config.gear.wheels), `steering` −1..1, `brake` 0..1, `parkingBrake`, `speedbrake` 0..1,
`surfaces {elevator, aileron, rudder}` (−1..1 actual), `trim`, `onGround`, `groundType`, `scraping`,
`stall`, `stallWarning`, `crashed`, `crashReason` (English sentence, e.g. "Collided with Salesforce Tower",
"Ditched in the Bay"), `lightsOn`, `wind` (Vector3 world m/s), `time` (s since reset), `config`.

`controls` (written by input): `{ pitch, roll, yaw (−1..1; +pitch = nose up, +roll = right bank, +yaw = nose right),
throttle 0..1, brake 0..1, flapsDetent, gearDown, parkingBrake, speedbrake 0..1, lightsOn, trim }` — `controls.trim` is a
trim RATE (−1..1, PageDown = nose up); `state.trim` holds the actual trim. Binding codes may be combined, e.g. `'Shift+KeyR'`.
`bindings`: `[{ keys: ['KeyW','ArrowUp'], label: {tr, en}, group }]` for the help screen.
`setAxisOverride('pitch'|'roll'|'yaw'|'throttle'|'brake', value|null)` (touch UI; null returns the axis
to keyboard/gamepad). `trigger('gearToggle'|'flapsDown'|'flapsUp'|'parkingBrake'|'lights'|'speedbrake'|'throttleFull'|'throttleIdle')`.

Bus events from the flight model: `aircraft:touchdown {verticalSpeed (m/s, <0 sinking), groundSpeed, runway?}`,
`aircraft:gear {down}`, `aircraft:flaps {detent}`, `aircraft:stall {stall}`. main.js emits
`aircraft:crash {reason, state}` on the crash transition.

## Airports (`src/world/airports/`, owner: airport)

- `spawns.js`: `SPAWNS` + `getSpawn(id)` — ids `sfo-28r` (default), `sfo-28l`, `sfo-01r`, `sfo-gate`
  (parked at a gate), `final-28r`, `final-28l`, `oak-30`, `golden-gate`, `downtown`, `bay-tour`.
  Spawn: `{ id, name {tr,en}, description {tr,en}, lat, lon, x, z, alt, heading (true), onGround, speed (m/s), flaps, gearDown, throttle }`.
- `flatten.js`: `FLATTEN_ZONES` `[{ name, polygon [[x,z]…], height, blend }]` — the terrain imports and bakes them.
- `runways.js`: `RUNWAYS` `[{ airport, id '28R', threshold {lat,lon,x,z}, end, headingTrue, lengthM, widthM,
  elevation, displacedM, ils {freqMHz, ident, glideslopeDeg, tchM} | null }]`, `getRunway(id, airport)`.
- `ctx.airports = { RUNWAYS, SPAWNS, towerCab {x,y,z}, taxiPaths?, … }` set in init.

## Landmarks (`src/world/landmarks/`, owner: landmarks)

`ctx.landmarks = { list [{ id, name {tr,en}, x, y, z, height }], bridgePaths { goldenGate, bayBridgeWest,
bayBridgeEast, sanMateo, … : { lanes: [[{x,y,z}…] per direction], speedKmh } }, exclusions [{polygon | x,z,r}] }`
— `list` feeds map labels/missions, `bridgePaths` feeds road traffic, `exclusions` tells the city which
Overture footprints to skip (the landmark replaces them).

## Atmosphere (`src/env/`, owner: atmosphere)

`ctx.env = { sun (DirectionalLight — key light; moonlight at night), sunDirection, moonDirection, hemi,
nightFactor 0..1, sunElevation (deg), timeOfDay, fogColor, skyColor, fogUniforms, setTimeOfDay(h, {immediate}),
marineDensityAt(x,y,z), visibilityAt(x,y,z) }` — assigned at the START of env init.

## Ambient life (`src/ambient/`, owner: ambient)

AI traffic (aircraft on SFO/OAK approaches & departures, ferries/sailboats/ships, cars on bridges and
freeways, birds). Honours `settings.traffic`. Registers moving obstacles only if cheap.

## UI (`src/ui/`) & audio (`src/audio/`)

UI: start menu (main.js starts **paused** when the UI exists; the UI emits `sim:resume` when the player
presses FLY), pause/settings/help, HUD, moving map, crash screen, toasts, missions, touch controls.
`ctx.ui` = debug/scripting handle. Audio: fully synthesized WebAudio (no sound files), started on the
first user gesture.

## Key bindings (`KeyboardEvent.code` — layout independent, works on Turkish-Q)

| keys | action | owner |
|------|--------|-------|
| W/S, ↑/↓ | pitch (↑/W = nose down, ↓/S = nose up) | flight |
| A/D, ←/→ | roll | flight |
| Q/E | rudder / nosewheel steering | flight |
| R / F (hold); Shift+R / Shift+F | throttle up/down; full / idle | flight |
| ] or X / [ or Z | flaps down / up one notch | flight |
| G | gear | flight |
| Space (hold) / Period | wheel brakes / parking brake | flight |
| B | speedbrake (jets) | flight |
| L | lights | flight |
| PageUp / PageDown | pitch trim | flight |
| C / Shift+C | next / previous camera | aircraft (camera) |
| V | instant replay (last 30 s) on/off | aircraft (camera) |
| mouse drag / wheel / double-click | look / zoom / recentre | aircraft (camera) |
| H | HUD on/off | ui |
| M | map small/large | ui |
| I | controls help | ui |
| N | cycle time of day | ui |
| Escape / P | pause menu | ui |
| Backspace | restart at the spawn point | main.js |
Gamepads (standard mapping) are read by the flight input. Ignore key events whose target is an
input/select/textarea. Clear held keys on window blur.

## Bus events

`loading:progress {label, fraction}` · `sim:ready ctx` · `sim:pause` · `sim:resume` · `sim:reset` ·
`settings:changed {key, value}` · `aircraft:changed {id, config, sim, state}` · `aircraft:crash {reason, state}` ·
`aircraft:touchdown` · `aircraft:gear` · `aircraft:flaps` · `aircraft:stall` · `camera:mode {mode}` ·
`camera:set {mode}` (request) · `replay:state {active}` · `viewport:resize {width, height, pixelRatio}` ·
`mission:*` (ui-defined).

## Data files (`public/data/`, loaded ONLY via `ctx.data.*` / `src/core/data.js`)

| file | owner | contents |
|------|-------|----------|
| `terrain.bin` + `terrain.json` | terrain | nested DEM grids (real elevation + bathymetry) |
| `imagery-base.jpg`, `imagery-hi.jpg` + `imagery.json` | data | Sentinel-2 true colour, 20 m over WORLD_BOUNDS / 10 m over HI_BOUNDS |
| `landcover.png` + `.json` | data | RGBA over WORLD_BOUNDS: R water, G tree cover, B built-up, A grass/scrub/park |
| `buildings.bin` + `.json` | data | Overture footprints + heights + roof colours |
| `roads.bin` + `.json` | data | road polylines with class/bridge/tunnel flags |

- Raster rows: row 0 = NORTH edge (minZ), column 0 = WEST edge (minX), texel centres at +0.5.
- The artifact host only serves web types: `*.bin` is shipped as base64 text automatically — but ONLY
  if you load it with `ctx.data.binary()`/`loadBinary()`. Images/JSON load as-is.
- Size limits: each file ≤ 12 MB (≤ 9 MB for `.bin`, base64 inflates it by a third); all data ≤ 45 MB.
- Loaders live next to their owner and must also accept an `ArrayBuffer` (so Vitest can read files from disk).

## Testing & tooling

- Dev ports (`npx vite --port <port> --strictPort`, HMR is off by default so other agents' edits don't
  reload your page): data 5100 · flight 5101 · terrain 5102 · atmosphere 5103 · city 5104 · airport 5105 ·
  aircraft 5106 · ui 5107 · landmarks 5108 · audio 5109 · ambient 5110 · integrator 5173.
- Sandbox page per agent: `sandbox/<name>.html` + `.js`, using `createContext`/`startLoop` from
  `src/core/context.js`. Support `?manual=1` (startLoop does: `await window.__frame(n)`).
- Full app: `http://127.0.0.1:<port>/?autostart=1&manual=1&spawn=golden-gate&aircraft=b737&time=19&fog=0.6&quality=low`.
  In manual mode tests drive frames: `await __sim.debug.advance(seconds)`, `await __sim.debug.frame(n)`.
- Screenshots: `node tools/shot.mjs "<url with manual=1>" shots/<name>.png [--eval js] [--advance s] [--frames n]`,
  then LOOK at the PNG with the Read tool. Headless WebGL is software-rendered (SwiftShader, ~0.2–2 fps
  for the full scene) — never judge FPS by it; judge `renderer.info` calls/triangles.
- CPU etiquette (~12 agents share 4 cores): 960×540 captures, manual mode, one browser at a time,
  kill your dev server / browsers when done. `shots/` is gitignored.
- Unit tests: Vitest, `*.test.js` next to the code; `npx vitest run <path>`.

## Rules for all agents

- Only edit files you own. Shared core (`src/core/*`, `src/main.js`, `index.html`, `package.json`,
  `vite.config.js`, `tools/*.mjs`, this file) belongs to the integrator — ask in your report.
- Never run `git commit/push/checkout/stash/reset`; the integrator commits.
- Don't look at earlier versions of this project in git history: this is a from-scratch build.
  Raw downloaded SOURCE data cached in `sf-flight-sim/.cache/` (terrain tiles, Overture row groups,
  Sentinel-2 / WorldCover windows) may be reused to save bandwidth — but write your own pipeline code.
- You run inside an orchestrated workflow: you cannot message other agents. Coordinate through the
  contract and the filesystem (poll for files other agents produce; code defensively against missing ones).
- Node-side tools (pipelines, planners, tests) may only use other subsystems' PUBLIC exports.
- Code style: clear modules, JSDoc on public APIs, comments where the "why" isn't obvious.
- Final report (≤ 400 words): files, public API, verification done (tests + screenshots you looked at),
  perf numbers, known issues, requests for other agents/integrator.

## Requirements learned from earlier QA rounds (must hold in v3)

- **Karl the Fog calibration (settings.fog):** default 0.35 ("Sis kıyıda") = fog only on the Pacific side
  (offshore bank, Ocean Beach, Lands End, western edge of the Sunset/Richmond, a tongue into the Golden Gate
  strait west of the bridge); the Bay, downtown, SFO and the East Bay stay clear (visibility > 30 km).
  0.6 = pours through the Gate under the deck (towers out), covers Sunset/Richmond/Presidio, reaches Alcatraz.
  0.85–1 = blanket over SF and the central Bay with towers (GG, Sutro, downtown) poking through; SFO clear.
  Inside fog = luminous neutral grey (soft peach tint only on the tops at sunset), never brown/pink murk.
- **Night look:** deep blue sky, dark water, city/airport/bridge lights glowing — not an over-exposed golden wash.
- **HUD:** approach (ILS/RNAV) guidance only when within ~12 NM of a threshold, within ±35° of the final course
  (ground track), inside ~±15° of the extended centreline and below ~6000 ft (or a landing mission targets it).
  Desktop HUD covers ≤ ~18 % of the screen; in cockpit view the 3D instrument panel must stay uncovered.
- **Realism:** no "retard" callout on the 737 (Airbus-only); fictional airline names/liveries only; the Hornet is
  named "F/A-18 Hornet" (a Blue-Angels-STYLE scheme may be described, never branded as the Blue Angels).
- **Light sprites** (runway, street, aircraft) never become big blobs up close and are subtle in daylight.
- **Ground handling:** with flight assist on, a throttle+pitch-only take-off stays within ±15 m of the centreline
  in an 8 kt crosswind; a rotation tail scrape is not a crash.
- **Stability:** no console errors; no growth of GPU resources/JS heap across repeated aircraft/spawn changes;
  `init` resolves fast; everything works in the artifact build (`npm run build:artifact`).
- **GPU portability:** every shader program uses at most **16 texture samplers per stage** (vertex and
  fragment), counting three.js's own (shadow maps, envMap, dfgLUT…) and the 4 env-fog samplers that
  `envFogTransmittance` adds to every fogged material. Headless SwiftShader allows 32, so an over-budget
  program renders in our tests but fails to link on most real GPUs (ANGLE D3D11/Metal, phones).
  Check with `node tools/glcheck.mjs <baseUrl>`; pack textures (atlases / texture arrays / channels) instead.
