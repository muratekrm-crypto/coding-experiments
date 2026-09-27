# SF Flight v2 — Architecture & Integration Contract

Every agent reads this file first. It defines the shared frames, formats, APIs, budgets and rules.
If something here is ambiguous, pick the interpretation that keeps other modules working, document it
in `docs/agents/<ID>.md`, and (only if it blocks you) message the lead with SendMessage `to: "main"`.

## 0. Goal and quality bar

A San Francisco flight simulator in the browser that **looks like Microsoft Flight Simulator**:
photoreal ground imagery that is still sharp at 1,000 ft, a 3D city with LiDAR-accurate heights and
roof shapes, trees, hand-built landmarks, a physically based sky with aerial perspective, volumetric
clouds and the marine layer ("Karl the Fog"), realistic water, detailed FlightGear aircraft with animated
surfaces and live 3D cockpits, **JSBSim** flight physics (the flight model used by Unreal Engine's JSBSim
plugin and FlightGear) compiled to WebAssembly, SFO with correct markings and night lighting, and a living
world (road, air and boat traffic). Target: 60 fps at 1080p on a mid-range desktop GPU at the `high`
preset. It ships as a static site and as a claude.ai web artifact.

Visual reference = MSFS 2020/2024: neutral, slightly warm daylight; deep blue haze toward the horizon;
crisp imagery with no seams or LOD popping; long soft sunset shadows; golden hour; city lights at night.

## 1. Repository layout and ownership

```
sfsim/
  index.html  package.json  ARCHITECTURE.md  README.md
  src/core/          lead (engine, input, settings, env, geo, world, net, spawns, touch) — READ ONLY for agents
  src/main.js        lead
  src/data/          A1 (terrain/imagery/airport base) + A2 (city) runtime loaders
  src/world/terrain/ T    src/world/water/ T    src/world/photoreal/ T (optional, later)
  src/world/city/    D    src/world/landmarks/ E    src/world/airport/ F    src/world/traffic/ I
  src/render/sky/    R    src/render/post/ R        src/render/clouds/ C
  src/aircraft/index.js, fdm/, controls/   P        src/aircraft/models/   M
  src/camera/ H      src/ui/ H      src/audio/ H
  tools/*.mjs        lead (build, serve, shot, tour)       tools/<ID>/   your own pipelines/scripts
  data/<area>/       runtime data (A1: terrain/ imagery/ airport/; A2: city/)
  models/<id>/       runtime 3D assets (M: aircraft; E: landmarks/; F: airport/; I: traffic/)
  fdm/               JSBSim wasm + aircraft XML bundle (P)
  audio/             sounds (H)
  docs/agents/<ID>.md  your notes: done, APIs, how to regenerate, known issues, requests
  sandbox/<ID>-*.html  your isolated test pages (served by the dev server)
  shots/<ID>/        your screenshots (git-ignored)
```

Only edit files you own. Need a change elsewhere? Implement a graceful fallback on your side and list the
request in your notes; if it truly blocks you, SendMessage the lead. **Never run git add/commit/push/
checkout/reset/stash** (the lead commits; several agents share one working tree). Never delete other
agents' files. Build tool changes (e.g. a new top-level asset folder, decoder files) → ask the lead.

## 2. Frames, units, time

* World frame (meters, three.js Y-up): **+X = East, +Y = Up (meters above MSL), +Z = South**. Origin =
  `ORIGIN` (37.725 N, 122.38 W) at sea level. Local equirectangular projection, `src/core/geo.js`
  (`lonLatToLocal`, `localToLonLat`). **Python pipelines must use exactly the same formulas** (copy the
  constants). Heights are orthometric (NAVD88 ≈ MSL); convert ellipsoidal sources (geoid ≈ −32 m here).
* Headings are true degrees (0 = north = −Z). Magnetic = true − 12.9°.
* Aircraft body frame (poses, models, eye points, cameras): **+X right wing, +Y up, −Z forward**.
  FlightGear model frame (X aft, Y right, Z up) → body: `(x, y, z)_body = (y_fg, z_fg, x_fg)`.
