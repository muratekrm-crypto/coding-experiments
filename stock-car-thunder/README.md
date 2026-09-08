# Thunder Speedway

A NASCAR-style superspeedway racing game that runs entirely in the browser — no
downloads, no asset files, no build step required to play. One HTML file
contains the whole game: a 2.43-mile banked tri-oval, 10 selectable Cup-style
stock cars, 9 AI drafting opponents, procedural V8 audio, and a broadcast-style
HUD, rendered with Three.js at up to 2560×1440 (2K Ultra is the default
graphics mode).

All teams, sponsors, and drivers are fictional — real NASCAR branding is
licensed property, so this game invents its own series ("Thunder Series").

## Play

Easiest: open `dist/thunder-speedway.html` in any modern browser (Chrome,
Edge, Firefox, Safari). It is fully self-contained and works offline.

From source (module files, needs a static server because of ES modules):

```
cd stock-car-thunder
python3 -m http.server 8000     # or: npx serve
# open http://localhost:8000
```

Rebuild the single-file version after editing `src/`:

```
node build.js
```

## Controls

| Key | Action |
| --- | --- |
| W / ↑ | Throttle |
| S / ↓ | Brake / reverse |
| A · D / ← · → | Steer |
| C | Camera: chase · close chase · hood |
| R | Reset onto the track |
| M | Mute audio |
| Esc | Pause / back |
| Enter | Confirm / start |

Race flow: title → car select (10 cars, laps 5/10/20, graphics preset) →
countdown → race → results. You start P10 of 10.

## The driving

- **Dynamic single-track model** — the player car simulates slip angles at
  each axle, smoothly saturating tire forces, and yaw inertia (m=1550 kg,
  Iz=2650, Cf/Cr front/rear cornering stiffness with an understeer-biased
  balance). Turn-in is progressive, the car takes a set in the banking, and
  bumps produce real yaw moments you catch with the wheel.
- **Superspeedway model** — engine power vs. quadratic drag tops the car out
  around 200 mph alone; a tow (the DRAFT indicator) cuts drag up to 25% and
  is worth 15+ mph, so the way past the AI is the classic run-and-slingshot.
  Slip scrub, rolling drag, and traction-capped launch torque are modeled.
- **Banking is grip** — normal load grows with bank angle, cornering load,
  and downforce, so the 31° turns are nearly flat-out at speed while the
  flat apron is not; gravity pulls the car down-slope when it's slow.
- **Realistic controls on a keyboard** — throttle and brake apply with
  rise/fall rates instead of snapping 0→1, and the steering wheel gets
  heavier with speed (full lock in ~0.1 s at pit speed, ~0.4 s at 200 mph)
  with faster release than application. A speed-scaled line assist follows
  a fraction of the track's curvature when you aren't steering, and a
  "spotter keel" eases the car off the fence; both fade the moment you
  steer.
- **Contact** — car-to-car bumps transfer speed (bump drafting works), wall
  contact scrubs speed, throws sparks, and shakes the camera.

## The field

Nine AI drivers race their own event: they hold a racing line, form drafting
trains, pick low or high lanes to slingshot slower cars, check up when boxed
in, and defend within their skill. Each roster entry has its own pace, draft
efficiency, and lane preference, plus a subtle pack-balancing term so the
race stays alive without teleporting anyone.

## How the graphics work

Everything is generated at load time — geometry and textures both:

- **Cars** — 12 design stations are Catmull-Rom-interpolated into ~34
  cross-sections of 68-point rings, lofted into a smooth hull with fixed
  texture landmarks so livery zones stay put; tires are lathed profiles
  with sidewall bulge and lettering rings, rims are dished lathes with
  bright lips and seven spokes; glass gets reflection gradients, roll-cage
  bars, and a dash shadow; paint is full clearcoat with a roughness map
  under a PMREM environment.
- **Track** — a palindromic arc/straight layout (20° dogleg, 160° turn pairs,
  31°/18°/4° banking, blur-smoothed transitions) swept into banked surface,
  wall, catch fence, and berm meshes; asphalt with a rubbered-in groove,
  yellow apron lines, grandstands with ~20k instanced crowd sprites, pit
  road, scoring pylon, start/finish gantry with a working flag light.
