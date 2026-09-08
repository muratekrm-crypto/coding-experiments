# coding-experiments

## Tiny Flight — flight simulator

A pocket flight simulator that runs in the browser with no build step. Open
[`flight-simulator/index.html`](flight-simulator/index.html) and fly. The
folder is self-contained and works offline: `three.min.js` (Three.js r150),
`GLTFLoader.js`, and `models.js` (the aircraft models, embedded as base64).

Real-time 3D on WebGL: sun with dynamic shadows, image-based lighting with
clearcoated paint and reflective glass, distance fog, a photographic
vignette, and a procedural world — textured runway with markings and tyre
rubber, a 9×9-block metropolis with a skyscraper core (two landmark
supertalls with spires), glass curtain-wall facades, parks, crosswalks, a
ring road and moving traffic, suburbs, crop fields, mixed forests, a lake,
and slope-shaded terrain mountains. Renders at 2K (2560×1440 backbuffer)
regardless of window size.

### The fleet

Pick your aircraft in the hangar before you fly:

| Aircraft | Class | Character |
| --- | --- | --- |
| AX-3 Kestrel | Aerobatic | Quick, rolls like a top, lands short |
| CA-1 Skyvan | Twin utility | Steady, forgiving, easy to land |
| VJ-200 Comet | Business jet | Fast, needs speed on the runway |
| TA-900 Atlas | Airliner | Huge, heavy, demands planning |

The Kestrel and Skyvan are real 3D aircraft models; the two jets are built
in-engine with airfoil-lofted wings and painted liveries. Each aircraft can be
tuned in the workshop — **engine, top speed, acceleration and handling only**;
the airframe stays stock. Tuning levels are saved in your browser.

Model credits: *Aerobatic Plane* from
[Babylon.js Assets](https://github.com/BabylonJS/Assets) (CC BY 4.0);
*Cesium Air* from [CesiumGS/cesium](https://github.com/CesiumGS/cesium)
sample data (Apache-2.0).

### Controls

| Key | Action |
| --- | --- |
| ↑ / ↓ | Pitch — climb / dive |
| ← / → | Bank — ← banks right, → banks left (intentionally swapped) |
| Space | Hold to throttle up |
| Shift | Brake / air-brake |
| C | Camera: chase / cockpit |
| R | Back to the runway |
| Esc | Return to the hangar |
| P | Pause |
| M | Engine sound on / off |
| I | Invert pitch axis |
| H | Help card |

Hangar: ← / → picks the aircraft, 1–4 upgrades a stat (Shift+1–4 downgrades),
Enter flies.

### How to fly

Hold **Space** to roll. Past the rotation speed shown in the hangar, hold
**↑** to lift off. Keep your speed above the stall speed. Land gently — wings
level, under ~7.5 m/s descent — on the runway or any field.
