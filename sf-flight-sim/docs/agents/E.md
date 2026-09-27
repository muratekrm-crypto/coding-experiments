# Agent E — Landmarks (`src/world/landmarks/`)

Status: **all 12 requested landmarks built** (procedural geometry + canvas textures, data-positioned),
day/sunset/night verified in the harness. ~275k triangles total (mostly instanced), ~60 draw calls
when everything is in view, build time ≈ 2.2 s (Node) on this machine.

## What is built

| key | landmark | position source | notes |
|---|---|---|---|
| `goldenGate` | Golden Gate Bridge | `bridges.goldenGate.deck` (Overture centreline), `shoreAll` pier patch → south tower at (−8630, −9879), heading 354.69°; tower cell sections from the Overture 3D building parts | 2 towers 227.4 m (cellular legs with setbacks at 21/74/123/162/195 m, 4 portal struts w/ recessed panels + stepped corbels, X bracing below deck, saddles), piers + south fender ring, main span 1280 m, side spans 343 m, deck crown 76.0 m (truss bottom 67.9 m at mid-span), 7.6 m Warren stiffening truss + floor trusses + bottom laterals (instanced), 6-lane road with median barrier, sidewalks bulging around the legs, pedestrian railing (alpha), 2 main cables (0.92 m, sag 143 m), 254 suspender pairs every 15.24 m, cable bands, lamp standards every 45.72 m, Fort Point steel arch, pylons S1/S2/N (fluted art-deco concrete), anchorages, approach viaduct bents (terrain-adaptive). Night: warm floodlit towers, sodium lamps + road light pools, red obstruction lights. |
| `bayBridgeWest` | Bay Bridge west crossing | `bridges.bayBridgeWest.deck` (+ data deck y), Overture footprints of W2 W3 W4 W5 W6 + SF anchorage block; YBI tunnel west portal from the road network | 4 grey towers (160 m) with X bracing, centre anchorage W4 (69×40 m base + portal crown, cables enter at 76 m), SF cable bent + anchorage, YBI bent + anchorage, double-deck Warren truss (upper deck + lower deck 9 m below), main cables with **necklace lights**, ~300 north-side suspenders with **The Bay Lights** (animated LED shader: waves / rain / twinkle, cross-fading every 40 s, directional toward the city), lower-deck + upper-deck lamps, YBI portal (art-deco, dark mouths, tunnel lights). |
| `bayBridgeEast` | SAS span + Skyway | `bridges.bayBridgeEast.deck` (−5.3 m lateral shift so the tower sits between the decks), SAS tower footprint | 160 m four-legged white tower with shear links, twin steel box decks (bike path on the eastbound deck), **single main cable anchored at E2 and looped under both decks at W2**, inclined suspenders, cable LEDs, Skyway: twin haunched concrete box girders on pier pairs (160 m spans, 64 m near Oakland), YBI transition (stacked tunnel decks spreading to side-by-side), YBI east portal. |
| `transamerica` | Transamerica Pyramid | feature footprint (54.6 m, rotated 351°), height 260 | pyramid body with procedural window grid, recessed lobby + sloped perimeter columns, east/west wings from floor 29 (vertical outer faces, sloped tops), aluminium spire (lit at night), blinking red top light. |
| `salesforce` | Salesforce Tower | feature footprint (54 m, 49.7°), height 326 | rounded-square tapering shaft, pearl fins + reflective glass (facade shader), open lattice crown (discarded glass → see-through) with animated LED light art at night, 4 blinking red lights. |
| `coitTower` | Coit Tower | feature (Telegraph Hill, base 89.6 m) | podium, 16-flute shaft, arched loggia, cornice + parapet, floodlit at night. |
| `sutroTower` | Sutro Tower | feature footprint (triangle, base 255 m), 298 m | 3 legs converging to a waist at 165 m, platforms at 165/236 m with yardarms, three antenna masts, red/white bands, AA-wire bracing, steady + flashing red lights. |
| `alcatraz` | Alcatraz | island footprint; every Overture building on the island is re-extruded (cellhouse height fixed to 13.5 m) | weathered concrete with barred windows + tar roofs, lighthouse (26 m, **rotating beam every 5 s**), water tower with rust + red graffiti. |
| `ferryBuilding` | Ferry Building | feature footprint (201.6×56.2 m, 143.7°) | arcaded main building, hipped roof with skylight monitor, 75 m clock tower on the Market St side, 4 clock faces (hands/ticks, lit at night), floodlight. |
| `cityHall` | City Hall | feature footprint (127×98 m) | main block with windows, porticos with columns, podium, drum, 24-column peristyle, copper-green dome with 16 gold ribs, gold lantern + cupola (94 m). |
| `palaceOfFineArts` | Palace of Fine Arts | feature; faces the lagoon found via `sampleSdf` | octagonal rotunda (8 × 4 columns, entablature, drum, ochre dome), two curved double colonnades with planter boxes. |
| `oraclePark` | Oracle Park | feature footprint (270×206 m, CF toward NE) | brick shell, seating bowl, field shader (mow stripes, infield dirt, foul lines, warning track), 9 light towers (bright at night), Coke bottle + glove. |
| `fortPoint` | Fort Point | Overture footprint of the fort (under the GG arch) | brick casemate walls with arched openings, parapet, flat roof (replaces the generic city box). |
| `portCranes` | Port of Oakland | wharf lines read off the coastline SDF, each crane snapped to the wharf edge (sdf = +4 m), boom toward the water | 29 ship-to-shore cranes (≈60 % working boom lowered / 40 % raised), stays as AA wires, red lights on apex/boom tip, work floods. |

