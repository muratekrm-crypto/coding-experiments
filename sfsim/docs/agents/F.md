STATUS: v1 — SFO pavement + FAA markings, apt.dat linear features, full lighting (runway/ALS on piers/PAPI/taxi/beacon/guard), signs, tower, jet bridges, windsocks, ILS, parked airliners, KOAK lights, physics surfaces, stands + taxi network API.

# F — San Francisco International (KSFO)

## Files
| file | content |
|---|---|
| `src/world/airport/index.js` | `create()` → `engine.airport` system; builds everything, per-frame uniforms, API |
| `src/world/airport/pavement.js` | runway meshes + shader (procedural FAA markings), taxiway/apron mesh + shader, linear-feature ribbons, physics surfaces |
| `src/world/airport/layout.js` | light layout: HIRL (yellow caution zone, red displaced area), centreline (white → red/white → red), TDZ, threshold/end + wing bars, ALS per apt.dat code (ALSF-1/2, SSALR/SSALF/SALS, MALSR/MALSF/MALS, ODALS) with sequenced flashers, REIL, PAPI-4 / VASI, lights along linear features, runway guard lights |
| `src/world/airport/lights.js` | `LightSet` + `createLightField` — one instanced HDR sprite field (additive, directional colours, modes: steady / sequenced flash / PAPI / pulse / rotating beacon / flashing) |
| `src/world/airport/signs.js` | apt.dat row-20 signs → Canvas atlas + one merged mesh (lit at night) |
| `src/world/airport/objects.js` | tower, jet bridges, ALS piers, ILS LOC/GS, blast fence, windsocks, floodlight masts + light pools, vehicles, parked airliners |
| `tools/F/build.py` | apt.dat (KSFO) + Overture gates → `models/airport/ksfo.json` |
| `tools/F/convert_aircraft.sh` | FlightGear AI liveries → `models/airport/ac/<id>/model.glb` via M's converter |
| `models/airport/ksfo.json` | lines, lightLines, signs, windsocks, beacon, tower, startups, stands, taxi graph (≈ 470 KB) |
| `models/airport/ac/*/model.glb` | 15 parked-airliner liveries (≈ 2.4 MB) |

## API (`engine.airport`)
* `getStands()` → `[{ name, ref, x, z, y, heading /*deg true, nose direction*/, size: 'medium'|'heavy', terminal, jetway, nose: {x,z}, occupied }]`
  (62 stands: 61 gates from Overture/OSM `aeroway=gate` points, nose position from the apt.dat lead-in line or 7 m from the facade; + apt.dat startups). `occupied` = a static airliner is parked there.
* `getTaxiNetwork()` → `{ nodes: [{x, z, y, kind: 'taxi'|'runway', runway?}], edges: [[a, b, lengthM, 'taxi'|'runway'|'link']] }` —
  apt.dat yellow centrelines resampled at ~20 m + runway centrelines (60 m) linked to taxi nodes within 45 m.
* `getRunways()` → runway ends (ident, x, z, y, heading, displaced), width, length.
* `stats` → `{ drawCalls, triangles, lights, surfaces, stands, buildMs }`, `group` (THREE.Group).
* Physics: `engine.world.addSurface` for every runway (50 m segments incl. shoulders/blast pads) and every
  taxiway/apron polygon (clipped to 50 m cells), height = max terrain height in the piece (+2 cm).
* Collider: tower (capsule r 9 m, 71 m). Building exclusion: tower (r 16 m). `engine.data.airport.tower` is moved to the 2016 tower (see Known issues).

## Rendering notes
* All pavement meshes sample A1's heights per vertex and are **pulled toward the camera in the vertex shader**
  (`mv.xyz *= 1 - k`, k = 0.0011 aprons, 0.0016 runways, 0.0022 lines): screen position unchanged, depth
  moves ~k·distance → no z-fighting with the terrain at any distance (log depth ignores polygonOffset).
* Markings are analytic and box-filtered with the pixel footprint (`fwidth`) → crisp at 10 ft, no shimmer
  far away; designators from a runtime glyph atlas sampled with `textureGrad`. Linear-feature ribbons grow
  to ≥ 1.2 px and the pattern coverage fades accordingly.
* Runway base colour = A1's orthophoto with painted marks suppressed (luminance clamp to the local mip-5
  median) × procedural asphalt (paving lanes, patches, aggregate, grooves) + tyre rubber in the TDZs; the
  outer 2 m fade into the terrain (alpha) → no seams with the surroundings.
* Lights: one instanced field for SFO (6.5 k lights), one for KOAK (664), one for object lights (masts, ILS,
  obstruction). Sprite size = max(physical, 2.2 px); intensity × (physical/size)^p with p = 2 by day (physical
  inverse-square: no glare pile-up at the runway vanishing point) → 1.25 at night (lights carry across the Bay).
  Per-light day factor `mix(day, 1, env.nightFactor)`: runway edge 0.08, centreline/TDZ 0.15, threshold 0.2,
  ALS 0.2, flashers/PAPI/REIL/guard 0.4, taxiway 0 (off by day). Directional lights use `dot(view, dir)^beam`
  lobes (floor 4 %) and a second colour for the back side (threshold green/end red, caution-zone yellow,
  centreline red/white by remaining distance). PAPI: white above its switch angle (2.5/2.83/3.17/3.5°), red below,
  evaluated per frame from the camera elevation angle; ALSF-2 / SSALF / MALSR flashers run the 2 Hz "rabbit".

