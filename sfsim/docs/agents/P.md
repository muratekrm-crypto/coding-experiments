# Agent P — flight physics (JSBSim → WebAssembly)

Status: **working, being tuned** (see "Status / next" at the end). This file is kept current.

## What exists

| path | what |
|---|---|
| `tools/P/build-jsbsim.sh` | builds JSBSim 1.3.2.dev (`/home/user/tools/jsbsim`) + `tools/P/jsbsim_bind.cpp` with Emscripten → `fdm/jsbsim.wasm`, `src/aircraft/fdm/jsbsim.mjs` (ES6 glue, `-sENVIRONMENT=web,worker`, no fetch: the app passes the bytes). Objects cached in `/home/user/work/P/build/obj` (`--clean` to rebuild all, ~2 min with `-j2`). |
| `tools/P/jsbsim_bind.cpp` | thin C ABI: create/destroy, load, property handles (get/set/batch), run, RunIC, trim, reset, hold-down, state/gear snapshots, property catalog, **custom `FGGroundCallback` calling `Module.onGround` (EM_JS)** with a per-frame query cache, JSBSim log → `Module.onLog`. Missing properties referenced by an FDM are created on demand (logged) instead of aborting. |
| `tools/P/fdm-sources.mjs` | which XML files each aircraft uses + patches (VRP alignment etc.) |
| `tools/P/bundle-fdm.mjs` | → `fdm/aircraft.json` (index) + `fdm/aircraft-<id>.json` (minified XML per aircraft, loaded lazily on first spawn) |
| `src/aircraft/fdm/jsbsim.js` | JS wrapper (`loadJSBSimModule`, `JSBSimFDM`) — browser and Node |
| `src/aircraft/fdm/flightmodel.js` | `FlightModel`: spawn/trim, controls → JSBSim, state/pose extraction, ground callback → `engine.world.getGround`, crash detection, wind/turbulence |
| `src/aircraft/fdm/configs.js` | per-aircraft mapping: properties, flap detents, speeds, limits, assist + autopilot tuning |
| `src/aircraft/controls/` | `keymap.js` (flight key map, en/tr labels — `engine.aircraft.keymap`), `index.js` (keyboard/gamepad/touch, assists, autopilot) |
| `src/aircraft/index.js` | the `engine.aircraft` system |
| `tools/P/harness.mjs`, `tools/P/test-flight.mjs` | headless Node tests (flat world, test pilot) |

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
Always on: tail-strike / over-rotation protection near the ground, nose-wheel steering from rudder fading out with speed.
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
* lead (core/touch.js): the touch flap buttons inject `KeyF`/`KeyV`; KeyV is H's view-cycle key. P accepts injected
  KeyF/KeyV as flaps, but please map the touch flap buttons to `BracketRight`/`BracketLeft` (and `cam` to KeyV) so H
  does not cycle views on "flaps up". touch.js also reads `player.state.controls.throttle`; P exposes `player.controls.throttle`.

## Credits
JSBSim (LGPL-2.1), © the JSBSim team (Jon S. Berndt, Bertrand Coconnier, Agostino De Marco, David Culp, Erik Hofman et al.),
https://github.com/JSBSim-Team/jsbsim — compiled to WebAssembly unmodified (binding in `tools/P/jsbsim_bind.cpp`).
Aircraft FDMs: see "FDM choice".
