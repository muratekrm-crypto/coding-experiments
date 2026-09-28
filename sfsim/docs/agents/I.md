# I — Traffic / living world (`src/world/traffic/` → `engine.traffic`, ORDER.TRAFFIC)

STATUS: v1 — road traffic on A2's major-road graph + E's bridge lanes (instanced cars/trucks/buses, HDR head/tail
lights at night), AI airliners at SFO (paired 28L/28R 3° approaches, flare/roll-out, taxi-in to free stands on F's taxi
network, turnaround, pushback, taxi-out, 01L/01R departures with climbing turns, go-around if the player blocks the
runway), boats (ferries on real routes, container ships + tugs Golden Gate ↔ Port of Oakland, ~90 sailboats,
motorboats, V wakes, wave bobbing, night navigation lights).

## Files
| file | content |
|---|---|
| `index.js` | `create()`: builds roads / air / boats (each isolated in try/catch → warning), one shared `DynamicLights`, settings hook, per-frame update, API |
| `roads.js` | `buildRoutes()` (graph edge chaining, E-lane routes, resampling to ≤ 24 m, heights), `RoadTraffic` (stateless lane streams, chunk grid, frustum/distance culling, instancing) |
| `air.js` | `AirTraffic`: runways/stands/taxi graph (Dijkstra), GLB liveries → one InstancedMesh per livery, agent state machine, lights |
| `boats.js` | `BoatTraffic`: ferry/ship shuttles (trapezoid speed profile, dwell + slow turn at the dock), sailboat/motorboat loops validated against `world.isWater`, wakes, lights |
| `vehicles.js` | procedural low-poly geometries (car 72 tris, heavy truck/bus, container ship with random container stacks, tug, catamaran ferry, sailboat, motorboat) + car/truck lamp layouts |
| `lights.js` | `createLampRig()` (lamp quads that share the vehicle InstancedMesh's `instanceMatrix` → zero CPU), `DynamicLights` (CPU-written sprites) — HDR, depth-writing, min pixel size, directional lobes, blink / double-flash |
| `tools/I/convert_aircraft.sh` | extra liveries (Southwest 737-300, United Express / Alaska E175, Singapore A350-900, Lufthansa 747-400) via M's converter → `models/traffic/ac/` |
| `tools/I/smoke.mjs` | Node test: builds all routes from the real graph, runs the per-frame placement for 3 cameras (timings, NaN check) |
| `tools/I/air_smoke.mjs` | Node test: airliner state machine on F's real stands / taxi network (models stubbed), N sim-minutes |
| `tools/I/probe.mjs` | Node: road-graph statistics by class |

Assets: `models/traffic/ac/*/model.glb` (5 liveries, 0.92 MB). F's 15 liveries in `models/airport/ac/` are loaded read-only
(shared, not duplicated). Everything else is procedural.

## API (`engine.traffic`)
* `getStats()` → `{ cpuMs, cpuMsMax, buildMs, lights, roads: { routes, streams, cars (slots), km, visible, heavy, chunks, ms, msMax }, air: { agents, liveries, arrivals, departures, goArounds, ms, msMax }, boats: { boats, sailboats, ferries, ships, visibleSail, wakes, ms, msMax } }`
  (`ms` = median of the last 64 frames, `msMax` = worst of them)
* `setEnabled(bool)`; settings key `traffic` (0 = off … 1) scales density, radius, instance caps, airliner pool, boat count.
* `air.list()` → `[{ id, phase, x, y, z, hdg, v }]` (tests); `boats.where('ship'|'ferry', i)`; `boats.timeAt('ship'|'ferry', i, s, dir)`
  (next sim time a boat is at arc length s — e.g. `engine.time.simTime = boats.timeAt('ship', 0, boats.ships[0].path.s[3] + 350, 1)`
  puts the inbound container ship just inside the Golden Gate); `roads.sample(i)`.
* Everything is a function of `engine.time.simTime` (cars, boats) or sub-stepped from its delta (airliners, ≤ 15 min per
  frame), so pause, time acceleration and test time jumps work.
* `roads`, `air`, `boats`, `group` (THREE.Group, added to the scene).

## How it works
**Roads.** `buildRoutes` chains directed graph edges of one class (motorway, trunk, primary, secondary, tertiary,
motorway/trunk links) greedily into long routes (straightest continuation, ≤ 53° turn, ≤ 25 km), E's lane paths become
one-lane "bridge" routes (graph edges within ~50–100 m of E's lanes and flagged bridge/motorway are dropped — no
double traffic on the Golden Gate / Bay Bridge / San Mateo). Heights: bridge vertices > 2.5 m above the terrain keep
A2's deck height (LiDAR), tunnels keep A2's height (below ground → hidden), everything else samples A1's terrain
(`world.getTerrainHeight`) every ≤ 24 m. Lanes: one-way carriageways `(i − (n−1)/2)·3.6 m`, two-way `(i + ½)·3.3 m` to the
right; inner lanes 5 %/lane faster → overtaking across lanes, never within a lane. Each lane stream stores sorted
offsets; car k is at `s = (offset_k + v·t) mod L` (sim time) → no state, no off-screen simulation, stable under pause /
time jumps. Per frame: 1 km grid of 320 m route chunks → chunks within the class radius (motorway 5.2 km, trunk 4.5,
primary 3, secondary 2.3, tertiary 1.5, links 2.6, bridges 7 km; ×(0.5+0.5·traffic); motorway/bridges ×1.5–1.7 at
night) and inside the frustum, sorted into 8 distance bands, expanded nearest-first up to the caps (4000 × traffic cars,
520 × traffic heavies). Non-looping route ends fade (scale) over 45 m. Density = Sunday time-of-day profile
(0.12 at 4 am … 1.0 at 13–17 h) × traffic; each car has a fixed presence threshold (no reshuffling).
Vehicles: 16 car colours (white/black/grey/silver-heavy mix), sedan/SUV/van proportions by instance scale, box trucks,
buses, semis; pitch follows the road grade.

**Air.** Runways from `engine.data.airport`; stands (`getStands()`, unoccupied by F's parked aircraft, entry node in the
main component of the taxi graph; stands where F parks a static airliner are only used as sinks when no free stand
is left — the arrival taxis in and merges into the parked model) and `getTaxiNetwork()` from F. Pools: airborne
arrivals ≤ 4 + 4·traffic, ground agents ≈ 4 + 8·traffic, ≤ 3 per livery. Arrivals spawn as 28L/28R pairs every 85–125 s at
17.5 km (≈ 3,100 ft) and fly the 3° glide path (aim point 300 m, TCH ≈ 16 m), 82 → 64–74 m/s (type), flare over 420 m,
roll-out at −2.1 m/s² to 13 m/s, then Dijkstra (runway edges ×30, links ×2.5 → exits at the first link) to a free stand
with a 2-pass Chaikin-smoothed path; taxi 10.5 m/s straight, 7/4.5 m/s in turns, stops for AI/player ahead (70 m cone,
deadlock breaker after 40 s). Turnaround 4–11 min, 60 s pushback (38 m straight + 90° arc), taxi-out to 01L/01R, line up
and wait until the runway is free (55 s occupancy, no arrival within 2.5 km / rolling out, player not on the runway),
take-off (1.7–2.1 m/s², rotate 68–82 m/s, 5.5–7° climb), climbing turn at 380 m to ~95–125° or ~290–315°, despawn at
24 km / 3,200 m. Go-around (6° climb, straight out) when the player is on/near the landing runway (< 120 m AGL) with the
arrival < 3.5 km out. Initial population: 4 arrivals per runway (2.6–18 km), parked aircraft (two push back within 30 s).
Lights: nav (red/green/white), beacons (top/bottom, 1 Hz), strobes (double flash) on the runway/airborne, landing
lights (forward lobe, 380) on final < 16 km / runway / climb < 1,500 m, taxi light while taxiing.

**Boats.** Waypoint routes in lat/lon (converted with `geo.js`): Ferry Building ↔ Sausalito, ↔ Larkspur (east of
Angel Island), ↔ Oakland Jack London, ↔ Alameda Main St, Pier 33 ↔ Alcatraz; container ship route from 10 km outside the
Golden Gate, under the bridge, south of Alcatraz, between SF and YBI under the west span, south of YBI to the Oakland
Outer Harbor (two ships, 12–13 kt, 25 min dwell), three tugs escort ship 0 over its last 4.5 km (idle at the turning
basin otherwise). Sailboats/motorboats on elliptical loops (180–900 m / 300–1400 m) in 7 areas (Cityfront/Crissy
Field, central Bay, south of Alcatraz, Richardson Bay, Berkeley Circle, Raccoon Strait, off the Golden Gate), each loop
checked on water at 16 points (+60 m). Heel 8–20° to leeward (wind from ~290°), pitch/roll swell, y = `water.getWaveHeight`.
Wakes: one transparent InstancedMesh (procedural Kelvin-V + prop-wash canvas texture), size ∝ length × speed, drawn
after T's transparent water (renderOrder 6 > 5) 0.3–0.5 m above the local wave height. Waves are sampled only within
2.5 km of the camera; small boats beyond 10 km are not drawn. Night: sidelights, stern/masthead lights, ferry windows.

## Performance
* Load: road graph (A2, 1.9 MB) + route build (4,330 routes, 3,504 km of directed lanes, 79 k car slots, 13 k chunks)
  ≈ 0.35 s in Node / ~1 s in SwiftShader; airliner GLBs load in parallel (boot waits ≤ 30 s, then continues and they
  appear when ready); total `buildMs` 2.4–3.0 s under SwiftShader.
* Per frame (`getStats()`, median of the last 64 frames): Node/V8 without rendering load — roads 0.07–0.12 ms for
  350–800 visible cars, air 0.02–0.03 ms for 28 agents. SwiftShader (CPU shared with the software GPU):
  full module set incl. city, 1,500 ft over the Bay Bridge approach, `high`: **0.8 ms median** total (roads 0.4–0.5 ms
  for 1,300–1,430 visible cars + 145–177 heavies, air 0.1 ms, boats 0.2 ms; headless timer resolution 0.1 ms), worst
  frames 3–7 ms (JIT warm-up, Dijkstra when a taxi leg starts, time jumps). Zero allocations per frame in the hot paths (typed arrays, preallocated temps, no closures);
  Dijkstra runs only when an airliner starts a taxi leg.
* Draw calls (measured with `setEnabled(false)`): Bay view with 95 sailboats, ferries, ships +31 calls
  (148 vs 117, incl. shadow cascades), +59 k triangles; downtown/Bay Bridge view with the city (1,434 cars): +79 calls
  (319 vs 240) and +1.5 M triangles over all passes — measured before car shadows were limited to < 350 m AGL and
  sailboat/motorboat shadows switched off (the bulk of those triangles were car shadow-cascade passes). Budget 100.
  Meshes: cars 1, heavies 1, car lamps 1, heavy lamps 1, dynamic lights 1, one per visible airliner livery (bounding
  sphere per frame → culled per camera / shadow cascade; shadows only within 1.8 km), ferries, ships, tugs,
  sailboats, motorboats, wakes (1 each). Triangles: car 72, truck/bus 96, container ship 1,023, ferry 246, tug 93,
  sailboat 61, motorboat 47, airliners 3.6–7 k (FlightGear AI).
* Assets: `models/traffic/ac/` 0.95 MB (+ F's 2.4 MB shared). Budget 10 MB.

## Tests
* `node tools/I/smoke.mjs` — road routes from the real graph + per-frame placement at 3 cameras (ms, NaN check).
* `node tools/I/air_smoke.mjs [minutes]` — airliner state machine on F's real stands/taxi data (models stubbed):
  phases reached, arrivals/departures, NaN check, ms/frame. 30 sim-minutes: 36 arrivals, 23 departures, 3–6 on final.
* App (SwiftShader, `ok: true` in every run): `only=terrain,landmarks,airport,traffic` (shots 01–10),
  `only=terrain,water,landmarks,airport,traffic` (11, 12 + draw calls + movement), `only=terrain,water,landmarks,
  airport,city,traffic` (ok, 60 s load, day + night stats), `only=traffic` (ok, 17 s load: no bridge lanes, arrivals
  only — no taxi network without F — boats still placed from A1's water mask).
  Movement check: `engine.time.simTime += 30` → ferry 0 leaves its slip (s 0 → 35 m), arrivals advance ~2.1 km.
* Shots (`shots/I/`): `01_baybridge_day`, `02_baybridge_night`, `03_sfo_day` (arrivals string on the 28s),
  `04_arrival_close` (United 737-800 on short final, landing lights of the following arrivals), `05_taxi_close`
  (Southwest 737-300 pushback), `06_cars_close` (US-101 cars/trucks with shadows), `07_sfo_dusk` (US-101 light
  rivers), `08_baybridge_night_side`, `09/10_diag_on/off` (A/B: the RGB smudges on freeways are in A1's imagery),
  `11_bay_boats` (Sunday sailboats around Alcatraz from 1,500 ft), `12_goldengate_ship` (container ship under the GG).

## Known issues / TODO
* Cars pass through each other at intersections (no signals / junction logic); route ends appear/disappear with a
  45 m scale fade.
* AI airliners keep the gear down (FlightGear AI models have no gear animation after conversion); no reverse thrust /
  spoilers. AI–AI ground conflicts only use a forward cone (rare overlaps on crossing taxiways).
* Sailboat sails are fixed along the hull (no points of sail); boats do not avoid each other.
* Container ship docking is a 180° turn during the dwell (no berthing manoeuvre).
* Wakes were invisible in shot 12 (drawn before T's transparent water); fixed afterwards (renderOrder 6, lifted above the
  crests) but not re-shot (screenshot budget used up) — verify in the next integration shot.
* Late changes also not re-shot: car shadows only below 350 m AGL, no sailboat/motorboat shadows, departures avoid the
  runway the player occupies (the default `sfo-01r` spawn → AI departures use 01L).
* Close to the ground, route ends (every few hundred metres in the city grid) show cars growing/shrinking over 45 m.
* A large sim-time jump costs one long frame (airliners are sub-stepped at 0.25 s: +400 s ≈ 90 ms once); cars and boats
  are closed-form and jump for free. Final eval-only check of the last changes: `only=terrain,water,airport,traffic`
  → ok, no errors, car shadows off at 457 m, 120 wakes drawn after the water, full airliner phase mix after +400 s.

## Requests to other modules
* A1: the orthophoto shows moving-vehicle "rainbow ghosts" (red/green/blue smudges, band misregistration) on freeways
  (e.g. US-101 at SFO, shots 09/10) — they read as coloured blobs under I's real cars; a de-ghosting pass (chroma
  clamp along road polylines) would help.
* F: `getStands()` could expose the stand type (cargo/remote) — I uses all stands with an entry node in the main
  taxi-graph component and treats F-occupied stands as sinks (arrivals merge into the parked model there).
* M: keeping the landing gear as a separate named node in AI conversions would allow gear retraction.

## Credits
* AI airliner models and liveries: **FlightGear AI aircraft** (fgdata `AI/Aircraft`, GPL-2.0) — 737-300 Southwest,
  ERJ-175 United Express / Alaska, A350-900 Singapore, 747-400 Lufthansa (converted by I with agent M's converter), plus
  F's 15 conversions (737-800, A320/A321, 777-300ER, 787-8/-9 liveries; see F.md). Livery/model authors per fgdata.
* Road graph: A2 (Overture Maps Foundation / OpenStreetMap contributors, ODbL). Bridge lanes: E. Taxi network/stands: F
  (X-Plane Scenery Gateway apt.dat via fgdata, GPL-2.0; OSM gates).
* Everything else (vehicles, boats, wakes, lights, simulation) is procedural code by I.
