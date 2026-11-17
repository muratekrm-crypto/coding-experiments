# ADR-0003: Geospatial stack and geodesy
Status: **Accepted** (principles) / **Proposed** (shipping data, see ADR-0008)

## Decision
- Runtime: OGC 3D Tiles for meshes and buildings, streamed terrain and imagery, via
  Cesium for Unreal (Path A) and CesiumJS (Path B).
- Datum: WGS84 (ITRF-aligned) horizontal; ECEF doubles internally; floating-origin
  rebasing in the renderer.
- Vertical: store ellipsoidal heights in tilesets; convert orthometric sources with
  EGM2008 (Turkish national geoid where licensed). Aerodrome elevations are checked
  against the AIP in automated QA.
- Pipeline: Python + GDAL/PDAL, scripted and re-runnable, producing versioned tilesets
  and a QA report on every run. No manual one-off edits to generated data.

## Alternatives considered
- Engine-native landscape tiles only: loses global georeferencing and standard tooling.
- Proprietary tile formats: lock-in, no ecosystem.

## Consequences
3D Tiles payload budgets and LOD policy become first-class performance levers. The
geoid grid must be bundled (licence: verify) and tested.
