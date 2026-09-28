# E — Landmarks (`src/world/landmarks/` → `engine.landmarks`)

STATUS: v1 — Golden Gate Bridge (hero), Bay Bridge (west suspension spans + YBI + SAS east span + Skyway),
Salesforce, Transamerica, Coit, Sutro, Ferry Building, City Hall, Palace of Fine Arts, Alcatraz, Fort Point,
Chase Center, 181 Fremont, Millennium Tower, Oracle Park, San Mateo Bridge. Full app `/?autostart=1&test=1&spawn=goldengate&aircraft=c172p&camera=chase&time=17.5`
→ `ok: true` (73 s load, 333 draw calls total); final module with `only=terrain,water,landmarks` day→night steps → `ok: true`, no console errors (162 calls, 1.52 M tris whole scene). Not done: Pier 39 details, Richmond–San Rafael and
Dumbarton bridges, Oakland container cranes (outside A2's Overture bbox / time).

## Files
| file | content |
|---|---|
| `index.js` | `create(engine)`: loads `models/landmarks/refs.json`, runs the builders (each isolated in try/catch → warning), one `THREE.Points` batch for all lights, LOD update per frame, API |
| `goldenGate.js` | GG Bridge: OSM stepped tower-leg plans extruded per level, portal struts with art-deco ribs/corbels, below-deck X bracing, saddle housings, piers; deck (road with 6 lanes + markings, moveable median barrier, orange traffic barriers, sidewalks, bar railing, lamp posts every 45.7 m), 7.62 m Warren stiffening truss + floor beams + stringers + bottom laterals, main cables (catenary, sag 145 m) + side spans, suspender pairs every 15.24 m, pylons S2/S1/N1, Fort Point arch (ribs + spandrels + bracing), approach bents, curved approaches from the Overture carriageways |
| `bayBridge.js` | West span (4 × 160 m braced towers, centre/SF/YBI anchorages, double-deck truss: upper WB, lower EB, cables, suspenders, The Bay Lights on the north suspenders), YBI tunnel portals, SAS (single 4-leg tower, cable loop with suspenders to the outer deck edges, twin box girders) + Skyway (twin concrete box girders, piers) |
| `sites.js` | Salesforce (tapered rounded square, facade, open crown lattice + LED "Day for Night"), Transamerica (frustum, wings, spire, base arcade), Coit (fluted shaft, observation level, crown), Sutro (3 inclined legs, arms, masts, red/white bands), Ferry Building (Overture footprint + clock tower setbacks, clock faces, roofline lights), City Hall (Overture footprint + rotunda/drum/colonnade/dome/lantern), Palace of Fine Arts (rotunda, piers, dome, colonnade arcs), Alcatraz (Overture footprints: cellhouse + clerestory, dining hall, admin, industries, powerhouse stack, ruins; lighthouse with rotating beam; water tower), Oracle Park (home plate/orientation from A1 imagery: field, infield, raked grandstand swept around the foul lines, roof, light towers, RF arcade), Fort Point, Chase Center, 181 Fremont, Millennium; GG south-pier fender (oval ~60 × 80 m from L7 imagery) |
| `sanMateo.js` | San Mateo–Hayward: high-rise steel box girder over the ship channel (from A1 bathymetry), twin trestles on pile bents, lamp line |
| `lib/geom.js` | `GeoBuilder` (merged geometry: quad/box/obox/beam/cylinder/lathe/prism/sweep), uv in metres |
| `lib/path.js` | `Path` (arc length, road frames), `pchip`, `resample2` |
| `lib/materials.js` | procedural textures (grunge, riveted-plate normal map, road markings, railing bars, truss lattice, facades with lit-window emissive), `MaterialLib`, `patchNight()` shader patch (virtual floodlights per pixel, emissive-at-night, road light pools, LED patterns, thin-cylinder min-pixel-width + alpha-to-coverage) |
| `lib/lights.js` | `LightBatch`: HDR round sprites (depth-writing), min pixel size, blink, modes NIGHT/DUSK/ALWAYS/LIGHTHOUSE |
| `lib/lod.js`, `lib/ctx.js`, `lib/bridge.js` | LOD manager; build context (ground, surfaces, exclusions, colliders); truss / lattice / box girder / pier / bent / lanes helpers |

Assets: only `models/landmarks/refs.json` (~86 KB). Everything else is procedural at load (≈0.6–0.9 s total build).

## API
* `engine.landmarks.getLanePaths()` → `[{ name, dir: 'N'|'S'|'E'|'W', heading (deg true), speed (m/s), lanes: [[[x,y,z], …], …] }]`
  — lanes ordered left→right as seen by the driver, points in travel direction, every ~20 m (40 m San Mateo), y = road surface + 5 cm.
  Entries: GG northbound/southbound (3 lanes each), Bay Bridge westbound (upper deck, Oakland → Skyway/SAS → YBI tunnel → west span → SF, 5 lanes)
  and eastbound (lower deck, SF → Oakland, 5 lanes), San Mateo eastbound/westbound (3 lanes).
* `engine.landmarks.getStats()` → meshes, triangles, instances, lights, surfaces, exclusions, build ms.
* `engine.landmarks.root` (THREE.Group), `ctx.lod.setScale()` (quality: low 0.55, medium 0.8, high 1, ultra 1.4).

## World registry
* Deck surfaces (`type: 'deck'`): GG deck (walk to walk), Bay Bridge upper AND lower deck (same polygons, different heights → `getGround(refY)` picks the right one), SAS/Skyway EB+WB, San Mateo. Adaptive segment length (flat polygons within 0.12–0.2 m of the sloped deck). ~1,400 surfaces.
* Colliders: analytic providers per bridge (towers, struts, piers, cables, suspender curtain, deck structure/railings; quick world-AABB reject), OBBs for Salesforce/Transamerica/Coit/Ferry tower/City Hall, capsules for Sutro legs.
* Building exclusions (D skips buildings whose centroid is inside): GG towers + pylons, Bay Bridge towers/anchorages/SAS, every site footprint (+2–6 m), Alcatraz buildings.

## Rendering
* All meshes `MeshStandardMaterial` (R's sun/sky/shadows apply); camera layer 1 enabled on everything (T's water reflections).
* Night (R's HDR units): street/deck lamps 2–3.2, aviation red 100–140 (blinking 2 s, DUSK mode = on from dusk), floodlit surfaces via virtual floodlights (radiance ≈ 0.05–0.3), windows 0.1–0.2, Bay Lights LED 1.6, Salesforce crown LED 0.9. All scaled by `uNight` (smoothstep 0.15–0.75).
* LOD: GG 0–2.6 km full, –11 km simplified (lattice-textured truss band), –90 km silhouette; Bay west 2.4/10/90 km; sites 4 km near / 30–60 km far.
  Cables and suspenders are instanced thin cylinders expanded to ≥ 1 px in the vertex shader with coverage alpha (alpha-to-coverage with MSAA, hashed discard without) so they never alias or vanish.
* Budget (high): GG close-up ~20 draw calls / 140 k tris (LOD0; ~0.5 M incl. shadow passes); whole set 69 meshes, 364 k tris if every LOD0 were visible, 2,767 instanced cable/suspender segments, 1,061 light sprites (1 draw call), 1,375 deck surfaces, 44 exclusions. Build ≈ 0.9 s at load (GG 0.37 s, Bay 0.27 s, sites 0.1 s, San Mateo 0.15 s).
* Screenshots: `shots/E/` (gg-sw, gg-tower, gg-deck, gg-under, gg-fortpoint, bay-emb, bay-sas, skyline, alcatraz, coit, sutro, app-*).

## Verification
* `sandbox/E-viewer.html?view=gg-sw|gg-tower|gg-deck|gg-under|gg-fortpoint|gg-night|bay-emb|bay-air|bay-sas|skyline|alcatraz`
  (stand-in sun/sky/HDR/bloom/water + coarse DEM terrain from `sandbox/E-dem.png`; `sim.setView(pos, look)` for `--steps`).
* `node tools/E/smoke.mjs` — builds everything in Node (no browser) and prints stats/lanes/collider probes (seconds).
* `python3 tools/E/check_imagery.py x0 z0 x1 z1 out.png [L]` — overlays footprints/centrelines on A1 imagery. Downtown
  footprints (Salesforce, Millennium, 181 Fremont) sit on their roofs/bases; A1 has no fine imagery over water (bridge towers not checkable there).

## Regenerate
`python3 tools/E/extract_refs.py` (reads A2's Overture parquet in `/home/user/work/A2/overture`, heights from A1's tiles via
`tools/E/dem.py` + `tools/A1/hcodec.py`) → `models/landmarks/refs.json`. `python3 tools/E/make_sandbox_dem.py` → sandbox DEM (needs the USGS DEM).

## Known issues / TODO
* Deck elevations of the Bay Bridge / SAS / San Mateo are estimates (published clearances); GG deck profile from OSM tower parts + terrain at the abutments.
* Bay Bridge SF approach ends at Rincon Hill (u = −800 m, abutment) — the city freeway continues from there (D).
* Bay Bridge lane polylines jump straight through the YBI tunnel (177 m gap between portals).
* Missing: Pier 39, Richmond–San Rafael, Dumbarton, Oakland cranes, GG suicide-deterrent net.

## Credits
* Overture Maps Foundation data (buildings, building parts incl. OSM contributors' 3D models of the Golden Gate towers, transportation segments, infrastructure): ODbL / CDLA Permissive 2.0 — © OpenStreetMap contributors, Overture Maps Foundation.
* Terrain heights: A1's tiles (USGS 3DEP). Everything else (geometry, textures) is procedural code by E.