- **Light** — late-afternoon sun with PCF shadows that follow the camera,
  gradient-shader sky with sun disc, exponential haze, ACES tone mapping.
- **2K Ultra** — the renderer supersamples so the drawing buffer is at least
  2560×1440 regardless of window size (capped at 3× scale), with Native and
  Performance fallbacks in car select; the game auto-drops one step if the
  frame rate tanks and tells you.

## Using real 3D car models (Sketchfab etc.)

Any glTF/GLB car can replace one of the ten procedural cars. The game
auto-fits it to the Cup-car footprint, turns its nose toward the track,
puts it on the ground, upgrades paint-like materials to clearcoat under the
track's environment lighting, and rigs its wheels (found by node name —
wheel/tire/rim — or by shape and corner position) so they spin and steer.

1. Download the model. On Sketchfab, open the model page while logged in and
   use **Download 3D Model → glTF** (or GLB if offered). Check the license on
   the page — most downloadable ones are Creative Commons (attribution
   required); keep the author and link in the manifest.
2. Unzip into `models/`. A Sketchfab glTF download unzips to
   `scene.gltf` + `scene.bin` + `textures/` — put that in a subfolder, e.g.
   `models/charger43/`.
3. For the single-file build, pack it into one `.glb`:
   `node tools/pack-glb.js models/charger43/scene.gltf models/charger43.glb`
   (GLB downloads skip this step.)
4. Describe it in `models/manifest.json`:

   ```json
   { "cars": [
     { "slot": 4, "file": "charger43.glb", "forward": "+z", "up": "+y",
       "length": 5.3, "num": 43, "sponsor": "STP", "team": "Petty Enterprises",
       "driver": "Richard Petty", "make": "DODGE CHARGER",
       "primary": "#1c5fd6", "secondary": "#d92d2d", "accent": "#ffffff",
       "license": "CC BY 4.0", "author": "…", "source": "https://sketchfab.com/…" }
   ] }
   ```

   `slot` is the roster car it replaces (0–9). `forward`/`up` are the
   model's own axes (`+x`/`-x`/`+y`/`-y`/`+z`/`-z`); if the car drives
   backwards or sideways, flip `forward`. `length` is the fitted length in
   meters. Any roster field (number, sponsor, team, driver, make, colors,
   stats) can be overridden so the HUD and minimap match the livery.
5. `node build.js` — models are embedded in `dist/thunder-speedway.html`
   (about 11 MB of raw model data fits; larger ones are skipped with a
   warning and the procedural car stays in that slot). Serving the folder
   directly has no size limit.

Models load progressively: the procedural car shows until its replacement
is ready. Realistic Sketchfab models are often 100k+ triangles with 4K
textures — a few of those are fine, ten may need the Native or Performance
graphics preset.

## Repository map

```
stock-car-thunder/
  index.html          UI shell + HUD styling (dev entry, ES modules)
  src/util.js         math + canvas-texture helpers
  src/track.js        track math (s/d coordinates) + environment builder
  src/car.js          roster, body loft, livery painter, wheels, decals
  src/physics.js      player car model (drag, draft, banking grip, walls)
  src/ai.js           AI drivers + car-to-car contact resolution
  src/audio.js        procedural V8, wind, crowd, impacts (WebAudio)
  src/hud.js          menus, leaderboard, minimap, results
  src/main.js         renderer, 2K pipeline, cameras, race state machine
  build.js            emits dist/thunder-speedway.html (all-in-one file)
  vendor/             three.module.min.js (r170) + license
  dist/               the playable single file
```

Handy tuning knobs: top speed & draft strength in `src/physics.js`
(`P`, `kAero`, the `0.25 * tow` term), AI pace in `src/ai.js` (`skill`,
`rubber`), banking/layout in `src/track.js` (`segs`, `bankDeg`), and the
roster/liveries in `src/car.js` (`ROSTER`).
