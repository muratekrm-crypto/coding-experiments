# ADR-0004: Audio middleware
Status: **Proposed** (depends on budget, blocking question Q2)

## Decision (proposed)
Audiokinetic Wwise for Path A: mature spatial audio (HRTF/Atmos), sound-bank streaming
for very large recorded aircraft sets, real-time parameter control driven by the sim
core (RPM, torque, airspeed, sideslip), strong profiling tools.

## Alternatives considered
- FMOD Studio: comparable features, simpler licensing; a good second choice.
- Unreal MetaSounds: no licence cost and fully procedural, but weaker authoring workflow
  for large recorded libraries. Kept as the zero-cost fallback.

## Consequences
Licence cost scales with budget tier; the sim core exposes an engine-agnostic audio
parameter bus so the middleware can be swapped.
