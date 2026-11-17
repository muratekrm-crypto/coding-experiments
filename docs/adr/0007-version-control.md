# ADR-0007: Version control and asset storage
Status: **Proposed**

## Decision (proposed)
Git for code, docs, pipeline and small data. Perforce (Helix Core) for the Unreal
content tree once artists join; Git LFS as the interim for small teams. Pipeline
outputs (tilesets, imagery) live in versioned object storage, referenced by manifest.

## Alternatives considered
Git LFS only (painful locking for binary Unreal assets at scale); Unreal Diversion /
Plastic SCM (viable; revisit with team size, Q1).
