# Agent H — UI, cameras, audio

Status: **working** (UI complete, camera rig complete, audio complete; tested in the main app with agent P's
aircraft and in the isolated sandbox `sandbox/H-ui.html`). All modules degrade gracefully when the aircraft,
data or other systems are missing.

## Files
| path | what |
|---|---|
| `src/ui/index.js` → `ui.js` | UI system (`engine.ui`, ORDER.UI): state machine loading → menu → flight ⇄ paused |
| `src/ui/loading.js`, `hero.js` | loading screen; procedural SVG Golden Gate art (always there) + `src/ui/img/hero-*.jpg` slides |
| `src/ui/setup.js` | flight setup (main menu + pause "New flight"): Aircraft / Departure / Conditions tabs + summary bar + FLY |
| `src/ui/settings.js`, `help.js`, `credits.js` | settings sheet, controls sheet + quick help (H), credits (**lead completes `CREDITS`**) |
| `src/ui/hud.js` | bottom telemetry bar + compact canvas PFD (attitude, speed/alt tapes, heading) in external views |
| `src/ui/toasts.js`, `nav.js`, `touchskin.js`, `i18n.js`, `dom.js` | toasts, keyboard/gamepad spatial nav, touch integration, EN/TR strings, helpers + icons |
| `src/ui/styles.css` | all UI CSS (`hx-` prefix; inlined into dist by build). `--hx-font` can be swapped for a web font |
| `src/ui/img/` | `c172p.jpg a320.jpg f16.jpg` card thumbnails (FlightGear splash/preview renders, GPL-2.0), `hero-1..3.jpg` placeholders |
| `src/camera/index.js` | camera rig (`engine.cameraRig`, ORDER.CAMERA) |
| `src/audio/index.js`, `bank.js`, `profiles.js` | audio system (`engine.audio`, ORDER.AUDIO), sound bank loader, per-aircraft engine mixes |
| `audio/*.mp3`, `audio/manifest.json` | 69 sounds, 2.5 MB (generated) |
| `tools/H/make_audio.py` | FG WAV → trimmed seamless MP3 loops/one-shots + manifest (`pip install imageio-ffmpeg`) |
| `tools/H/render_heroes.mjs` | rasterizes the hero art into placeholder `src/ui/img/hero-*.jpg` |
| `sandbox/H-ui.html` (+`.js`) | UI/camera/audio with a scripted fake aircraft: `?test=1&autostart=1&camera=chase&fake=cruise|ground|approach&hold=loading&lang=tr` |

## APIs
**UI** `engine.ui`: `loading.show() / setProgress(p, label) / hide()`, `showMainMenu(defaults) → Promise<{aircraft, spawn, time, weather, camera}>`,
`toast(text, {icon, key, ms})` (or emit `toast {text}`), `openPause() / resume() / restart()`,
`openSheet('settings'|'controls'|'credits'|'newflight') / closeSheet()`, `toggleHud() / toggleHelp() / toggleMute() / shiftTime(h)`, `state`.
Menus set `engine.input.flightEnabled = cameraEnabled = false`. Main menu previews time (`sky.setTimeOfDay`) and weather
(`clouds.setWeather`) live; pause "New flight" reverts the preview if cancelled and calls `engine.startFlight(opts)`.
Settings keys used: core keys + `muted`, `showFps`, `hudTapes` (H) and `assistRudder/assistTrim/assistBrakes` (P, default on).

**Camera** `engine.cameraRig`: `mode`, `setMode(mode, {instant})`, `cycle(±1)`, `setFree(pos, look)` (Vector3, array or {x,y,z}),
`setShowcase(on)` (slow orbit behind the main menu). Emits `view {mode, instant}`. Modes:
`cockpit` (P's `player.eye`, look with drag/Shift+Arrows/right stick, wheel FOV 30–90°, g-load head sag, turbulence
and ground-roll vibration, near 0.05 m, calls `model.setView('cockpit')`), `chase` (critically damped springs on yaw/
elevation/distance → lag in turns, acceleration fall-back, drag to orbit, wheel distance), `orbit` (world-referenced),
`flyby` (placed ahead on the track, repositions after the pass, eye height on the runway, mild zoom), `tower` (SFO tower
from `engine.data.airport.tower` or 37.61714 N 122.38328 W at ~200 ft AGL, auto-zoom), `free` (drone; drag look,
Shift+Arrows move, wheel speed). Never below `world.getGround()+margin`. Without an aircraft: orbit/free around the spawn point.
Portrait screens keep a minimum horizontal FOV (vertical FOV capped at 80°, cockpit 90°).

**Audio** `engine.audio`: `unlock()` (automatic on first pointer/key gesture), `play(name, {gain, rate, where})`,
`setMuted / toggleMute / muted`, `debug()`. Master = `volume`² × !`muted`; silent while paused. Sounds decode in the
background after `ready` (not in `test=1` until unlocked).

