# SF Flight — Architecture & Integration Contract

A browser flight simulator of **San Francisco**, departing **SFO**. Goal: look and feel as close to
*Microsoft Flight Simulator* as a WebGL2 app can — real terrain, real aerial imagery, every real
building footprint with real heights, physically based sky & volumetric clouds, water with
reflections, night lighting, believable flight dynamics, smooth 60 fps.

Stack: **Three.js 0.186 (WebGL2)**, plain ES modules (no TypeScript, no framework), esbuild for the
production bundle. All runtime assets are **baked into `data/`** or **generated procedurally at
runtime**. The app never fetches anything from the internet at runtime.

```
sf-flight-sim/
  index.html              dev entry (import map -> node_modules/three)
  src/main.js             bootstrap, init order, startFlight()           [coordinator]
  src/core/*              engine, world queries, input, settings, env    [coordinator]
  src/data/*              runtime loaders for baked data                 [A data]
  tools/data/*            Python/Node data pipeline (downloads + bakes)   [A data]
  data/*                  baked data files (committed)                    [A data]
  src/world/terrain/*     terrain rendering + height queries              [B terrain+water]
  src/world/water/*       ocean / bay water                               [B terrain+water]
  src/render/pipeline/*   HDR render targets, post FX, AA, tone mapping   [C1 atmosphere]
  src/render/sky/*        atmosphere, sun/moon/stars, lighting, shadows   [C1 atmosphere]
  src/render/clouds/*     volumetric clouds, marine-layer fog, weather    [C2 clouds]
  src/world/city/*        buildings, roads, trees, street lights          [D city]
  src/world/landmarks/*   Golden Gate, Bay Bridge, towers, ...            [E landmarks]
  src/world/airport/*     SFO runways, markings, lights, terminals        [F airport]
  src/world/traffic/*     road traffic, boats, AI air traffic at SFO      [I living world]
  src/aircraft/index.js, fdm/*, controls/*, systems/*   flight model      [G1 flight]
  src/aircraft/defs/*     shared geometry/perf numbers (frozen contract)  [coordinator]
  src/aircraft/models/*, cockpit/*   3D aircraft + cockpits               [G2 aircraft art]
  src/camera/*, src/ui/*, src/audio/*   cameras, HUD, menus, sound        [H ui/camera/audio]
  tools/serve.mjs, tools/shot.mjs, tools/build.mjs                        [coordinator]
  docs/agents/<ID>.md     each agent's notes (API, how to test, issues)   [each agent]
  sandbox/<ID>-*.html     optional isolated test pages                    [each agent, own files]
```

---------------------------------------------------------------------------------------------------

## 1. Rules for every agent

1. **Only write inside the paths you own** (table above) plus `docs/agents/<ID>.md`,
   `sandbox/<ID>-*` and `shots/<ID>/`. Reading anything is fine. If you need a change in a
   file you don't own (especially `src/core/*`, `src/main.js`), **do not edit it** — work around it
   in your module and write the request under "Requests to coordinator" in your notes file.
2. **Never run** `git commit`, `git push`, `git stash`, `git checkout`, `git reset`, `git clean`.
   The coordinator commits. Read-only git (`status`, `diff`, `log`) is fine.
3. No new npm dependencies for runtime code (only `three` + `three/addons/*`). Write what you need.
   Python packages for the data pipeline are fine (`pip install ...`).
4. **No runtime network access**, no CDN, no external fonts/textures. Textures are either baked by
   the data pipeline into `data/` or generated procedurally (canvas 2D / shaders / DataTexture).
5. Your module must be **robust**: `create()` must not throw if data is missing (`engine.data` may be
   `null` or partial) — fall back gracefully and `console.warn` once. Never throw from `update()`.
   No per-frame allocations in hot paths (reuse vectors/arrays). Dispose GPU resources you stream out.
6. **Quality bar**: the user asked for "the best you can possibly do", MSFS-like, smooth and
   realistic. Iterate visually with the screenshot tool until it genuinely looks great from the
   viewpoints that matter (cockpit, chase cam near SFO, 300-1500 m over the city, sunset, night).
