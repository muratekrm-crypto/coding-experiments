# Tools

| Tool | Use |
|------|-----|
| `node tools/shot.mjs <url> <out.png> [...]` | Headless screenshot (SwiftShader). Add `manual=1` to the URL for deterministic frames. |
| `node tools/artifact.mjs <outDir>` | Package `dist-artifact/` (from `npm run build:artifact`) for a claude.ai artifact. |
| `node tools/smoke.mjs [url] [--only a,b]` | Boot the full app in several scenarios; boot timings, renderer stats, console errors, PNGs. |
| `node tools/e2e.mjs [url]` | Player flow with the real keyboard: menu → FLY → take-off → pause → camera → map. |
| `node tools/flighttest.mjs [url]` | Take-offs, ILS landings and collision/ditching cases in the real app. |
| `node tools/soak.mjs [url] [--cycles 3]` | Aircraft/spawn swap loop; GPU resource and heap growth. |
| `node tools/glcheck.mjs [url] [--limit 16]` | Texture samplers per shader stage (real GPUs allow 16; SwiftShader allows 32). |
| `node tools/capture.mjs …` | Scripted cinematic stills / video for previews. |
| `tools/data/`, `tools/terrain/`, `tools/airport/` | Python data pipelines (owned by their agents). |

## Replicating the projection in Python

Every pipeline must use exactly the same local projection as `src/core/geo.js`:

```python
import math
LAT0, LON0 = 37.6213, -122.3790
phi = math.radians(LAT0)
M_PER_DEG_LAT = 111132.954 - 559.822 * math.cos(2 * phi) + 1.175 * math.cos(4 * phi)
M_PER_DEG_LON = 111412.84 * math.cos(phi) - 93.5 * math.cos(3 * phi) + 0.118 * math.cos(5 * phi)
def to_local(lat, lon):          # -> (x east, z south) meters
    return ((lon - LON0) * M_PER_DEG_LON, -(lat - LAT0) * M_PER_DEG_LAT)
def to_latlon(x, z):
    return (LAT0 - z / M_PER_DEG_LAT, LON0 + x / M_PER_DEG_LON)
```

Verify against node: `node -e "import('./src/core/geo.js').then(g => console.log(g.latLonToLocal(37.8199, -122.4783)))"`
→ `{ x: -8766.42…, z: -22042.48… }`.