## Keys / gamepad (H)
Digit1–6 views (press again = re-centre), V / Shift+V cycle, drag / Shift+Arrows look, wheel zoom, Esc / P pause,
Tab HUD, H quick help, M mute, O / Shift+O time ±30 min, ` performance readout. Menus: arrows/Tab move focus, Enter/Space
activate, Esc back. Gamepad: right stick look, D-pad ←/→ cycle, ↑ cockpit, ↓ chase, Back next view, Start pause;
in menus D-pad/left stick navigate, A select, B back, LB/RB switch tabs, Start resume/fly.
Touch: core `src/core/touch.js` restyled (`.tc-*` overrides); flaps/view/menu buttons are handled by `touchskin.js`
(capture phase, action by `data-act`), HUD moves to the top on touch devices and in the cockpit view.

## Audio mapping (from the FlightGear sound XML)
| aircraft | layers |
|---|---|
| C172P | `engine-idle` (fader 1.923−rpm·0.000769) + `engine` (vol 0.206+rpm·0.000294, pitch rpm/2300); interior = low-pass 3.4 kHz; crank/start/cut, stall horn, flaps motor, trim wheel |
| A320 | SASA CFM56-5B: 7 cockpit layers per engine (panned L/R) + 7 external (idle, idle-rear, spool, rumble, rumble-dist, buzz, buzz-dist) on N1 / fake-N2 tables from `Systems/cfm56-sound.xml`; hydraulic flaps, gear, cricket+"STALL", cavalry-charge AP disconnect, GPWS 2500…10 + "RETARD" |
| F-16 | Timi stereo cockpit set with FG equal-power N2 cross-fades (`jsb-misc.xml`), afterburner; exterior GEED idle/mil/mil-aft/afterburner + fan/roar/whine |
| common | wind (fgdata wind1) + high-speed rush, tyre rumble, touchdown squeal (F-16/A320 recordings), gear transit/lock, speedbrake airflow, crash/explode/water splash |
External sound: PannerNode at the aircraft, inverse-distance gain (ref 14–45 m), air-absorption low-pass, front/rear
layer weighting, near/far layers, Doppler from aircraft vs camera velocity (chase ≈ 1, fly-by/tower audible).

## Tests
`node tools/shot.mjs --url "/?autostart=1&test=1&only=none&camera=chase"` → ok:true (HUD + chase with P's C172).
`--url "/?autostart=1&test=1&only=none&camera=free&pos=-420,40,13200&look=-250,3,12950"` (free camera, no world).
`--url "/?test=1" --wait-phase menu` (main menu). Sandbox: `/sandbox/H-ui.html?test=1[&autostart=1]`.
Shots in `shots/H/`: `app-menu` (main menu over the live scene with P/M's C172), `app-quickhelp`, `app-crash`, `hud-chase`,
`main-free|chase|cockpit`, `phone-menu-tr|phone-flight-tr|phone-pause-tr` (390×844, Turkish, touch skin), `loading`,
sandbox `menu*`, `flight-*`, `pause*`. Audio verified headless: after `engine.audio.unlock()` the context runs, the C172
profile loads (15 sounds) and the idle/engine layers track rpm; engine layers mute on crash; no engine errors.

## Performance
UI: HUD text diffed at 12 Hz, PFD canvas at 30 Hz (~0.2 ms), no per-frame DOM writes otherwise. Camera: allocation-free
springs (< 0.05 ms). Audio: ~40 AudioParam updates per frame, skipped when the value changes < 0.2 %; decoding happens
off the critical path (OfflineAudioContext after `ready`). Budget: audio 2.7 MB + UI images 0.36 MB (≤ 8 MB).

## Known issues
* The hero images are illustrations until real screenshots are dropped in. Card thumbnails are FlightGear renders.
* Tower view uses only the SFO tower (MSFS switches to the nearest tower).
* Audio mixes were transcribed from the FlightGear XML and calibrated by RMS, not by ear (headless machine).
* The build currently fails in `src/aircraft/models/displays/index.js` (missing `./a320.js`, `./f16.js`) — agent M's files.

## Requests / notes for the lead
* **build.mjs**: copy `src/ui/img/` into `dist/` (same relative path) so card thumbnails and hero images work in the build.
* Hero images: drop real screenshots over `src/ui/img/hero-1..3.jpg` (1920×1080, ~200 KB); add names to `HERO_IMAGES` in `src/ui/loading.js` for more.
* `src/ui/credits.js` `CREDITS` is for you to complete; `engine.data.attributions` are appended automatically.

## Credits (assets shipped by H)
* Sounds: FlightGear c172p (c172p team), A320-family (Josh Davidson et al.; CFM56 recordings by SASA), F-16 (FlightGear F-16 team; Timi, GEED, FGUK sound sets), fgdata base sounds — all **GPL-2.0**.
* Thumbnails: FlightGear c172p preview, A320-family splash, F-16 splash screenshots — **GPL-2.0**.
* Hero placeholders and icons: original work (icon paths in the style of Feather/Lucide, MIT).
