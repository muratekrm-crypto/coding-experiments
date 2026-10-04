# SF Flight v3: Execution plan

Version 3.0, 2026-10-04. Owner: the lead. This plan goes with `ARCHITECTURE.md` ("ARCH"), which is binding; ARCH wins any conflict.

It defines:
- how the work runs as workflow scripts with at most 2 concurrent agents;
- the lifecycle of every task (build, gate, adversarial review, fix, verify, commit);
- the phases, and a precise brief for every task;
- the integration QA loop;
- the build, publish and preview steps.

---

## 0. Execution model

### 0.1 Actors
| Actor | Who | Does | Never does |
|---|---|---|---|
| Lead | the main session | Launches one workflow run per phase. Reads results between runs. Edits ARCH and PLAN. Decides redesigns and cuts. Publishes artifacts with the Artifact tool. Messages the user. | Writes product code inside a phase. |
| Builder | agent of role R ∈ {K G V T W S C B L A P M U X} | Implements one task in ≤ 70 min sessions (ARCH §15). | Runs git. Edits files outside its role. |
| Reviewer | Q agent, always a fresh context | Adversarial review: re-runs shots, files issues. Writes Q-owned files (scenarios, gates, metrics, issues, reviews, `qa/best`). | Edits product code. |
| Ops | low-effort agent | Runs the exact `tools/ops` and `tools/qa` commands it is given, and returns their JSON. | Edits files by hand. Makes decisions. |

### 0.2 Workflow scripts
- **One workflow run per phase.** `args = {phase, lanes: [[task…], [task…]], epoch}`. Each lane is a list of tasks run in order. The script runs both lanes with `pipeline()`, so **at most 2 agents are active at once**.
- **Lanes:**
  - **Lane A** holds browser- and JS-heavy tasks.
  - **Lane B** holds data-, CPU- and Node-heavy tasks.

  This pairing keeps the 4 cores from being oversubscribed. When a lane is idle, the lead may pull forward any task whose dependencies are done (§2.2).
- **Effort:**
  - Builders inherit the session model and effort (Opus 5.5).
  - Reviewers use `effort: 'high'`.
  - Ops use `effort: 'low'`.
- **Disk is the source of truth, not the workflow cache:**
  - Every task's lifecycle stage is in `/home/user/work/v3/state/tasks.json` (`tools/ops/state.mjs`).
  - Every agent's progress is in `/home/user/work/v3/state/<task>.json` and `docs/agents/<ID>.md`.
  - Each task in a run starts with an ops **status** call that returns `{stage, round, sessions}`. The script skips tasks that are `done` or `cut`, and re-enters any other task at its recorded stage.
- **Stopping on failure:**
  - If `agent()` returns `null` (a usage cut or a terminal error), the lane stops at once with `{stopped: task, stage}`. It never continues on missing results.
  - The other lane finishes its current agent and then stops too.
- **Relaunching after a usage reset:**
  - The lead relaunches with `resumeFromRunId` when the script and arguments are unchanged; the cached prefix replays instantly.
  - Otherwise the lead relaunches plainly with `epoch + 1`. The status calls skip finished work.
  - A builder killed mid-session continues from its checkpoint.
- **No `Date.now`, `Math.random` or `new Date()` in scripts.** Timestamps are passed in `args` or written by ops.

### 0.3 Ops commands (always verbatim; K writes them in Ph0)
| Purpose | Command |
|---|---|
| Status | `node tools/ops/state.mjs get <task>` / `set <task> stage=<s> [round=<n>]` |
| Gate | `node tools/qa/gate.mjs <task> --json` → `qa/out/gates/<task>/gate.json`. Returns `pass`, the failed MUST criteria, budgets and checks, and any regressions against `qa/best`. |
| Ownership | `tools/ops/check-ownership.sh <ID>` (also part of every gate) |
| Commit | `tools/ops/commit.sh <task> <ID> "<summary>" [--with-data]` |
| Revert | `tools/ops/revert.sh <task> <sha>` |
| Push | `tools/ops/push.sh` (milestones and final only) |
| Jobs | `tools/jobs/status.sh` |

Until K0b has delivered `tools/ops`, the lead performs status and commits by hand, with the same semantics.

### 0.4 Lead duties between runs
1. Read the run result and `tasks.json`.
2. Triage new issues (`docs/issues/`): route each MUST issue to an owner fix task, either in the next run's lane or immediately if it blocks.
3. Apply ARCH contract proposals that are justified (version bump and changelog). Notify the affected owners through their next brief.
4. Decide redesign-ladder steps (ARCH §14.2) and cuts (ARCH §14.3). Record them in `docs/reviews/decisions.md`.
5. At milestones: publish (§5), send the user the preview link and contact sheet, and have ops push.
6. Keep this plan's phase table current: tasks added, cut or moved.

### 0.5 Setup before Ph0 (lead)
- `mkdir -p /home/user/work/v3/{state,build,raw,jobs,locks,tmp}`.
- Write `tasks.json` from §2.
- Commit `ARCHITECTURE.md` and `PLAN.md`.
- Put the git attribution trailer text in the K0b prompt; K0b writes it to `tools/ops/trailer.txt`.
- Confirm that the free disk is ≥ 15 GB.

---

## 1. Task lifecycle (every build task)

```
BUILD (owner, 1..maxSessions) ─► GATE (ops) ─fail─► FIX-GATE (owner, ≤2) ─► GATE ─fail─► lead: ladder/redesign
                                   │pass
                                   ▼
                         COMMIT (ops) ─► REVIEW (Q, fresh) ─no MUST─► DONE (ops: stage=done)
                                                 │MUST issues
                                                 ▼
                         FIX (owner) ─► GATE (ops) ─► (pass: COMMIT; regressed vs best: REVERT) ─► VERIFY-REVIEW (Q)
                         … at most 3 rounds, then: lead applies the redesign ladder (ARCH §14.2) as a new task "<id>-r2",
                           or documents the shortfall (SHOULD-level only) in docs/reviews/<id>.md
```

### 1.1 BUILD
- The owner works through the brief's steps over ≤ `maxSessions` sessions of ≤ 70 min each.
- It returns `status: done` only after it has run `node tools/qa/gate.mjs <task>` itself and the gate passed. Self-reported success is never trusted; ops re-runs the gate.
- `status: waiting` (a long job is still running) ends the run's lane. The lead relaunches later.

### 1.2 GATE
- Ops runs the gate.
- **If it fails**, the owner gets a FIX-GATE session with the failure list (at most 2 of them).
- **If it still fails**, the task becomes `blocked` and the lead decides one of:
  - the redesign ladder;
  - a contract change;
  - a cut.

### 1.3 REVIEW (Q, adversarial)
- **Depth:** `full` (≤ 45 min) or `light` (≤ 20 min, a contract and compliance check), as set in each brief.
- **Rules:** ARCH §12.8. Q:
  - re-runs the gate's shots itself;
  - looks at every PNG;
  - compares against the MSFS bar and the anti-criteria;
  - checks ownership, APIs, budgets, CSP-safety and degradation without data;
  - writes `docs/issues/NNN-<ID>-<criterion>.md` and `docs/reviews/<task>-r<round>.md`.
- **MUST issues** are:
  - a failed MUST criterion;
  - a contract or ownership violation;
  - a crash or error;
  - a budget overflow;
  - a frame that clearly "does not read as MSFS", with a concrete reason.
- **SHOULD issues** are logged for the integration loop.

### 1.4 FIX and VERIFY
- The owner fixes only the listed MUST issues, plus any SHOULD issue that is cheap, and must not regress other criteria.
- Ops gates and commits the fix. If any MUST criterion falls below its `qa/best` value, ops reverts the fix commit.
- Q verifies only the listed issues, with evidence, and closes them.
- At most 3 rounds.

### 1.5 Prompt templates (the script fills `<…>`)
**Builder:**
> You are agent `<ID>` (`<role>`) of SF Flight v3, task `<task>`, session `<s>`/`<max>`, epoch `<e>`. Follow ARCHITECTURE.md §15 exactly.
> 1. Read PLAN.md §3 "`<task>`", the ARCH sections it lists, `docs/agents/<ID>.md` and `/home/user/work/v3/state/<task>.json`.
> 2. Read the open issues for `<ID>`.
> 3. Continue from the first unfinished step. Checkpoint at least every 20 min. Stop at 70 min or when your gate passes.
>
> Never run git. Edit only paths owned by `<ID>`. Return only the JSON of ARCH §15.10.

**Fixer:** the same as the builder, plus:
> Fix exactly these MUST issues: `<list of issue files>`. Verify each with the gate or harness, and record the resolution in your Status section.

**Reviewer:**
> You are Q, the adversarial reviewer, for task `<task>` (role `<ID>`), round `<r>`, depth `<full|light>`. Assume the task is NOT done until evidence proves it.
> 1. Read PLAN.md §3 "`<task>`" (the acceptance list), ARCH §12.8 and §15.7, the gate result `qa/out/gates/<task>/gate.json`, and the changed files `<list from ops>`.
> 2. Re-run the gate's shots yourself with `tools/qa/shot.mjs` or `suite.mjs`, and Read every PNG.
> 3. Check every acceptance item, the budgets, the contract and the anti-criteria.
> 4. Try to break the module: missing data, `only=` subsets, unusual poses and times.
> 5. File issues under `docs/issues/` and write `docs/reviews/<task>-r<r>.md`.
>
> Never edit product files. Return `{task, verdict: "pass"|"fail", must: [{id, criterion, title, evidence}], should: [...], notes}`.

**Ops:**
> Run exactly: `<commands>`. Do not edit any file by hand. Return the JSON printed by the commands, in the schema given.

---

## 2. Phases, dependencies, milestones

