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
| `vehicles.js` | procedural low-poly geometries (car 80 tris, heavy truck/bus, container ship with random container stacks, tug, catamaran ferry, sailboat, motorboat) + car/truck lamp layouts |
| `lights.js` | `createLampRig()` (lamp quads that share the vehicle InstancedMesh's `instanceMatrix` → zero CPU), `DynamicLights` (CPU-written sprites) — HDR, depth-writing, min pixel size, directional lobes, blink / double-flash |
| `tools/I/convert_aircraft.sh` | extra liveries (Southwest 737-300, United Express / Alaska E175, Singapore A350-900, Lufthansa 747-400) via M's converter → `models/traffic/ac/` |
| `tools/I/smoke.mjs` | Node test: builds all routes from the real graph, runs the per-frame placement for 3 cameras (timings, NaN check) |
| `tools/I/probe.mjs` | Node: road-graph statistics by class |

Assets: `models/traffic/ac/*/model.glb` (5 liveries, 0.92 MB). F's 15 liveries in `models/airport/ac/` are loaded read-only
(shared, not duplicated). Everything else is procedural.

## API (`engine.traffic`)
* `getStats()` → `{ cpuMs, buildMs, lights, roads: { routes, streams, cars (slots), km, visible, heavy, chunks, ms }, air: { agents, liveries, arrivals, departures, goArounds, ms }, boats: { boats, sailboats, ferries, ships, visibleSail, wakes, ms } }`
* `setEnabled(bool)`; settings key `traffic` (0 = off … 1) scales density, radius, instance caps, airliner pool, boat count.
* `air.list()` → `[{ id, phase, x, y, z, hdg, v }]` (tests); `boats.where('ship'|'ferry', i)`; `roads.sample(i)`.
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
main component of the taxi graph) and `getTaxiNetwork()` from F. Arrivals spawn as 28L/28R pairs every 85–125 s at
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
Wakes: one transparent InstancedMesh (procedural Kelvin-V + prop-wash canvas texture), size ∝ length × speed.

## Performance
(fill in: SwiftShader numbers from the test runs)

## Known issues / TODO
* Cars pass through each other at intersections (no signals / junction logic); route ends appear/disappear with a
  45 m scale fade.
* AI airliners keep the gear down (FlightGear AI models have no gear animation after conversion); no reverse thrust /
  spoilers. AI–AI ground conflicts only use a forward cone (rare overlaps on crossing taxiways).
* Sailboat sails are fixed along the hull (no points of sail); boats do not avoid each other.
* Container ship docking is a 180° turn during the dwell (no berthing manoeuvre).

## Credits
* AI airliner models and liveries: **FlightGear AI aircraft** (fgdata `AI/Aircraft`, GPL-2.0) — 737-300 Southwest,
  ERJ-175 United Express / Alaska, A350-900 Singapore, 747-400 Lufthansa (converted by I with agent M's converter), plus
  F's 15 conversions (737-800, A320/A321, 777-300ER, 787-8/-9 liveries; see F.md). Livery/model authors per fgdata.
* Road graph: A2 (Overture Maps Foundation / OpenStreetMap contributors, ODbL). Bridge lanes: E. Taxi network/stands: F
  (X-Plane Scenery Gateway apt.dat via fgdata, GPL-2.0; OSM gates).
* Everything else (vehicles, boats, wakes, lights, simulation) is procedural code by I.