* Units: SI inside the code (m, m/s, kg, rad or deg as named). UI converts (kt, ft, fpm).
* Time: `env.date` = 2026-09-27 local PDT (UTC−7), `env.timeOfDay` in local hours.
* Engine clock: fixed 120 Hz `fixedUpdate(dt=1/120, simTime)`; variable `update(dt, t)` once per frame;
  `engine.time.alpha` = interpolation factor for rendering between the last two fixed steps.

## 3. Engine and systems (src/core — exists)

`src/main.js` boots in this order: `initFileMap` → ui (H) → `loadWorldData` (A1+A2) → pipeline (R) →
sky (R) → terrain (T) → water (T) → landmarks (E) → airport (F) → city (D) → photoreal (T) → clouds (C) →
traffic (I) → aircraft (P) → camera (H) → audio (H) → warm-up → menu → `startFlight`.

Every module exports `async create(engine, { onProgress })` and returns a **system** or `null`:
```js
{ name, order,                       // ORDER.* from core/engine.js (INPUT 0, AIRCRAFT 100, AIRCRAFT_VIS 200,
  fixedUpdate?(dt, simTime),         //   CAMERA 300, ENV 400, WORLD 500, EFFECTS 600, TRAFFIC 650, AUDIO 700, UI 800)
  update?(dt, t), afterRender?(dt), onResize?(w, h, pixelRatio), dispose?(), ...module API }
```
The returned system is stored in its slot: `engine.pipeline, sky, terrain, water, landmarks, airport, city,
photoreal, clouds, traffic, aircraft, cameraRig, audio, ui`. `create` must never throw for missing data —
log a warning, degrade, keep the rest of the sim alive. Exceptions in update calls are caught by the engine
and reported in `engine.errors` (tests fail on them).

Other engine members: `renderer` (WebGL2, `logarithmicDepthBuffer: true`, no MSAA on the canvas, output
sRGB, no tone mapping — R's pipeline does it), `scene`, `camera` (PerspectiveCamera, child of the scene,
near 0.25 / far 250 km; the camera rig may change near/far/fov), `settings` (see §10), `input`, `touch`,
`world` (ground/collision registry, §8), `events`, `env` + `sharedUniforms` (`src/core/env.js`),
`time`, `stats`, `params` (URL parameters), `startFlight(opts)`, `currentFlight`.

Events (`engine.events.on(type, fn)`): `settings {key,value}`, `resize`, `pause`, `resume`,
`spawn {aircraft, spawn, time, weather, camera, silent}`, `ready`, and module events:
`timeOfDay {hours}` (R), `weather {preset}` (C), `view {mode}` (H), `aircraftLoaded {id}` (P),
`crash {reason}` (P), `reset` (P), `toast {text}` (anyone → H shows it).

Environment (`env`, written by R and C, read by everyone): `sunDir, moonDir, sunElevation, sunColor,
moonColor, ambientColor, skyZenithColor, skyHorizonColor, hazeColor, hazeDensity, nightFactor (0 day..1
night), exposure, envMap, skyEquirect, weather (preset values), wind (world m/s, direction air moves to)`.
`sharedUniforms` (by reference): `uTime uSunDir uMoonDir uSunColor uMoonColor uAmbient uHazeColor
uHazeDensity uNight uCamPos uSkyEquirect uLogDepthFC uResolution uWind uCloudShadowTex uCloudShadowParams`.
Shared GLSL: `src/core/glsl.js` (`GLSL_LOGDEPTH`, `GLSL_SKY_UV`, `GLSL_NOISE`).

Asset loading (`src/core/net.js`): **always** load files through `fetchArrayBuffer / fetchJSON /
fetchText / fetchImageBitmap` with page-relative paths such as `data/city/tiles.json`. The production build
wraps every file whose extension the artifact host does not serve (`.bin .pak .glb .dat .ktx2 …`) into a PNG
container and `fetchArrayBuffer` unwraps it transparently. So: never hand a URL of a `.glb/.bin` to a three.js
loader — fetch the ArrayBuffer and call `loader.parse(buffer, …)`. Served as-is: html css js mjs wasm json
geojson txt md csv xml svg png jpg jpeg gif webp avif ico woff woff2 ttf otf mp3 wav ogg mp4 webm pdf.
The published page cannot reach the internet (CSP): everything must be in the repo.