### 2.1 Phase table (default packing: 2 lanes, at most 2 agents)
| Phase | Lane A (browser/JS) | Lane B (data/CPU/Node) | Needs | Exit criteria / milestone |
|---|---|---|---|---|
| **Ph0 Skeleton** | K0a → K0b | G0 → Q0 | – | Core, build, serve and QA harness work on fixtures. Common library done; background jobs running. Gate specs and scenarios written. |
| Ph1 Render core + terrain data | R1 | G1 | Ph0 | Sky harness A1–A4, A6, A7. Terrain, masks, airport base and `world.json` validated. |
| Ph2 Ground | T1 | V1 | R1, G1 | Terrain and VT: B3, B5, H2, H3, ground ≤ 5 cm. Imagery and surface packs: B1 at SFO. |
| Ph3 Aircraft | M1 | P1 | R1; K0b, G1 | C172P model and cockpit (I1, I2, I4). FDM: wasm == JS, CSP matrix. |
| Ph4 SFO + water | A1 | W1 | T1, V1; T1 | S1a markings, G6, ≤ 5 cm on pavement. F1–F3, G7. |
| Ph5 UX + city data | U1 | C1 | P1, M1; G0 LiDAR, G1, V1 | Default flight from the menu; cameras; V hides UI. City tiles validated. |
| **Ph6 Milestone M1** | K-M1 → lead publishes α | Q-M1 | Ph1–Ph5 | **"Flyable SFO" private preview** |
| Ph7 Sky + city render | S1 | B1 | R1, T1; C1 | E1, E2, E5, A7. C2, C4, H3, city H1. |
| Ph8 Landmarks + SYNTH | L1 | V2 | B1, W1; C1, V1 | C3, G4, G5, S2a, S2b. B1, B2, B3, C1 downtown. |
| Ph9 Night + fog | B2 | S2 | B1; S1 | D1, G1–G3, G5, S3b. E3, E4, S4a–c. |
| **Ph10 Milestone M2** | K-M2 → lead publishes β | Q-M2 | Ph7–Ph9 | **"Whole world" private preview** |
| Ph11 Aircraft 2 + traffic | M2 | X1 | M1, P1; B1, A1 | A320 I1–I4, full S1a. S3a streams, AI arrivals and departures. |
| Ph12 Polish | U2 | P2 | U1, M2; P1, M2 | K1–K3, J1–J3, audio, EN/TR. A320 bands, assists. |
| Ph13 Gated upgrades | R2 (+T2) | V3 (+C2) | S2, T1; V2, C1 | ARCH §14.1: each upgrade is switched on only if its metric passes. |
| Ph14 Integration QA loop | Q-L rounds and fixers | fixers | all | Two consecutive rounds with no new MUST issue (§4). |
| **Ph15 Delivery** | K-D | Q-F | Ph14 | **M3: final publish, preview, push** |

### 2.2 Dependency list (the lead may pull a task forward when its dependencies are done and a lane is free)
| Task | Depends on |
|---|---|
| K0a | – |
| G0 | – |
| K0b | K0a |
| Q0 | K0a (formats) |
| R1 | K0b |
| G1 | G0 |
| T1 | R1, G1 |
| V1 | G0 (jobs ev, eri, s2), G1 (masks) |
| M1 | R1 |
| P1 | K0b, G1 |
| A1 | T1, G1, V1 (SFO pages) |
| W1 | T1 |
| U1 | P1, M1 |
| C1 | G0 (LiDAR store complete for SF), G1, V1 (`coverage.tif`) |
| K-M1 | T1, V1, P1, M1, A1, W1, U1 |
| Q-M1 | K-M1 |
| S1 | R1, T1 |
| B1 | C1, T1 |
| L1 | B1, W1 |
| V2 | C1, V1 |
| B2 | B1 |
| S2 | S1 |
| K-M2 | S2, B2, L1, V2, and all M1 MUST fixes |
| Q-M2 | K-M2 |
| M2 | M1, P1 |
| X1 | B1, A1, M2 (AI models; boxes until then) |
| U2 | U1, M2 |
| P2 | P1, M2 |
| R2 | S2, T1 |
| T2 | V3 (paint layer) |
| V3 | V2, C1 |
| C2 | V3 (parallax) |
| Q-L | all build tasks |
| K-D | Q-L dry |
| Q-F | K-D |

### 2.3 Effort estimate (for planning, not a gate)
- About 65 builder sessions, 25 reviews and 25 fix sessions, each ≤ 70 min. That is roughly 90–110 agent-hours, or about 25–45 usage windows at 2 lanes.
- The M1 preview is expected after about 8–12 windows, M2 after about 18–28.
- If usage is short, the lead applies the cut lines (ARCH §14.3) before cutting any review.

---

## 3. Phase briefs

Common to every brief:
- **Owned paths** are the role's globs in ARCH §5.2.
- **Always read** ARCH §0, §3, §5.3, §15, plus the sections listed in the brief.
- **Each step** is ≤ 30 min, idempotent and checkpointed.
- **Every gate** includes the checks ownership, CSP grep, no errors and pack CRC.
- The build gate fails on budget overflow.
- In the acceptance lists, **(S)** marks SHOULD; every other item is MUST.

### Ph0: Skeleton (contracts become code; everything else builds on it)

#### K0a: Core runtime, build, serve
- **Role / lane:** K / A. **Deps:** none. **maxSessions:** 2. **Review:** full.
- **Read:** ARCH §2, §4, §6, §7.1–7.5, §7.13, §9.1–9.2, §11, §12.1–12.3, §13.1.
- **Goal:** a runnable skeleton whose dev, harness and dist builds share one code path, with every module slot stubbed.
- **Steps:**
  1. **Project setup.** `package.json` pins `three@0.186.1` exactly, plus `esbuild`, `playwright-core`, `fflate`, `earcut` and dev `acorn`. Run `npm ci`. Also `.gitignore` (`node_modules dist qa/out`) and a stub `README.md`.
  2. **`src/core/` part 1:**
     - `engine` with `ORDER` and the frame loop (fixed 120 Hz accumulator, ≤ 8 steps);
     - loop modes `raf`, `timeout` and `manual`, with the rAF watchdog;
     - `events`, `settings` (with the preset table of ARCH §7.13 as data), `log`, `errors`;
     - `rng` (seeded);
     - `time` (sim clock, date, DST table);
     - `probes` (ARCH §6.1).
  3. **`src/core/` part 2:**
     - `geo` (6th-order Krüger, forward and inverse);
     - `net` (BASE from `import.meta.url` with `document.baseURI` fallback; `fetchBytes`, `fetchJSON`, `openPack`; pack LRU; deduplication; priority; ≤ 4 in flight);
     - `stream` (`request`, `pump`, `pending`);
     - `scheduler` (budgets);
     - `world` (ARCH §6.9, including surface precedence, exclusions, `raycast` and `collide` for terrain and surfaces);
     - `selftest`.
  4. **Data readers:** `src/data/sfpk.js` and `index-reader.js` (pure ESM), plus a JS SFPK writer for tests and fixtures at `tools/fixtures/sfpk-write.mjs`.
  5. **Workers:** `src/workers/` holds the pool of classic blob workers built from one IIFE string, a self-test, the main-thread `MessageChannel` shim, and `entry.js`, which imports each `src/<module>/worker.js`.
  6. **Registry and stubs:** `src/systems.js` (static registry). Write a stub `src/<module>/index.js` and `worker.js` for every role, each with the header `// OWNER: <ID> (stub by K0)`.
     - **Render stub:** `createRenderer` (reversed-Z probe with log-depth fallback, `DEPTH32F`); a minimal forward pipeline (sky gradient and Lambert lighting); `LAYER` and `CLASS` constants; no-op `patchMaterial`, `makeDepthMaterial` and `registerProgram`; sprites and lines groups that are no-ops with the real API.
     - **Ground stub:** `heightAt` returns 0.
     - **Flight stub:** a kinematic placeholder state.
  7. **Boot:** `src/main.js` implements the ARCH §6.1 boot, including the 20 s per-system timeout and isolation, and a hello scene.
  8. **Tools:**
     - `tools/serve.mjs`: CSP modes `none|strict|wasm|strict-nostyle`, `--no-workers`, an on-the-fly esbuild bundle of `app.js` with a worker-string plugin, and dist mode.
     - `tools/build.mjs`: the ARCH §13.1 layout, D4 wrapping, the manifest merge, and a `build-report.json` that checks the ARCH §11.1 limits.
     - Dev `index.html`; generation of `artifact.html` and `index.full.html`.
  9. **Tests** in `tests/core/`:
     - geo against `tests/vectors/geo.json` (2,000 points, written by `tools/qa/vectors/make_geo_vectors.py` with pyproj);
     - SFPK round trip and corruption;
     - the index reader;
     - stream deduplication;
     - world precedence;
     - DST.
  10. **Smoke script:** `tools/qa/smoke.mjs` uses Playwright to load the hello page under `--csp strict`, waits for `__sim.ready`, and checks the console and CSP violations.
- **Acceptance:**
  - `node --test tests/core` passes. Geo is ≤ 1 mm from pyproj. A corrupted SFPK is rejected.
  - The smoke test under `strict` reaches ready in ≤ 20 s with zero console errors and zero CSP violations.
  - `npm run build` produces `dist/` with a size report.
  - Grep gates are clean (ARCH §12.4).
  - `docs/agents/K.md` documents the core API exactly as in ARCH §6.
- **Review focus:** API fidelity to ARCH §6, CSP-safety, the base-URL logic, no rAF awaited, worker fallback.