## Performance (SwiftShader 960×540, `only=terrain,water,airport`)
* Airport group: **31 meshes** (4 runways, 1 taxiway/apron, 1 line ribbons, 1 signs, tower 4, windsocks, pools,
  2 instanced primitives (all boxes / all cylinders), 3 light fields, ~12 instanced airliner liveries) →
  ≤ 35 draw calls (+ shadow casters), **≈ 0.37 M triangles** incl. 49 parked airliners (budget 150 / 1 M).
* Lights: **6,488 SFO + 664 KOAK** instanced sprites (runway + ALS 2,146, PAPI/VASI 26, taxi/guard 4,300).
* Physics surfaces: 2,463 (runways in 50 m segments, taxiway/apron 50 m cells).
* Build ≈ 1.3 s on SwiftShader at load (JSON parse, triangulation, ~6 k height samples); per-frame update
  < 0.05 ms (uniforms + 8 windsock matrices), no allocations.
* Assets: `models/airport/ksfo.json` 470 KB + `models/airport/ac/` 2.4 MB (15 GLBs, meshopt) ≈ 2.9 MB (budget 10).

## How to regenerate
```
python3 tools/F/build.py                 # apt.dat + Overture gates -> models/airport/ksfo.json
sh tools/F/convert_aircraft.sh           # FG AI liveries -> models/airport/ac/<id>/model.glb (needs tools/M)
```

## Tests / screenshots (`shots/F/`, 960×540 SwiftShader)
* `/?autostart=1&test=1&only=terrain,water,airport&spawn=sfo-01r&camera=cockpit&time=14` (+ steps) → **ok: true**,
  no engine/console errors: `05_cockpit_day`, `06_tower_day` (camera in the new cab), `07_closeup_10ft` (M / 1L-19R
  hold sign, parked liveries, floodlight masts), `08_chase_golden` (edge/centreline/end/taxi lights at dusk),
  `09_cockpit_night`.
* `/?autostart=1&test=1&only=terrain,water,airport&spawn=sfo-28l-final&paused=1` → **ok: true**: `10_final28l_day`,
  `11_final28l_night`, `12_overview3000_night` (whole field lit, both 28 ALS lines on their piers over the Bay).
* Diagnostics: `01_cockpit_day`, `02_thr01r_air` (markings from 400 ft), `03_terminal_air` (49 parked airliners,
  tower), `04_final28l_2km`.
* With `city` added the same run loads without errors, but SwiftShader frames took > 240 s on the shared machine
  (screenshot timeout), so no city screenshots were taken.
* The faint large disc around the view centre in cockpit views (also at night) is the landing-light glare/beam
  cone of the player aircraft (M), not an airport light.

## Known issues / todo
* apt.dat in fgdata is the 2013 KSFO (no 1300 gate records, no 1201 taxi network): stands come from OSM gate
  points (nose position from the apt.dat lead-in lines where they exist), the taxi graph from the painted
  centrelines — good for AI traffic, not a certified routing graph.
* The 2016 tower is a lathe + fins approximation of the "torch" shape (no textures). It stands at the real
  position found in A1's LiDAR (71 m peak at x −327, z 12109; the apt.dat viewpoint is the old T2 tower), and F
  **overrides `engine.data.airport.tower` {x, z, ground, y = ground + 61}** at create time so H's tower camera
  sits in the new cab; the LiDAR building there is excluded (r 16 m).
* No hangar models (the United maintenance base comes from D's LiDAR buildings); vehicles are box models.
* Light pools are additive ground decals (no albedo modulation); floodlights sit at every other jet bridge.
* Parked airliners use FlightGear AI models (~3–4 k triangles each): good at gate distance, simple up close.
* Stop bars only on ILS hold lines (apt.dat has no stop-bar codes for KSFO); runway status lights not modelled.

## Requests
* A1: `engine.data.airport.pavements` without the apt.dat texture heading → concrete slab joints are axis-aligned
  (F could read it from apt.dat itself; low priority).
* H: the tower camera reads `engine.data.airport.tower` lazily — F moves it to the 2016 cab (no change needed).

## Credits
* Airport layout, linear features, signs, lighting codes: **X-Plane Scenery Gateway** KSFO/KOAK via FlightGear
  `fgdata/Airports/apt.dat.gz` (GPL-2.0).
* Gate positions: Overture Maps Foundation / **OpenStreetMap contributors** (`aeroway=gate`, ODbL).
* Parked airliners: **FlightGear AI aircraft** (fgdata `AI/Aircraft`, GPL-2.0): 737-800 (Brett Harrison et al.),
  A320/A321, 777-300ER, 787-8/-9 and their livery authors; converted with agent M's converter.
* Everything else (tower, jet bridges, piers, signs, markings, lights) is procedural.
