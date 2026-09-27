# I — Living world: road traffic, boats, AI air traffic

Owner of `src/world/traffic/**`, `sandbox/I-*`, `shots/I/`.

## What is built

Three independent subsystems, orchestrated by `src/world/traffic/index.js` (system `traffic`,
`order: ORDER.TRAFFIC`). Each subsystem is self-contained, warns once and returns `null` if its
baked data is missing, and is wrapped in try/catch by the orchestrator so one failing subsystem
never blocks the others or the engine's `update()`. All three read `engine.data` directly (roads,
airport, landmarks, `sampleSdf`), so they work correctly even while terrain/city/airport/landmarks
are still stubs — only the geometry they'd otherwise sit next to is missing.

### Road traffic (`roadTraffic.js`)
* Filters `engine.data.roads` to MOTORWAY/TRUNK/PRIMARY/SECONDARY everywhere, TERTIARY only within
  ~3.2 km of the Ferry Building (downtown), skips TUNNEL segments and sub-8 m stubs. Golden Gate /
  Bay Bridge deck segments are ordinary qualifying MOTORWAY roads with `pts.y` already at deck
  height (per A's contract), so bridge traffic falls out for free with no special-casing.
* **Routing**: each qualifying road keeps its cumulative arc-length table; vehicles advance along
  it and, on reaching an end, look up other qualifying roads sharing that point (spatial hash,
  quantized to 1.5 m cells, ~2.2 m match tolerance) and continue onto a random one (respecting
  ONEWAY), or reverse ("bounce") at a genuine dead end. Right-hand lane offsets: lateral offset is
  `(lane+0.5)*laneWidth` applied along the *current travel direction's* right-hand vector, which
  automatically lands opposing traffic on the opposite side without extra sign-flipping logic.
  Oneway (motorway-only) roads spread all lanes across the width instead.
* **Density / range**: a spatial-grid query (`engine.data.roads.grid`) refreshes a weighted "nearby
  roads" pool every ~1.7 s around the camera (motorway roads weighted ×4 over tertiary); vehicle
  slots outside ~3.2 km respawn onto that pool. `activeCount` per vehicle type scales with
  `settings.traffic` (25%..100% of max). Max instances: 380 cars, 64 vans, 20 buses, 30 semis.
  Buses skip motorways; semis only use motorway/trunk/primary.
* **Rendering**: 4 procedural low-poly geometries (car/SUV via per-instance scale variety, van,
  fixed-livery transit bus, semi tractor-trailer) built from boxes/cylinders merged once
  (`BufferGeometryUtils.mergeGeometries`), painted with vertex colors (glass/tires fixed, body
  panels white so `InstancedMesh.instanceColor` tints them — weighted realistic color palettes).
  One `InstancedMesh` per type (4 draw calls) + 2 shared additive light-sprite pools (headlights,
  taillights — see `billboards.js`), 2 lights/vehicle/pool. Vehicles also pitch a little to match
  road slope (freeway ramps, hills) from the 3-D tangent, at no extra query cost.

### Boats (`boats.js`)
* Ferry Building ↔ Sausalito and ↔ Oakland routes, plus an ocean ↔ Port-of-Oakland container-ship
  route through the Golden Gate, are built with `buildWaterRoute()`: a straight line between the
  two shore points is iteratively pushed away from land using the gradient of
  `engine.data.sampleSdf` (finite differences) and lightly smoothed — no hand-authored waypoints,
  and it works for any two coastal points. Ferries/ship ping-pong the route with a ~25-35 s pause
  at each end (simulated loading). Sailboats/tugs/motorboats wander a region (Alcatraz, Crissy
  Field, off Sausalito) steering at a limited turn rate toward a random water-rejection-sampled
  target (`sdf < -25`) within radius, re-picking on arrival.
* Hulls are a stretched box + a 45°-rotated diamond box at the bow (tapers to a point with zero
  custom geometry); ferries are twin-hulled catamarans, the container ship carries ~150-200
  procedurally colored stacked containers plus a bridge superstructure, sailboats get a mast +
  2 flat triangular sails (heel angle driven by `env.wind` vs. heading). One `InstancedMesh` per
  kind (ferry/container/tug/motorboat/sailboat — 5 draw calls; only motorboats are per-instance
  color-tinted, the rest use a fixed baked livery). Gentle sinusoidal bob per boat.
* **Wakes**: a 650-slot ring-buffer pool of flat additive-blended quads. Each moving boat emits a
  pair (port/starboard) every ~0.5-0.7 s from its stern; each puff's world position keeps drifting
  outward from its spawn point at `tan(19.47°)·speed` (the Kelvin-wake half-angle) as it ages in the
  fragment/vertex data, so the classic V-trail falls out from ~15 lines of CPU code updating
  transforms once/frame, no per-puff simulation needed. Fades and grows with age, one draw call.
* Navigation lights (red/green/white, masthead white on power-driven vessels only) via the shared
  billboard pool. No camera-range culling — the whole bay only ever holds ~17 boats.

### AI air traffic (`airTraffic.js`)
* Arrivals: spawn 12 km out on the extended final for 28L/28R (real runway ends/headings from
  `core/spawns.js:findRunwayEnd`, itself backed by `engine.data.airport` with a coordinate
  fallback), fly a straight 3° glideslope (`y = fieldElev + remaining·tan3°`) at ~74 m/s with a
  short pitch flare in the last 150 m, touch down ~320 m past the threshold, decelerate over a
  ~1.5 km rollout, then despawn. Departures: spawn at 01L/01R, accelerate down the runway
  (constant accel to ~72 m/s / rotation), pitch up into a 13° climb, then after ~8 s turn gently
  (3.2°/s, banking in) until despawning past 780 m AGL / 6.8 km out.
* Two body shapes (narrowbody ~38 m ≈ A320/737, widebody ~58-64 m ≈ 777), each with 2 baked
  liveries (paint, not instance-tinted) = 4 `InstancedMesh` pools, 12 aircraft capacity total.
  Fuselage = cylinder + nose cone + tail cone, flat quad wings/stabilizers + a triangular fin
  (all merged into one static geometry per pool). Nav (red/green), a randomly-phased flashing
  beacon, flashing wingtip strobes and a bright forward landing-light sprite (on during
  approach/climb-out below ~460 m) share one billboard pool (12 aircraft × 6 lights).
* **Safety**: computed per-runway occupancy (player projected onto the runway rectangle, ±20 m /
  ±70 m buffers) suspends *all* motion for aircraft using that runway while the player sits on it.
  Independently, any AI aircraft within 300 m of `engine.aircraft.player.pose.position` is hidden
  (not despawned) for that frame. `settings.traffic` scales max concurrent aircraft 3..8.

### Shared (`billboards.js`, `util.js`)
* `createLightPool(capacity, {nightFade, floor, soft})`: one `InstancedMesh` of camera-facing
  additive quads (billboarding + a soft radial falloff computed entirely in a `MeshBasicMaterial`
  `onBeforeCompile` patch — view-space offset from `instanceMatrix`'s translation/scale, so log
  depth and instancing come for free from the built-in chunks). `instanceColor` carries linear HDR
  color × intensity (values >1 are fine, HDR pipeline). A per-vehicle min-angular-size floor
  (`size = max(base, distanceToCamera * k)`) keeps lights from vanishing at distance — this is what
  makes freeway light streams and the lined-up final-approach lights read from far away.
  **Lesson learned**: `MeshBasicMaterial` only declares the `vUv` varying when a texture map is
  set; these materials have none, so the glow falloff carries its own `vXY` varying instead of
  referencing `vUv` (an earlier version referenced `vUv` and failed to compile — fixed).
* `util.js`: seeded PRNG, procedural colored box/cylinder/cone/triangle/quad builders (paint via a
  `color` vertex attribute so `InstancedMesh.instanceColor` can tint), heading/pitch/roll →
  quaternion (matches the engine-wide heading convention, derived and cross-checked against
  `geo.dirOfHeading`), baked-grid spatial queries, and the water-route relaxer.

All instanced meshes set `frustumCulled = false` (they represent spatially-distributed systems, not
single localized objects — matches the sky/ocean precedent in ARCHITECTURE §5) and use
`DynamicDrawUsage` on the buffers touched every frame. No per-frame allocations in the hot loops
(scratch `Vector3`/`Quaternion`/`Matrix4` are module-level and reused).

## Public API
```js
engine.traffic = { name:'traffic', order: ORDER.TRAFFIC, update(dt), dispose(),
  subs: [{ label:'roads'|'boats'|'air', sub }] }   // sub.debugBoats / sub.debugActive for debugging
```
Responds to `'spawn'` (roads: drop the nearby-pool cache and re-place every vehicle next frame;
air: clear all active aircraft) and `'settings'` (`key==='traffic'` or `'quality'`: rescale active
counts). Everything else is internal.

## How to test
```
node tools/shot.mjs --url "/?autostart=1&test=1&only=terrain,water,traffic&time=13" --w 960 --h 540 --out shots/I/00.png
node tools/shot.mjs --url "/?autostart=1&test=1&only=terrain,water,traffic" --w 960 --h 540 --steps shots/I/steps1.json
```
`shots/I/steps1.json` finds a real nearby motorway / the real Golden Gate & Bay Bridge deck
coordinates / real place coordinates via `engine.data` inside `--eval` (no hand-guessed
coordinates), and uses the `debugBoats`/`debugActive` accessors above to lock the camera onto the
container ship / an arrival even though their exact position is randomized. Motion: two shots a
few frames apart at the same fixed camera show vehicles/boats/aircraft at different positions
(confirmed — traffic keeps moving under `engine.setPaused(true)` since only the FDM/physics fixed
step is paused, not `update()`).
Since `city`/`airport`/`landmarks` are still stubs as of this writing, shots taken with
`only=terrain,water,traffic` correctly show no roads/runway/bridge geometry underneath — only the
vehicles/boats/aircraft, which is expected at this integration stage.

## Screenshots (`shots/I/`)
* `01-freeway-day.png` / `02-freeway-night.png` — nearest real motorway (US-101) segment to SFO,
  300 m up, day vs. night (headlight/taillight streams).
* `03-gg-deck-day.png` — Golden Gate deck centerline (from `engine.data.landmarks`), close-up.
* `04-baybridge-night.png` — Bay Bridge west span deck midpoint, ~800 m out, night.
* `05-alcatraz-boats.png` — sailboats/wander area near Alcatraz, day.
* `06-container-ship.png` — the container ship, located via `debugBoats`, near the Golden Gate.
* `07-arrivals-air.png` — a 28L/28R arrival on final, located via `debugActive`.

## Known issues / simplifications
* No literal retractable landing-gear geometry on AI airliners (the visual cue is the landing-light
  sprite instead) — kept out to stay within the low-poly/perf budget for background traffic.
* Wake-puff pool (650) can run out under `traffic=1.0` with most of the 17 boats moving at once;
  the ring buffer then recycles the oldest puff early (a wake looks a little shorter than its full
  ~6-11 s life), never a crash. Cheap to raise if it looks thin.
* Road connectivity uses a local (2.2 m) endpoint match, matching the brief; a very small fraction
  of near-misses in the source data could bounce instead of continuing — not observed but not
  exhaustively audited across all ~129k roads.
* Air traffic's departure/arrival profile is scripted kinematics (not the real FDM) — tuned to look
  right, not to be flight-test accurate.
* Not yet re-checked against a finished landmarks/airport/city (they're stubs as of this writing) —
  worth a follow-up look once E/F/D land, in particular: (1) bridge deck traffic against the actual
  rendered bridge geometry, (2) whether `world.getGround`-registered runway surfaces should be
  preferred over the raw `findRunwayEnd` heading for AI aircraft, (3) light intensity balance next
  to the finished street lights / building windows.

## Requests to coordinator
* None blocking. `engine.data.roads.grid` / `sampleSdf` / `landmarks.bridges.*` / `findRunwayEnd`
  covered everything this module needed — no data or core API gaps found.