#### G0: Pipeline common library, jobs, background downloads
- **Role / lane:** G / B. **Deps:** none. **maxSessions:** 2. **Review:** light.
- **Read:** ARCH §4, §8.5 (LiDAR store), §8.8 (facts), §9.1, §9.3, §9.5, §10; research/elevation; research/city §2 and §6.
- **Steps:**
  1. **`tools/pipelines/common/`:**
     - `tm.py` (pyproj forward and inverse, vectorised);
     - `tiling.py` (ARCH §4.4 keys and bounds);
     - `sfpk.py` (ARCH §9.1 writer and reader, CRC, filter check);
     - `stamps.py` (unit stamps, atomic writes, `progress.json`);
     - `raster.py` (rasterio windowed COG reads, reprojection onto TM grids);
     - `aptdat.py` (rows 1, 14, 15, 18, 19, 20, 21, 100, 110–116, 120, 130, with bezier resolution at 0.5 m);
     - `heights.py` (a stub until G1).
  2. **`tools/jobs/`:** `run.sh`, `status.sh`, `stop.sh`, `diskguard.sh` (ARCH §10.2). Create `/home/user/work/v3/{jobs,locks,tmp}`.
  3. **Vectors:** Python writes `tests/vectors/sfpk_py.png` and checks `tm.py` against `tests/vectors/geo.json`. If K0a has already written `sfpk_js.png`, read it; otherwise note it in NEXT.
  4. **Start background jobs** (stamped, nice'd, ≤ 2 running at a time, in this order):
     1. **`lidar`:** EPT depth 8 into `build/lidar/<tx>_<ty>.npz` (ARCH §8.5). Order: downtown SF, rest of SF, SFO and San Bruno, Oakland downtown and Alameda, Marin Headlands and Sausalito. LAZ is deleted per tile.
     2. **`overture`:** release 2026-09-23.1 by row-group range reads for the Bay box (−122.65..−122.10, 37.40..38.00): buildings, building_part, segment, infrastructure, land_use, land_cover, water. Writes to `raw/overture/`.
     3. **`ev`:** SN27 and SN15 region COGs within ±25 km plus the Marin Headlands, into `raw/ev/`.
     4. **`eri`:** ERI 2026 `WC2601a` and 2023 `WC2301a` COG tiles for the west strip, into `raw/eri/`.
     5. **`s2`:** summer 2024–26 L2A, SCL-masked, a per-1024²-block median for ±65 km (8 m) plus a 64 m far ring, into `build/s2/`. **Do not subtract the BOA offset again.**
     6. **`dem`:** prefer windowed `/vsicurl` reads, as the research did. Download only what windowed reads cannot serve.
  5. Write `docs/agents/G.md`: the jobs table, how to monitor them, and regenerate commands.
- **Acceptance:**
  - `tm.py` agrees with the vectors to ≤ 1 mm. The SFPK round trip and corruption tests pass, including the JS vector if present.
  - **`aptdat.py` reproduces the KSFO facts in ARCH §8.8 exactly:** 4 runways, 75 row-110 pavements, 166 row-120 features, 32 signs, 6 row-21 objects, 10 row-15 locations, 8 windsocks, 1 beacon, 1 tower viewpoint. KOAK must match too.
  - `lidar` and `overture` are running, with `progress.json` advancing.
  - The disk guard is active.

#### K0b: QA harness, fixtures, ops
- **Role / lane:** K / A. **Deps:** K0a. **maxSessions:** 2. **Review:** full.
- **Read:** ARCH §5.3, §9.12–9.14, §11.3, §12, §13.
- **Steps:**
  1. **`src/core/qa.js`:** the full `__sim` API (ARCH §12.2).
     - Renderless settle, GL-synced render with per-pass stats, and capture of colour, depth and IDs.
     - The stub pipeline writes IDs and linear depth.
     - Plus `advance`, a basic `timeline`, `gpuReset` (`WEBGL_lose_context`) and `selftest`.
  2. **`tools/qa/`:** `shot.mjs`, `suite.mjs`, `gate.mjs`, `budget.mjs`, `timeline.mjs`, `csp-matrix.mjs`, `artifact-sim.mjs`, `e2e.mjs` and `contact.mjs`, plus `lib/` (flock browser slots, Chromium launch with the ARCH §12.3 flags, the rAF init script, server lifecycle, PNG I/O).
     - `gate.mjs` reads `tools/qa/gates/<task>.json` (owned by Q) and writes `gate.json` as in ARCH §9.13. It also checks against `qa/best` and records `loadavg` timing tolerance.
     - `e2e.mjs` steps that need missing modules report `skipped: pending <module>`.
  3. **`tools/ops/`:**
     - `owners.json`, the ARCH §5.2 globs, machine-readable;
     - `check-ownership.sh`, `changed.sh`, `commit.sh` (owned globs plus `docs/agents/<ID>.md`; `--with-data`; trailer from `trailer.txt`), `revert.sh`, `push.sh`;
     - `state.mjs` (get and set in `tasks.json`).
     - Write `trailer.txt` with the text the lead gives in the prompt.
  4. **Fixtures** (`tools/fixtures/make.mjs`, writing `fixtures/data/` in real formats; `?fixtures=1` switches `net` to them):
     - terrain L0–L10 over a 20 km box around SFO (procedural hills);
     - imagery and surface VT pages (procedural colours and a grid);
     - one SFC1 city tile (50 buildings with tiers, planes, trees, lamps);
     - a 01R/19L airport JSON and `world.json`;
     - a small cloud SDF;
     - a box aircraft GLB with `meta.json`;
     - a beep MP3.
  5. **Measurements:**
     - the hello scenario and a stub integrated scenario;
     - **the SwiftShader cost model** (instanced boxes with MeshStandard at 1.2 M triangles, and a 0.5 M-triangle grid, at 1280×720), written to `docs/agents/K.md` (ARCH §11.3).
  6. **Robustness runs on the stub dist:** determinism, `csp-matrix` (all variants), `artifact-sim`, `--no-workers`, `?depth=log`, `?safe=1`, and context loss and restore.
- **Acceptance:**
  - The hello shot takes ≤ 20 s. The stub integrated shot at 1280×720 takes ≤ 30 s.
  - The boot is rAF-free (instrumented). Settle reaches `pending == 0` on fixtures.
  - Determinism: PSNR ≥ 50 dB.
  - The CSP matrix shows zero violations and zero non-origin requests. Artifact-sim boots.
  - `gate.mjs` works end to end on a sample spec. `commit.sh` refuses non-owned paths.
  - The cost model is recorded.

#### Q0: Criteria, metrics, scenario cards, gate specs
- **Role / lane:** Q / B. **Deps:** K0a (formats). **maxSessions:** 2. **Review:** light, by the lead.
- **Read:** ARCH §0.2, §9.12–9.13, §11, §12; research/msfs (all of it); this PLAN §3 (every acceptance list).
- **Steps:**
  1. Write `tools/qa/metrics/CRITERIA.md`: A1–K3, the cards and the anti-criteria, verbatim from research/msfs.
  2. Promote `msfs_metrics.py`, `test_metrics.py` and `refcalc.py`. Implement the new metrics from ARCH §12.6, each with a synthetic good and bad case in the style of `test_metrics.py`. Write `run.py`, which maps criteria to metrics using the ID and depth masks and the meta projections.
  3. Write the scenario JSONs:
     - the 10 cards, with exact poses from research/msfs;
     - `S1a-c172`;
     - every module preset in ARCH §12.7;
     - the 8 budget poses;
     - the timeline path `sf-1500ft-140kt`;
     - plus a JSON schema and a validator.
  4. **Gate specs** `tools/qa/gates/<task>.json` for **every task in §3**, taken from the acceptance lists: criteria, thresholds, scenarios, budgets and checks.
  5. Initialise `qa/best/`, `qa/history/`, `docs/issues/README.md` (template, severity and status fields) and `docs/reviews/README.md`.
- **Acceptance:**
  - `python3 tools/qa/metrics/test_metrics.py` passes, and every metric discriminates its bad case from its good case.
  - All scenarios validate.
  - Every §3 task has a gate spec.
  - `refcalc.py` reproduces 01R true 027.8° and the S2 sun at azimuth ≈ 295° and altitude ≈ 6° (± 0.5°).

**Ph0 exit:** ops runs the gates for K0a, K0b, G0 and Q0, plus both cross-language vector tests. Q runs a full review of K0a and K0b (the contract foundations), then ops commits. Only then do Ph1 tasks start.

---

### Ph1: Render core and terrain data

#### R1: Render core
- **Role / lane:** R / A. **Deps:** K0b. **maxSessions:** 3. **Review:** full.
- **Read:** ARCH §4.3, §4.5–4.7, §6.2–6.4, §6.11, §7 (all), §11, §14.1 (U1, U2, U9); research/rendering.
- **Steps:**
  1. **Renderer and pipeline:**
     - `createRenderer` with reversed-Z, `DEPTH32F` targets and the log-depth fallback;
     - the pipeline framework (stages, render targets, MRT, `ctx`, `addPass`);
     - per-pass stats;
     - `LAYER` and `CLASS`;
     - the QA ID and depth outputs replacing K's stub.
  2. **Astronomy:** `astro.js` (NOAA/Meeus sun, moon and phase). Unit tests against known values, including the S2 golden hour at 37.82 N on 2026-06-21 19:58 PDT: azimuth ≈ 295°, altitude ≈ 6°. Write `env`.
  3. **Atmosphere:**
     - Hillaire LUTs (transmittance, multi-scatter, sky-view, AP froxels 32³) with R = 6,371 km;
     - haze from visibility and the marine-haze hook;
     - sky, sun disc (0.53°, limb darkening, no spikes), moon;
     - **stars:** `tools/pipelines/stars` turns Yale BSC into `data/sky/stars.png`. The limiting magnitude comes from sky luminance, giving < 300 visible;
     - skyglow from a light-density texture input (a stub until B2).
  4. **Lighting:**
     - sun radiance and sky SH9 from the LUTs;
     - IBL: a 128 cube from the sky (with a cloud-panorama hook), PMREM;
     - `patchMaterial` and `glsl.common` (every function in ARCH §7.4, including `sf_nightLight` with the `uNightLightTex` slot);
     - `makeDepthMaterial`;
     - `registerProgram`, the material zoo and `precompile`.
  5. **CSM:**
     - 4 × 2048 `DEPTH32F`, practical splits to 8 km, texel snapping;
     - 12-tap Poisson PCF, a 10% blend band, normal-offset bias;
     - **culling per cascade and per chunk** (BatchedMesh sub-chunks, `userData.shadowCascades`, `SHADOW_ONLY` proxies);
     - user cadence and QA "all cascades".
  6. **Post:**
     - GTAO at ½ resolution and the compose pass;
     - bloom (6 mips);
     - exposure: user adaptation, QA same-frame metering;
     - ACES with the grading LUT, EASU/RCAS and dither;
     - TAA (user), SMAA (QA and medium), FXAA (low);
     - dynamic resolution; safe mode.
  7. **SpriteLights and ThinLines** (ARCH §7.10), with test scenes: rows of 2,000 cd lights at 1, 5 and 20 km, and cables at 0.5–5 km.
  8. **Measurements:** program count; per-pass ms in SwiftShader; re-measure the cost model with patched materials. Write `docs/agents/R.md` with the GLSL API and usage examples.
- **Acceptance:**
  - **`sky-noon`:**
    - A1: L*(horizon) − L*(top) in [8, 30], and chroma(top) − chroma(horizon) ≥ 10;
    - A3: < 0.5% of sky pixels clipped outside 5° of the sun;
    - A7: sky grain ≤ 0.8.
  - **`sky-golden`:**
    - A4: sun disc ≈ 0.53° with bloom and no spikes;
    - within 10° of the sun, a* ≥ 15 and b* ≥ 35.
  - **`sky-night`:** A6: horizon L* toward downtown 6–20 (stub density map), zenith 1–8, **visible stars < 300**.
  - **`ap-bands`** (G1 terrain if available, else fixtures): A2. dE-to-horizon strictly decreases over the 0.5–2 / 2–8 / 8–20 / 20–60 km bands. The 20–60 km band is in [3, 15]. The 0.5–2 km band is ≥ 35. The far band's b* is ≤ the near band's b* − 5.
  - **Shadows:**
    - C4: shadow azimuth within 3° on a box test;
    - no acne at sun elevations 10°, 35° and 70°;
    - **caster culling cuts shadow triangles by ≥ 50%** on the fixture city.
  - **Stability:**
    - no NaN or Inf with the sun in view;
    - no z-fighting of offset decals at 30 km (reversed-Z);
    - `?depth=log` passes the smoke test; `?safe=1` renders.
  - **SpriteLights:** G1 core ≤ 1.5 px, halo ≤ 6 px, ratio ≤ 6 beyond 1 km.
  - **Performance:** R's own programs ≤ 30. The sky harness frame takes ≤ 1.5 s at 640×360.
- **Review focus:** physical units; whether the sky reads as MSFS (strong blue-grey haze, not milky); the API ergonomics for other modules; cost.

#### G1: Terrain, masks, airport base, world
- **Role / lane:** G / B. **Deps:** G0. **maxSessions:** 3. **Review:** full.
- **Read:** ARCH §4, §8.1, §8.3 (lakes), §8.8, §9.1–9.5, §10, §11.1; research/elevation.
- **Steps:**
  1. **Height sources and mosaics** as in ARCH §8.1: the core at 32, 16, 8 and 4 m, 2 m windows, the far ring, and BlueTopo fills.
  2. **Airport base:** `build/airport/{ksfo,koak,ksql,khaf,kpao}.json` in TM, with runways, pavements, lines, lights, signs, stands, tower, beacon and windsocks. Check the counts against ARCH §8.8.
  3. **Flattening:**
     - the 300 m running-mean runway profile from USGS 1 m, including shoulders;
     - taxiway and apron planes;
     - a 30–60 m blend;
     - export `build/airport/<icao>_surfaces.json`.
  4. **Pyramid:**
     - L0–L10, med16 per ARCH §8.1 quanta, EPS skipping and `err` per tile;
     - packs (≤ 28 files);
     - `data/terrain/index.png`;
     - `manifest.part.json`;
     - the `src/data/terrain.js` decoder and `tests/terrain-data/`.
  5. **Masks:**
     - water fraction (CUDEM < `WATER_Y`, Overture water, WorldCover);
     - shoreline signed distance;
     - depth below `WATER_Y`;
     - water types;
     - lakes with levels in `data/water/water.json`;
     - `build/masks/*.tif` for V.
  6. **`data/world.json`:**
     - Confirm `WATER_Y` from the NOAA 9414290 datums if they are reachable; otherwise use 0.93 and add a note.
     - `magVarDeg` 13.5.
     - KSFO and KOAK runway ends and stands (row 15).
     - Spawns including `KSFO-01R`.
  7. **`heights.py`** samples the final packs. C and V use it.
  8. **Validate:**
     - Node decode of every tile matches the manifest sums **exactly**;
     - the SFO runway is within 0.1 m of the USGS 1 m profile, with a 2–6 cm residual;
     - the median Bay floor is within 0.2 m of CUDEM and BlueTopo;
     - the far tiles contain the Sierra crest and the Farallones;
     - the water mask is within 2 m of the shoreline at 200 sampled points;
     - ≤ 46 MB, ≤ 28 files, preload ≤ 15 MB, and preload decode ≤ 2 s on 3 worker threads.
- **Acceptance:** every validation item above, `world.json` valid against the schema, and the LiDAR job's progress reported in `G.md`.
- **Review focus:** bumps or steps at the airports, holes, possible EPS cracks, the budget.

---

### Ph2: Ground

#### T1: Terrain renderer and virtual texture
- **Role / lane:** T / A. **Deps:** R1, G1 (V1's pages if present, else fixtures). **maxSessions:** 3. **Review:** full.
- **Read:** ARCH §4, §6.6–6.9, §7.2–7.7, §7.11, §8.1, §8.2 (VT runtime and surface), §9.2–9.4, §11, §14.2 (T rows).
- **Steps:**
  1. **Heights:** the height pool; the worker job `terrain.decode`; a CPU tile cache with forced residency within 3 km of the aircraft; `engine.ground` (`heightAt`, `sample`, `ensure`, `renderedHeightAt`, `pending`).
  2. **CDLOD:** selection by `err`, with τ = 1 px on high; geomorph; one instanced 33² grid; skirts; per-fragment normals; the horizon ring; curvature; shadow proxies at node level − 1.
  3. **VT runtime** (albedo and surface):
     - toroidal page tables (RGBA8UI) and physical pools;
     - deterministic CPU page selection;
     - worker decode (`vt.decodePage` with sRGB-correct mips 0–4, `surface.decodePage`);
     - an upload budget and 0.35 s fades;
     - export `engine.ground.glsl` (`sf_groundAlbedo`, `sf_surface`) and its uniforms.
  4. **Detail:** `tools/pipelines/detail` builds `data/textures/detail*.png` (12 × 512² albedo modulation, plus normal and roughness). The terrain shader blends classes with 4 taps, fades detail out by 1.5 km and uses tile-local UVs. It also samples `sf_nightLight` and the cloud shadow.
  5. **Integration:** wire V1's packs as soon as they exist (S2★ first). Verify `pending()` and settle, stats and budget counters.
- **Acceptance:**
  - **`terrain-sfo-1500`:**
    - H2: no far-depth pixels below the horizon;
    - B3: median page-edge dL* ≤ 2 × the interior;
    - H3: never coarser than 2 px per texel within 10 km where data exists;
    - B1: high-pass std ≥ 4 inside 3 km where EV or ERI pages exist. If V1 is not done yet, this is checked at Ph2 exit.
  - **`terrain-twinpeaks`:** B5, silhouettes within 1 px of the DEM ray-cast.
  - **`terrain-fl100`:** Sierra crest and Farallones visible; curvature correct.
  - **Ground agreement:** ≤ 5 cm along the 01R and 28R centrelines (`renderedHeightAt` against `getGround`), plus 3 depth spot checks.
  - **VT:**
    - never a hole;
    - fade ≥ 0.3 s (instrumented);
    - page selection ≤ 1 ms;
    - uploads ≤ 8 per frame on high;
    - on a terrain-only timeline, H1 p99.9 ≤ 6 and max ≤ 12.
  - **Detail:** high-pass std ≥ 4 at 300 ft in S2-only areas.
  - **Budget** (8 poses, high): ≤ 0.45 M main + 0.10 M shadow triangles, ≤ 10 draws, ≤ 6 T programs.
- **Review focus:** pops and seams; blur against MSFS crispness at 1,000–3,000 ft; jitter far from the origin; cost.

#### V1: Imagery and surface VT data
- **Role / lane:** V / B. **Deps:** G0 jobs (`ev`, `eri`, `s2`), G1 masks. **maxSessions:** 4. **Review:** full.
- **Read:** ARCH §4.1, §8.2, §9.1–9.4, §10, §11.1, §14.1 (U3–U7); research/imagery.
- **Steps** (**do SFO and its surroundings first** so that A1 and T1 can use them):
  1. **S2★:** load the median mosaic and fit the colour transform to ERI on the overlap. Validate on a hold-out, and keep the transform only if ΔE improves. Produce 8 m core and 64 m far versions.
  2. **EV-cm:**
     - per-region gain to S2★ (σ 25 m) and de-haze;
     - registration to the LiDAR frame (phase correlation per 384 m region, as a smooth field, using LiDAR DSM and intensity where available, otherwise Overture footprints and roads);
     - **tower-lean exclusion** (Overture heights > 30 m; 1.5 × h on the lean side, from EV metadata);
     - validity masks.
  3. **ERI:**
     - a 0.5 m mosaic with 2023 fill;
     - border-ring colour match;
     - flight-line seam blend;
     - the showcase at 0.25 m, only if the budget forecast allows.
  4. **Composer:**
     - per-page selection, feathered (48 m), Laplacian blend;
     - seabed replacement for water;
     - water-dominant pages capped at L8;
     - **bottom-up pyramid** and gutters.
  5. **Surface pages:** class, water, canopy and shore at L0–L10, from WorldCover, Overture land use and water, and G's masks. SYNTH classes come later in V2.
  6. **Packaging:** encode (WebP q78 / q70), packs, `index.png`, `manifest.part.json`, `coverage.tif` and the map mosaic.
  7. **Validate:**
     - B3 on every page edge, offline;
     - low-pass ΔE ≤ 6 against S2★;
     - EV registration residual ≤ 1.5 m;
     - **SFO EV paint within 1 m of apt.dat vectors**;
     - the coverage table per rank;
     - sizes ≤ 84 + 6 MB and ≤ 45 + 6 files.
- **Acceptance:**
  - Every validation item above.
  - With T1 present: on `terrain-sfo-1500`, B1 ≥ 4 in EV and ERI areas, and B2 dark blobs < 3% at SFO and the waterfront at midday.
  - SYNTH slots hold S2★ until V2.
- **Review focus:** colour consistency (patchwork, blue haze), seams, road alignment, leaning towers, budget.

---

### Ph3: Aircraft

#### M1: Converter and C172P
- **Role / lane:** M / A. **Deps:** R1. **maxSessions:** 3. **Review:** full.
- **Read:** ARCH §6.10, §7.4, §7.10, §8.10, §9.7, §11.
- **Steps:**
  1. **`fg2glb.py`:**
     - AC3D and FG XML (includes, offsets, animations), effects;
     - DDS/PNG → WebP;
     - PBR heuristics;
     - numba AO bake;
     - LOD decimation;
     - a quantised GLB writer;
     - `anim.json` and `meta.json` (eye point, lights, contacts).
  2. **C172P:** exterior, cockpit and LODs. Check the contacts against the JSBSim c172p gear (± 5 cm).
  3. **Runtime** `src/models`:
     - SFPK → `GLTFLoader.parse`;
     - FG property emulation over `flight.state` and `flight.props` (P's placeholder state until P1);
     - the animation evaluator;
     - lights (SpriteLights nav, strobe and beacon; 2 SpotLights with glare);
     - prop disc;
     - glass layer;
     - backlighting and flood light.
  4. **Gauges:** 3D steam gauges driven by properties. Check legibility.
- **Acceptance:**
  - **`cockpit-c172`:**
    - I1: panel L* differs by ≥ 10 between sun in front and sun behind, and the frame shadows move with a 30° yaw;
    - I2: gauges update at ≥ 15 Hz and markings are ≥ 9 px;
    - I3 (S).
  - **`exterior-night`:** I4: strobe double flash, nav colours, landing-light cone, glare ≤ 8°.
  - **Animations:** a property sweep moves the surfaces, gear, flaps and prop correctly.
  - **Budgets:** ≤ 120k exterior and ≤ 250k cockpit triangles, ≤ 6 MB, ≤ 150 draws.
- **Review focus:** PBR quality (no plastic look), AO, legibility, cost.

#### P1: JSBSim builds, FDM runtime, flight module
- **Role / lane:** P / B. **Deps:** K0b, G1 (`world.json`). **maxSessions:** 3. **Review:** full.
- **Read:** ARCH §4.5, §4.8, §6.9–6.11, §8.9, §9.11, §12.4, §12.9; research/physics.
- **Steps:**
  1. **`tools/fdm/`:**
     - a binding written from scratch (the ARCH §8.9 ABI);
     - `build-wasm.sh`;
     - `build-js.sh` (hybrid B, with `compile.sh` and `link-js.sh` promoted);
     - `depth.mjs` (< 400);
     - emsdk 6.0.10 pinned.
  2. **Aircraft bundle:** C172P (tuned per research), A320 (FG FDE reduced; tuned in P2) and F-16, packed into `data/fdm/aircraft.png`.
  3. **Runtime** `src/flight`:
     - probe and loaders (wasm through SFPK; JS through `import()` with a blob fallback);
     - MEMFS;
     - 120 Hz with `jsb_run` batches;
     - state extraction and interpolation;
     - `props`;
     - the ground callback through `world.getGround` with its cache;
     - wind and turbulence from `env`.
  4. **Behaviour:**
     - controls and assists;
     - autopilot (HDG, ALT, VS);
     - crash detection (contact points from M's `meta.json` when present);
     - spawns from `world.json`.
  5. **Tests:**
     - the Node flight suite (ARCH §12.9);
     - the CSP run (`tools/fdm/csp-run.mjs`: strict, wasm, none × main thread and Worker × 3 aircraft).
- **Acceptance:**
  - wasm and JS give **identical** suite metrics. Depth gate < 400. No eval.
  - **C172P:**
    - climb 650–800 fpm at Vy;
    - max level speed 118–128 KTAS;
    - stall 48–54 KCAS clean and 43–49 KCAS with flaps 30;
    - liftoff 50–60 KIAS.
  - Stable within 2 s of spawning on 01R: < 5 cm bounce and no drift.
  - Crash and ditching unit tests pass.
  - A320 in JS costs ≤ 1.5 ms per frame at 60 fps.
  - `KSFO-01R` resolves to within ± 1 m and ± 0.1°.
  - CSP: under `strict` the JS build is chosen and flies 2,400 steps; under `wasm` and `none` the wasm build is chosen.
- **Review focus:** ABI and ground-callback correctness, stability, fallback robustness, licences.

---

### Ph4: SFO and water

#### A1: Airports
- **Role / lane:** A / A. **Deps:** T1, G1, V1 (SFO pages). **maxSessions:** 3. **Review:** full.
- **Read:** ARCH §6.9, §7.4–7.5, §7.10, §8.8 (verified facts), §9.8, §11.
- **Steps:**
  1. **`tools/pipelines/airportgen`:**
     - pavements draped on G's planes, with UVs;
     - procedural PBR textures (rubber deposits in the TDZ, patching, cracks, grooves);
     - FAA marking geometry and an SDF glyph atlas;
     - taxi-line ribbons by code;
     - lights with lobes and flash patterns;
     - signs and stands;
     - KOAK and the small fields.
  2. **Runtime:**
     - decal ordering;
     - sprite groups;
     - PAPI angle logic;
     - windsocks and the beacon;
     - the sign atlas;
     - parked aircraft placeholders until M2;
     - the ATCT and jet bridges;
     - exclusions;
     - `world.addSurface` with G's planes.
- **Acceptance:**
  - **`sfo-01r-day` / `S1a-c172`:**
    - 16 threshold bars, "1R", an aiming point ≈ 1,000 ft past the threshold, TDZ, displaced-threshold arrows, centreline and edge lines;
    - a runway texture that varies (rubber, patching);
    - flush centreline lights;
    - pavement within 1 m of the EV pavement edges.
  - **`sfo-01r-night`:**
    - G6: colours and spacing (edge ≤ 60 m, white then yellow over the last 600 m; centreline 15 m with the red/white pattern; REIL; taxiway blue and green);
    - G1 limits.
  - **`sfo-papi-5km`:** PAPI visible at ≥ 5 km, with the correct red/white split at 2.5 / 2.83 / 3.17 / 3.5°.
  - Signs are legible at 20 m.
  - Wheels on pavement agree to ≤ 5 cm.
  - **Budget:** ≤ 0.15 M + 0.05 M triangles, ≤ 40 draws, ≤ 4 MB.
- **Review focus:** FAA correctness; z-fighting and shimmer at distance; light sizes (no oversized sprites; PAPI visible from far away, unlike MSFS).

#### W1: Water
- **Role / lane:** W / B (browser). **Deps:** T1, R1. **maxSessions:** 2. **Review:** full.
- **Read:** ARCH §7.2–7.10, §8.3, §11, §14.2 (W rows).
- **Steps:**
  1. FFT cascades and the ocean mesh. Bay and Pacific spectra.
  2. Shallow transmittance from opaque depth. Shoreline foam from the surface A channel. Surf at Ocean Beach.
  3. Lakes and salt ponds from `water.json`.
  4. Fresnel and sky reflection, LEAN glitter, turbidity colours.
  5. Planar reflection of `LAYER.REFLECTION` (terrain proxies now; landmarks and city later). The probe for medium.
  6. Reflected sprite streaks.
  7. `engine.water` API; the textures pipeline.
- **Acceptance:**
  - **`water-glitter`:**
    - F1: the far Bay is ≥ 15 L* brighter than near-nadir water at 1,000 ft;
    - F2: the glitter column has ≥ 3× the bright-pixel count of columns 30° away;
    - F4 (S), F5 (S).
  - **`water-ggb-refl`:** F3: edge alpha difference ≤ 20% across the 32 px at the frame edge, and visible ripple distortion.
  - **`water-night`:** G7: streak height/width ≥ 3.
  - Ocean Beach surf is visible from 1,500 ft.
  - **Budget:** ≤ 0.15 M main + 0.2 M reflection triangles, ≤ 56 draws, ≤ 24 FFT passes.
- **Review focus:** the Bay must not look Caribbean; no tiling; shoreline quality; reflection stability; cost.

---

### Ph5: UX and city data

#### U1: Cameras, input, minimal UI, basic audio
- **Role / lane:** U / A. **Deps:** P1, M1. **maxSessions:** 2. **Review:** full.
- **Read:** ARCH §6.4–6.5, §6.10–6.11, §8.11, §12.4.
- **Steps:**
  1. **Camera rig:** cockpit with slots, orbit, drone, showcase, tower and QA modes; the AGL clamp; spring inertia.
  2. **Input:** keyboard bindings, mouse, gamepad, the focus overlay, basic touch.
  3. **UI framework:** CSSOM-only, Inter, the panel style.
  4. **Screens:** loading screen; start menu (aircraft, spawn, time presets, weather presets, quality, a "Fly" button); the auto-hiding toolbar; the text HUD; `V` hides the UI; pause; toasts; EN/TR strings.
  5. **Basic audio:** C172 engine loop, wind and touchdown, unlocked by the first gesture.
  6. **Spawn flow:** `startFlight`.
- **Acceptance:**
  - J1: every mode works.
  - J2: on a scripted orbit, jerk ≤ 2 × the median and AGL ≥ 2 m.
  - K1: zero UI pixels after `V`.
  - K2: panel alpha 0.6–0.85, rounded corners, auto-hide after 2 s.
  - **The default flight starts at `KSFO-01R` in the C172P with one click.**
  - EN/TR complete for U1's strings.
  - Basic touch works at 390×844.
  - The e2e menu → fly path passes in artifact-sim.
  - Engine pitch follows RPM with no clicks.
- **Review focus:** MSFS feel (smooth orbit, minimal UI); keyboard focus inside the iframe; robustness.

#### C1: City data
- **Role / lane:** C / B. **Deps:** G0 LiDAR store (SF complete), G1 `heights.py`, V1 `coverage.tif`. **maxSessions:** 4. **Review:** full.
- **Read:** ARCH §4.1, §8.5, §9.6, §10, §11.1; research/city.
- **Steps:**
  1. Extract Overture per L9 tile.
  2. Register footprints.
  3. Tiers and refinement.
  4. RANSAC roofs.
  5. Rooftop boxes.
  6. Roof TINs for the ~40 landmark buildings.
  7. Trees.
  8. Roof albedo for `own` roofs.
  9. Roads, lamps, signals and beacons.
  10. Base heights from `heights.py`.
  11. The periphery.
  12. Bay-wide lights and the density map.
  13. SFC1 encoding, packs, index, the `src/data/city.js` decoder and `tests/city/`.
  14. Validate.
- **Acceptance:**
  - All **166,709** SF buildings are present.
  - Downtown sample tile: ≥ 86% of roof cells within 2 m of the LiDAR.
  - Residential median roof error ≤ 0.5 m.
  - Transamerica 260 ± 3 m. Salesforce 326 ± 3 m.
  - No tree crowns > 20 m within 5 m of tower bases. Urban tree density 1.5–3k per km².
  - C1 (≤ 2 m) on 50 buildings in the EV and ERI areas now; downtown is checked after V2.
  - The decoder round-trips. Decoding takes ≤ 0.15 s per dense km² in a worker.
  - Sizes: SF ≤ 18 MB, periphery ≤ 5 MB, lights and roads ≤ 2 MB, ≤ 14 files.
- **Review focus:** geometric fidelity, registration, tree false positives, budget.

---

### Ph6: Milestone M1 "flyable SFO"

#### K-M1: Integration and alpha build
- **Role / lane:** K / A. **Deps:** T1, V1, P1, M1, A1, W1, U1. **maxSessions:** 2. **Review:** full (this is Q-M1).
- **Read:** ARCH §6, §11, §12.4–12.5, §13.
- **Steps:**
  1. **Integrate:**
     - the boot order;
     - glue in K files only;
     - turn contract mismatches into requests or issues (never edit another module's files);
     - `?selftest=1` shows every probe.
  2. **Run** on the latest data:
     - `S1a-c172` and `S1b`. Without S, weather falls back to clear and E1 is not applicable yet.
     - `sfo-01r-*`, `terrain-*`, `water-*`, `cockpit-c172`.
     - The budget poses that apply.
  3. **e2e** on `dist/` inside artifact-sim:
     - menu → C172P on 01R → takeoff → 1,500 ft → turn;
     - once in `strict` (JS FDM) and once in `wasm` mode.
  4. **Build and publish preparation:**
     - `npm run build` within limits;
     - `csp-matrix`;
     - `dist/publish-plan.json`;
     - a contact sheet;
     - a regression sweep: every done task's gate is re-run, and none may regress.
- **Acceptance:**
  - The e2e passes in both FDM modes.
  - Every done task's gate still passes.
  - The integrated `S1a-c172` shot takes ≤ 120 s.
  - The build is within §11.1 limits.
  - The publish plan is ready.

#### Q-M1: Milestone review
- **Role / lane:** Q / B. **Deps:** K-M1. **Review:** this task is the review.
- **Steps:**
  1. A full adversarial review of the vertical slice against ARCH §1 (user requests) and the MSFS TOP-10.
  2. File issues, ranked by visual weight.
  3. Write `docs/reviews/M1.md` with the contact sheet.
- **Then the lead:**
  1. Routes the MUST issues to fix tasks, run before or inside Ph7.
  2. **Publishes v3-alpha privately** (§5.2).
  3. Verifies the file listing.
  4. Sends the user the link and the contact sheet ("flyable SFO preview").
  5. Has ops push, with data (`--with-data`).

---

### Ph7: Sky and city render

#### S1: Clouds and weather
- **Role / lane:** S / A. **Deps:** R1, T1. **maxSessions:** 3. **Review:** full.
- **Read:** ARCH §6.4, §6.10 (weather), §7.2, §7.6–7.8, §7.11, §8.4, §9.9, §11; research/rendering §3.
- **Steps:**
  1. **Data pipeline:** promote `gen_field.py` and `gen_noise.py` and output through SFPK raw/deflate (D1). Build the weather maps and presets.
  2. **Raymarch:**
     - ½ resolution;
     - user mode: 2×2 Bayer ¼ update with reprojection and neighbourhood clamp; QA: full update;
     - full refresh on camera cuts.
  3. **Lighting and shape:** the ARCH §8.4 lighting model; multi-octave erosion.
  4. **Composite:** transmittance-weighted depth with AP; scene-depth limit.
  5. **Outputs to other modules:** the cloud shadow map (`env.cloudShadow`); the cloud panorama for IBL and water reflection; `env.wind`, `env.weather` and turbulence.
  6. **Weather control:** presets and transitions; the `engine.weather` API.
- **Acceptance:**
  - **`clouds-side`:** E1: fractal dimension ≥ 1.18, shading range ≥ 30, base altitude std ≤ 5% of layer thickness, ground cloud shadows at ≥ 3/8 coverage.
  - **`clouds-backlit`:** E2: the edge ring is ≥ 15 L* brighter than the core.
  - **`clouds-temporal`:** E5: temporal pop ≤ 3 on the user temporal path. A7: cloud grain ≤ 1.5.
  - **S1b:** cumulus shadows on the ground and on the water.
  - **Performance:** QA cloud frame ≤ 4.5 s at 1280×720.
  - Deterministic per seed. Live preset switching, with transitions ≥ 30 s in user mode.
- **Review focus:** cauliflower against cotton balls; sphere artefacts; cost.

#### B1: City renderer (buildings)
- **Role / lane:** B / B (browser). **Deps:** C1, T1, R1. **maxSessions:** 3. **Review:** full.
- **Read:** ARCH §6.7–6.9, §7.2–7.7, §7.11, §8.6, §9.6, §11; research/city §7 and §9.
- **Steps:**
  1. **Facades pipeline:** 24 styles × 512²: albedo and window mask; normal, roughness and lit mask. Procedural from palettes; mipmapped; ≤ 2 MB.
  2. **Worker tile build:** SFC1 → BatchedMesh with 16 sub-chunks; exclusions; foundation skirts.
  3. **Uber-material:**
     - walls with world-space bays and floors, curtain-wall glass above 40 m, storefront band;
     - roofs via `sf_groundAlbedo` or the `own` albedo;
     - rooftop boxes.
  4. **LODs and shadows:** LOD0, LOD1 and HLOD with dithered fades; shadow proxies; HLOD proxies on the REFLECTION layer for W.
  5. **Integration:** the collider provider; stats and budgets.
- **Acceptance:**
  - **`city-downtown-oblique`** (1,500 ft):
    - C2: ≥ 3 facade materials per block; facade high-pass std ≥ 3 within 1.5 km; no flat untextured extrusions within 3 km;
    - C4 (S): shadow azimuth within 3°;
    - H3: silhouettes to ≥ 15 km;
    - C1: ≤ 2 m, measured on ERI and EV buildings.
  - **`city-residential`** (300 ft): gable and hip roofs read correctly; nothing floats or sinks.
  - **Pops:** city H1 on the timeline, p99.9 ≤ 6 and max ≤ 12. Facade temporal pop ≤ 3 over 1° of yaw.
  - **Budget:**
    - ≤ 0.95 M main + 0.4 M shadow triangles and ≤ 150 draws downtown;
    - tile build ≤ 150 ms in a worker;
    - ≤ 2 uploads per frame.
- **Review focus:** from 1,000–5,000 ft it should read as MSFS autogen or photogrammetry: crisp, windowed, roofs consistent with the ortho imagery, no aliasing.

---

### Ph8: Landmarks and SYNTH

#### L1: Landmarks
- **Role / lane:** L / A. **Deps:** B1 (exclusions), W1 (REFLECTION layer), R1. **maxSessions:** 3. **Review:** full.
- **Read:** ARCH §6.9, §7.3–7.4, §7.10, §8.7, §9.7, §11.
- **Steps:**
  1. **Generators** in `tools/pipelines/landmarks/*.mjs`:
     - GGB;
     - Bay Bridge west span with the Bay Lights, and the east span;
     - Salesforce with its crown, Transamerica, Coit, Sutro, Ferry Building, City Hall, Palace of Fine Arts, Alcatraz, Oracle Park;
     - the template bridges.
  2. **Materials and geometry:** materials, LODs, REFLECTION proxies, and ThinLines for cables and suspenders.
  3. **Lights:** SpriteLights for the beacons, the animated Bay Lights and the floodlights.
  4. **Registrations and loading:** decks, colliders and exclusions; the loader.
- **Acceptance:**
  - **`ggb-noon`:**
    - C3: towers 227 m, deck 67 m, span 1,280 m, each within 2%;
    - sunlit paint within ΔE 12 of #C0362C at noon;
    - every listed landmark present, verified by projection checks.
  - **S2a:** cables are 1–2 px catenaries with temporal pop ≤ 3. The warm glow near the sun is a* ≥ 15 and b* ≥ 35 (with R).
  - **S2b:** lit faces a* ≥ 40 and b* ≥ 30; shadowed faces have b* ≥ 15 lower.
  - **`baylights-2km`:** G4: ≥ 300 distinct blobs, animated, no sheets.
  - **G5:** beacons on the GGB towers, Sutro, Salesforce and the Transamerica tip; the Salesforce crown is lit.
  - On a deck, `world.getGround` returns the deck height (unit test).
  - **Budget:** ≤ 0.25 M + 0.1 M triangles in view, ≤ 60 draws, ≤ 4 MB.
- **Review focus:** recognisable at distance (the S1c skyline); proportions; colour; light sizes.

#### V2: SYNTH, EV lean finalisation, car removal
- **Role / lane:** V / B. **Deps:** C1 (registered footprints and roads), V1, the LiDAR store. **maxSessions:** 3. **Review:** full.
- **Read:** ARCH §8.2, §14.1–14.2 (V rows); research/imagery (synthesis recipe and fixes).
- **Steps:**
  1. **SYNTH** at 1 m for central SF:
     - classes from registered footprints, roads, nDSM, multi-return and NDVI;
     - S2 unmixing for colour;
     - ERI exemplar high-pass and pavement-intensity paint;
     - diffuse AO;
     - no baked shadows.
  2. **Surface classes** updated from SYNTH.
  3. **EV lean exclusion** finalised against SYNTH.
  4. **B4 (S):** freeway car removal.
  5. **Rebuild:** recompose the affected pages, the pyramid, packs and index.
  6. **Re-validate.** If disk is short, delete `research/imagery/{img,lidar}` after extracting the exemplars.
- **Acceptance** (with the T1 harness and the city on):
  - B1: high-pass std ≥ 4 at 1,500 ft in SYNTH areas.
  - B2: dark blobs < 3% downtown at midday, including the EV waterfront.
  - B3: seams at the SYNTH, EV and ERI borders.
  - C1: ≤ 2 m on 50 downtown buildings.
  - B4 (S): ≤ 2 ghost cars per 100 m.
  - Imagery ≤ 84 MB in total.
- **Review focus:** does downtown ground read as CG or map-like at 1,000 ft? If so, use the ladder. Also seams and colour.

---

### Ph9: Night and fog

#### B2: Trees and night city
- **Role / lane:** B / A. **Deps:** B1. **maxSessions:** 3. **Review:** full.
- **Read:** ARCH §7.6, §7.10, §8.6 (trees, night), §11; research/city §8.
- **Steps:**
  1. **Trees:** species meshes; **offline impostor baking** in a headless sandbox page, written to `data/textures/trees*`; per-cell instancing and fades; procedural fill from canopy fraction.
  2. **Windows:** coherent blocks, lit fraction by hour, colour temperature.
  3. **Lamps:** SpriteLights from C's lamps.
  4. **Night light:** the `uNightLightTex` clipmap splats.
  5. **Beacons and far field:** FAA beacons; Bay-wide far lights; the skyglow density texture for R.
- **Acceptance:**
  - **`trees-ggpark`** (3,000 ft): D1: canopy grain ≥ 2, with 3D trees showing lit and shadowed sides. D2 (S): temporal pop ≤ 6 over 5° of yaw.
  - **`city-night` and S3b:**
    - G1: core ≤ 1.5 px, halo ≤ 6 px, ratio ≤ 6;
    - G2: ≥ 60% of street segments within 8 km lit, mostly 3,000–4,000 K, and no lights on unlit park roads;
    - G3: 15–50% of windows lit, 2,700–5,000 K, per window;
    - G5;
    - S3b: ≥ 40% of lit pixels in the 10–30 km band belong to blobs with a core ≤ 1.5 px;
    - A6 with the real density map.
  - **Budget:**
    - trees ≤ 0.3 M + 0.1 M triangles and ≤ 40 draws;
    - ≤ 150k sprites;
    - lightmap updates ≤ 2 ms on the main thread.
- **Review focus:** no sepia blobs; a sharp carpet that follows the streets; coherent windows; trees that are not lollipops.

#### S2: Karl the Fog, stratus, cirrus
- **Role / lane:** S / B (browser). **Deps:** S1. **maxSessions:** 2. **Review:** full.
- **Read:** ARCH §8.4 (Karl, other layers), §9.9; research/msfs S4.
- **Steps:**
  1. **`tools/pipelines/fogflow`:** the terrain-aware flow map (Golden Gate gap, ridge spill).
  2. **Deck rendering** in the same march: wisps, lighting, visibility and soft shadows inside the fog.
  3. **Other layers:** the stratus slab and cirrus.
  4. **Presets:** `karl`, `karl-high`, `overcast`, `golden-haze`, with transitions.
  5. **Foghorn hook** for U.
- **Acceptance:**
  - **S4a, E3:**
    - deck top std 5–30 m over 2 km;
    - sunlit top L* ≥ 85;
    - edges 30–100 m;
    - top silhouette fractal dimension ≤ 1.15;
    - GGB towers poke out by ≈ 47 m while the roadway is hidden;
    - Sutro and Twin Peaks stand out; downtown is in clear sun.
  - **S4b, E4:** visibility 200–800 m, no hard shadows, lights become soft glows.
  - **S4c:** a grey ceiling at ≈ 60 m; ground L* 30–55.
  - **Overcast is not cumuliform:** top fractal dimension ≤ 1.15.
  - **Performance:** clouds and fog together take ≤ 4.5 s per QA frame.
- **Review focus:** is Karl recognisable; wisps over the ridges; cost.

---

### Ph10: Milestone M2 "whole world"

#### K-M2: Integration and beta build
- **Role / lane:** K / A. **Deps:** S2, B2, L1, V2, and every M1 MUST fix. **maxSessions:** 2.
- **Steps:**
  1. Integrate.
  2. **Run every check on the beta:**
     - **all 10 cards** (S1a uses the C172P variant until M2);
     - **budget poses** (8 × 2);
     - the **timeline** (integrated H1, E5, D2);
     - `csp-matrix`, `artifact-sim`, e2e;
     - a regression sweep of every done task's gate.
  3. Build, publish plan, contact sheet.
- **Acceptance:**
  - All of the above pass, or any failure is filed as an issue with an owner.
  - The build is within limits.

#### Q-M2: Whole-world review
- **Role / lane:** Q / B. **Deps:** K-M2.
- **Steps:**
  1. A full review against the MSFS TOP-10 and every card.
  2. Rank the issues by visual weight.
  3. Write `docs/reviews/M2.md`.
- **Then the lead:**
  1. Routes the MUST fixes into Ph11–Ph12.
  2. **Publishes v3-beta privately** to the same artifact URL.
  3. Sends the user the link and the contact sheet.
  4. Has ops push, with data.

---

### Ph11: Aircraft 2 and traffic

#### M2: A320, F-16, AI airliners
- **Role / lane:** M / A. **Deps:** M1, P1. **maxSessions:** 3. **Review:** full.
- **Steps:**
  1. **A320:**
     - exterior, cockpit and LODs;
     - Canvas2D displays (PFD, ND, E/WD, SD, ISIS) at 20 Hz;
     - lights: logo, wing, landing, taxi and runway turnoff;
     - wing flex;
     - contacts checked against the JSBSim A320 gear.
  2. **F-16 (optional, cut line 1):** exterior, HUD and MFD.
  3. **AI airliners:** the A320 AI and 777 models, low-poly, with liveries, for A (parked) and X (moving).
- **Acceptance:**
  - **`cockpit-a320`:** I1; I2 (displays ≥ 15 Hz, text ≥ 9 px); I3 (S).
  - **Full S1a card** (A320 cockpit at 01R): the markings and a live PFD and ND.
  - **`exterior-night`** (A320): I4.
  - **Budgets:** A320 ≤ 200k exterior and ≤ 300k cockpit triangles and ≤ 8 MB; F-16 ≤ 3 MB; AI ≤ 1.5 MB in total and ≤ 10k triangles each.

#### X1: Traffic
- **Role / lane:** X / B. **Deps:** B1 (roads), A1, M2 (AI models; boxes until they exist). **maxSessions:** 2. **Review:** full.
- **Steps:**
  1. **Roads:** the road graph from `data/city/roads.png`; car paths built in a worker.
  2. **Cars:** instanced cars and head/tail SpriteLight streams. Density follows the time of day. Bay Bridge directions are correct per deck.
  3. **AI airliners:** schedules of 28L/28R arrivals over the Bay and 01L/01R departures, avoiding the player's runway.
  4. **Boats (S):** ferries, ships, sailboats and wakes.
- **Acceptance:**
  - **S3a and `traffic-freeway-night`:** moving red and white point streams on I-80 (Bay Bridge) and US-101/I-280.
  - **S1b:** parked airliners are visible, and at least one arrival is on a 28L or 28R final at the card's time.
  - Deterministic in QA (frozen time).
  - **Budget:** ≤ 0.1 M + 0.03 M triangles, ≤ 20 draws, ≤ 0.5 ms CPU, ≤ 1.5 MB.

---

### Ph12: Polish

#### U2: Full UI, audio, i18n
- **Role / lane:** U / A. **Deps:** U1, M2. **maxSessions:** 2. **Review:** full.
- **Steps:**
  1. **Panels:** weather, time, camera, settings (live quality), help (bindings), credits, About/selftest.
  2. **VFR map:** V's mosaic, airports, coastline, the aircraft symbol.
  3. **Controls:** HUD options, complete touch sticks, gamepad.
  4. **Audio:** every sound set (C172, A320, F-16, wind, ground roll, touchdown, gear and flaps, stall horn, chimes and callouts, crash, foghorn), the interior filter, Doppler in external views.
  5. **Languages:** EN/TR complete.
- **Acceptance:**
  - K1, K2, K3 (S); J3 (S): head motion ≤ 2 cm per g, toggleable.
  - EN/TR have no missing keys.
  - Touch works at 390×844.
  - Engine pitch follows RPM with no clicks.
  - UI costs ≤ 0.5 ms per frame. Audio ≤ 4 MB.
  - The full e2e passes, including panels and a preset switch.

#### P2: A320 tuning and advanced assists
- **Role / lane:** P / B. **Deps:** P1, M2. **maxSessions:** 2. **Review:** full.
- **Steps:**
  1. Tune the A320's weight, CG and thrust.
  2. Add alpha-prot and alpha-floor, auto-flare, and the ILS cue for 28L, 28R and 19L.
  3. Sanity-check the F-16.
  4. Update the suite.
  5. If the A320 misses its bands after 2 sessions, switch to JSBSim's own A320 (ladder).
- **Acceptance:**
  - A320 liftoff 140–155 kt at 64 t.
  - Initial climb 2,000–3,500 fpm.
  - Flare-assisted landing ≤ 360 fpm by the test pilot.
  - Alpha-prot active, with no stall break.
  - wasm == JS. Strict-CSP matrix passes. ≤ 1.5 ms per frame in JS.

---

### Ph13: Gated fidelity upgrades (ARCH §14.1)
Q-M2 ranks the upgrades by expected visual gain. The lead schedules them while usage remains. Each upgrade runs build → gate → review. **An upgrade that fails stays off;** nothing else is affected.

| Task | Role / lane | Upgrades | Notes |
|---|---|---|---|
| R2 | R / A | U1 shadowed AP (god rays), U2 terrain horizon shadows, U9 ultra extras, A5 adaptation tuning | flags `ap.shadowed`, `shadows.terrain` |
| V3 | V / B | U3 EV de-shadowing, U4 parallax offsets (computes `build/imagery/parallax.json`), U5 paint SDF pages, U6 SYNTH 0.5 m core, U7 0.25 m showcase | budget-checked against §11.1 |
| C2 | C / B | ingests U4 offsets into SFC1 (`parallaxDx/Dz`) | short |
| T2 | T / A | samples the U5 paint layer in the terrain shader | short |

**Acceptance:** each upgrade's "passes when" condition in ARCH §14.1, with no MUST regression on the cards.

---

## 4. Integration QA loop (Ph14; "redesign one by one, keep the best")

Each round r runs these steps:
1. **Q-L(r), the runner and ranker** (lane A, effort high, ≤ 2 sessions). On the dev tree and on `dist/`, run:
   - `suite.mjs --all` (10 cards at 1280×720);
   - `budget.mjs` (8 poses × high and medium);
   - `timeline.mjs sf-1500ft-140kt` (H1, E5, D2);
   - `csp-matrix`, `artifact-sim`, e2e (no soak);
   - the contact sheet.

   Then compare with `qa/best` and rank the failures and visual problems by **MSFS TOP-10 weight**: 1 ground, 2 clouds, 3 AP, 4 light, 5 landmarks, 6 water, 7 night, 8 cockpit, 9 cameras, 10 UI. MUST issues come first.

   **Output:** a fix queue of ≤ 8 issues, each with an owner and the ladder step to try (ARCH §14.2), plus `docs/reviews/loop-r<r>.md`.
2. **Fixers** (the owners; 2 at a time, one issue per session): FIX, then the owner's gate plus the affected cards (ops), then commit, or revert if anything regressed against `qa/best`.
3. **Q-V(r), verification:** each fix is verified with evidence. Q closes or reopens issues and updates `qa/best` and `qa/history`.

**Stop** when **two consecutive rounds file no new MUST issue** (loop until dry), or after round 4. Every remaining issue is then documented in `docs/reviews/final.md`, with evidence, the ladder steps tried, and the best version kept. A redesign that does not beat the best version is reverted, so the delivered build is always the best one measured.

---

## 5. Delivery (Ph15) and previews

### 5.1 K-D: release build (K / A; deps: QA loop dry)
1. Stop the background jobs. Run `npm test` for all roles.
2. `npm run build`. The build must be within the ARCH §11.1 limits.
3. **On `dist/`, run every check:**
   - `csp-matrix` (all variants);
   - `artifact-sim`;
   - **e2e with the 10-minute soak**;
   - `budget.mjs`;
   - `suite.mjs --all`;
   - context loss.
4. Write `CREDITS.md` (compiled from every Credits section) and `README.md` (features, controls, run and build, layout, known limits).
5. Write `dist/publish-plan.json` (ARCH §13.3).
6. Produce the final contact sheet `qa/out/final/contact.png` and the best PNG of every card.
7. Ops: `commit.sh K-D K "v3 release" --with-data`.

### 5.2 The lead publishes (Artifact tool), for M1, M2 and M3
1. **Create the artifact.** Publish `dist/artifact.html` as the page, with batch 1 in `files`. Use title "SF Flight" and icon "plane". Later milestones reuse this URL.
2. **Add the remaining batches.** Publish batches 2–4 to the same `url`. Files left out of a publish are kept.
3. **Verify.** List the artifact's files (`scope: "files"`) and compare them with `dist/data/manifest.json` (count and bytes). Republish any missing batch.
4. **Send the preview to the user:**
   - the artifact link;
   - the contact sheet and the key card PNGs;
   - a short summary: what is included, the best versions chosen, known limits, and "open `?selftest=1` to see host capabilities".
5. Have ops push to `claude/quirky-pascal-9eqwaq`.

### 5.3 Q-F: final sign-off (Q / B; deps K-D)
- Check every row of ARCH §1 against evidence: paths, shots, gate files.
- Confirm that every MUST criterion passes, or that each exception is listed with a justification.
- Write `docs/reviews/final.md`. The lead publishes M3 only after Q-F passes, or after the lead explicitly accepts the documented exceptions.

---

## 6. Risk register

| Risk | Mitigation |
|---|---|
| Usage cuts kill agents mid-step | Sessions ≤ 70 min; checkpoints every 20 min; idempotent steps; disk-state relaunch (§0.2) |
| SwiftShader slower than the QA budget | K0b measures the cost model; QA renders high (≤ 4 M triangles); module harnesses first; ladder: 960×540 integrated QA |
| LiDAR or download jobs slow or failing | Started in Ph0; per-tile resume; downtown first; partial coverage limits SYNTH and tiers to the covered tiles, with Overture heights elsewhere |
| Disk exhaustion | Caps (ARCH §10.3), disk guard, raw deletion, research cleanup list |
| EV registration or lean problems | Exclusion zones, then SYNTH replacement (ladder) |
| SYNTH reads as CG | Ladder: 0.5 m bake, then vector-painted roads |
| Artifact CSP blocks wasm, workers or inline styles | Probe with the JS FDM; main-thread worker shim; constructed-stylesheet fallback; artifact-sim; selftest |
| three r186 reversed-Z quirks with custom shaders | `makeDepthMaterial`, `sf_linearDepth`, log-depth fallback with its own smoke test |
| A320 tuning fails | JSBSim's own LGPL A320 (ladder) |
| Download budget overflow | Build gate; delivery drop list (ARCH §14.2) |
| Ownership conflicts | The ownership gate; ops commits by path; requests and issues instead of cross-edits |
| Metrics pass but the frame looks wrong | Q may raise visual MUST issues; contact-sheet reviews at milestones |
| Usage runs out before M3 | Ship M2 plus the QA loop's top fixes. The cut lines (ARCH §14.3) come before any review is cut. |

---

## 7. Workflow script skeleton (one run per phase; the lead fills `args`)

`args` example:
```json
{"phase":"Ph2","epoch":1,"lanes":[[{"id":"T1","role":"T","maxSessions":3,"review":"full"}],[{"id":"V1","role":"V","maxSessions":4,"review":"full"}]]}
```

```js
export const meta = {
  name: 'sfsim-v3-phase',
  description: 'Run one SF Flight v3 phase: two lanes of tasks through build, gate, review, fix and commit',
  phases: [
    { title: 'Lane A', detail: 'browser/JS-heavy tasks' },
    { title: 'Lane B', detail: 'data/CPU-heavy tasks' },
  ],
}

const S = (props, required) => ({ type: 'object', properties: props, required })
const STR = { type: 'string' }, NUM = { type: 'number' }, BOOL = { type: 'boolean' }
const ARR = (items) => ({ type: 'array', items })
const RESULT = S({ task: STR, role: STR, status: { type: 'string', enum: ['done', 'partial', 'waiting', 'blocked'] },
  gate: STR, summary: STR, next: STR, issuesFixed: ARR(STR), newIssues: ARR(STR), jobs: ARR(STR) },
  ['task', 'status', 'summary', 'next'])
const STATUS = S({ task: STR, stage: { type: 'string',
  enum: ['pending', 'building', 'gating', 'reviewing', 'fixing', 'done', 'blocked', 'cut'] }, round: NUM }, ['task', 'stage'])
const GATE = S({ task: STR, pass: BOOL, failed: ARR(STR), regressed: ARR(STR) }, ['task', 'pass', 'failed', 'regressed'])
const ISSUE = S({ id: STR, criterion: STR, title: STR, evidence: STR }, ['id', 'title'])
const REVIEW = S({ task: STR, verdict: { type: 'string', enum: ['pass', 'fail'] }, must: ARR(ISSUE), should: ARR(ISSUE) },
  ['task', 'verdict', 'must', 'should'])
const OPS = S({ task: STR, ok: BOOL, detail: STR }, ['task', 'ok'])

const P = args
const REPO = '/home/user/coding-experiments/sfsim'

function ops(t, cmds, schema, label, ph) {
  return agent(`You are the ops agent of SF Flight v3 (epoch ${P.epoch}). In ${REPO} run exactly these commands in order and nothing else: ${cmds.join(' ; ')}. Never edit files by hand. Return the JSON printed by the last command, mapped to the schema (task="${t.id}").`,
    { label, phase: ph, schema, effort: 'low' })
}
function builder(t, s, extra, ph) {
  return agent(`You are agent ${t.role} of SF Flight v3, task ${t.id}, session ${s}/${t.maxSessions}, epoch ${P.epoch}. Follow ARCHITECTURE.md §15 exactly. Read PLAN.md §3 "${t.id}", the ARCHITECTURE sections it lists, docs/agents/${t.role}.md, /home/user/work/v3/state/${t.id}.json and the open issues for ${t.role}. Continue from the first unfinished step; checkpoint at least every 20 minutes; stop at 70 minutes or when node tools/qa/gate.mjs ${t.id} passes. Never type git commands; edit only paths owned by ${t.role}.${extra} Return only the JSON of ARCHITECTURE.md §15.10.`,
    { label: `${t.id} ${extra ? 'fix' : 'build'} ${s}`, phase: ph, schema: RESULT })
}
function reviewer(t, round, ph) {
  return agent(`You are Q, the adversarial reviewer of SF Flight v3: task ${t.id} (role ${t.role}), round ${round}, depth ${t.review}, epoch ${P.epoch}. Assume it is NOT done until evidence proves it. Read PLAN.md §3 "${t.id}", ARCHITECTURE.md §12.8 and §15.7, and qa/out/gates/${t.id}/gate.json (including its "changed" file list). Re-run the gate's shots yourself with tools/qa/shot.mjs or suite.mjs and Read every PNG; check every acceptance item, budget, contract rule and MSFS anti-criterion; try to break the module. File docs/issues/NNN-${t.role}-<criterion>.md and docs/reviews/${t.id}-r${round}.md. Never edit product files.`,
    { label: `${t.id} review ${round}`, phase: ph, schema: REVIEW, effort: 'high' })
}

async function runTask(t, ph) {
  const st = await ops(t, [`node tools/ops/state.mjs get ${t.id}`], STATUS, `${t.id} status`, ph)
  if (!st) return { task: t.id, stopped: 'status' }
  if (st.stage === 'done' || st.stage === 'cut' || st.stage === 'blocked') return { task: t.id, stage: st.stage }
  let stage = st.stage
  if (stage === 'pending' || stage === 'building') {
    if (!(await ops(t, [`node tools/ops/state.mjs set ${t.id} stage=building`], OPS, `${t.id} mark`, ph))) return { task: t.id, stopped: 'mark' }
    let done = false
    for (let s = 1; s <= t.maxSessions && !done; s++) {
      const r = await builder(t, s, '', ph)
      if (!r) return { task: t.id, stopped: 'build' }
      if (r.status === 'waiting' || r.status === 'blocked') return { task: t.id, stage: r.status, next: r.next }
      done = r.status === 'done'
    }
    if (!done) return { task: t.id, stage: 'building', note: 'maxSessions reached; lead decides' }
    stage = 'gating'
  }
  if (stage === 'gating') {
    let g = await ops(t, [`node tools/ops/state.mjs set ${t.id} stage=gating`, `node tools/qa/gate.mjs ${t.id} --json`], GATE, `${t.id} gate`, ph)
    for (let k = 1; g && !g.pass && k <= 2; k++) {
      const r = await builder(t, k, ` Your gate failed on: ${g.failed.join(', ')}. Fix exactly these failures.`, ph)
      if (!r) return { task: t.id, stopped: 'gate-fix' }
      g = await ops(t, [`node tools/qa/gate.mjs ${t.id} --json`], GATE, `${t.id} gate ${k + 1}`, ph)
    }
    if (!g) return { task: t.id, stopped: 'gate' }
    if (!g.pass) {
      await ops(t, [`node tools/ops/state.mjs set ${t.id} stage=blocked`], OPS, `${t.id} blocked`, ph)
      return { task: t.id, stage: 'blocked', failed: g.failed }
    }
    if (!(await ops(t, [`tools/ops/commit.sh ${t.id} ${t.role} "build"`, `node tools/ops/state.mjs set ${t.id} stage=reviewing round=1`], OPS, `${t.id} commit`, ph))) return { task: t.id, stopped: 'commit' }
  }
  for (let round = st.round || 1; round <= 3; round++) {
    const rv = await reviewer(t, round, ph)
    if (!rv) return { task: t.id, stopped: 'review', round }
    if (rv.must.length === 0) {
      await ops(t, [`node tools/ops/state.mjs set ${t.id} stage=done`], OPS, `${t.id} done`, ph)
      return { task: t.id, stage: 'done', should: rv.should.map((i) => i.id) }
    }
    await ops(t, [`node tools/ops/state.mjs set ${t.id} stage=fixing round=${round}`], OPS, `${t.id} fixing`, ph)
    const fx = await builder(t, round, ` Fix exactly these MUST issues: ${rv.must.map((i) => i.id).join(', ')} (docs/issues/).`, ph)
    if (!fx) return { task: t.id, stopped: 'fix', round }
    const g = await ops(t, [`node tools/qa/gate.mjs ${t.id} --json`], GATE, `${t.id} gate r${round}`, ph)
    if (!g) return { task: t.id, stopped: 'fix-gate', round }
    const keep = g.pass && g.regressed.length === 0
    await ops(t, [keep ? `tools/ops/commit.sh ${t.id} ${t.role} "fix r${round}"` : `tools/ops/revert.sh ${t.id} --uncommitted`,
      `node tools/ops/state.mjs set ${t.id} stage=reviewing round=${round + 1}`], OPS, `${t.id} ${keep ? 'commit' : 'revert'} r${round}`, ph)
  }
  await ops(t, [`node tools/ops/state.mjs set ${t.id} stage=blocked`], OPS, `${t.id} ladder`, ph)
  return { task: t.id, stage: 'blocked', note: 'after 3 rounds: redesign ladder (ARCH §14.2)' }
}

const lanes = P.lanes.map((tasks, i) => ({ tasks, name: i === 0 ? 'Lane A' : 'Lane B' }))
const out = await pipeline(lanes, async (lane) => {
  const results = []
  for (const t of lane.tasks) {
    const r = await runTask(t, lane.name)
    results.push(r)
    if (r.stopped || r.stage !== 'done') break
  }
  return results
})
return { phase: P.phase, epoch: P.epoch, lanes: out }
```

**Notes:**
- Milestone tasks (K-M1, K-M2, K-D) use the same `runTask`.
- Milestone reviews (Q-M1, Q-M2, Q-F) are single reviewer calls. The lead acts on their output.
- The QA loop (§4) uses the same pattern, with the fix queue from Q-L as its task list.
- For Ph0, before `tools/ops` exists, the lead runs K0a, G0, K0b and Q0 with builder and reviewer calls only, and does status and commit by hand.

