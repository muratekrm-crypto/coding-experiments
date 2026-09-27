# Agent F — Airport (SFO)

Status: complete. All required views checked (threshold, chase, 6 NM final day/night, overview,
taxiway/hold-short); two coordinator-flagged issues (daytime light "confetti", marking proportions)
fixed and re-verified.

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
- `markings.js` — FAA (AC 150/5340-1) paint, all exact vector geometry (rectangles/triangles, no
  canvas) except the runway-designator digits/letters, which use a tiny 7-glyph canvas atlas
  (`0 1 2 8 9 L R`, heavy block font, tuned to fill its quad — a first pass looked too small next
  to the threshold bars). Threshold bars (150×5.75 ft, 5.75 ft gaps, 8 per side of a wider center
  gap = 16 total for the 200 ft width), designators (60×20 ft, 20 ft beyond the bars), TDZ bar
  groups (75×5.75 ft) + aiming point (150×30 ft at 1000 ft), centerline dashes (120 ft/80 ft gap,
  3 ft wide), side stripes, displaced-threshold arrows, taxiway centerlines/edges, hold-short
  "ladder" markings (2 solid + 2 dashed) at every taxiway/runway crossing (detected by sampling
  each taxiway segment against each runway rectangle). Every paint element is dropped if its
  center falls inside *another* runway's rectangle → clean, interrupted markings at the 10/28 ×
  01/19 crossings.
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
    (two narrow Gaussian peaks per 5 s rotation, phase-offset 0.5).
  - **Daytime behaviour** (revised after coordinator review — a first pass read as "confetti" of
    saturated dots all over the field in daylight): each fragment computes
    `dayFactor = mix(dayFloor * dayVis, 1.0, max(uNight, fogBoost))`, where `dayVis` fades a light
    in only within ~60–300 m of the camera, `fogBoost` overrides that (full night look) when
    `env.weather.visibility` drops below ~1.5–8 km, and `dayFloor` is small (0.03 field lights,
    0.06–0.10 threshold/approach/PAPI — PAPI and approach lights stay a little more visible since
    they're flown in daylight too). At night everything is at full, calibrated intensity
    (field 4–13, threshold/TDZ/approach 10–17, PAPI 19, rabbit/beacon peak ~50–70, matching
    C1's "runway/approach 6–20, strobes/beacon 20–60" guide). Taxiway lights are also deliberately
    sparser (55 m spacing) and dimmer than runway lights so the runways read as the clearly
    brightest feature at night instead of the whole field looking like uniform scatter.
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
`engine.cameraRig.setFree` did not reliably override the active (chase) camera in testing here —
the robust trick is to remove the camera systems first, then set `engine.camera` directly, using
real runway coordinates from `engine.airport.runways` (each `{name,width,length,elev,A,B,dir,
ends:[{ident,pos,dir,displaced,thresholdPos}],poly2D}`):
```
node tools/shot.mjs --url "/?autostart=1&test=1&only=terrain,water,airport&spawn=sfo-01r&time=14" \
  --eval "engine.setPaused(true); engine.removeSystem(engine.getSystem('camera')); engine.removeSystem(engine.getSystem('fallback-camera'));
          const e = engine.airport.runways.flatMap(r=>r.ends).find(e=>e.ident==='01R'); const p=e.thresholdPos, d=e.dir;
          engine.camera.position.set(p.x, p.y+2, p.z); engine.camera.lookAt(p.x+d.x*300, p.y+2, p.z+d.z*300);" \
  --out shots/F/threshold01r.png --w 960 --h 540
```
`only=terrain,water,airport` keeps the still-stubbed city/landmarks out of the way. For the full
integrated look (chase cam, real HUD/clouds) drop `only=` and use `&camera=chase` — that's how the
coordinator's review screenshot (`shots/H/integ-flight.png`) was framed; matched here as
`chase_01r_day/night.png`. Night: eval `engine.sky.setTimeOfDay(21)`. 6 NM final to 28L on the 3°
glidepath: `dist=6*1852; alt=p.y+Math.tan(3*Math.PI/180)*dist; camera.position.set(p.x-d.x*dist,alt,p.z-d.z*dist); camera.lookAt(p.x,p.y,p.z)`.

## Screenshots (`shots/F/`)
- `overview.png` / `overview_night2.png` — ~900 m over the field, day/night.
- `chase_01r_day.png` / `chase_01r_night.png` — chase cam at 01R (matches the coordinator's
  review framing), before/after the marking-dimension and light-daytime fixes.
- `threshold01r_v2.png` — elevated oblique view of the 01R threshold bars + center gap.
- `final28l_day2.png` / `final28l_night2.png` — 6 NM final to 28L. `final28l_close_night.png` —
  1.2 NM final, ALSF-2 + PAPI close enough to read (a single frame can't show the "rabbit" chase
  itself — that's a temporal effect, verified numerically instead, see Known issues).
- `holdshort2.png` — taxiway close-up, low daytime light visibility check.
- `chase_01r_day_glyphfix.png` — same framing as `chase_01r_day.png`, after fixing the
  designator's opaque-black-background bug (glyphs now show as paint only, no tile behind them).

## Known issues / limitations
- Terminal buildings are rendered by D (city), not by F — no special materials applied to them
  from here.
- Threshold bars / designator / aiming point / TDZ bar dimensions are exact AC 150/5340-1 values;
  the TDZ *station distances* (500/1500/2000/2500 ft, skipping 1000 ft for the aiming point) and
  bar-per-group counts (3/2/2/1) are a reasonable simplification, not a certified-chart reproduction.
- PAPI is verified by direct math (`node -e` re-implementing the shader's `dot(viewDir,facing)`
  test for elevations around 3°): exactly 2 white + 2 red on the 3.0° glidepath, monotonically
  more red below / more white above. It has no azimuth gating (visible from a wider angle than the
  real units' beam spread) — acceptable simplification.
- The ALSF-2 "rabbit" sequenced flashers and rotating beacon are temporal effects — correct per
  the math (`index.js#update`: a travelling Gaussian over station position / two cyclic Gaussians
  90° apart), but a single screenshot cannot show motion; only checked structurally, not by eye.
- Hold-short detection samples each taxiway polyline segment independently (2 m steps); a
  crossing that lands exactly on a segment boundary could in principle be missed, not observed
  at SFO's actual layout.
- Addressed two coordinator reviews mid-task: daytime light "confetti" (fixed: near-zero day
  visibility beyond ~300 m, full brightness only at night or low visibility; taxiway lights also
  thinned out and dimmed relative to runway lights), designator/threshold-bar proportions (fixed:
  exact FAA dimensions + a bigger glyph fill in the atlas), and designator glyphs rendering as
  solid black tiles (fixed: the glyph atlas canvas was filled opaque black before drawing the
  white glyphs, so every pixel had alpha = 1 and `alphaTest` had nothing to cut — the canvas is
  now left transparent and only the white glyph strokes are painted; verified in
  `chase_01r_day_glyphfix.png`).

## Requests to coordinator
- City (D): please render `engine.data.buildings` normally for `flags & BFLAG.AIRPORT` — F does
  not exclude/replace the terminals.
- None blocking otherwise. `engine.world.addSurface` / `addBuildingExclusion` contracts worked
  as documented.
