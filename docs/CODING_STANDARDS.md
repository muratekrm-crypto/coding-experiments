# Repository structure and coding standards

## Layout
```
docs/                 GDD, TDD, ROADMAP, DATA_SOURCES, ESTIMATES, adr/, milestones/
pipeline/<step>/      one directory per pipeline step; CLI scripts + README
data/                 small generated datasets (provenance-stamped JSON/CSV only)
prototype/explore-web Path B prototype
  src/core/           portable sim core (no DOM, no Cesium, relative imports only)
  src/app/            presentation and glue (Cesium, UI)
  tests/              vitest unit tests
game/                 (Path A, future) Unreal project: Source/, Plugins/, Config/
services/             (future) backend services
```
Large binaries (tilesets, imagery, Unreal content) never go into plain Git: Git LFS or
Perforce (ADR-0007), plus object storage for pipeline outputs.

## General
- Language: English for code, comments, file names, docs and commit messages.
- Units: SI inside the simulation (m, s, kg, rad). Aviation units only at I/O and UI
  boundaries. Variable names carry the unit: `speedMps`, `hM`, `lat_deg`.
- Angles are radians internally; headings are true unless suffixed `Mag`.
- Heights always state their datum (`ellipsoidal` or `msl`).
- No magic real-world numbers in code. They live in data files with a `source` field
  that points to a `DATA_SOURCES.md` ID, or they are exact definitions (e.g. 1 ft = 0.3048 m).
- Simulation code is deterministic: fixed timestep, no wall-clock reads, no unseeded
  randomness, no iteration over unordered containers where order affects results.
- Secrets never enter the repository; keys come from environment files that are git-ignored.

## TypeScript (Path B)
`strict` + `noUncheckedIndexedAccess`; no `any`; pure functions over plain state in
`src/core`; a test enforces that `src/core` imports nothing outside itself.

## C++ (Path A)
Epic's coding standard for engine-facing code. The sim core is a separate static library
in standard C++20 with no Unreal headers, built and unit-tested headless (CTest), then
wrapped by a thin Unreal module. `double` for all positions and time.

## Python (pipeline)
3.11+, type hints, `argparse` CLIs, no hidden state; every script writes its inputs,
versions and a timestamp into its output; never hand-edit generated files.

## Git
Small reviewable commits, imperative subject line, one logical change each. Every
decision with a lasting effect gets an ADR (`docs/adr/NNNN-title.md`: Context, Decision,
Alternatives, Consequences, Status). CI must be green: typecheck, unit tests, data QA.