**Bridge traffic** (`lib/traffic.js`): ~2 000 cars/trucks/buses on the GG (3+3 lanes), Bay Bridge upper (westbound) and
lower (eastbound) decks, SAS + Skyway (5+5 lanes) — animated entirely on the GPU (deck centre-lines baked into a float
texture, one draw call for bodies, one for head/tail-light sprites; lights only at night). Density follows
`settings.traffic` (instances are shuffled so any density is a uniform subset).

All geometry uses `MeshStandardMaterial` (+ `onBeforeCompile` via `lib/materials.js enhance()`), so sun,
shadows and IBL apply. Night lighting is driven by `sharedUniforms.uNight` inside the shaders (no per-frame
CPU work). Big meshes have `castShadow/receiveShadow` and **layer 2** (water reflections).

## Files
* `index.js` — system `create()`, terrain sampler, material kit, collider provider, LOD, traffic, public API.
* `goldenGate.js`, `bayBridge.js`, `towers.js` (Transamerica, Salesforce, Coit, Sutro), `sites.js` (Alcatraz, Ferry Building, City Hall, Palace of Fine Arts, Oracle Park, cranes).
* `lib/geom.js` GeoBuilder (merged non-indexed geometry in a local frame; box/prism/loft/lathe/cylinder/beam), `lib/materials.js` (canvas textures: riveted paint, board-formed concrete, lane-marked asphalt, railing alpha; `enhance()`; `facadeMaterial()` procedural window grid from world pos/normal, AA'd to the average at distance, random lit windows at night), `lib/wires.js` (**phone-wire AA ribbons**: cables/suspenders stay ≥1 px wide with coverage-scaled alpha; round normals; Bay Lights LED mode), `lib/lights.js` (one instanced sprite draw for all lamps/beacons: steady, blink, strobe, rotating lighthouse beam), `lib/collide.js` (OBB/capsule/sphere grid → one provider), `lib/path.js`, `lib/bridge.js` (deck frames, sweeps, panel matrices), `lib/place.js` (feature lookup + oriented footprints).

## Public API — `engine.landmarks`
```js
engine.landmarks.list()            // [{ key, name, position: Vector3 }]  (map labels, spawns, cinematic cameras)
engine.landmarks.get('goldenGate') // { key, name, group, info }  info (GG): { axis, sT, U0, U1, heading, yRoad(u), cableY(u), towerS, towerN, mid }
engine.landmarks.colliders.query(center, radius)   // -> { name, point, normal, depth } | null
```
World registrations (done in `create()`, i.e. before the city):
* `world.addBuildingExclusion({ polygon, tag: 'bridge'|'landmark', name })` — GG corridor ±20 m (Fort Point stays),
  Bay Bridge corridors (west ±16 m, east ±45 m), tower/anchorage circles, every replaced footprint (+3 m), Alcatraz island.
* `world.addSurface({ type: 'deck', ... })` — ~1080 short deck quads (GG, Bay Bridge upper + lower deck, SAS/Skyway
  both decks) following the vertical profile (≤ 0.35 m height step per piece), incl. the ground-level ends of the baked decks.
* `world.addColliderProvider()` — ~2600 primitives: tower legs/struts (you can fly between the GG legs above the deck
  struts' openings — portal openings are real), deck boxes (bottom = truss bottom, **flying under the decks works**),
  main cables + suspenders (capsules), piers, anchorages, pylons, towers, cranes, domes.

## How to test
```bash
node sandbox/E-smoke.mjs                          # Node: builds everything from data/ (no GPU), prints tris/colliders + collision checks
node sandbox/E-mkviews.mjs views.json > /tmp/e.js # views.json: [{ "p":[x,y,z], "l":[x,y,z], "t":14, "label":"..." }]  (1-4 views -> one 2x2 composite)
node tools/shot.mjs --url "/?autostart=1&test=1&only=terrain,water,landmarks&camera=free&weather=clear" --w 960 --h 540 --eval "$(cat /tmp/e.js)" --out shots/E/x.png
```
Useful camera spots (x, y, z): GG under deck `(-8719,50,-10514)→(-8697,76,-10596)`; GG roadway `(-8744,78,-11054)→(-8749,112,-11154)`;
GG from Battery Spencer `(-9108,135,-11421)→(-8640,110,-9900)`; Bay Lights `(-700,80,-8600)→(100,70,-8000)`; downtown `(-700,230,-7300)→(-1750,170,-7480)`.
Probes: `sandbox/E-probe.mjs` (terrain along a deck), `E-probe-bld.mjs` (buildings near an axis), `E-probe-parts.mjs` (footprints in a local frame), `E-probe-roads.mjs`, `E-probe-sdf.mjs` (ASCII coastline).

Screenshots (`shots/E/`): `gg1.png` (first GG pass), `v2.png` (GG/Bay Bridge/downtown/SAS day), `v3.png` (Salesforce+Transamerica, Alcatraz,
Ferry Building, City Hall), `v4.png` (night: GG, Bay Lights, downtown, Sutro), `v5.png` (GG close-ups: under deck, tower top, roadway, Fort Point arch),
`v6.png` (Oracle Park, Palace of Fine Arts, cranes, GG twilight from Battery Spencer), `v7.png` (traffic, Fort Point + arch, SAS close-up; city on), `v8.png` (night with the city: Bay Lights, downtown, GG from the water, Sutro).

## Performance
* CPU per frame: LOD toggles (distance to each bridge segment) + one uniform — ≪ 0.1 ms. No per-frame allocations.
* LOD: GG/Bay Bridge near detail (instanced truss, lamps, cable bands, railings, sidewalks) < 2.6–2.8 km (× quality scale
  0.6/0.8/1/1.4); beyond that a solid far truss band. Wires/sprites are resolution-aware (no aliasing, no LOD needed).
* Draw calls: GG 12, Bay Bridge west 10, east 7, towers 9, sites ~18, lights 1, traffic 2.

## Known issues / notes
* GG deck profile is my structural model (towers 74.5 m, crown 76 m); it blends into A's baked `deck` y at both ends so the city roads meet it.
* Bay Bridge tower heights use the Overture tag (160 m); W4 upper structure (portal crown) and SF/YBI bents are plausible reconstructions.
* YBI: the island between the west tunnel portal and the SAS is left to terrain + city roads; my east path starts at the tunnel east portal.
* Port cranes use hand-read wharf lines snapped to the SDF (27–29 cranes depending on snapping).
* Alcatraz water tower position is approximate (north end of the island).
* In SwiftShader test mode `renderer.info` read by the harness shows 0 calls (pipeline resets info before the summary).
* Not done (optional list): St. Mary's Cathedral (A's `stMarysCathedral` feature is actually "Cathedral Hill Tower"), de Young
  Hamon tower, Painted Ladies — the city renders those buildings generically.
* A's generic bridge interpolation gives some YBI ramps odd heights; inside my east corridor the city skips them (zones),
  ramps outside it are drawn by the city as baked.

## Requests to coordinator / other agents
* **D (city)**: already skips bridge-flagged roads within 70 m of `landmarks.bridges.*.deck` — good; my decks now cover the
  full baked polylines (incl. the ground-level ends), so no gaps. Please also honour the exclusion zones for buildings (done).
* **C1**: International Orange (`#c0362c`, linear ≈ 0.53/0.04/0.03) reads dark crimson in the current test sky; if the final
  sky/exposure still looks like that I can brighten the paint slightly — tell me.
* **H (camera/UI)**: `engine.landmarks.list()` gives names + positions for map labels / fly-to / cinematic menu cameras.
