# ADR-0002: Flight dynamics model
Status: **Proposed** (to be confirmed by the Phase 0 FDM spike; work starts in Phase 2)

## Context
The brief requires a deterministic, headless, fixed-step (≥ 120 Hz) 6-DoF model with
surface-based (strip-theory / blade-element) aerodynamics, a blade-element rotor, and
validation against POH/TCDS data. JSBSim (LGPL-2.1) is mature and validated but is
coefficient-table based and has no production-grade helicopter rotor.

## Decision (proposed): hybrid
- Use JSBSim as the framework: equations of motion, atmosphere, mass/CG, propulsion
  (piston, turboprop, turbine), ground reactions, script-driven test harness. Link it
  dynamically (LGPL) and keep our changes upstreamable.
- Add our own C++ modules that inject forces and moments into it: a strip-theory
  aerodynamic surface model (per-segment local flow, propwash, downwash, post-stall),
  a blade-element rotor (flapping, lead-lag, inflow), float/hull hydrodynamics, wake
  turbulence and damage.
- Aircraft are data: one configuration set per airframe plus upgrade deltas (brief §8.3).

## Alternatives considered
- Pure JSBSim: fastest start, but does not meet the surface-based and rotorcraft
  requirements without heavy table authoring.
- Fully custom FDM: maximum control, but re-implements and re-validates solved problems.
- Licensing a commercial FDM: cost and lock-in; no clear candidate for this scope.

## Consequences
Needs a spike: C172 in pure JSBSim versus hybrid strip-theory against POH numbers, and
determinism across platforms (fixed floating-point settings). JSBSim compiles to
WebAssembly, which keeps Path B viable for Phase 2 prototyping.
