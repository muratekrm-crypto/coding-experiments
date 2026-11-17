# ADR-0006: Path B prototype stack
Status: **Accepted**

## Decision
TypeScript (strict) + Vite + CesiumJS (pinned exact version). World providers, in order:
1. Google Photorealistic 3D Tiles when `VITE_GOOGLE_MAPS_API_KEY` is set — streamed
   only, attribution on screen, nothing cached or extracted (Map Tiles API policies).
2. Cesium ion World Terrain + OSM Buildings when `VITE_CESIUM_ION_TOKEN` is set.
3. Key-less fallback: OpenStreetMap raster tiles on the WGS84 ellipsoid (development
   use only, within the OSM tile usage policy).
The simulation lives in `src/core` with no DOM/Cesium imports and runs at a fixed 120 Hz.

## Alternatives considered
three.js + 3DTilesRendererJS (more rendering control, more plumbing); deck.gl (not a
flight camera). CesiumJS matches the Path A geospatial stack most closely.

## Consequences
Browser rendering cannot demonstrate the Path A visual target or its frame budgets.
Performance numbers from Path B only inform streaming behaviour.
