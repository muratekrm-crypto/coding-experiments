# ADR-0001: Engine and delivery paths
Status: **Accepted** (Path B for the current environment) / **Proposed** (Path A details, pending M0.3)

## Context
The brief targets Unreal Engine 5 (5.7 at the time of writing) on Windows. The coding
agent's environment is a Linux container with no GPU and no Unreal Editor.

## Decision
- Path A (product): Unreal Engine 5.7, C++ sim core + Blueprints for gameplay scripting,
  Lumen + hardware RT, Nanite, Virtual Shadow Maps, World Partition, Large World
  Coordinates, Cesium for Unreal. Pin the engine version per milestone; upgrade only
  between milestones.
- Experimental/beta features (Nanite Foliage, MegaLights, Substrate) are adopted only
  after a spike proves them on Recommended-spec hardware, each with a stable fallback
  (standard foliage LODs / clustered deferred lights / legacy materials).
- Path B (now): browser prototype per brief §14.4 (see ADR-0006). It is a prototype,
  not the graphics target.

## Alternatives considered
- Unity HDRP: weaker large-world streaming and no Nanite equivalent.
- Custom engine: full control over double precision and streaming, but years of tooling.
- Godot/O3DE: immature for this fidelity and team hiring.

## Consequences
Phase 0 exit needs M0.3 (UE + Cesium spike on real hardware), which someone with a
Windows workstation must run. Until then performance claims for Path A are unproven.
