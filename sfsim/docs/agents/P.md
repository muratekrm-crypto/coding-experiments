# Agent P — flight physics (JSBSim → WebAssembly)

Status: **working** — JSBSim 1.3.2 in WebAssembly drives all three aircraft (runway + air spawns, keyboard/gamepad/touch, assists,
autopilot, crash/reset, wind/turbulence). Browser smoke test `/?autostart=1&test=1&only=none&spawn=sfo-01r&aircraft=c172p`
`ok: true` (0 engine/console errors, 70 µs/step, M's model placed on its gear, `shots/P/smoke1.png`). A320/F-16 browser runs were
queued behind other agents' jobs and cancelled; the same code paths are covered by the Node tests. Known gaps at the end.

## What exists

| path | what |
|---|---|
| `tools/P/build-jsbsim.sh` | builds JSBSim 1.3.2.dev (`/home/user/tools/jsbsim`) + `tools/P/jsbsim_bind.cpp` with Emscripten → `fdm/jsbsim.wasm` + `src/aircraft/fdm/jsbsim.mjs` (ES6 glue, `-sENVIRONMENT=web,worker`, `-sDYNAMIC_EXECUTION=0`, no fetch: the app passes the bytes) **and** `fdm/jsbsim-asm.js` (JS build). Objects cached in `/home/user/work/P/build/obj` (wasm EH, -O3) and `obj-jsOs` (JS EH, -Os: wasm2js turns wasm locals into JS locals, and -O3's inlined giants overflowed Chrome's JS stack in LoadModel); `--clean`, `--wasm-only`, `--js-only`; ~2.5 min each with `-j2`. |
| `fdm/jsbsim-asm.js` | **pure-JavaScript fallback build** (same C++ + binding, Emscripten `-sWASM=0` (wasm2js), JS exceptions, `-sDYNAMIC_EXECUTION=0`: no eval/new Function; 4.5 MB). Not part of app.js: `src/aircraft/index.js` tries WebAssembly first and, if instantiation throws/rejects (CSP without `'wasm-unsafe-eval'`, CompileError, no `WebAssembly`), logs one warning and loads this file with a runtime `import()` of the page-relative URL (fallback: fetch + Blob-URL import). `?fdm=js` forces it. `engine.aircraft.fdmKind` = `'wasm'` / `'js'`. |
| `tools/P/jsbsim_bind.cpp` | thin C ABI: create/destroy, load, property handles (get/set/batch), run, RunIC, trim, reset, hold-down, state/gear snapshots, property catalog, **custom `FGGroundCallback` calling `Module.onGround` (EM_JS)** with a per-frame query cache, JSBSim log → `Module.onLog`. Missing properties referenced by an FDM are created on demand (logged) instead of aborting. |
| `tools/P/fdm-sources.mjs` | which XML files each aircraft uses + patches (VRP alignment etc.) |
| `tools/P/bundle-fdm.mjs` | → `fdm/aircraft.json` (index) + `fdm/aircraft-<id>.json` (minified XML per aircraft, loaded lazily on first spawn) |
| `src/aircraft/fdm/jsbsim.js` | JS wrapper (`loadJSBSimModule`, `JSBSimFDM`) — browser and Node |
| `src/aircraft/fdm/flightmodel.js` | `FlightModel`: spawn/trim, controls → JSBSim, state/pose extraction, ground callback → `engine.world.getGround`, crash detection, wind/turbulence |
| `src/aircraft/fdm/configs.js` | per-aircraft mapping: properties, flap detents, speeds, limits, assist + autopilot tuning |
| `src/aircraft/controls/` | `keymap.js` (flight key map, en/tr labels — `engine.aircraft.keymap`), `index.js` (keyboard/gamepad/touch, assists, autopilot) |
| `src/aircraft/index.js` | the `engine.aircraft` system |
| `tools/P/harness.mjs`, `tools/P/test-flight.mjs`, `tools/P/test-keyboard.mjs` | headless Node tests: flat world + test pilot; keyboard test drives the real `core/input.js` + controls through the emulated frame loop |
| `tools/P/browser-takeoff.js` | `--eval` body for `tools/shot.mjs`: keyboard take-off in the browser |
| `tools/P/proplist.mjs` | FlightGear PropertyList flattener (A320 glue defaults) |

Regenerate: `tools/P/build-jsbsim.sh` (wasm + glue), `node tools/P/bundle-fdm.mjs` (XML bundles), then
`node tools/P/test-flight.mjs [ids]`, `node tools/P/test-keyboard.mjs <id>` and `node tools/P/c172-perf.mjs [key=value…]` (C172 POH check / tune sweep).

## API (`engine.aircraft`, ARCHITECTURE §7)

```js
engine.aircraft.types            // AIRCRAFT (types.js)
engine.aircraft.keymap           // FLIGHT_KEYMAP rows { action, keys[], label, labels{en,tr} }
await engine.aircraft.spawn(typeId, resolveSpawn(engine, id))   // loads FDM (+ M's model) once per type
engine.aircraft.reset()          // re-spawn at the current flight's spawn; emits 'reset'
engine.aircraft.player           // below
engine.aircraft.perf.stepUs      // smoothed µs per 120 Hz step (controls + JSBSim + readout)
```
Events: `aircraftLoaded {id, trimmed}`, `crash {reason, detail, id}`, `reset {id}`, `touchdown {sink m/s, ias m/s}` (extra), `toast {text}`.

`player`:
* `pose.position` — **world position of the JSBSim visual reference point (VRP)** = `Auxiliary->GetLocationVRP()`, geodetic
  lat/lon → `lonLatToLocal`, y = geodetic altitude (= MSL). Interpolated between the last two 120 Hz steps with
  `engine.time.alpha`. `pose.quaternion` rotates body (+X right, +Y up, −Z fwd) to world. **FlightGear puts the 3D model
  origin at the VRP; the FDM VRPs are aligned with the FG models (see below), so M places `object3d` at the pose and applies
  the FG `<offsets>` inside.** P sets `model.object3d.position/quaternion` every frame (ORDER.AIRCRAFT_VIS) and then calls
  `model.update(player, dt)`.
* `velocity` (world m/s), `angularVelocity` (body rad/s: x = pitch rate, y = yaw rate (+ = nose left), z = roll rate (+ = left wing up)… i.e. the rotation vector in body axes).
* `state` — all §7 fields, SI (m, m/s, deg). Notes: `ias` = calibrated airspeed; `altitudeAGL` = CG height above ground
  minus the CG height at rest (≈ 0 on the ground, radio-altimeter-like); `gLoad` = JSBSim `accelerations/Nz`;
  `rpm[]` piston RPM (turbines: N2 %); `n1[] n2[]` %, `thrustN[]`, `fuelKg`, `engineRunning[]`, `afterburner`,
  `flapsCmd/flapsPos` 0..1, plus extras `flapsIndex`, `flapsLabel`, `autopilot` (bool), `massKg`, `windSpeed`, `windFrom`, `simTime`.
  `elevator/aileron/rudder` are the **commands** sent to JSBSim (after assists; −1..1, pitch + = nose up), `elevatorTrim` −1..1 (+ = nose up).
* `controls` — pilot commands: `pitch roll yaw throttle throttles[] brakes parkingBrake flaps flapsIndex gear speedbrake elevatorTrim steer autopilot source`.
* `lights` — `{ nav, beacon, strobe, landing, taxi, logo }` (KeyL toggles all; runway spawns start with landing+taxi on).
* `fdm.get(path)` / `fdm.set(path, v)` — any JSBSim property (relative, e.g. `fcs/left-aileron-pos-norm`, or `/fdm/jsbsim/...`,
  or FG absolute paths an FDM uses). Cached integer handles: ~0.1 µs per call. NaN if the property does not exist.
  Also `fdm.handle(path)` + `fdm.getH(h)`, `fdm.has(path)`, `fdm.catalog()` (all property names).
* `autopilot` — `{ engaged, heading, altitude }`; `eye` — M's `model.eye` or a per-aircraft default; `cg` — CG world position;
  `bodyToWorld(v)`; `flightModel` (internal).

### JSBSim properties useful for M's animations (all aircraft)
`fcs/elevator-pos-norm`, `fcs/left-aileron-pos-norm`, `fcs/right-aileron-pos-norm`, `fcs/rudder-pos-norm`, `fcs/flap-pos-norm`,
`fcs/flap-pos-deg`, `fcs/speedbrake-pos-norm`, `fcs/steer-pos-deg`, `gear/gear-pos-norm`, `gear/unit[i]/pos-norm`,
`gear/unit[i]/compression-ft`, `gear/unit[i]/WOW`, `gear/unit[i]/wheel-speed-fps`, `propulsion/engine[i]/engine-rpm` (piston),
`propulsion/engine[i]/propeller-rpm`, `propulsion/engine[i]/n1`, `propulsion/engine[i]/n2`, `propulsion/engine[i]/thrust-lbs`,
`velocities/*`, `aero/alpha-deg`, `accelerations/n-pilot-y-norm`. The exact set depends on the FDM chosen per aircraft (see "FDM choice").

## Keyboard / gamepad / touch (controls/)
Key map exactly as ARCHITECTURE §7 (exported as `FLIGHT_KEYMAP`). Keyboard stick is rate limited + eased with auto-centring
and exponential response; authority scales down with airspeed. Assists (settings keys, default on): `assistRudder`
(sideslip → rudder), `assistTrim` (auto-trim: holds the pitch attitude after you release the pitch keys and offloads held
stick into trim; off for FBW aircraft), `assistBrakes` (differential braking with rudder when braking on the ground).
`assistProtect` (keyboard/gamepad pitch-up is faded out before the stall-warning AoA and above a pitch limit, conventional
aircraft; FBW aircraft use their own protections). With `assistTrim` a conventional aircraft also holds the bank after the
roll keys are released (wings level when |bank| < 7°, else holds up to 35°). On the ground `assistRudder` damps yaw rate
(keeps the take-off roll straight). Always on: tail-strike / over-rotation protection near the ground, nose-wheel steering
from rudder fading out with speed. Keyboard roll/pitch authority per type (`assist.kbRollMax/kbPitchMax`, F-16 0.45/0.6).
`invertPitch` respected. KeyA autopilot holds heading + altitude (disengages on stick input). KeyE auto-start/shut-down
(JSBSim engine start dynamics: piston a few s, jets ~30–40 s). Gamepad (standard): left stick pitch/roll, LB/RB rudder,
LT/RT throttle rate, A gear, B flaps down, X flaps up, Y brakes. Touch: `input.virtual` (stick, absolute throttle, brakes,
injected KeyF/KeyV for flaps).

## Crash detection
Touchdown sink rate > limit (C172 4.6 m/s, A320 4.0, F-16 5.5), structure contact points (wing tips, nose, fuselage,
engine pods; tail at high sink/speed; gentle tail scrape = toast only), belly contact with gear up, g beyond ultimate
load (1.5 × limit), water contact above ~12 kt / 1.5 m/s sink ("Ditched"), `engine.world.collideSphere` probes (CG + all
structure contact points, 60 Hz), JSBSim failure/NaN. On crash the FDM freezes, `state.crashed/crashReason` are set and
`crash` is emitted; KeyR (or Shift+R any time) resets.

## Wind / turbulence
`env.wind` (world m/s, direction the air moves to) is treated as the 10 m wind and scaled with height (1/7 power law,
×0.55 … ×1.75 up to 450 m AGL) → `atmosphere/wind-{north,east,down}-fps` (and the IC wind on spawn). `env.weather.turbulence`
(0..1) → JSBSim MIL-F-8785C Dryden turbulence (`turb-type` 3, severity 1 + 6·t, W20 = surface wind).

## Surfaces
`world.getGround()` type → JSBSim surface: runway/taxiway/apron/helipad (friction factor ∝ `friction`/0.8, rolling ×1),
deck/pier, terrain `ground` (static ×0.8·friction/0.55, rolling ×4, bumpiness 0.12), water (low friction, huge rolling
drag → ditching logic).

## Requests to other agents
* (done by lead) touch.js sends BracketLeft/Right for flaps and reads `player.controls.throttle`.
* M: `pose.position` is the FDM VRP; for the A320 and F-16 the VRPs equal the FlightGear model origins (FG A320 FDE's own
  VRP (0, 0, −0.831 m); F-16 VRP moved to the FG f16 model origin). For the C172 the repo FDM's VRP was moved so its gear
  matches the FG c172p model's gear relative to the FG VRP (34, 0, 35.75 in). So: object3d at the pose + FG `<offsets>` = correct.

## Credits
JSBSim (LGPL-2.1), © the JSBSim team (Jon S. Berndt, Bertrand Coconnier, Agostino De Marco, David Culp, Erik Hofman et al.),
https://github.com/JSBSim-Team/jsbsim — compiled to WebAssembly unmodified (binding in `tools/P/jsbsim_bind.cpp`).
Aircraft FDMs: JSBSim repo `aircraft/c172p` and `aircraft/f16` (+ `engine/eng_io320`, `prop_75in2f`, `F100-PW-229`, `direct`;
JSBSim team, F-16 by Erik Hofman et al. from NASA TP-1538 data; LGPL-2.1 with JSBSim). A320: FlightGear A320-family FDE
(`FDE/`, `Systems/a320-{core,fbw,fcs,spoilers,cfm56-5b4-engine-fadec}.xml`, `Engines/cfm56-5b4_*`), © Josh Davidson (Octal450),
Jonathan Redpath, Matthew Maring et al., GPL-2.0 (https://github.com/Octal450/A320-family); the JS port of its
`a320-fbw-rules.xml` load-factor controller is derived from it (GPL-2.0).

## FDM choice and patches (tools/P/fdm-sources.mjs)
| aircraft | FDM | why / patches |
|---|---|---|
| C172P | JSBSim repo `aircraft/c172p` (+ `engine/eng_io320`, `prop_75in2f`) | The FG c172p-team FDM depends on ~130 FG/Nasal properties (engine start, fuel, damage, bushkit, floats…) and 17 systems; the repo model is standalone and trims cleanly. Patches (`C172_TUNE` in fdm-sources.mjs, checked by `tools/P/c172-perf.mjs`): VRP → (34.9, 0, 35.5) in (gear matches the FG c172p model); load = pilot + passenger 340 lb + 120 lb bags + full fuel 318 lb → 2,278 lb; engine `<bsfc>` removed (the fixed 0.32 let full-rich fuel flow make 240 hp at 2,900 rpm — JSBSim now derives ISFC from 160 hp @ 2,700 rpm); prop C_POWER ×0.88 at J ≤ 0.3 (tapering out by J 0.6) and C_THRUST +4.5 % at J ≤ 0.5 (tapering out by J 0.8) for climb-prop static/climb behaviour; CDo 0.027 → 0.028 and the clean-wing lift-dependent drag (CDwbh flaps-0 column) ×0.85 (Oswald e was ≈ 0.5); CLwbh pre-stall rows raised toward the linear lift curve (CLmax 1.47 → 1.66) and flap ΔCL 0.20/0.30/0.35 → 0.25/0.40/0.50. |
| A320 | **FlightGear A320-family FDE** (Josh Davidson/Octal450 et al., GPL-2.0): `FDE/A320-200-CFM.xml` + `FDE/Config/*` + systems `a320-core, a320-fbw, a320-fcs, a320-spoilers, a320-cfm56-5b4-engine-fadec` + CFM56-5B4 engines | Much better aero than the repo A320 (which reached Mach 1.05 at 10,000 ft) and a JSBSim normal-law FBW (C* pitch law, auto-trim THS, bank/alpha protection) = pleasant keyboard flying; matches M's FG model exactly. Nasal-driven systems (electrics, hydraulics, pneumatics, ECAM, FMGC, fuel transfer…) dropped; `Systems/sfsim-a320-glue.xml` (generated) declares the ~160 FG properties they would provide with "powered, ready" values (buses 28/115 V, 3000 psi, FCC switches on, `/options/maxflap` 35). Engines feed from centre/wing tanks directly; APU removed. FlightModel emulates the FG FDM interface (`/velocities/*`, `/orientation/*`, `/gear/gear[n]/wow`, `/engines/engine[n]/*`, `/position/altitude-agl-ft`…) and pilot inputs go to FG `/controls/*` like FlightGear does. The FG property rule the FBW needs (`a320-fbw-rules.xml` load-factor PI) and the IAS predictor from `core-rules.xml` are ported to JS (`configs.js` `preStep`). Thrust lever = FG lever: IDLE 0, CL 0.60–0.65, FLX/MCT 0.78–0.83, TOGA ≥ 0.95. JSBSim's static trim cannot trim an FBW aircraft, so air spawns use a "fly-in trim" (alpha secant for 1 g + 1 s windows re-placed with RunIC until speed/configuration/engines are steady; 0.2–1.3 s at spawn). |
| F-16 | JSBSim repo `aircraft/f16` (NASA TP-1538 data, FLCS in XML) + `F100-PW-229` | The FG f16 FDM needs 125 FG/Nasal properties (electrics, hydraulics, avionics, pushback…) and ~12k lines of XML; the repo model is self-contained, trims, flies its FLCS and goes supersonic. Patches: VRP → FG f16 model origin, nose gear z matched to the FG model. Throttle: lever 0–0.85 = idle–MIL, 0.85–1 = afterburner. |

## Test results (tools/P/test-flight.mjs + tools/P/c172-perf.mjs, flat field, ISA, no wind; test pilot = simple PD loops)
C172P at 2,278 lb (sea level unless noted) vs POH C172P: static 2,322 rpm (414 lb thrust); Vr 55 KIAS at 303 m, lift-off 59 kt
after a 364 m ground roll (test pilot holds neutral elevator until Vr); best-rate climb **722 fpm at 74 KIAS, 2,504 rpm**
(POH ≈ 700–730); **2,400 rpm → 112 KTAS** (105 hp ≈ 66 %); full throttle level 2,705 rpm / 128 KTAS at 1,000 ft, 2,666 rpm /
125 KTAS at 5,000 ft (POH max ≈ 123 KTAS); 1-g stall from the tables 48 KCAS clean / 42 KCAS flaps 30; 30° bank turn 6.1 °/s
(theory 5.8), 1.15 g; approach 65–70 kt, touchdown 530 fpm, stops in 364 m.

| | A320 (60 t, CONF 1+F, TOGA) | F-16 |
|---|---|---|
| Vr / ground roll | Vr 145 at 822 m, liftoff 169 kt at 1,154 m | Vr 150 at 231 m, liftoff 205 kt at 450 m (MIL+AB) |
| climb | ~3,000–6,000 fpm at 250 kt (TOGA→CL) | 18,700 fpm at 478 kt (AB) |
| level flight | N1 ≈ 50 % at 210–300 kt / 2,000 ft; approach 145 kt FULL on 3° N1 ≈ 73 % | Mach 1.17 at 20,000 ft (MIL); **Mach 1.71 at 30,000 ft (AB)**, M1 in 5 s from 350 kt |
| 30° bank turn | 2.4 °/s (theory 2.4), 1.16 g | 1.4 °/s at 350 kt (theory 1.7) |
| approach / landing | 137–145 kt; FBW flare with the crude test pilot still lands hard | 155 kt, td 593 fpm at 9.9° pitch, stops in 730 m |
| stall | normal-law alpha protection: cannot stall, min ≈ 157 kt clean / 113 kt FULL | FLCS AoA limiter, min ≈ 146 kt |
(A320/F-16 bundles are byte-identical after the C172 retune.)

Keyboard test (`test-keyboard.mjs`, real key events, assists on): C172 — Shift+B, Shift+PageUp, hold ↓ at Vr for 6 s after
lift-off: pitch capped ≈ 20°/AoA 7.5°, wings level, then hands-off climb 560 fpm at 62 kt, AP holds 250 ft ±20 ft, 2 s of →
gives a held 35° bank; A320 and F-16 take off, retract gear and hold altitude on the AP the same way (no crash).

Per step (JSBSim + JS glue): C172 ≈ 45–70 µs, F-16 ≈ 60–150 µs, A320 ≈ 130–200 µs (Node, shared 4-core machine; browser 70 µs for the C172).
JavaScript fallback build (`FDM=js` for the Node tools, `?fdm=js` in the app): **bit-identical results** to the wasm build
(`test-flight.mjs c172p --only takeoff,landing --json`: identical JSON), ≈ 3.5× slower (C172 184 µs/step, A320 470 µs/step in
Node) — still < 6 % of a 60 fps frame budget at 120 Hz for the C172.

## Known issues / next
* C172: take-off ground roll (364 m) is ~30 % longer than the POH short-field figure (the test pilot does not use back
  pressure or 10° technique exactly); max level speed ~5 kt above the POH.
* A320: the crude Node test pilot does not flare the FBW aircraft well (hard landing in the test; the aircraft itself is fine).
  A/THR, autobrake, reversers (FG FADEC reverse logic is lever-driven below idle) and the FG "flare law" are not simulated.
  The FG A320's level-flight N1 (~50 % at 250 kt) and approach N1 (~73 %) come from Octal450's model.
* F-16: the FG f16 FDM (Richard Harrison / Nikolai V. Chr.) is not ported (125 external properties); the repo F-16 is used.
* Engine start (KeyE) uses JSBSim's starter/cutoff dynamics; turbines need ~30–40 s.
* Water: contact above ~12 kt → "Ditched"; below that the aircraft sits on the water surface (no hydrodynamics).
