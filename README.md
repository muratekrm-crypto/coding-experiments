# coding-experiments

## Tiny Flight — basic flight simulator

A pocket flight simulator in a single self-contained HTML file — no dependencies,
no build step. Open [`flight-simulator/index.html`](flight-simulator/index.html)
in any browser and fly.

Pseudo-3D rendering on a 2D canvas (perspective projection, painter's algorithm,
near-plane clipping, distance fog) over a procedurally generated world: a runway,
crop fields, a small city, farms, trees, mountains, and clouds. The world wraps
every 9 km, so you can fly forever.

### Controls

| Key | Action |
| --- | --- |
| ↑ / ↓ | Pitch — climb / dive |
| ← / → | Bank — the plane turns the way you lean |
| Space | Hold to throttle up |
| Shift | Brake / air-brake |
| C | Camera: chase / cockpit |
| R | Back to the runway |
| P | Pause |
| M | Engine sound on / off |
| I | Invert pitch axis |
| H | Help card |

### How to fly

Hold **Space** to roll down the runway. Past **120 km/h**, hold **↑** to lift off.
Keep your speed above **115 km/h** or you'll stall. Land gently (under ~7.5 m/s
descent, wings level) on the runway — or any field — to touch down instead of
crashing.
