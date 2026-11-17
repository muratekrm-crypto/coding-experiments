# Roadmap and phase gates

| Phase | Scope | Exit criteria | Status |
|---|---|---|---|
| 0 Pre-production | GDD, TDD, ADRs, data/licensing plan, tech spikes | Spikes hit perf targets; core-data licensing path confirmed | **In progress** |
| 1 Istanbul 1:1 | "Explore Istanbul" slice | Brief §3.10 | Step 1 (streaming spike) at review |
| 2 Core flight | FDM, systems, C172/H125/A321neo/Hürjet, weather, basic ATC | FDM validation passes; L3 on flagships | Not started |
| 3 Fleet and upgrades | Remaining launch aircraft, upgrades, MRO, hangar | Definition of done per aircraft | Not started |
| 4 Career and living world | Career, Academy, missions, traffic, full ATC, T4 | Slice of every mission type; 20 h career | Not started |
| 5 Online and polish | MP, VR, replay, IOS, SDK, accessibility | Soak tests, audits, perf on every spec | Not started |
| 6 Launch and live ops | Release, events, post-launch aircraft | n/a | Not started |

## Milestones
| ID | Deliverable | State |
|---|---|---|
| M0.1 | Georeferenced Istanbul streaming spike (Path B) + docs baseline | **Awaiting owner review** |
| M0.2 | Same spike with Google Photorealistic 3D Tiles and Cesium World Terrain on a real GPU; perf capture | Blocked on API keys / hardware |
| M0.3 | Unreal 5.7 + Cesium for Unreal spike on Recommended-spec hardware | Blocked on a Windows/UE workstation |
| M0.4 | Licensing path confirmed for imagery, 3D mesh, AIRAC data | Blocked on owner answers (Q1–Q7) |
| M1.1 | Pipeline v0: DEM + OSM/Overture buildings → 3D Tiles for one T1 district, with QA report | Planned |