7. **Performance budgets** (target 60 fps @1080p on an Apple M1/M2-class GPU, quality 'high'):
   terrain ≤2 ms, water ≤1.5 ms, city (buildings+roads+trees+lights) ≤4 ms, landmarks ≤1 ms,
   airport ≤1 ms, aircraft ≤0.5 ms, sky ≤1 ms, clouds ≤3 ms, post ≤2 ms, shadows ≤2 ms.
   Keep **draw calls** low (merge/instance; < ~150 per module), avoid overdraw, use LOD.
   Respect `engine.settings` quality keys (see `src/core/settings.js`) and listen to the
   `'settings'` event where it makes sense.
8. Code style: modern ES modules, small focused files (< ~1200 lines each), JSDoc on public APIs,
   comments where the math is non-obvious. English identifiers/comments.
9. Write **`docs/agents/<ID>.md`**: what you built, public API, how to test (exact commands/URLs),
   screenshots you took, known issues, requests to coordinator. Keep it current.
10. Keep tool output small (don't `cat` huge files; use `head`, `grep`, `wc`).

## 2. Testing tools

* Dev server: `node tools/serve.mjs` (port 5173) — but for automated checks use the harness:
* **Screenshot harness** (headless Chromium + SwiftShader WebGL2, CPU rendered — slow but exact):
  ```
  node tools/shot.mjs --url "/?autostart=1&test=1&spawn=goldengate&camera=chase&time=17.5" --out shots/<ID>/gg.png
  node tools/shot.mjs --url "/?autostart=1&test=1&only=terrain,water" --eval "engine.camera.position.set(0,800,3000); engine.camera.lookAt(0,0,0)" --out shots/<ID>/t.png
  node tools/shot.mjs --url "..." --steps shots/<ID>/steps.json   # several shots in one browser session
  ```
  Prints JSON: `ready`, `loadErrors`, `engineErrors`, console errors, `renderer.info` (draw calls,
  triangles). **Look at the PNG with the Read tool.** Use `--w 960 --h 540` while iterating.
  Max 2 browsers run machine-wide (queue); give the Bash tool `timeout: 600000`.
  In `--eval` you have `engine`, `sim`, `THREE` in scope; `await` is allowed.
  Pause physics so the camera stays put: `engine.setPaused(true)`. Put the camera anywhere:
  add `&camera=free&pos=x,y,z&look=x,y,z` to the URL (works once the camera module supports
  `setFree`; otherwise the fallback sets `engine.camera` directly).
* URL params (see `src/main.js`): `autostart, aircraft, spawn, time, weather, camera, quality, test,
  pos, look, only (comma list of world modules to init: terrain,water,landmarks,airport,city,clouds,traffic), paused`.
  You may add your own namespaced params (e.g. `cityDebug=1`) read via `engine.params`.
* Sandbox pages: you may create `sandbox/<ID>-something.html` + module(s) for isolated testing
  (copy the import map from `index.html`). Load them with the harness: `--url /sandbox/<ID>-x.html`
  — a sandbox page must set `window.__sim = { engine?, ready: true, ... }` when done (the harness
  waits for `__sim.ready`; `engine` is optional there but the summary step needs `__sim.engine`
  — if you have no engine, expect the summary part to report an error; the PNG is still written).
* Browser-free tests (Node): flight model and data code should be importable in Node for fast
  numeric tests (`node tools/...`). `three` works in Node.

---------------------------------------------------------------------------------------------------

## 3. Coordinates, units, projection

* Meters, seconds, radians (degrees only where named `*Deg` / headings), SI everywhere. Heights are
  meters above mean sea level (MSL). Sea level = y 0. The water surface is the plane **y = 0**.
* **World frame**: +X East, +Y Up, +Z **South** (−Z = North). Right-handed, Three.js default.
* Origin = lat 37.725, lon −122.38 (see `src/core/geo.js`, `ORIGIN`). Projection = local
  equirectangular with the WGS84 meters-per-degree series at the origin latitude:
  `x = (lon − lon0) · M_PER_DEG_LON`, `z = −(lat − lat0) · M_PER_DEG_LAT`. The Python pipeline uses
  **exactly** the same formulas (constants printed in `data/manifest.json`).
* Headings are **true** degrees, 0 = North (−Z), 90 = East (+X). `geo.headingOf(dx,dz)`,
  `geo.dirOfHeading(deg)`. Magnetic variation `MAG_VAR = 12.9°E` (magnetic = true − 12.9).
* Regions: **inner** (high detail) = x,z ∈ [−18000, 18000] (36 × 36 km: SF, SFO, Oakland, Sausalito).
  **outer** (low detail, horizon) ≈ x,z ∈ [−64000, 64000] (exact bounds in `engine.data.manifest`).
  Beyond the outer region: open ocean plane + haze.
* Raster convention (all grids/images): **texel-center / GPU convention**. A raster with `cols×rows`
  covering `[minX,maxX]×[minZ,maxZ]` has texel (c, r) centered at
  `x = minX + (c + 0.5)·(maxX−minX)/cols`, `z = minZ + (r + 0.5)·(maxZ−minZ)/rows`.
  **Row 0 = minZ = North** (same as image row 0 = top). GPU: `u = (x−minX)/(maxX−minX)`,
  `v = (z−minZ)/(maxZ−minZ)` with `texture.flipY = false`.

## 4. Engine API (`src/core/*`, read the source — it is short)

* `engine.renderer` (WebGLRenderer: **logarithmicDepthBuffer: true**, no tone mapping, sRGB output),
  `engine.scene`, `engine.camera` (PerspectiveCamera fov 60, near 0.25, far 250 km; a direct child
  of the scene; the camera module owns its transform), `engine.params`, `engine.settings`,
  `engine.events`, `engine.input`, `engine.world`, `engine.env`, `engine.sharedUniforms`, `engine.data`,
  `engine.time = { t, dt, simTime, frame, alpha, paused, timeScale }`, `engine.stats`.
* Systems: `create(engine, { onProgress })` returns `{ name, order, fixedUpdate?(dt, simTime),
  update?(dt, t), afterRender?(dt), onResize?(w, h, pixelRatio), dispose?() , ...your API }`.
  `main.js` adds it with `engine.addSystem()` and stores it in the slot (`engine.terrain`, ...).
  Order constants `ORDER` in `engine.js`: INPUT 0, AIRCRAFT 100, AIRCRAFT_VIS 200, CAMERA 300, ENV 400,
  WORLD 500, EFFECTS 600, TRAFFIC 650, AUDIO 700, UI 800. `fixedUpdate` runs at 120 Hz while unpaused.
* **Init order** (main.js): ui → data → pipeline → sky → terrain → water → landmarks → airport →
  city → clouds → traffic → aircraft → camera → audio → warm-up → menu → `startFlight()`.
  So: landmarks & airport register building exclusions/colliders/surfaces **before** the city is
  created; the city must honour `engine.world.isBuildingExcluded(x, z)`.
* Events (`engine.events.on(type, fn)`):
  `'resize' {width,height,pixelRatio}` · `'settings' {key,value,settings}` ·
  `'spawn' {aircraft, spawn, time, weather, camera, silent}` (re-center streaming, reset cameras) ·
  `'pause'` · `'resume'` · `'crash' {reason, position, speed}` · `'ready'` ·
  `'camera-mode' {mode}` · `'time' {timeOfDay}` · `'weather' {preset}` · `'aircraft-changed' {type}`.
* `engine.startFlight({ aircraft, spawn, time, weather, camera })` — (re)starts a flight.
  Spawns: `src/core/spawns.js` (`SPAWN_LIST`, `resolveSpawn`).
* **World queries** (`src/core/world.js`): `getTerrainHeight(x,z)`, `isWater(x,z)`,
  `getGround(x, z, refY?) → {height, type, friction, normal, water, name}`, `collideSphere(p, r)`,
  registration: `setTerrain(provider)`, `addSurface(s)`, `addCollider(c)`, `addColliderProvider(fn)`,
  `addBuildingExclusion(zone)`, `isBuildingExcluded(x,z)`.
* **Input** (`src/core/input.js`) by physical `KeyboardEvent.code`; see the key map (§10).
  UI sets `engine.input.flightEnabled = false` while a menu is open.
* **Env / shared uniforms** (`src/core/env.js`): sun direction/color, ambient, haze, nightFactor,
  envMap, skyEquirect, weather, wind — written by sky (C1) and clouds (C2), read by everyone.
  `sharedUniforms` objects are shared by reference: `uTime, uSunDir, uSunColor, uAmbient, uHazeColor,
  uHazeDensity, uNight, uCamPos, uSkyEquirect, uLogDepthFC, uResolution, uWind`.
* GLSL helpers (`src/core/glsl.js`): `GLSL_LOGDEPTH` (decode log depth → view depth / position),
  `GLSL_SKY_UV` (equirect mapping for `env.skyEquirect`), `GLSL_NOISE`.
* Net helpers (`src/core/net.js`): `fetchArrayBuffer(path, onProgress)`, `inflate(buf,'deflate')`
  (native DecompressionStream), `fetchJSON`, `fetchImageBitmap`, `readPixels`, `nextFrame`.

## 5. Rendering conventions (everyone)

* **Log depth**: every `ShaderMaterial`/`RawShaderMaterial` must include
  `#include <logdepthbuf_pars_vertex>` + `#include <logdepthbuf_vertex>` (after `gl_Position`) and
  `#include <logdepthbuf_pars_fragment>` + `#include <logdepthbuf_fragment>` (fragment). Built-in
  materials handle it automatically. Missing it = broken depth / z-fighting.
* **Linear HDR**: materials output scene-referred linear radiance. No tone mapping, no gamma, no
  fog inside materials (aerial perspective & fog are full-screen passes in the pipeline).
  Color textures: `texture.colorSpace = THREE.SRGBColorSpace`; data textures: `NoColorSpace`.
* **Lighting**: prefer `MeshStandardMaterial` / `MeshPhysicalMaterial` (+ `onBeforeCompile` for custom
  bits) so the sun light, shadows and image-based lighting (`scene.environment` = `env.envMap`)
  work automatically and consistently. If you chain `onBeforeCompile`, keep existing behaviour and
  set `material.customProgramCacheKey`. Fully custom shaders (water, terrain if needed) must use
  `sharedUniforms.uSunDir/uSunColor/uAmbient` and `env.skyEquirect` so they match.
* **Brightness calibration** (linear units; day exposure ≈ 1): white diffuse surface in noon sun
  ≈ 1.0 (sun DirectionalLight intensity ≈ π·1.0). Night exposure is ~4–8× higher. Emissive guide:
  lit windows 0.3–1.0 × `uNight`, street-lamp sprite core 4–10, runway/approach lights 6–20,
  strobes/beacons 20–60 (bloom does the glow). Use `uNight` / `env.nightFactor` to fade lights.
* Shadows: set `castShadow`/`receiveShadow` on meshes that should (buildings, landmarks, aircraft
  cast; terrain, buildings, runways, water receive). The lighting system (C1) decides map sizes.
* Transparent/additive objects (light sprites, glass, prop discs) don't write depth; keep them few.
* Layers: 0 = everything. Layer 2 = "reflect" (objects worth rendering into water reflections:
  bridges, tall buildings, big landmarks, terrain). Add layer 2 on those meshes
  (`mesh.layers.enable(2)`).
* Always set `frustumCulled` correctly: set `geometry.boundingSphere/Box` for merged/instanced meshes,
  or `frustumCulled = false` only for truly global objects (sky, ocean).

## 6. Rendering pipeline contract (C1 ↔ C2)

`engine.pipeline.render(dt)` (C1) per frame:
1. Update sun shadow map(s).
2. Render `engine.scene` with `engine.camera` into an HDR target (`HalfFloatType`, MSAA 4× when
   `settings.msaa`), with a **DepthTexture** (log depth values).
3. **Aerial perspective** full-screen pass (C1): uses depth → distance → in-scatter/extinction.
   Sky pixels (depth ≈ 1) are left to the sky.
4. **Clouds** (C2): `engine.clouds.render(renderer, ctx)` where
   `ctx = { inputColor: Texture (HDR, after aerial perspective), depth: DepthTexture (log depth),
   output: WebGLRenderTarget (HDR, same size), camera, width, height, dt, time }`.
   C2 writes the full composite (scene + clouds + fog) into `ctx.output` and returns `true`;
   returns `false` if it wrote nothing (pipeline then keeps `inputColor`). C2 manages its own
   low-res / history targets and temporal reprojection.
5. Bloom → exposure → tone mapping (AgX or ACES) → color grade → vignette → AA (FXAA/SMAA or MSAA
   resolve) → dither → canvas.
* C1 also owns `engine.lighting` (sun `DirectionalLight` with camera-following shadows, moon,
  ambient), `engine.env` sun/sky values, `env.envMap` (PMREM, also `scene.environment`),
  `env.skyEquirect`, time of day (`engine.sky.setTimeOfDay(h)`, `getTimeOfDay()`), date.
* C2 owns weather: `engine.clouds.setWeather(presetIdOrObject)`, writes `env.weather`, `env.wind`,
  `env.weatherPreset`; presets in `env.js` `WEATHER_PRESETS` (C2 may extend). Optional:
  `engine.clouds.getDensityAt(pos)` (0..1) for turbulence / IMC.

## 7. Data contract (A → everyone). `engine.data` = result of `loadWorldData()`

Files live in `data/` (A chooses the file formats: compressed binaries/PNG/JPEG/JSON; each binary
file ≤ 15 MB; total ideally ≤ 60 MB). `src/data/index.js` loads them and returns this object.
**Consumers only use this JS structure**, never the files. Every field may be missing if baking
failed → consumers must fall back.

```js
engine.data = {
  manifest: { version, origin:{lat,lon}, mPerDegLat, mPerDegLon,
              inner:{minX,minZ,maxX,maxZ}, outer:{minX,minZ,maxX,maxZ}, sources:[...], created },

  // Heights in meters MSL, Float32, texel-center convention, row 0 = North (minZ).
  // Hydro-flattened: water ≤ −1.0 m (bathymetry below), land ≥ +0.3 m, coastline where the water
  // SDF crosses 0, SFO runways/taxiways/aprons flattened to their paved elevation.
  terrain: {
    inner: { cols, rows, minX, minZ, maxX, maxZ, data: Float32Array },   // ~4096², ~8.8 m
    outer: { cols, rows, minX, minZ, maxX, maxZ, data: Float32Array },   // ~2048², ~62 m
  },
  // Aerial imagery (Sentinel-2 true colour, color-graded), ImageBitmap, row 0 = North, sRGB.
  imagery: { inner: { image, minX, minZ, maxX, maxZ }, outer: { image, minX, minZ, maxX, maxZ } },
  // Land cover classes (Uint8, LANDCLASS enum below), same bounds as terrain.inner (maybe also outer).
  landclass: { inner: { cols, rows, minX, minZ, maxX, maxZ, data: Uint8Array }, outer?: {...} },
  // Signed distance to the coastline in meters (+ land, − water), Float32 (decoded), inner (+outer).
  waterSdf: { inner: { cols, rows, minX, minZ, maxX, maxZ, data: Float32Array }, outer?: {...} },

  buildings: {
    count,
    ringStart: Uint32Array(count), ringCount: Uint16Array(count),   // outer ring in `verts` (no closing dup)
    verts: Float32Array(2 * totalVerts),                             // x,z pairs (world meters)
    height: Float32Array(count),     // top of building above baseY (meters)  (incl. roof)
    minHeight: Float32Array(count),  // bottom of this part above baseY (0 normally; >0 for building:part overhangs)
    roofHeight: Float32Array(count), // height of the roof portion (0 = flat)
    roofShape: Uint8Array(count),    // ROOF enum
    baseY: Float32Array(count),      // ground elevation (m MSL) under the footprint (min of terrain samples)
    cls: Uint8Array(count),          // BCLASS enum
    levels: Uint8Array(count),       // floors (estimated if unknown)
    roofColor: Uint8Array(3*count),  // sRGB; 0,0,0 = unknown (A samples imagery when untagged)
    wallColor: Uint8Array(3*count),  // sRGB; 0,0,0 = unknown
    flags: Uint8Array(count),        // bit0 REAL_HEIGHT, bit1 PART, bit2 NAMED_LANDMARK, bit3 AIRPORT
    cx, cz, radius: Float32Array(count),   // bounding circle
    name: Int32Array(count), names: string[],   // index into names, −1 = none (notable names only)
    grid: { cellSize, cols, rows, minX, minZ, start: Uint32Array(cols*rows+1), items: Uint32Array(count) },
  },
  roads: {
    count,
    start: Uint32Array(count), npts: Uint16Array(count),
    pts: Float32Array(3 * totalPts),  // x, y, z — y = road surface elevation (m MSL; bridges: deck estimate)
    cls: Uint8Array(count),           // ROAD enum
    width: Float32Array(count), lanes: Uint8Array(count),
    flags: Uint8Array(count),         // bit0 BRIDGE, bit1 TUNNEL, bit2 ONEWAY, bit3 LINK(ramp)
    name: Int32Array(count), names: string[],
    grid: { cellSize, cols, rows, minX, minZ, start, items },
  },
  trees: { count, x, y, z, height: Float32Array, type: Uint8Array /* TREE enum */, grid: {...} },
  piers: [ { poly: [[x,z],...], y, name } ],          // pier decks over water (Embarcadero, Pier 39 ...)
  places: [ { name, x, z, kind } ],                   // neighborhoods / landmarks labels for the map
  airport: {
    icao: 'KSFO', name, elevation,
    runways: [ { name: '10L/28R', width, length, surface,
                 ends: [ { ident: '10L', x, y, z, heading /* true deg looking down the runway */, displaced /* m */ },
                         { ident: '28R', ... } ] } ],
    taxiways: [ { ref, width, pts: [[x,y,z], ...] } ],
    aprons: [ { poly: [[x,z],...], y } ],
    gates: [ { ref, x, z, heading } ],
    tower: { x, y, z, height } | null,
    windsocks: [ { x, z } ],
    boundary: [[x,z], ...],
  },
  landmarks: {        // reference geometry measured from the data (any subset; y = ground/deck m MSL)
    bridges: { goldenGate: { deck: [[x,y,z],...], shore: [[x,z],[x,z]] /* where the deck crosses the coastline */ },
               bayBridgeWest: {...}, bayBridgeEast: {...} },
    features: { transamerica:{x,y,z,footprint,height,building}, salesforce:{...}, coitTower:{...},
                sutroTower:{...}, ferryBuilding:{...}, cityHall:{...}, palaceOfFineArts:{...},
                alcatraz:{...}, oraclePark:{...}, ... },
  },
  // CPU samplers (bilinear, texel-center) — A provides them in src/data:
  sampleHeight(x, z),      // inner if inside else outer else 0
  sampleSdf(x, z),         // meters, + land
  sampleClass(x, z),       // LANDCLASS
}
```

Enums (exported from `src/data/enums.js` by A; values are fixed here):

* `LANDCLASS`: 0 WATER, 1 URBAN_DENSE, 2 RESIDENTIAL, 3 GRASS, 4 FOREST, 5 SHRUB, 6 SAND, 7 ROCK,
  8 WETLAND, 9 SALT_POND, 10 AIRPORT_PAVED, 11 AIRPORT_GRASS, 12 INDUSTRIAL, 13 GOLF, 14 FARMLAND,
  15 PAVED (parking/plazas).
* `ROAD`: 0 MOTORWAY, 1 TRUNK, 2 PRIMARY, 3 SECONDARY, 4 TERTIARY, 5 RESIDENTIAL, 6 SERVICE,
  7 UNCLASSIFIED, 8 PATH (foot/cycle/pedestrian), 9 TRACK, 10 RAIL, 11 TRAM (Muni/cable car),
  12 PIER, 13 PARKING_AISLE.
* `BCLASS`: 0 GENERIC, 1 HOUSE, 2 APARTMENTS, 3 OFFICE, 4 RETAIL, 5 INDUSTRIAL, 6 CIVIC,
  7 EDUCATION, 8 RELIGIOUS, 9 HOSPITAL, 10 TRANSPORT (terminal/station), 11 HANGAR, 12 PARKING,
  13 SHED, 14 STADIUM, 15 HOTEL, 16 SKYSCRAPER, 17 HISTORIC.
* `ROOF`: 0 FLAT, 1 GABLED, 2 HIPPED, 3 PYRAMIDAL, 4 DOME, 5 SKILLION, 6 GAMBREL, 7 MANSARD,
  8 ROUND, 9 ONION.
* `TREE`: 0 BROADLEAF, 1 CYPRESS, 2 PINE, 3 EUCALYPTUS, 4 PALM, 5 SHRUB.

## 8. World module contracts

* **Terrain (B)** registers `engine.world.setTerrain({ getHeight(x,z), getNormal(x,z,outV3), isWater(x,z) })`
  matching exactly what is rendered near the camera (full-res bilinear). Exposes
  `engine.terrain.getHeight` too. Renders inner + outer with smooth LOD (no popping/cracks), imagery
  + procedural detail by LANDCLASS, per-pixel normals. Water areas: terrain is below y=0 and the water
  system draws the surface.
* **Water (B)**: plane y = 0 to the horizon, waves (Gerstner + normal detail), sky reflection
  (`env.skyEquirect`/`env.envMap`), sun glint, Fresnel, depth colour (from terrain height),
  shoreline foam (from `waterSdf`), wind from `env.wind`. Optional reflections of layer 2 on Ultra.
* **City (D)**: buildings (all footprints, real heights, LOD by distance, procedural facades per
  BCLASS with windows, night window lights, rooftop details), roads (draped ribbons with markings,
  bridges at `pts.y`, skip tunnels, skip bridge segments inside building-exclusion zones of landmarks),
  trees (instanced, species by TREE), street lights at night (point sprites), piers (`data.piers`).
  Registers a collider provider for buildings (sphere vs extruded footprint).
* **Landmarks (E)**: hero models built procedurally in code with real dimensions & positions from
  `data.landmarks` (fallback `geo.PLACES`): Golden Gate Bridge (towers, cables, suspenders, truss,
  International Orange, night lights), Bay Bridge (west suspension spans + Bay Lights LEDs, YBI,
  east SAS span + skyway), Transamerica Pyramid, Salesforce Tower, Coit Tower, Sutro Tower,
  Alcatraz (cellhouse, lighthouse, water tower), Ferry Building clock tower, City Hall dome, Palace
  of Fine Arts, (Oracle Park, Port of Oakland cranes, ...). Registers building exclusions for the
  footprints it replaces, colliders for towers/decks/cables, deck surfaces (`addSurface type:'deck'`).
* **Airport (F)**: SFO from `data.airport`: runway surfaces with correct markings (threshold bars,
  designators, centerline, TDZ, aiming point, edges, displaced thresholds), taxiways (yellow
  centerlines, edge lines, hold-short), aprons, lights (edge, centerline, threshold/end, approach
  lighting systems, PAPI, taxiway blue edge / green centerline, beacon), control tower, terminals
  (glass/steel materials over the footprints; register exclusions if you replace them), windsocks,
  parked airliners at gates. Registers `world.addSurface()` for every paved area (type runway/taxiway/apron).

## 9. Aircraft contract (G1 ↔ G2 ↔ H)

* `src/aircraft/defs/index.js` — frozen geometry + performance numbers (body frame: +X right,
  +Y up, −Z forward, origin at CG).
* **G1** `src/aircraft/index.js` → `create(engine)` returns the manager system (order AIRCRAFT):
  ```js
  engine.aircraft = {
    types: [{ id, name, short }],
    player,                              // Aircraft | null
    spawn(typeId, spawn),                // spawn from core/spawns.js resolveSpawn()
    reset(),                             // respawn at current spawn
  }
  Aircraft = { typeId, def, state, pose, model }   // model = G2 AircraftModel
  pose  = { position: Vector3, quaternion: Quaternion }   // interpolated for rendering (use this for cameras/visuals)
  state = {
    position, quaternion,        // physics state (world, CG; body->world)
    velocity: Vector3,           // world m/s
    angularVelocity: Vector3,    // body frame rad/s  (x: pitch-up +, y: yaw-left +, z: roll-left +)  [right-hand about body axes]
    ias, tas, gs, mach, vs,      // m/s (vs + up)
    altitude, agl,               // m MSL, m above ground (lowest wheel/fuselage point)
    heading, pitch, roll,        // deg (heading true; pitch + nose up; roll + right wing down)
    aoa, beta, gLoad,            // deg, deg, g
    onGround, crashed /* false | { reason } */, stall, overspeed,
    controls: { pitch, roll, yaw, throttle, flaps, flapsPos, gear, gearPos, brakes, parkingBrake,
                spoilers, trim, autopilot: { on, altitude, heading } },
    engine:  { running, rpm, n1, thrust, power, afterburner },   // rpm for props, n1 % for jets
    surfaces:{ aileron, elevator, rudder, flaps, spoilers, steer },
    lights:  { nav, beacon, strobe, landing, taxi },
    wheels:  [{ name: 'nose'|'mainL'|'mainR', compression /*0..1*/, onGround, spin /*rad/s*/ }],
    fuel, warnings: { stall, pullUp, overspeed, gear },
  }
  ```
  Surface sign conventions (radians unless noted): `aileron` + = roll-right command (right aileron
  trailing edge UP, left DOWN); `elevator` + = nose-up command (trailing edge UP); `rudder` + =
  nose-right command (trailing edge to +X); `flaps` 0..1 (map through `def.flaps.anglesDeg`);
  `spoilers` 0..1; `steer` nose-wheel angle, + = right. `gearPos` 0 = up, 1 = down & locked.
  On crash: set `state.crashed = { reason }` and `engine.events.emit('crash', { reason, position, speed })`.
* **G2** `src/aircraft/models/index.js` exports
  `createAircraftModel(typeId, engine) → { object3d, update(state, pose, dt), setView(mode /*'cockpit'|'external'*/), dispose() }`.
  G1 calls it, adds `object3d` to the scene, and every frame calls `update(state, pose, dt)`; the
  model copies `pose` into `object3d`, animates surfaces, gear, props/fans, lights (nav/strobe/beacon
  sprites + real SpotLight for landing light), afterburner flames, cockpit instruments (live, drawn
  to CanvasTextures) and hides/shows parts per view.
* **H** reads `engine.aircraft.player.state/pose` for HUD, camera and audio; eye point
  `def.geometry.eye`.

## 10. Key map (physical keys, `KeyboardEvent.code`)

Flight (G1): `ArrowUp/ArrowDown` pitch (nose down/up) · `ArrowLeft/ArrowRight` roll · `KeyA/KeyD`
rudder + nose-wheel · `KeyW/KeyS` throttle up/down (hold; Shift = full/idle) · `KeyF` flaps +1 notch ·
`KeyV` flaps −1 · `KeyG` gear · `Space` wheel brakes (hold) · `Shift+Space` parking brake ·
`KeyT/KeyY` trim nose-down/nose-up · `KeyB` speed brake/spoilers · `KeyZ` autopilot (hold hdg+alt) ·
`KeyL` landing+taxi lights · `Shift+KeyL` nav/beacon/strobe · `Shift+KeyE` engine start/stop ·
`Shift+KeyR` reset flight.
Camera/UI (H): `KeyC` cycle camera · `Digit1..5` cockpit/chase/orbit/flyby/free · mouse drag = look /
orbit · wheel = zoom · double-click = recenter · `KeyH` help · `Escape`/`KeyP` pause menu · `KeyM` map ·
`KeyU` HUD on/off · `KeyO`/`Shift+KeyO` time of day +/−30 min.
Free ("drone") camera: `WASD` move, `KeyQ/KeyE` down/up, `Shift` fast, mouse drag look. While the
free camera is active the camera module sets `engine.input.flightEnabled = false` (flight keys are
suspended; the aircraft holds its controls) and restores it when leaving free mode.
Gamepad (standard mapping): left stick roll/pitch, LB/RB rudder, RT/LT throttle up/down, A gear,
B brakes (hold), X flaps down, Y flaps up, D-pad up/down trim (G1); right stick look, View camera
cycle, Menu pause, L3 HUD, R3 recenter (H).

## 11. UI contract (H)

```js
engine.ui = {
  loading: { show(), setProgress(fraction, label), hide() },
  showMainMenu(defaults) -> Promise<{ aircraft, spawn, time, weather, camera }>,
  toast(text, { ms, kind }),
  // + pause menu (resume, restart, change aircraft/location/time/weather, graphics quality, volume,
  //   language TR/EN, controls help), HUD (PFD-style speed/alt tapes, attitude, heading, VS, G,
  //   throttle/flaps/gear/brakes/trim, AP), minimap + big map (M), crash overlay, help overlay.
}
engine.cameraRig = { mode, setMode(mode, { instant }), cycle(), setFree(position, lookAt) }
engine.audio = { setVolume(v), ... }
```
Language: Turkish (default) + English toggle (`settings.language`). Visual style: sleek, MSFS-like
glass UI (translucent dark panels, blur, clean sans-serif via system font stack), readable at 1080p
and on a 13" laptop.
