# Agent M — aircraft models (C172P, A320, F-16)

## Status
* **Converter** `tools/M/` (Python + a Node post-pass) turns FlightGear models (AC3D + model XML + effects +
  animations) into `models/<id>/{model.glb, cockpit.glb, anim.json, meta.json}`. Reusable for any FG model.
* **Runtime** `src/aircraft/models/` — `loadAircraftModel(typeId, engine)` (ARCHITECTURE §7), FlightGear animation
  runtime, FG property emulation, PBR material tuning, exterior lights, glass displays, F-16 afterburner.
* All three aircraft convert and render in `sandbox/M-viewer.html`; build passes (`node tools/build.mjs`).

| aircraft | exterior tris / meshes | cockpit tris / meshes | bones (animated FG groups) | size (glb) |
|---|---|---|---|---|
| C172P (c172p-team) | 45.3k / 34 | 86.4k / 98 | 222 | 2.1 + 3.9 MB |
| A320-214 CFM, **Delta N347NW** | 102k / 20 | 174k / 80 (meshopt-simplified from 415k) | 1,273 | 2.1 + 3.1 MB |
| F-16CJ block 52, USAF 91-0343 (52FW/480FS) | 41.5k / 47 | 116k / 63 (atlased from 156) | 123 | 1.4 + 2.1 MB |
Total ≈ 15 MB (budget 25). Draw calls ≤ ~135 per aircraft incl. cockpit; the cockpit group is hidden beyond
`meta.cockpitRange` (C172 60 m, A320 45 m, F-16 35 m) unless in cockpit view.

## Converter
```
python3 tools/M/convert.py --config tools/M/configs/<id>.json          # full aircraft pipeline (+ pack)
python3 tools/M/convert.py --config ... --survey                        # submodel tree + properties per anim type
python3 tools/M/convert.py --model <file.xml|file.ac> --out models/x [--aircraft NAME=DIR] [--fg-root DIR] [--texture-max N]
node tools/M/pack.mjs models/x/model.glb [--error 0.002] [--no-compress]  # meshopt simplify+compress (convert runs it)
```
Needs Python 3.11 + numpy + Pillow; `pack.mjs` needs npm `meshoptimizer` (installed in `/home/user/work/M/node`,
or `MESHOPT_DIR`, or `npm i meshoptimizer`). Without it, run convert with `"pack": false` (plain GLB).
Modules: `ac3d.py` (AC3D parser: hierarchy, rot/loc, SURF flags, crease-angle normals, texrep/texoff, ear-clip),
`fgxml.py` (PropertyList: n=, include=, alias=, path resolution `Aircraft/<name>/…`, fgdata, relative),
`fgmodel.py` (emulates SimGear's scene graph: `<model>` + `<offsets>` + `<condition>` + `<overlay>`, animation
install order = FG (`installInGroup`), named animation groups, `<effect>` assignment),
`animcompile.py` (expressions/conditions/interpolation/step+scroll → JSON, constant folding),
`effects.py` (.eff inheritance → normal map / lightmap / reflection / transparency),
`build.py` (bones, material states, static folding, vertex-colour material merging, cockpit texture atlas, GLB),
`textures.py` (PNG/DDS/RGB → JPEG/PNG ≤ size), `gltf.py` (GLB writer), `pack.mjs` (EXT_meshopt_compression).

Config keys (see `tools/M/configs/*.json`): `model, out, aircraft_dirs, fg_root, skip_paths` (regex on submodel
paths), `skip_models, drop_objects, static_props` (fold conditions at build time), `static_props_from` (flatten a
props file, e.g. crew poses), `dynamic` (regexes of properties that stay live — **everything else folds to its FG
default**), `prop_map` (FG path → other path or expression, e.g. MP `sim/multiplay/generic/*` → JSBSim FCS),
`param_overrides` (`file.xml:params/...` → property), `cockpit, cockpit_objects, cockpit_textures, pilot`
(parts), `object_textures, texture_overrides` (liveries), `texture_max, texture_sizes, displays` (object regex →
display id; UVs normalised to 0..1), `simplify` (object regex → ratio), `simplify_error, atlas, lights, eye,
eye_pitch, fov, cockpit_range, meta, credits`.

