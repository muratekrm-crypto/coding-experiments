# H — UI, Cameras & Audio

Owns `src/ui/**`, `src/camera/**`, `src/audio/**`, `sandbox/H-*`, `shots/H/*`.

## What it is

* **UI** (`src/ui/index.js` orchestrator + `loading.js`, `menu.js`, `pause.js`, `hud.js`, `map.js`,
  `help.js`, `crash.js`, `toast.js`, `i18n.js`, `icons.js`, `styles.css`). Dark glass theme, one
  accent colour (`#e8663d`/`#ffb066`), system-ui font stack, TR default + EN, no emoji anywhere
  (headless/CI Chromium has unreliable colour-emoji coverage — every icon is a hand-drawn inline
  SVG in `icons.js`).
  * **Loading screen**: dusk gradient, stylised Golden Gate line art, progress bar + translated
    stage label, rotating TR/EN tips.
  * **Main menu**: aircraft cards (C172/A320/F-18, specs pulled from `AIRCRAFT_DEFS`), start
    location list (`SPAWN_LIST`), time-of-day slider (sun/moon icon), weather chips
    (`WEATHER_PRESETS`), quality chips, camera-on-start chips, TR/EN toggle, big UÇ/FLY button,
    credits line — over the live `cinematic` camera. All fields live-preview through
    `engine.sky.setTimeOfDay` / `engine.clouds.setWeather` / `engine.settings.set('quality', …)`.
  * **Pause menu** (Esc/P): resume, restart, inline change-flight panel (aircraft/spawn/time/
    weather → `engine.startFlight`), graphics quality, volume, time flow (frozen/real/accelerated
    → drives `engine.time.timeScale`), invert pitch, **flight assists** (Auto-Trim/Bank Hold/
    Auto-Rudder → `engine.aircraft.setAssist(name, on)` + persisted as `assistAutoTrim` /
    `assistBankHold` / `assistAutoRudder` settings, default on), language, controls/help. Calls
    `engine.setPaused(true/false)`.
  * **HUD** (`KeyU`): a **compact secondary PFD panel**, anchored **bottom-left** (top-left on
    touch devices, clear of the on-screen stick/throttle) — deliberately *not* centre-screen after
    a coordinator review flagged it covering the aircraft/runway in chase view. ADI ~150px with
    pitch ladder + bank scale, speed/altitude tapes (edge-strip stall/caution/overspeed accents,
    stall strip suppressed on the ground, ground-proximity brown band on the alt tape, RA readout
    inline once AGL<2500ft), heading tape (magnetic = true−12.9°), VS gauge, G readout. Bottom
    status strip (throttle %, RPM/N1, flaps name/angle, 3 gear lights, brakes/park, trim, AP,
    spoilers when the type has them, light dots) and the warning banner (STALL/PULL UP/OVERSPEED/
    GEAR, kept in English — real annunciator convention) are DOM, updated every frame with no
    canvas text under them. Cockpit view: PFD hidden entirely (G2's 3D panel has real
    instruments); only the bottom strip + warnings remain.
  * **Minimap** (top-right, always on) + **big map** (`KeyM`): a base bitmap (imagery, or a
    land-class colour fallback, or a flat placeholder — never throws) plus runway overlay is
    rendered **once**; per frame only a cheap crop (minimap) or the aircraft marker (big map) is
    redrawn. `engine.data.places` carries many Overture micro-neighbourhood labels — the big map
    filters to `kind ∈ {landmark, island, locality, macrohood, peak}` (see A's notes).
  * **Help overlay** (`KeyH`): full §10 key map incl. gamepad, TR/EN.
  * **Crash screen**: self-subscribes to `'crash'`; Restart (`engine.aircraft.reset()` /
    `engine.startFlight(engine.currentFlight)`) and Back-to-Menu (re-opens `showMainMenu`).
  * **Modal state**: `src/ui/index.js` owns one shared `modal` (`null|menu|pause|help|map`) and is
    the single place that saves/restores `engine.input.flightEnabled` / `cameraEnabled` — components
    never touch those flags themselves, which avoids races with the camera's own free-mode
    save/restore (see `_savedFlightEnabled` in `camera/index.js`).
  * **Icon sizing footgun** (worth remembering): an inline `<svg>` given `width="100%" height="100%"`
    sizes correctly inside an explicitly-sized flex-item wrapper, but a CSS rule like
    `svg.icon{width:100%}` does NOT — inside a shrink-to-fit parent (a plain `<button>`) it hits the
    classic percentage/auto circular reference and falls back to the ~300×150 intrinsic SVG default,
    blowing up the layout. Fix in place: `.icon{width:1em;height:1em;display:inline-block}` (em,
    not %) for inline icon+text usage; no competing `svg.icon{width:100%}` rule.

* **Cameras** (`src/camera/index.js` + `modes.js`, order `ORDER.CAMERA`): cockpit (mouse-look with
  spring return, wheel = FOV, head jitter driven by `state.accel` deviation from 1g + weather
  turbulence, eye via `engine.aircraft.getEyePosition()`), chase (spring follow with lag, banks
  bias the look-ahead so it leans into turns, wheel = distance, aims slightly above the aircraft so
  the compact HUD panel never covers it), orbit (free drag orbit, doesn't re-centre), flyby (fixed
  point ahead of the flight path, alternates sides, jumps ahead once passed), free/drone (WASD+QE,
  Shift fast, suspends `flightEnabled` for its duration only), cinematic (menu background — slow
  orbits around Golden Gate/Transamerica/Alcatraz/SFO from `geo.PLACES`, ~20s/spot, eased). A brief
  mode-agnostic camera "bump" plays on the `'touchdown'` event, scaled by touchdown `vs`. All modes
  guard `!p?.pose` and leave the camera untouched when there's no aircraft.

* **Audio** (`src/audio/index.js` + `engines.js`, `noise.js`, order `ORDER.AUDIO`): WebAudio only,
  every buffer/oscillator synthesized (`noise.js` white/pink/brown). Lazy `AudioContext` on first
  gesture. Piston (two detuned sawtooths + RPM tremolo + filtered-noise prop whoosh), turbofan (
  spooled broadband roar + fan tone + >82% N1 buzz-saw + idle whine), afterburning jet (roar + low
  rumble + LFO-pulsed afterburner thump on `state.engine.afterburner`). Wind (speed + flap/gear
  drag), runway rumble (textured by `state.groundType`), touchdown chirp on the `'touchdown'` event,
  gear/flap motor whirr on position-rate edges, stall horn scaled by `state.stallWarning`,
  overspeed/gear clacker (LFO-gated oscillators), optional `speechSynthesis` "PULL UP" callout,
  crash burst. One lowpass filter (`cockpitFilter`) muffles everything except the warning bus when
  `cameraRig.mode==='cockpit'`. Master gain ramps to 0 on pause/hidden-tab; `setVolume(v)`.

## Public API

```js
engine.ui = { loading:{show,setProgress,hide}, showMainMenu(defaults)->Promise, toast(text,opts),
              hud, pause, help, map, crash }   // the last 5 are internal but exposed for testing
engine.cameraRig = { mode, setMode(mode,{instant}), cycle(), setFree(pos, lookAt) }
engine.audio = { setVolume(v) }
```

## How to test

* `node tools/shot.mjs --url "/?autostart=1&test=1&spawn=sfo-01r&camera=chase" --out shots/x.png`
  — real app, real world/aircraft when present.
* `node tools/shot.mjs --url "/?test=1" --wait-phase menu --out shots/x.png` — main menu only.
* **Sandbox** (fast iteration without the data/world pipeline): `sandbox/H-sandbox.html` boots a
  bare `Engine`, a flat ground + boxes, and a **fake animated aircraft** (`sandbox/H-fake.js`,
  matches the §9 shape incl. `accel`/`groundType`/`stallWarning`, plus `setAssist`/
  `getEyePosition` stubs) flying a smooth circuit — used to develop/screenshot HUD, cameras and
  audio while G1/G2 were still in progress. URL params: `aircraft=`, `camera=`, `menu=1`,
  `pause=1`, `help=1`, `map=1`, `crash=1`, `lang=`, `quality=`, `touch=1`. `window.__sim.fake` is
  the manager, for field overrides via `--eval` before a shot.
  Gotcha found the hard way: to simulate a key **tap** via `--eval`, dispatch both `keydown` *and*
  `keyup` (`Input` tracks held keys; a second `keydown` with no `keyup` in between is not a new
  edge) — see the `__tap` helper pattern.

## Screenshots (`shots/H/`)

`menu-tr3.png` (main menu, TR, over cinematic camera), `integ-menu.png` (same, real app/real
terrain+imagery, live G1 state on the strip peeking out), `pfd-chase.png` (redesigned bottom-left
PFD, sandbox, centre clear), `integ-flight.png` (real C172 on 01R, real clouds/airport/PFD —
best overall shot), `pfd-cockpit.png` (PFD hidden, bottom strip only), `pfd-touch.png` (PFD moved
top-left, strip narrowed), `pause2.png` / `help3.png` / `map3.png` (TR), `crash2.png`,
`sandbox-chase3.png`, `sandbox-cockpit2.png`.

## Known issues / follow-ups

* Chase-cam still frames the aircraft close to the HUD panel's top-right corner at very short
  chase distances on small aircraft (C172) — acceptable, re-check once G2's real model (vs. my
  crude capsule placeholder) is in and judge again.
* Big-map fallback label set (used only when `engine.data.places` is absent) has 2–3 labels close
  enough in real SF (Transamerica/Ferry Building/Salesforce) to overlap at the default zoom; no
  label-collision avoidance implemented (real data + more places gives more failure surface — flag
  to whoever tunes the map further if it looks bad with real data).
* Speech-synthesis "PULL UP" callout is best-effort (wrapped in try/catch, silently no-ops if
  `speechSynthesis` has zero voices, common in headless containers).
* Pause menu's "Restart Flight" and Crash's "Restart" both go through
  `engine.startFlight(engine.currentFlight)` / `engine.aircraft.reset()`; if `engine.currentFlight`
  is ever stale (shouldn't be — `main.js` sets it every `startFlight`) a restart would reuse an old
  config.

## Requests to coordinator

* None outstanding — G1's `touchdown`/`accel`/`setAssist`/`getEyePosition` additions and A's
  `places.kind` filtering guidance have both been integrated.
