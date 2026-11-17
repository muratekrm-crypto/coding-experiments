# Technical Design Document (v0.1)

## 1. Two paths
- **Path A (target):** Unreal Engine 5.7, C++ core, Cesium for Unreal, World Partition,
  Large World Coordinates. Requires Windows workstations with the Unreal Editor.
- **Path B (current environment):** browser prototype (TypeScript + CesiumJS). The coding
  agent cannot run the Unreal Editor, so Phase 1 step 1 is built here. Everything in
  `src/core` is engine-free so it ports to C++ (or is replaced by its C++ twin) later.

## 2. Layering (both paths)
```
 input ──► sim core (fixed 120 Hz, deterministic, headless)  ──► state snapshot
                │  geodesy · kinematics/FDM · systems · weather · ATC logic
                ▼
          presentation (render, audio, UI) — reads snapshots, interpolates, never
          writes simulation state
 world data: 3D Tiles / terrain / imagery streamed by the geospatial layer
 pipeline (offline): sources ─► versioned tilesets + QA report ─► CDN / local cache
```
Rules: the sim core has no engine, DOM or renderer dependency; all simulation state is
advanced only inside the fixed step; positions are WGS84 geodetic/ECEF in double
precision; the renderer rebases to a floating origin.

## 3. Coordinates and heights
- Horizontal datum WGS84 (ITRF-aligned). Engine frame: ECEF with a local ENU origin.
- Vertical: sources are a mix of ellipsoidal (h) and orthometric (H). `H = h − N`, with
  N from EGM2008 (and the Turkish national geoid where licensed). Every dataset entry in
  `DATA_SOURCES.md` states its vertical datum. AIP elevations are orthometric (MSL).
- Spike status: only ellipsoidal heights are implemented; the HUD labels them as such.

## 4. Streaming
3D Tiles (implicit tiling) for mesh, quantized-mesh/heightmap terrain, raster imagery.
Predictive prefetch from velocity and attitude; screen-space-error budgets scale with
speed and altitude; hero areas swap in through exclusion polygons. Metrics captured by a
scripted flythrough: frame-time percentiles, pending tile requests, frames with holes.

## 5. Simulation services (Phase 2+)
FDM (ADR-0002), systems graph, weather field (3D interpolation of NWP/METAR), ATC state
machine (language AI only parses and phrases), traffic (air/sea/road) — all step inside
the fixed-step core and can run on a headless server.

## 6. Tooling
Python 3.11+ with GDAL/PDAL for the pipeline; every step is a CLI script with pinned
inputs and a QA output; CI runs unit tests, type checks, data QA and (Path A) scripted
performance captures.

## 7. Known gaps (tracked in PHASE1_PLAN.md)
Geoid model, terrain in the key-less fallback, sun/moon accuracy validation (≤ 0.1°),
GPU performance numbers on target hardware, Unreal-side spike.
