# ADR-0008: Shipping strategy for the 3D city
Status: **Proposed** (blocking questions Q3, Q4)

## Context
Google Photorealistic 3D Tiles are excellent for prototyping, but their terms forbid
caching/offline use and derived models, they are not survey-grade, and runtime streaming
at game scale needs a negotiated licence.

## Decision (proposed)
- Prototype and reference: Google tiles, strictly within policy.
- Shipping baseline that we fully control (always buildable):
  T2 from open data (Copernicus DEM, OSM/Overture/İBB footprints, licensed or open
  imagery) with procedural Istanbul-style buildings; T0 hand-built hero assets.
- T1 photoreal core: our own licensed or captured photogrammetry (aerial vendor or
  İBB/HGM products), cleaned and tiled by our pipeline. If a Google custom licence is
  obtained it becomes an optional streaming layer, never a dependency.

## Consequences
T1 quality and cost depend on the imagery/photogrammetry deal. The procedural T2 path
must be good enough to stand in for T1 wherever licensing fails.