## 4. Ground data: tile pyramid (A1 produces, T renders, everyone queries)

### 4.1 Quadtree
Root square: `x0 = −65536, z0 = −65536, size = 131072` m (±65.5 km around ORIGIN: Point Reyes to Mt Diablo,
Half Moon Bay to San Pablo Bay). Level `L` tile size `S = 131072 / 2^L`; tile `(L, i, j)` covers
`x ∈ [x0 + i·S, x0 + (i+1)·S]`, `z ∈ [z0 + j·S, z0 + (j+1)·S]` (i eastward, j southward). Image rows run
north → south, columns west → east (north-up images).

| L | tile | imagery m/px (512 px) | height spacing (128) |
|---|------|----------------------|----------------------|
| 3 | 16384 m | 32 | 128 m |
| 5 | 4096 m | 8 | 32 m |
| 6 | 2048 m | 4 | 16 m |
| 7 | 1024 m | 2 | 8 m |
| 8 | 512 m | 1 | 4 m |
| 9 | 256 m | 0.5 | — |
| 10 | 128 m | 0.25 | — |

### 4.2 Tile kinds
* **height** (kind 0): 129×129 vertex-centred samples (sample (k,l) at `x0+k·S/128, z0+l·S/128`),
  `uint16` little-endian, `h = −300 + 0.025·u` meters MSL. Bathymetry (negative) under water. Levels 0..8;
  full coverage of the root down to L5; L6–L8 where better DEM/LiDAR exists (SF, SFO, Marin Headlands,
  Oakland/Alameda, Treasure Island…). A1 bakes airport pavement flattening into the heights.
* **imagery** (kind 1): `512×512` inner pixels **+ 2 px border on every side (516×516)**, lossy WebP
  (q≈82) or JPEG, sRGB albedo-like colour (colour-balanced, cloud-free, no seams, MSFS-like).
  Full root coverage down to L4/L5 (Sentinel-2 10 m); ≤ 2 m/px for the whole SF peninsula + SFO + nearby
  shores; ≤ 1 m/px (L8) for all of San Francisco and SFO; 0.5 m (L9) where source data supports it
  (downtown, waterfront, SFO, Golden Gate).
* **surface mask** (kind 2): `256×256 + 2 px border = 260×260` lossless PNG, RGBA8:
  R = water fraction, G = landcover class id (A1 documents the table; ESA WorldCover codes + extras such as
  paved, sand/beach, rock, lawn), B = tree canopy fraction, A = built-up/impervious fraction. Levels 0..7.

### 4.3 Files
`data/tiles.json` (index) + pack files `data/terrain/*.pak`, `data/imagery/*.pak`. A pack is plain
concatenated tile blobs; the index lists every tile:
```json
{ "version": 1, "root": { "x0": -65536, "z0": -65536, "size": 131072 },
  "height":  { "samples": 129, "offset": -300, "scale": 0.025, "maxLevel": 8 },
  "imagery": { "size": 512, "border": 2, "format": "webp", "maxLevel": 9 },
  "mask":    { "size": 256, "border": 2, "maxLevel": 7, "classes": { "10": "tree cover", "...": "..." } },
  "packs": [ { "file": "data/imagery/sf_l8_03.pak", "bytes": 9876543, "preload": false } ],
  "tiles": [ [kind, L, i, j, packIndex, offset, length], ... ],
  "attribution": [ "...", "..." ] }
```
Packs are 2–14 MB (hard limit 14 MB each). Group imagery packs spatially so the camera needs few packs.
Height + mask packs are all `preload: true` (≤ 20 MB total) so ground queries are synchronous.

