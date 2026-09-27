# Agent F — Airport (SFO)

Status: implemented, iterating on visuals.

## What's built (`src/world/airport/`)
- `util.js` — ground-plane rectangle/quad builders (`rectCorners`, `addRect`, `addGlyphQuad`,
  `addPolygon`, `rectPoly2D`) and a small triangle-soup accumulator (`Mesh2`) shared by every
  builder below, so almost everything paints into a handful of merged meshes.
- `pavement.js` — procedural asphalt (runways+taxiways, 1 draw call) and concrete (aprons,
  1 draw call) `MeshStandardMaterial`s via `onBeforeCompile`: aggregate speckle + macro
  variation + expansion joints/grooves aligned to the *nearest runway centerline* (falls back
  to a world-aligned grid off the runways), centerline oil staining and touchdown tire-rubber
  darkening, all distance-faded to avoid moiré/tiling. No textures at all — pure procedural,
  world-space noise (`core/glsl.js` fbm).
- `markings.js` — FAA-accurate paint, all exact vector geometry (rectangles/triangles, no
  canvas) except the runway-designator digits/letters, which use a tiny 7-glyph canvas atlas
  (`0 1 2 8 9 L R`, block/heavy font). Threshold bars (16 × 200 ft wide), designators, TDZ bar
  groups + aiming point (1000 ft), centerline dashes (120/80 ft), side stripes, displaced-
  threshold arrows, taxiway centerlines/edges, hold-short "ladder" markings (2 solid + 2
  dashed) at every taxiway/runway crossing (detected by sampling each taxiway segment against
  each runway rectangle). Every paint element is dropped if its center falls inside *another*
  runway's rectangle → clean, interrupted markings at the 10/28 × 01/19 crossings.
- `lights.js` — one instanced draw call for *every* point light on the field. Billboard quads
  whose world size grows with camera distance (visible from far final without becoming huge
  close up) and whose color can be **view-angle dependent** via a per-instance half-space test
  (`dot(viewDir, facing) > 0 ? colorA : colorB`), entirely on the GPU:
  - Edge (white, yellow last 2000 ft), centerline (white → alternating → red inside 3000/1000 ft,
    computed from distance to the nearer threshold), threshold/end lights are a **single physical
    row per threshold** that is green to an approaching aircraft and red to one rolling toward it
    from the other end (bidirectional, via `facing = -end.dir`) — matches real fixtures.
  - TDZ lights (pairs every 100 ft to 3000 ft), taxiway edge (blue) + centerline (green).
  - **PAPI**: 4 boxes/landing end at threshold+300 m, left of the runway. Each box's `facing`
    is `normalize(d·sin θ + up·cos θ)` for that box's own transition angle θ (3.5/3.167/
    2.833/2.5°, spanning the 3.0° glidepath) — the `dot(viewDir,facing)` test is then exactly
    `sin(elevationAngle − θ)`, i.e. **red below θ, white above**, correct from any viewpoint,
    no per-frame CPU work at all.
  - **ALSF-2** on 28L/28R: steady white bars every 100 ft to ~3000 ft + a widened decision bar
    at 1000 ft, plus one sequenced-flasher instance per bar. `index.js#update()` rewrites just
    those instances' intensity each frame (a travelling Gaussian, far→near, ~1 Hz) — the "rabbit".
  - Rotating beacon (white/green) is 2 more instances at the tower top, pulsed the same way
    (two narrow Gaussian peaks per 5 s rotation, phase-offset 0.5). All lights fade with
    `uNight` but keep a day floor (0.15 field lights, 0.35–0.65 threshold/approach/PAPI) since
    PAPI and approach lighting are also flown in daylight.
- `structures.js` — control tower (Lathe-profile tapered shaft + glass observation cab,
  modelled after SFO's 2016 tower; glass emissive brightens with `env.nightFactor`), windsocks
  (procedural cone, oriented/animated live from `engine.env.wind`: droops down when calm,
  streams downwind and flutters when windy), and parked airliners (2 low-poly liveries,
  instanced, one draw call each) at a sampling of `data.airport.gates` (capped at 14).
- `index.js` — orchestrates the above from `engine.data.airport`, registers
  `engine.world.addSurface()` for every runway (exact rectangle), taxiway (per-segment
  rectangle) and apron (as given), and owns the per-frame update (rabbit + beacon only —
  everything else is static geometry or fully GPU-driven).

Terminal buildings are **not** excluded/replaced here (left to city agent D, which renders
`AIRPORT`-flagged buildings) — out of scope for the time budget; see "Requests" below.

## How to test
```
node tools/shot.mjs --url "/?autostart=1&test=1&only=terrain,water,airport&spawn=sfo-01r&time=14" \
  --eval "engine.setPaused(true); engine.cameraRig?.setFree?.(new THREE.Vector3(200,900,600), new THREE.Vector3(0,3,0));" \
  --out shots/F/overview.png --w 960 --h 540
```
Useful spawns: `sfo-01r`, `sfo-28r` (on the runway), `sfo-28l-final` (6 NM final to 28L).
Free-camera views: `--eval "engine.setPaused(true); engine.cameraRig?.setFree?.(new THREE.Vector3(x,y,z), new THREE.Vector3(lx,ly,lz))"`.
Night: `&time=21`. `only=terrain,water,airport` keeps the still-stubbed city/landmarks out of
the way; ignore console errors that don't mention `airport`/`world/airport`.

## Screenshots (`shots/F/`)
- `overview.png` — 1000 m over the field, day.
- `threshold01r.png` — ~2 m above the 01R threshold looking down the runway.
- `chase28r.png` — chase view rolling on 28R.
- `final28l_day.png` / `final28l_night.png` — 6 NM final to 28L, 3° glidepath, day/night.
- `holdshort.png` — taxiway/runway hold-short close-up.

## Known issues / limitations
- Terminal buildings are rendered by D (city), not by F — no special materials applied to them
  from here.
- TDZ/threshold marking dimensions follow FAA proportions but are not a pixel-exact
  reproduction of AC 150/5340-1 tables (station counts/spacing simplified for a good look from
  the air rather than a certified chart).
- PAPI/threshold-light color has no azimuth gating (visible from a wider angle than the real
  units' beam spread) — acceptable simplification, not visible in the required verification
  views.
- Hold-short detection samples each taxiway polyline segment independently (2 m steps); a
  crossing that lands exactly on a segment boundary could in principle be missed, not observed
  at SFO's actual layout.

## Requests to coordinator
- City (D): please render `engine.data.buildings` normally for `flags & BFLAG.AIRPORT` — F does
  not exclude/replace the terminals.
- None blocking otherwise. `engine.world.addSurface` / `addBuildingExclusion` contracts worked
  as documented.
