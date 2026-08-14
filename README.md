# coding-experiments

## Tiny Flight — flight simulator

A pocket flight simulator that runs in the browser with no build step. Open
[`flight-simulator/index.html`](flight-simulator/index.html) and fly
(`three.min.js` in the same folder is the only other file — Three.js r150,
vendored so everything works offline).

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
| SK-12 Sparrow | Prop trainer | Slow, forgiving, easy to land |
| F-7 Falcon | Warbird | Fast and very agile |
| VJ-200 Comet | Business jet | Fast, needs speed on the runway |
| TA-900 Atlas | Airliner | Huge, heavy, demands planning |

Each aircraft can be tuned in the workshop — **engine, top speed,
acceleration and handling only**; the airframe stays stock. Tuning levels are
saved in your browser.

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