### 4.4 Runtime API — `engine.data.tiles` (A1, `src/data/tiles.js`)
```js
tiles.root                               // {x0, z0, size}
tiles.getHeight(x, z)                    // m MSL, bilinear on the finest level (all heights resident)
tiles.getNormal(x, z, out)               // unit {x,y,z}
tiles.getSurface(x, z, out)              // {water, landcover, canopy, builtup} from the finest mask
tiles.isWater(x, z)                      // water >= 0.5
tiles.has(kind, L, i, j)                 // tile exists
tiles.maxLevelAt(kind, x, z)             // finest level with data at a point
tiles.getHeightTile(L, i, j)             // Float32Array(129*129) | null  (sync)
tiles.getMaskTile(L, i, j)               // ImageBitmap | null           (sync, resident)
tiles.loadImagery(L, i, j, { priority }) // Promise<ImageBitmap|null>; fetches/caches packs, dedups, LRU
tiles.prefetch(x, z, radius)             // hint: warm the packs around a point
```
`loadWorldData` calls `engine.world.setTerrain({ getHeight, getNormal, isWater })` with these functions.

### 4.5 Airport base data — `engine.data.airport` (A1; source `/home/user/fg/fgdata/Airports/apt.dat.gz`,
X-Plane Scenery Gateway, GPL)
```js
{ icao: 'KSFO', name, elevation /*m*/, tower: {x,y,z}, beacon: {x,z},
  runways: [ { id: '10L/28R', width, length, surface, shoulder, lights: {...codes},
    ends: [ { ident: '28R', x, y, z, lat, lon, heading /*true deg*/, displaced /*m*/, overrun /*m*/,
              approachLights /*apt.dat code*/, tdzLights, reil, marking } , … ] } ],
  pavements: [ { type: 'taxiway'|'apron'|'runway'|'shoulder', surface, polygon: [[x,z],…], holes: [...] } ],
  others: { KOAK: {...same, runways only}, ... } }
```
F (airport visuals) re-parses apt.dat for markings, lights, signs, taxi routes and startup spots.

## 5. City data (A2 produces, D renders; E/F/I query)

Sources: Overture Maps (buildings, transportation, base land use/water/infrastructure; ODbL/CDLA),
USGS 3DEP LiDAR (point clouds; rasters shared by A1 in `/home/user/work/lidar/`, see §12).
`data/city/` holds tiled binaries (1024 m tiles = L7 grid, or coarser for sparse areas) + `data/city/index.json`.
Content (A2 documents the exact binary layouts in `docs/agents/A2.md` and exposes decoders):
* **buildings**: footprint polygons (local x,z), ground height, eave/roof heights, roof shape (flat, gable,
  hip, pyramid, dome, skillion, complex), LiDAR roof meshes for complex/tall buildings (quantized, simplified),
  class (residential, commercial, office, industrial, civic…), levels, roof colour from imagery, facade hints.
* **roads**: polylines with class, width, lanes, bridge/tunnel flags, layer/height; used for night lighting,
  traffic, and optional close-range surface detail.
* **trees**: individual trees from LiDAR (x, z, ground, height, crown radius, type guess), plus park/forest
  polygons for procedural fill outside LiDAR coverage.
* extras as useful: street-light points, piers/wharves, sports fields, rail lines, parks, landuse polygons.
Runtime API `engine.data.city` (A2, `src/data/city.js`): `index`, `tilesNear(x, z, radius)`,
`loadTile(i, j) → Promise<{ buildings, roads, trees, … }>` (decoded typed arrays), `roadsNear()`,
`lightsNear()` as appropriate. Budget: see §11.

## 6. Rendering contract (R owns sky + pipeline)

* One HDR pipeline (`engine.pipeline`, R). The scene is rendered to a linear HalfFloat target
  (MSAA 4× on high/ultra) with a resolved depth texture (log depth; decode with `GLSL_LOGDEPTH`), then:
  `scene → ao → atmosphere (aerial perspective + sky) → volumetrics (C) → bloom → exposure → tone map →
  grading → AA/sharpen → screen`. `scene.fog` stays `null`: **no module applies its own fog/haze**; aerial
  perspective is applied once, by depth, in R's atmosphere stage.