Frames: AC3D (x,y,z) → FG (x, −z, y) → body (y_fg, z_fg, x_fg). Geometry is baked in the body frame (all FG
`<offsets>` applied); origin = FG model origin = JSBSim VRP (P aligned the VRPs). FG rotate = right-handed about
the axis; offsets rotation = pitch (Y), roll (X), heading (Z) then translate.

## Runtime API (`src/aircraft/models/index.js`)
`const m = await loadAircraftModel(id, engine)` → `{ object3d, meta, anim, eye (Vector3 body), eyePitchDeg,
props (FGProps), update(player, dt), setView('cockpit'|'external'), groups {exterior, cockpit, pilot}, stats,
dispose() }`. GLBs are fetched with `fetchArrayBuffer` and parsed with `GLTFLoader.parse` (+ MeshoptDecoder).
Every animated FG group is a `THREE.Bone` with its pivot baked; merged meshes carry `_BONE` → skinned, one
draw call per material. `anim.js` compiles expressions/conditions to closures (no per-frame allocation):
rotate/knob/spin/translate/slider/scale/select/range/billboard/flash/dist-scale/timed + material (emission/
diffuse/alpha), textranslate, texrotate, blend, alpha-test. `setView('cockpit')` hides the pilot figures and sets
`sim/current-view/*`. Glass uses `depthWrite:false` + premultiplied reflections (R's request).

## Property emulation (`props.js`) — FG path → source
* `surface-positions/*` → `fdm fcs/*-pos-norm` (fallback `state.aileron/elevator/rudder/flapsPos/speedbrake`)
* `gear/gear[n]/position-norm|compression-norm|rollspeed-ms|wow` → `fdm gear/unit[n]/pos-norm|compression-ft|
  wheel-speed-fps×0.3048|WOW`; `fdm/jsbsim/*` → `fdm.get(*)` (A320 FCS `fcs/aileron-l/final-deg` etc. with
  state fallbacks); unknown FG paths → `fdm.get('/'+path)` if the FDM has it, else 0.
* engines: `engines/engine[n]/rpm|n1|n2|egt*|oil*|fuel-flow*|thrust*|augmentation|nozzle-pos-norm` from
  `state.rpm/n1/n2/throttle/engineRunning/afterburner` with lag.
* instruments: ASI (`fdm/jsbsim/velocities/vias-kts`, `instrumentation/airspeed-indicator/*`), altimeter (29.92,
  `indicated-altitude-ft`), AI pitch/roll, heading indicator & compass (magnetic, MAGVAR 12.9° E, compass lag +
  tilt), turn coordinator (heading rate / 3°/s), slip ball (`accelerations/n-pilot-y-norm` or β), VSI (lagged),
  tach, oil T/P, EGT, fuel (2 tanks from `fuelKg`), vacuum, ammeter, clock (`env.timeOfDay`), OAT (ISA).
  Radios/nav/ADF/transponder: fixed SFO-area frequencies, flags "no signal" (documented defaults in `CONST`).
* lights: `controls/lighting/*` ← `player.lights`; beacon (0.1 s / 1 s) & double-flash strobe states; panel /
  instrument lighting follows `env.nightFactor`. `sim/time/elapsed-sec`, `sim/current-view/{internal,name}`.
* `props.set(path, v)` overrides any property (viewer/tests). Unknown paths are listed in `props.unknown`.

## Cockpits / displays
* C172P: full FG analog panel animated (ASI, AI, ALT, TC+ball, DG, VSI, tach, fuel/oil/EGT/vac/amps, clock,
  compass, trim, flaps, yokes/pedals); lightmaps (`lm_*`) scale with night.
* A320: Canvas2D PFD (attitude, speed/alt tapes, VS, heading, FMA), ND (ARC, track, SFO waypoint, GS/TAS),
  E/WD (N1/EGT dials, N2, FF, FOB, flaps, memo), SD (WHEEL on ground / CRUISE), ISIS; round-robin redraw.
* F-16: additive green HUD (pitch ladder, FPM, speed/alt boxes, heading tape, Mach/G/AOA), MFD HSD page.
  Afterburner: additive animated flame (shock diamonds) when `state.afterburner`.

## Viewer / tests
`sandbox/M-viewer.html?id=c172p|a320|f16&view=front34|rear|rear34|side|top|cockpit|orbit&time=14&lights=1&flaps=.5
&gear=1&rpm=2300&thr=.8&ail=.3&elev=-.2&rud=0&sb=0&ab=1&n1=35&look=yaw,pitch&ui=0`. Sliders for surfaces,
flaps, gear, speedbrake, throttle/rpm/N1, IAS/alt/attitude/heading/VS, time of day, light toggles.
Shots in `shots/M/`.

## Screenshots (shots/M/)
`c172p_02_front34`, `c172p_04_nose` (prop disc), `c172p_09_cockpit`, `a320_01_front34`, `a320_05_cockpit` (PFD/ND/E/WD/SD/ISIS),
`a320_06_night` (landing/taxi pools, beacon/strobes), `f16_01_rear34_ab` (afterburner), `f16_02_cockpit` (HUD/MFD),
`a320_07_night_chase` + `a320_08_night_cockpit` (glare fix), `int_a320_chase` / `int_f16_cockpit` (full sim: `ok: true`). Integration: `/?autostart=1&test=1&only=none&aircraft=a320&camera=chase`
→ ok: true (196 draw calls incl. shadows).

## Lights (lights.js)
Sprites are small HDR cores (nav 35, beacon 120, strobe 300 — R's table) whose projected size is clamped in pixels
(nav 3–22 px, strobe 4–56, landing 4–70). Landing/taxi/logo glare: only at night (`smoothstep(nightFactor, .35, .85)`)
and only when the lamp points at the camera (within ~1.6× the beam angle); never in cockpit view (nav/strobe cores
≤ 8 px there). ≤ 2 SpotLights (landing + nose taxi) scaled 5 %…100 % with night; faint beam cones at night only,
hidden in cockpit view.

## Gotchas for converter users
* Properties outside `dynamic` fold to their FG default (0/false). FG models often *expect* Nasal-initialised values
  (e.g. C172 `sim/model/hide-yoke-alpha` = 1, crew poses) — put those in `static_props` / `static_props_from`, or the
  parts vanish (material alpha 0) or stand in default poses.
* MP generic properties (`sim/multiplay/generic/*`) must be mapped with `prop_map` (A320 surfaces use them).

## Known gaps / next steps
* No texture atlas for lightmapped instruments (C172 cockpit 98 draw calls); MCDU/DCDU are static textures.
* A320 logo/wing lights are sprites only (no logo spot on the fin).
* `locked-track` (A320 gear torque links) is not animated; F-16 LEF/canopy MP properties are folded.
* Cabin window lighting at night not implemented; F-16 armament not converted.

## Credits (GPL-2.0)
* Cessna 172P: c172p-team (https://github.com/c172p-team/c172p) — Anders Gidenstam, Gilberto Agostinho, Wayne
  Bragg, Juan Vera del Campo, Clément de l'Hamaide and contributors. Pilot figure: FlightGear
  `Aircraft/Generic/Human` (fgdata, GPL-2.0).
* Airbus A320-family: Josh Davidson (Octal450), Jonathan Redpath, Matthew Maring, merspieler, Andrea Vezzali;
  3D/textures Semir Gebran (CaptB), Thorsten Herrmann (TH-555) — https://github.com/Octal450/A320-family.
* F-16: Erik Hofman, Martin "Pegasus" Schmitt, Pensacola, Nikolai V. Chr., J Maverick 16, Richard Harrison,
  Josh Davidson, Martien van der P., Jonathan Redpath, Gary Brown, Justin Nicholson, Enrico Castaldi, Timi,
  Barszczisbad, PH-JAKE, Bat Campion, LJQCN101 — https://github.com/NikolaiVChr/f16.
* meshoptimizer (MIT, build-time only), three.js GLTFLoader/MeshoptDecoder (MIT).