* Hook API: `pipeline.addPass({ name, stage: 'volumetrics' | 'afterAtmosphere' | 'beforeTonemap',
  order, render(renderer, ctx) })` where `ctx = { colorTex, depthTex, readTarget, writeTarget, camera,
  width, height, halfRes }`; a pass reads `colorTex`, writes `writeTarget` (ping-pong handled by R).
  `pipeline.removePass(name)`. R documents the exact semantics.
* Atmosphere API for other shaders (`engine.sky.atmosphere`): `{ uniforms, glsl }` where `glsl` defines
  `vec3 skyRadiance(vec3 dir)`, `vec3 sunTransmittance(vec3 worldPos)`, `void aerialPerspective(vec3
  worldPos, out vec3 inscatter, out vec3 transmittance)` (C and T use them; all radiance in the same HDR
  units as the scene).
* Lighting: R owns the single sun `DirectionalLight` (`engine.sky.sunLight`), moon light, sky ambient via
  `scene.environment` (PMREM of the sky, refreshed as the sun moves) and the sun shadows (cascaded,
  camera-centred, texel-snapped). **Use `MeshStandardMaterial`/`MeshPhysicalMaterial` (or Lambert/Phong)
  and they get sun, sky light, shadows and cloud shadows automatically.** Set `castShadow/receiveShadow`
  sensibly (big static meshes: receive; buildings/aircraft/trees near camera: cast). Custom ShaderMaterials
  include `engine.sky.lighting.glsl` (+ spread `engine.sky.lighting.uniforms`) which provides
  `float sunShadow(vec3 worldPos, vec3 worldNormal)` (cascades × cloud shadow) and
  `vec3 skyIrradiance(vec3 worldNormal)`. Do not add directional/ambient/hemisphere lights. No point/spot
  lights for world lights: use emissive meshes/sprites (R's bloom makes them glow). Player aircraft landing
  lights may use at most 2 SpotLights.
* Emissive/night lights: write HDR emissive values (e.g. runway lights 20–200, windows 0.5–4) and let the
  auto exposure + bloom do the rest; scale with `env.nightFactor`.
* Materials must be linear-space PBR; textures with colour = `SRGBColorSpace`, data = `NoColorSpace`.
  Use mipmaps + anisotropy (`renderer.capabilities.getMaxAnisotropy()`, ≤ 8) for ground-like textures.
* Transparent objects: keep few; they get aerial perspective by their own depth only if they write depth.

## 7. Aircraft contract (P physics + M models; H and audio consume)

`engine.aircraft` (P): `{ types, player, async spawn(typeId, spawn), reset() }`. `spawn` loads the FDM
(JSBSim WASM, once) and the model (M), places the aircraft per `resolveSpawn` (runway: engines running,
brakes set, flaps as given; air: trimmed at the given speed/altitude/heading), emits `aircraftLoaded`.

`aircraft.player`:
```js
{ id, type,                                  // types.js entry
  pose: { position: Vector3, quaternion: Quaternion },   // world; position = JSBSim visual reference
                                             // point (VRP); interpolated per frame; body frame §2
  velocity: Vector3 /*world m/s*/, angularVelocity: Vector3 /*body rad/s*/,
  state: { ias, tas, gs, mach, altitudeMSL, altitudeAGL, verticalSpeed, heading, pitch, roll, alpha, beta,
           gLoad, onGround, throttle: [], rpm: [], n1: [], n2: [], thrustN: [], fuelKg, engineRunning: [],
           afterburner, flapsCmd, flapsPos, gearDown, gearPos, speedbrake, parkingBrake, brakes,
           elevator, aileron, rudder, elevatorTrim, stallWarning, crashed, crashReason },
           // m/s, m, deg; ias/tas/gs m/s; verticalSpeed m/s; 0..1 or -1..1 for controls
  controls: { pitch, roll, yaw, throttle, ... },  // current pilot commands
  lights: { nav, beacon, strobe, landing, taxi, logo },
  fdm: { get(path) /*any JSBSim property, e.g. 'fcs/left-aileron-pos-norm'*/, set(path, v) },
  model,                                     // M's model instance (below)
  eye: Vector3 }                             // body-frame cockpit eye point relative to pose (from M)
```
Models (M, `src/aircraft/models/index.js`): `await loadAircraftModel(typeId, engine)` →
`{ object3d, meta, update(player, dt), setView('cockpit'|'external'), eye, dispose() }`.
`object3d` is added to the scene by P and placed at the pose each frame (ORDER.AIRCRAFT_VIS); M applies the
FlightGear `<offsets>` internally. `update` runs FlightGear-style animations (rotate/translate/spin/select/
textranslate/material/range/...) driven by an **FG property emulation layer** M implements on top of
`player.fdm.get()` and `player.state` (`surface-positions/*`, `gear/gear[n]/position-norm`,
`engines/engine[n]/rpm`, `instrumentation/*` for the cockpit gauges, `controls/*`, `sim/*`, lights).
Assets: `models/<id>/model.glb` (+ optional `cockpit.glb`), `models/<id>/anim.json`, `models/<id>/meta.json`
(offsets, eye point, bounding radius, light positions, liveries, credits). Converter tool
`tools/M/` (AC3D + FG XML → glTF) is reusable by E/F/I for other FlightGear models.

Keyboard map (P = flight, H = camera/UI). Keys are `KeyboardEvent.code`; do not bind anything else without
updating `src/aircraft/controls/keymap.js` (P exports the flight list) and H's help screen:
| action | keys | owner |
|---|---|---|
| pitch down / up | ArrowUp / ArrowDown, Numpad8 / Numpad2 (ignored while Shift held) | P |
| roll left / right | ArrowLeft / ArrowRight, Numpad4 / Numpad6 (ignored while Shift held) | P |
| rudder left / right | KeyZ / KeyX, Numpad0 / NumpadEnter | P |
| throttle up / down (hold) | PageUp / PageDown, Equal / Minus, NumpadAdd / NumpadSubtract | P |
| throttle full / idle | Shift+PageUp / Shift+PageDown | P |
| flaps up / down one notch | BracketLeft / BracketRight | P |
| gear toggle | KeyG | P |
| wheel brakes (hold) / parking brake | KeyB or Period / Shift+KeyB | P |
| speedbrake / spoilers toggle | Slash | P |
| elevator trim nose down / up | Home / End, Numpad7 / Numpad1 | P |
| engine auto-start / shut down | KeyE | P |
| exterior lights toggle | KeyL | P |
| autopilot toggle (hold attitude/altitude) | KeyA | P |
| reset flight | KeyR when crashed/paused, Shift+KeyR any time | P |
| view: cockpit/chase/orbit/flyby/tower/free | Digit1..Digit6; KeyV / Shift+KeyV cycle | H |
| look around / zoom | mouse drag or Shift+Arrows / mouse wheel | H |
| pause / menu | KeyP / Escape | H |
| HUD toggle, help overlay, mute | Tab, KeyH, KeyM | H |
| time of day −/+ 30 min | Shift+KeyO / KeyO | H |
Gamepad (standard mapping): left stick roll/pitch, bumpers rudder, triggers throttle (rate), A gear,
B flaps down, X flaps up, Y brakes (P); right stick look, D-pad views, Start pause, Back/Select cycle view (H).
Touch: `engine.input.virtual` (core/touch.js) → P reads it.

## 8. World registry (`engine.world`, core) — who registers what
* `setTerrain(p)` — A1's loader (heights/normals/water from tiles).
* `addSurface({ name, type: 'runway'|'taxiway'|'apron'|'deck'|'pier'|'helipad', polygon, height, friction })`
  — F (SFO pavements), E (bridge decks: GG, Bay Bridge…), D (piers if modelled).
* `addCollider(obb|sphere|capsule)` / `addColliderProvider(fn)` — E (towers, cables), D (buildings via a
  provider using its spatial index), F (terminal/tower). P queries `collideSphere` for crash detection.
* `addBuildingExclusion({polygon}|{x,z,radius})` — E and F where hand-built models replace generic
  buildings; D skips buildings whose centroid is excluded.
* `getGround(x, z, refY)` — P (JSBSim ground callback), H (camera floor), I (vehicle heights).

## 9. Module summaries (details are in each agent's brief)
* **A1** ground data: DEM/bathymetry, imagery pyramid (Sentinel-2 + Satellogic 1 m + LiDAR intensity
  sharpening, colour-matched), masks, LiDAR rasters for A2, airport base data, `src/data/{index,tiles,airport}.js`.
* **A2** city data: Overture buildings/roads/land use + LiDAR building heights, roof shapes/meshes, trees;
  `src/data/city.js`.
* **P** JSBSim → WASM, FDM bundle, ground callback, trim/spawn, controls + assists, crash detection, wind.
* **M** FlightGear model conversion (C172P, A320, F-16), PBR materials, animations, props emulation, cockpits,
  lights, liveries; reusable converter.
* **R** atmosphere/sky/sun/moon/stars, lighting + cascaded shadows, env maps, HDR post pipeline.
* **T** quadtree terrain with imagery streaming (virtual texture), detail texturing, water/ocean, horizon.
  Exposes `engine.terrain.groundTexture = { uniforms, glsl }` with `vec3 groundAlbedo(vec2 worldXZ)`
  (best resident imagery, linear) so D can texture roofs from the orthophoto.
* **H** UI (menus, HUD, loading, settings, help, credits, toasts, touch styling), cameras, audio.
* **C** volumetric clouds, marine layer, cirrus, cloud shadows (`uCloudShadowTex/Params`), weather presets,
  `setWeather(id)`; wind in `env.wind`.
* **D** buildings (PBR facades, windows, night lights, roofs from orthophoto), trees, roads/street lights, LOD.
* **E** landmarks: Golden Gate Bridge, Bay Bridge (W + E spans), Salesforce, Transamerica, Coit, Sutro Tower,
  Ferry Building, City Hall, Palace of Fine Arts, Alcatraz, Oracle Park, San Mateo Bridge, etc.
* **F** SFO: pavement, markings, lights (ALS, PAPI, edge/centreline/TDZ, taxiway), signs, tower, terminals
  details, jet bridges, static aircraft; runway surfaces for physics.
* **I** traffic: cars (bridges/freeways/streets, lights at night), AI airliners (SFO arrivals/departures,
  taxi, parked), ferries/ships/sailboats.

## 10. Settings and quality
`engine.settings.get(key)`; react to `settings` events. Presets `low | medium | high | ultra`
(`src/core/settings.js`): `renderScale maxPixels msaa taa ao shadows shadowDistance clouds water
terrainDetail imageryCache cityRadius cityFarRadius treeDensity lightsDensity traffic postfx`. Other keys:
`language ('en'|'tr') volume invertPitch showHud timeFlow mouseSensitivity adaptiveResolution photoreal
googleApiKey`. Low must run on phones (touch).

## 11. Budgets
Artifact limits: ≤ 15 MB per file (use ≤ 14 MB), ≤ 511 files per version (use ≤ 440), ≤ 256 MB per
version (use ≤ 230 MB). Initial download before the first flight ≤ 60 MB.
| owner | disk budget (committed runtime assets) |
|---|---|
| A1 terrain + masks + imagery | ≤ 100 MB (heights+masks ≤ 20) |
| A2 city | ≤ 40 MB |
| M aircraft (3) | ≤ 25 MB |
| P fdm (wasm + XML) | ≤ 5 MB |
| E landmarks | ≤ 8 MB |
| F airport | ≤ 10 MB |
| I traffic | ≤ 10 MB |
| H audio + UI images | ≤ 8 MB |
| R, C, T textures | ≤ 3 MB each (prefer runtime-generated noise/LUTs) |
Frame budget at `high` (reference GPU): total ≤ 1,500 draw calls, ≤ 8 M triangles. Rough split: terrain
250, water 20, city 500, landmarks 150, airport 150, traffic 100, player aircraft 150, clouds + post 30.
CPU per frame: each system's `update` ≤ 1 ms typical; no per-frame allocations in hot paths; do heavy work
in workers or amortise over frames. No blocking > 30 ms on the main thread after load.

## 12. Environment, tools and data sources
* Machine: 4 CPU cores, 15 GB RAM, ~23 GB free disk — **shared by all agents**. Disk caps (raw
  downloads/intermediates, outside the repo under `/home/user/work/<ID>/`): A1 ≤ 8 GB (incl. LiDAR rasters
  in `/home/user/work/lidar/`), A2 ≤ 4 GB, others ≤ 1.5 GB. Delete raw downloads once processed. Keep
  Python/Node jobs ≤ 3 GB RAM; run long CPU jobs with `nice -n 10`; stream/chunk big data.
* Dev server: `node tools/serve.mjs` (port 5173) — dev uses unbundled ES modules via the import map.
* Screenshots/smoke tests: `node tools/shot.mjs --url "/?autostart=1&test=1&only=terrain,water&..." --out
  shots/<ID>/x.png --w 960 --h 540` (Chromium + SwiftShader: CPU rendering, 1–5 min per shot; at most two
  browsers run machine-wide, others queue). Prints a JSON summary (ok, loadErrors, engineErrors, console
  errors, renderer.info). URL params: `autostart aircraft spawn time weather camera quality test pos look
  only paused` (see `src/main.js`). `?only=` loads just the listed world modules. Set Bash timeouts to 600000.
* Build: `node tools/build.mjs` → `dist/` (bundled app.js, wrapped binaries, `files.json`, `artifact.html`).
* Tools: Python 3.11 with numpy, scipy, pillow, opencv, scikit-image, shapely, pyproj, pyarrow, numba
  (pip install more if needed: laspy[lazrs], rasterio, duckdb…; PyPI and npm are reachable). Node 22.
  Emscripten: `source /home/user/tools/emsdk/emsdk_env.sh`. JSBSim source: `/home/user/tools/jsbsim`.
* FlightGear assets (GPL-2.0): `/home/user/c172p-team/c172p`, `/home/user/fg/A320-family`,
  `/home/user/fg/f16`, `/home/user/fg/fgdata` (subset: `Airports/apt.dat.gz`, `AI/Aircraft`,
  `Models/{Airport,Maritime,Transport}`, `Textures/{Runway,Terrain,Water,Sky}`, `Sounds`). Clones are
  sparse/blobless: `git sparse-checkout add <dir>` fetches more. `gitlab.com/flightgear/fgdata` is reachable.
* Reachable data: AWS S3 public buckets (`elevation-tiles-prod`, `sentinel-cogs`, `usgs-lidar-public` (EPT),
  `overturemaps-us-west-2`, `satellogic-earthview`, `prd-tnm` (USGS DEMs), `noaa-nos-coastal-lidar-pds`,
  `copernicus-dem-30m`, `esa-worldcover`), `storage.googleapis.com`, `gitlab.com`, `github.com` (git clone of
  public repos only), PyPI, npm. Not reachable: OSM tile servers, Esri, Google Maps APIs, Planetary Computer,
  earth-search STAC, data.sfgov.org, jsDelivr, huggingface.
* Licences: keep attribution for everything you ship in your notes (`docs/agents/<ID>.md` → "Credits");
  the lead compiles `CREDITS.md` and the in-app credits.

## 13. Working rules for agents (economy + quality)
1. Read this file and the core files you use; skim other code only as needed (use grep/head, not full dumps).
2. Do not spawn sub-agents. Keep tool outputs small (pipe through `head`, `tail`, `wc`, `jq`).
3. Screenshots are expensive: iterate at 960×540, take ~15–30 shots total, look at every shot you take
   (Read the PNG) and judge it honestly against the MSFS quality bar.
4. Your module must pass `node tools/shot.mjs --url "/?autostart=1&test=1&..."` with `ok: true` (no load
   errors, no engine errors, no console errors from your code), with and without the other modules present
   (use `?only=`). Degrade gracefully when optional inputs (other modules, data) are missing.
5. Write `docs/agents/<ID>.md`: status, APIs, data formats, how to regenerate, performance numbers,
   known issues, requests to other modules, credits. Keep it current.
6. Finish with a short report (≤ 250 words): what works, what is missing, key screenshots.
